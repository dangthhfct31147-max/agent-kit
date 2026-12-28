#!/usr/bin/env node
// Minimal zero-dependency Stdio MCP Server (MCP Apps SEP-1865 + Antigravity aux_pane/global)
// for the Live Inbox Side Pane UI.

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

import {
  clearInbox,
  enqueueMessage,
  listPendingMessages,
  listSessions,
  readRecentEvents,
  resolveTargetSession,
} from './core.mjs';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const APP_URI = 'ui://live-inbox/pane.html';
const APP_MIME = 'text/html;profile=mcp-app';
const HTML_PATH = process.env.LIVE_INBOX_APP_HTML
  ? path.resolve(process.env.LIVE_INBOX_APP_HTML)
  : path.join(THIS_DIR, 'ui', 'dist', 'pane.html');

const TOOL_DEFS = [
  {
    name: 'open_live_inbox',
    title: 'Live Inbox',
    description: 'Open the Live Inbox side pane to send mid-turn [APPEND] or [PIVOT] updates into running agent sessions.',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Live Inbox', hideFloatingComposer: true },
          { type: 'global', title: 'Live Inbox' },
        ],
      },
    },
  },
  {
    name: 'app_get_state',
    title: 'Get Live Inbox state',
    description: 'Return sessions, pending messages, and recent delivery events for the Live Inbox UI.',
    inputSchema: {
      type: 'object',
      properties: {
        sessionKey: { type: 'string' },
      },
      additionalProperties: false,
    },
    _meta: {
      ui: { visibility: ['app'] },
    },
  },
  {
    name: 'app_send_update',
    title: 'Send mid-turn update',
    description: 'Enqueue an [APPEND] or [PIVOT] update into a running or target session.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        kind: { type: 'string', enum: ['append', 'pivot'] },
        sessionKey: { type: 'string' },
        client: { type: 'string' },
        repo: { type: 'string' },
      },
      required: ['text'],
      additionalProperties: false,
    },
    _meta: {
      ui: { visibility: ['app'] },
    },
  },
  {
    name: 'app_clear_inbox',
    title: 'Clear pending inbox',
    description: 'Clear pending messages for a selected session or all sessions.',
    inputSchema: {
      type: 'object',
      properties: {
        sessionKey: { type: 'string' },
        all: { type: 'boolean' },
      },
      additionalProperties: false,
    },
    _meta: {
      ui: { visibility: ['app'] },
    },
  },
];

function buildSnapshot(requestedSessionKey = '') {
  const sessions = listSessions();
  let selected = null;
  if (requestedSessionKey) {
    selected = sessions.find((s) => s.sessionKey === requestedSessionKey) || null;
  }
  if (!selected) {
    selected = sessions.find((s) => s.isActive) || sessions[0] || null;
  }
  const pending = selected
    ? listPendingMessages(selected.sessionKey, selected.cwd)
    : [];
  const recentEvents = readRecentEvents(15);
  return {
    sessions,
    selectedSessionKey: selected ? selected.sessionKey : '',
    pending,
    recentEvents,
  };
}

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

function sendResult(id, result) {
  if (id === undefined || id === null) return;
  send({ jsonrpc: '2.0', id, result });
}

function sendError(id, code, message) {
  if (id === undefined || id === null) return;
  send({ jsonrpc: '2.0', id, error: { code, message } });
}

