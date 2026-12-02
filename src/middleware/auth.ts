import type { Request, Response, NextFunction } from 'express';
import { eq, count } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users, auditLogs, schools } from '../db/schema.ts';

export type AppRole =
  | 'SUPER_ADMIN'
  | 'OWNER'
  | 'ADMIN'
  | 'ACCOUNTANT'
  | 'HR_MANAGER'
  | 'TEACHER'
  | 'PARENT'
  | 'STUDENT';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: AppRole;
  schoolId: number | null;
  branchId: number | null;
  linkedEntityId: number | null;
  locale: string;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  firebaseUser?: {
    uid: string;
    email: string;
    name?: string;
  };
  currentUser?: DbUser;
  effectiveRole?: AppRole;
}

export async function getOrCreateDbUser(
  uid: string,
  email: string,
  fullName?: string
): Promise<DbUser> {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      return existing[0] as DbUser;
    }

    const totalUsersRes = await db.select({ total: count() }).from(users);
    const isFirstUser = Number(totalUsersRes[0]?.total ?? 0) === 0;

    const existingSchools = await db.select({ id: schools.id }).from(schools).limit(1);
    const defaultSchoolId = existingSchools.length > 0 ? existingSchools[0].id : null;

    const assignedRole: AppRole = isFirstUser ? 'OWNER' : 'OWNER';

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: fullName || email.split('@')[0] || 'School Administrator',
        role: assignedRole,
        schoolId: defaultSchoolId,
        locale: 'en',
        isActive: true,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    return inserted[0] as DbUser;
  } catch (error) {
    console.error('Database error in getOrCreateDbUser:', error);
    throw new Error('Unable to synchronize user profile.', { cause: error });
  }
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is missing.' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || `${decoded.uid}@school.local`;
    const dbUser = await getOrCreateDbUser(decoded.uid, email, decoded.name);

    if (!dbUser.isActive) {
      return res.status(403).json({ error: 'Account has been deactivated.' });
    }

    req.firebaseUser = {
      uid: decoded.uid,
      email,
      name: decoded.name,
    };
    req.currentUser = dbUser;

    // Allow OWNER / SUPER_ADMIN to preview another role view via header while maintaining real DB identity
    const requestedPreviewRole = req.headers['x-role-view'] as string | undefined;
    const validRoles: AppRole[] = [
      'SUPER_ADMIN',
      'OWNER',
      'ADMIN',
      'ACCOUNTANT',
      'HR_MANAGER',
      'TEACHER',
      'PARENT',
      'STUDENT',
    ];
    if (
      requestedPreviewRole &&
      validRoles.includes(requestedPreviewRole as AppRole) &&
      (dbUser.role === 'OWNER' || dbUser.role === 'SUPER_ADMIN')
    ) {
      req.effectiveRole = requestedPreviewRole as AppRole;
    } else {
      req.effectiveRole = dbUser.role;
    }

    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
};

export const requireRoles = (allowedRoles: AppRole[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const user = req.currentUser;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    const roleToCheck = req.effectiveRole || user.role;
    if (user.role === 'SUPER_ADMIN') {
      return next();
    }
    if (!allowedRoles.includes(roleToCheck)) {
      return res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(', ')}.`,
      });
    }
    next();
  };
};

export const requireSchool = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.currentUser?.schoolId) {
    return res.status(400).json({
      error: 'No active school selected. Complete initial school setup first.',
      needsOnboarding: true,
    });
  }
  next();
};

export async function recordAuditLog(params: {
  schoolId: number | null;
  userId: number | null;
  userEmail: string;
  userRole: string;
  action: string;
  entityType: string;
  entityId?: string | number;
  details?: string;
}) {
  try {
    await db.insert(auditLogs).values({
      schoolId: params.schoolId,
      userId: params.userId,
      userEmail: params.userEmail,
      userRole: params.userRole,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId !== undefined ? String(params.entityId) : '',
      details: params.details || '',
    });
  } catch (error) {
    console.error('Failed to record audit log:', error);
  }
}
