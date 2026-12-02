import { auth } from './firebase';
import { handleDemoPreviewApi } from './demoPreviewData';

let activeRoleViewHeader: string | null = null;
let demoPreviewEnabled = false;

export function setRoleViewHeader(role: string | null) {
  activeRoleViewHeader = role;
}

export function setDemoPreviewMode(enabled: boolean) {
  demoPreviewEnabled = enabled;
}

export function isDemoPreviewMode(): boolean {
  return demoPreviewEnabled;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  if (demoPreviewEnabled && !auth.currentUser) {
    return handleDemoPreviewApi<T>(path, options);
  }

  const currentUser = auth.currentUser;
  const token = currentUser ? await currentUser.getIdToken() : null;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  if (activeRoleViewHeader) {
    headers['x-role-view'] = activeRoleViewHeader;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}
