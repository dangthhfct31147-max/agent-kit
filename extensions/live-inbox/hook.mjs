#!/usr/bin/env node
// Unified lifecycle hook adapter for Antigravity, Codex, Claude Code, and Cursor.
// Usage: node hook.mjs <antigravity|codex|claude|cursor> [eventOverride]

import { drainMessages, touchSession } from './core.mjs';

const MAX_STDIN_BYTES = 2 * 1024 * 1024;

function fallbackFor(client, event) {
  if (client === 'cursor') {
    if (event === 'beforeSubmitPrompt') return { continue: true };
    if (event === 'preToolUse') return { permission: 'allow' };
  }
  return {};
}

export function adaptEvent(client, event, payload, stateDir) {
  const normClient = String(client || '').toLowerCase();
  const normEvent = String(event || payload?.hookEventName || payload?.hook_event_name || '');
  const sessionId = String(
    payload?.conversationId ||
    payload?.session_id ||
    payload?.sessionId ||
    payload?.conversation_id ||
    ''
  ).trim();
  const cwd = String(
    payload?.cwd ||
    (Array.isArray(payload?.workspacePaths) ? payload.workspacePaths[0] : '') ||
    (Array.isArray(payload?.workspace_roots) ? payload.workspace_roots[0] : '') ||
    process.cwd()
  );

  if (!sessionId) {
    return fallbackFor(normClient, normEvent);
  }

  if (normClient === 'antigravity') {
    if (normEvent === 'PreInvocation') {
      touchSession({ client: normClient, sessionId, cwd, state: 'running', event: normEvent, stateDir });
      const res = drainMessages({
        client: normClient,
        sessionId,
        cwd,
        event: normEvent,
        resetStopCount: payload?.invocationNum === 0,
        stateDir,
      });
      if (res.items.length > 0) {
        return {
          injectSteps: [
            {
              systemMessage: {
                systemMessage: res.formattedText,
              },
            },
          ],
        };
      }
      return {};
    }
    if (normEvent === 'Stop') {
      const res = drainMessages({
        client: normClient,
        sessionId,
        cwd,
        event: normEvent,
        isStop: true,
        stateDir,
      });
      if (res.items.length > 0) {
        touchSession({ client: normClient, sessionId, cwd, state: 'running', event: 'Stop:continue', stateDir });
        return {
          decision: 'continue',
          reason: res.formattedText,
        };
      }
      touchSession({ client: normClient, sessionId, cwd, state: 'idle', event: normEvent, stateDir });
      return {};
    }
    return {};
  }

  if (normClient === 'codex' || normClient === 'claude') {
    if (normEvent === 'SessionStart') {
      touchSession({ client: normClient, sessionId, cwd, state: 'running', event: normEvent, stateDir });
      return {};
    }
    if (normEvent === 'UserPromptSubmit') {
      touchSession({ client: normClient, sessionId, cwd, state: 'running', event: normEvent, stateDir });
      const res = drainMessages({
        client: normClient,
        sessionId,
        cwd,
        event: normEvent,
        resetStopCount: true,
        stateDir,
      });
      if (res.items.length > 0) {
        return {
          hookSpecificOutput: {
            hookEventName: 'UserPromptSubmit',
            additionalContext: res.formattedText,
          },
        };
      }
      return {};
    }
    if (normEvent === 'PreToolUse') {
      touchSession({ client: normClient, sessionId, cwd, state: 'running', event: normEvent, stateDir });
      const res = drainMessages({ client: normClient, sessionId, cwd, event: normEvent, stateDir });
      if (res.items.length > 0) {
        if (res.hasPivot) {
          return {
            decision: 'block',
            reason: res.formattedText,
          };
        }
        return {
          hookSpecificOutput: {
            hookEventName: 'PreToolUse',
            additionalContext: res.formattedText,
          },
        };
      }
      return {};
    }
    if (normEvent === 'PostToolUse') {
      touchSession({ client: normClient, sessionId, cwd, state: 'running', event: normEvent, stateDir });
      const res = drainMessages({ client: normClient, sessionId, cwd, event: normEvent, stateDir });
      if (res.items.length > 0) {
        return {
          hookSpecificOutput: {
            hookEventName: 'PostToolUse',
            additionalContext: res.formattedText,
          },
        };
      }
      return {};
    }
    if (normEvent === 'Stop') {
      const res = drainMessages({
        client: normClient,
        sessionId,
        cwd,
        event: normEvent,
        isStop: true,
        stateDir,
      });
      if (res.items.length > 0) {
        touchSession({ client: normClient, sessionId, cwd, state: 'running', event: 'Stop:block', stateDir });
        return {
          decision: 'block',
          reason: res.formattedText,
        };
      }
      touchSession({ client: normClient, sessionId, cwd, state: 'idle', event: normEvent, stateDir });
      return {};
    }
    return {};
  }

  if (normClient === 'cursor') {
    if (normEvent === 'sessionStart') {
      touchSession({ client: normClient, sessionId, cwd, state: 'running', event: normEvent, stateDir });
      const res = drainMessages({
        client: normClient,
        sessionId,
        cwd,
        event: normEvent,
        resetStopCount: true,
        stateDir,
      });
      if (res.items.length > 0) {
        return { additional_context: res.formattedText };
      }
      return {};
    }
    if (normEvent === 'beforeSubmitPrompt') {
      touchSession({ client: normClient, sessionId, cwd, state: 'running', event: normEvent, stateDir });
      const res = drainMessages({
        client: normClient,
        sessionId,
        cwd,
        event: normEvent,
        resetStopCount: true,
        stateDir,
      });
      return res.items.length > 0
        ? { continue: true, additional_context: res.formattedText }
        : { continue: true };
    }
    if (normEvent === 'preToolUse') {
      touchSession({ client: normClient, sessionId, cwd, state: 'running', event: normEvent, stateDir });
      const res = drainMessages({ client: normClient, sessionId, cwd, event: normEvent, stateDir });
      if (res.items.length > 0) {
        if (res.hasPivot) {
          return {
            permission: 'deny',
            agent_message: res.formattedText,
            additional_context: res.formattedText,
          };
        }
        return {
          permission: 'allow',
          additional_context: res.formattedText,
        };
      }
      return { permission: 'allow' };
    }
    if (normEvent === 'stop') {
      const res = drainMessages({
        client: normClient,
        sessionId,
        cwd,
        event: normEvent,
        isStop: true,
        stateDir,
      });
      if (res.items.length > 0) {
        touchSession({ client: normClient, sessionId, cwd, state: 'running', event: 'stop:followup', stateDir });
        return { followup_message: res.formattedText };
      }
      touchSession({ client: normClient, sessionId, cwd, state: 'idle', event: normEvent, stateDir });
      return {};
    }
    return {};
  }

  return {};
}

async function readStdin() {
  let raw = '';
  let bytes = 0;
  for await (const chunk of process.stdin) {
    bytes += Buffer.byteLength(chunk);
    if (bytes > MAX_STDIN_BYTES) break;
    raw += chunk.toString('utf8');
  }
  return raw;
}

async function main() {
  const client = process.argv[2] || '';
  const eventOverride = process.argv[3] || '';
  let output = fallbackFor(client, eventOverride);
  try {
    const raw = await readStdin();
    const payload = raw.trim() ? JSON.parse(raw) : {};
    if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
      output = adaptEvent(client, eventOverride, payload);
    }
  } catch {
    output = fallbackFor(client, eventOverride);
  }
  process.stdout.write(JSON.stringify(output) + '\n');
}

const isMain = process.argv[1] && process.argv[1].endsWith('hook.mjs');
if (isMain) {
  main().catch(() => {
    process.stdout.write('{}\n');
    process.exit(0);
  });
}
