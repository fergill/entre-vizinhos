import type { Member } from '../src/services/session';
// Estes Workers são privados e só recebem chamadas do gateway.
export function actor(request: Request): Member | null {
  const value = request.headers.get('x-actor');
  if (!value) return null;
  const view = JSON.parse(decodeURIComponent(value));
  if (!view.id || !['admin', 'resident'].includes(view.role) || typeof view.manager !== 'boolean')
    return null;
  return {
    ...view,
    active: 1,
    manager: Number(view.manager),
    invite_expires_at: null,
    first_login_at: null,
  };
}
