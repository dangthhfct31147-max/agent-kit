import { assertSessionShape } from '../contracts/contracts.mjs';

export function requireAuth(session, requiredRole = 'customer') {
  assertSessionShape(session);
  if (!session.roles.includes(requiredRole)) {
    throw new Error(`AUTH_FORBIDDEN: userId=${session.userId} missing role=${requiredRole}`);
  }
  return true;
}