function handleCallTool(id, params) {
  const name = params?.name || '';
  const args = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};

  if (name === 'open_live_inbox') {
    const state = buildSnapshot('');
    const activeCount = state.sessions.filter((s) => s.isActive).length;
    return sendResult(id, {
      content: [
        {
          type: 'text',
          text: `Live Inbox ready (${state.sessions.length} session(s), ${activeCount} running, ${state.pending.length} pending).`,
        },
      ],
      structuredContent: state,
    });
  }

  if (name === 'app_get_state') {
    const state = buildSnapshot(typeof args.sessionKey === 'string' ? args.sessionKey : '');
    return sendResult(id, {
      content: [{ type: 'text', text: 'State loaded.' }],
      structuredContent: state,
    });
  }

  if (name === 'app_send_update') {
    const text = typeof args.text === 'string' ? args.text.trim() : '';
    if (!text) {
      return sendResult(id, {
        isError: true,
        content: [{ type: 'text', text: 'Message text cannot be empty.' }],
        structuredContent: { ok: false, error: 'Message text cannot be empty.' },
      });
    }
    try {
      const resolved = resolveTargetSession({
        client: typeof args.client === 'string' ? args.client : null,
        sessionId: typeof args.sessionKey === 'string' && args.sessionKey ? args.sessionKey : null,
        repo: typeof args.repo === 'string' ? args.repo : null,
        cwd: process.cwd(),
      });
      const kind = args.kind === 'pivot' ? 'pivot' : 'append';
      const enq = enqueueMessage({
        sessionKey: resolved.mode === 'session' ? resolved.sessionKey : null,
        repoCwd: resolved.mode === 'repo' ? resolved.repoNorm : null,
        kind,
        text,
        source: 'side-pane-ui',
      });
      const state = buildSnapshot(resolved.mode === 'session' ? resolved.sessionKey : '');
      return sendResult(id, {
        content: [
          {
            type: 'text',
            text: `Enqueued [${kind.toUpperCase()}] to ${resolved.sessionKey}.`,
          },
        ],
        structuredContent: {
          ok: true,
          sent: {
            id: enq.entry.id,
            kind: enq.entry.kind,
            sessionKey: resolved.sessionKey,
            reason: resolved.reason,
          },
          state,
        },
      });
    } catch (err) {
      return sendResult(id, {
        isError: true,
        content: [{ type: 'text', text: String(err?.message || err) }],
        structuredContent: { ok: false, error: String(err?.message || err) },
      });
    }
  }

  if (name === 'app_clear_inbox') {
    const sessionKey = typeof args.sessionKey === 'string' && args.sessionKey ? args.sessionKey : null;
    const all = Boolean(args.all);
    const target = !all && !sessionKey ? buildSnapshot('').selectedSessionKey || null : sessionKey;
    const res = clearInbox({ sessionKey: target, all });
    const state = buildSnapshot(target || '');
    return sendResult(id, {
      content: [{ type: 'text', text: `Cleared ${res.removedFiles} inbox file(s).` }],
      structuredContent: { ok: true, removedFiles: res.removedFiles, state },
    });
  }

  return sendError(id, -32601, `Unknown tool: ${name}`);
}

function handleRequest(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  if (method === 'initialize') {
    return sendResult(id, {
      protocolVersion: params?.protocolVersion || '2025-03-26',
      capabilities: {
        tools: { listChanged: false },
        resources: { listChanged: false },
      },
      serverInfo: {
        name: 'live-inbox-ui',
        version: '1.0.0',
      },
    });
  }

  if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
    return;
  }

  if (method === 'ping') {
    return sendResult(id, {});
  }

  if (method === 'resources/list') {
    return sendResult(id, {
      resources: [
        {
          uri: APP_URI,
          name: 'Live Inbox',
          description: 'Interactive side pane for mid-turn [APPEND] and [PIVOT] steering.',
          mimeType: APP_MIME,
          _meta: {
            ui: { prefersBorder: false },
          },
        },
      ],
    });
  }

  if (method === 'resources/read') {
    const uri = params?.uri;
    if (uri !== APP_URI) {
      return sendError(id, -32002, `Resource not found: ${uri}`);
    }
    let html = '';
    try {
      html = fs.readFileSync(HTML_PATH, 'utf8');
    } catch (err) {
      return sendError(id, -32603, `Failed to load UI HTML (${HTML_PATH}): ${err.message}`);
    }
    return sendResult(id, {
      contents: [
        {
          uri: APP_URI,
          mimeType: APP_MIME,
          text: html,
          _meta: {
            ui: { prefersBorder: false },
          },
        },
      ],
    });
  }

  if (method === 'tools/list') {
    return sendResult(id, { tools: TOOL_DEFS });
  }

  if (method === 'tools/call') {
    return handleCallTool(id, params);
  }

  if (id !== undefined && id !== null) {
    sendError(id, -32601, `Method not found: ${method}`);
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const msg = JSON.parse(trimmed);
    handleRequest(msg);
  } catch (err) {
    process.stderr.write(`[live-inbox-mcp] parse error: ${err.message}\n`);
  }
});
