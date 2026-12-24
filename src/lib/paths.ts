export const BASE = '/xtactica';

export function withBase(path: string): string {
  if (path === BASE || path.startsWith(`${BASE}/`)) return path;
  if (path.startsWith('/')) return `${BASE}${path}`;
  return `${BASE}/${path}`;
}

export function stripBase(path: string): string {
  if (path === BASE) return '/';
  if (path.startsWith(`${BASE}/`)) return path.slice(BASE.length);
  return path;
}
