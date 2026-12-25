export function assertSessionShape(session) {
  if (!session || typeof session !== 'object' || typeof session.userId !== 'string' || !session.userId.trim()) {
    throw new TypeError('[CONTRACT:session] session.userId must be a non-empty string');
  }
  if (!Array.isArray(session.roles)) {
    throw new TypeError('[CONTRACT:session] session.roles must be an array');
  }
  return session;
}

export function createSession({ userId, email, roles = ['customer'] }) {
  return assertSessionShape({ userId, email, roles: [...roles], createdAt: Date.now() });
}
