import { assertSessionShape } from '../contracts/contracts.mjs';

export function createSession({ userId, email, roles = ['customer'] }) {
  const session = {
    userId,
    email,
    roles: [...roles],
    createdAt: Date.now()
  };
  return assertSessionShape(session);
}

export function getSessionUserId(session) {
  assertSessionShape(session);
  return session.userId;
}
