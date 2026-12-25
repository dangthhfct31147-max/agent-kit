#!/usr/bin/env node
// Closed-loop regression drafter + human-collaboration detector.
// Layer 1: Git repair commits (>= 2), Git hunk-overlap hotspots (>= 3),
//          and chat dissatisfaction/target-repeat loops (> 2).
// Layer 2: Optional --judge-cmd micro-judge hook for ambiguous cases.
// Zero external dependencies.

import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog } from './codex-regression/catalog.mjs';
import { loadCodexSessionsForRepo } from './telemetry-store.mjs';

const CATALOG_IDS = new Set(catalog.map(([id]) => id));
const CATALOG_LABELS = new Map(catalog.map(([id, label]) => [id, label]));

const SECRET_RULES = [
  /\bsk-[A-Za-z0-9_-]{20,}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bAQ\.Ab[A-Za-z0-9_-]{16,}\b/g,
  /\bBearer\s+[A-Za-z0-9._-]{16,}\b/gi,
  /\bAGENTMEMORY_SECRET\s*[:=]\s*["']?[0-9a-f]{16,}["']?/gi,
];

export function redactSecrets(text) {
  let out = String(text ?? '');
  for (const re of SECRET_RULES) {
    out = out.replace(re, '[REDACTED]');
  }
  return out;
}

const REPAIR_COMMIT_RE = /^(?:revert\b|fix(?:\([^)]*\))?!?:|hotfix\b|bugfix\b|sửa\s+lỗi\b|khắc\s+phục\b)/i;

// Strong dissatisfaction / failure / rejection cues (VN + EN, natural phrasing)
const DISSATISFACTION_RE = /(?:vẫn\s*(?:lỗi|sai|chưa|xấu|đứng|không|bị)|chưa\s*(?:đúng|ổn|đẹp|thoáng|hợp|khớp|được|tải|ra|chạy)|không\s*(?:ưng|đẹp|hoạt\s*động|tải|ra\s*file|chạy|đúng\s*cách|khớp)|đứng\s*im|hơi\s*rối|xấu\s*quá|quá\s*xấu|sai\s*rồi|hỏng\s*rồi|bị\s*lỗi\s*lại|khác\s*(?:với\s*)?quy\s*định|kiểu\s*khác|still\s+broken|still\s+wrong|still\s+ugly|still\s+failing|still\s+feels?\s+off|feels?\s+(?:a\s+bit\s+)?(?:cramped|off|wrong|cluttered)|not\s+quite|another\s+direction|fix\s+again|try\s+again|looks?\s+bad|ugly|don'?t\s+like|not\s+right|throws?\b|cannot\s+read\s+properties)/i;

// Neutral edit cues (only count toward a loop if backed by dissatisfaction OR repeated same target)
const NEUTRAL_EDIT_RE = /(?:sửa\s*lại|chỉnh\s*lại|chỉnh\s*thêm|sắp\s*xếp\s*lại|làm\s*lại|viết\s*lại|đổi\s*lại|tính\s*lại|tweak|adjust|redo\b|revert\b|rework\b)/i;

const TOPIC_BUCKETS = [
  { id: 'ui_visual', re: /(?:trang\s*web|trang\s*chủ|giao\s*diện|bố\s*cục|khoảng\s*trắng|tổng\s*thể|hợp\s*gu|ui\b|ux\b|màu\s*sắc|màu\b|font|chữ|xấu|đẹp|thẩm\s*mỹ|phong\s*cách|style|design|theme|header|hero|button|banner|css|tailwind|visual|aesthetic|palette|cramped|hierarchy|brand)/i },
  { id: 'layout_responsive', re: /(?:layout|responsive|mobile|màn\s*hình\s*hẹp|tràn|clipped|che\s*khuất|scroll|overflow|căn\s*lề|lệch\s*cột|grid|flex)/i },
  { id: 'auth_access', re: /(?:đăng\s*nhập|login|auth|token|oauth|cookie|session|401|403|permission|quyền|credential|api\s*key|captcha|mfa|hết\s*gói|quota)/i },
  { id: 'api_contract', re: /(?:api\b|contract|schema|endpoint|payload|json|500|502|504|404|timeout|request|response|cors|fetch|status\s*code)/i },
  { id: 'data_persist', re: /(?:lưu|save|persist|reload|mở\s*lại|mất\s*dữ\s*liệu|database|db\b|sqlite|cache|state|sync|đồng\s*bộ|trùng\s*bản\s*ghi|duplicate)/i },
  { id: 'export_media', re: /(?:video|audio|media|mp4|phát|seek|export|xuất\s*(?:file|pdf)|tải\s*xuống|pdf|docx|slide|pptx|ảnh|image|render|glyph)/i },
  { id: 'biz_rule', re: /(?:quy\s*định|kế\s*toán|chiết\s*khấu|thuế|vat\b|công\s*thức|nghiệp\s*vụ|chính\s*sách|tính\s*lại|business\s+rule)/i },
  { id: 'build_test', re: /(?:test|unit\s*test|build|compile|crash|exception|traceback|syntax|typeerror|referenceerror|throws|checkout|npm\s+run|pytest|jest|lint)/i },
  { id: 'workflow_config', re: /(?:config|cấu\s*hình|env|mcp|hook|plugin|skill|rule|handoff|worktree|branch|git\s+push|path|đường\s*dẫn)/i },
];

const TECHNICAL_DEFECT_RE = /(?:crash|exception|traceback|error\b|lỗi|fail|failed|timeout|404|500|502|504|401|403|null|undefined|nan\b|typeerror|referenceerror|syntaxerror|throws?\b|cannot\s+read\s+properties|đứng\s*im|không\s*tải|không\s*hoạt\s*động|không\s*ra\s*file|không\s*chạy|revert|hotfix|bugfix|mất\s*dữ\s*liệu|không\s*lưu|không\s*phát|bị\s*che|clipped|overflow|duplicate|trùng\s*bản\s*ghi|broken|regression|mismatch|lệch|sai\s*đường\s*dẫn|contract|schema)/i;

const HUMAN_GAP_RULES = [
  {
    gapType: 'subjective_aesthetic_design',
    re: /(?:xấu|chưa\s*đẹp|không\s*đẹp|không\s*ưng|thẩm\s*mỹ|màu\s*sắc|phong\s*cách|bố\s*cục|hơi\s*rối|chưa\s*thoáng|khoảng\s*trắng|hợp\s*gu|tổng\s*thể|kiểu\s*khác|nhìn\s*kỳ|nhìn\s*chán|nhàm\s*chán|looks?\s+bad|ugly|don'?t\s+like\s+(?:the\s+)?(?:look|design|style|ui|color)|cramped|visual\s+hierarchy|palette|feels?\s+off|aesthetic|brand|another\s+direction|vibe|feel)/i,
    askUser: [
      'Gửi 1–2 ảnh chụp màn hình hoặc URL trang mẫu mà bạn thấy đẹp / muốn hướng theo.',
      'Chốt nhanh 3 lựa chọn: bảng màu (sáng/tối, màu nhấn), mật độ thông tin (tối giản/chi tiết), và font/phong cách.',
      'Hoặc yêu cầu agent xuất 2–3 phương án mockup ngắn để bạn chọn 1 hướng trước khi code tiếp.',
    ],
  },
  {
    gapType: 'missing_external_access_or_credential',
    re: /(?:đăng\s*nhập|login|credential|token|api\s*key|oauth|captcha|mfa|2fa|quyền\s*truy\s*cập|permission\s+denied|401|403|hết\s*gói|quota|subscription|thanh\s*toán|payment)/i,
    askUser: [
      'Xác nhận/đăng nhập trực tiếp trên provider hoặc client đích (agent không tự vượt CAPTCHA, MFA hay sao chép credential).',
      'Nếu tài khoản/gói đang tạm dừng, cho biết client hoặc tài khoản thay thế để bàn giao.',
    ],
  },
  {
    gapType: 'missing_domain_data_or_repro',
    re: /(?:không\s*tái\s*hiện|chưa\s*tái\s*hiện|thiếu\s*dữ\s*liệu|không\s*có\s*log|môi\s*trường\s*thật|trên\s*máy\s*tôi|dữ\s*liệu\s*thật|can'?t\s+reproduce|no\s+log|sample\s+data|real\s+env|production\s+only)/i,
    askUser: [
      'Cung cấp 1 mẫu dữ liệu đầu vào đã khử thông tin nhạy cảm hoặc log/screenshot lúc lỗi xảy ra.',
      'Nêu rõ môi trường gặp lỗi (Windows/WSL/browser, phiên bản runtime) và các bước thao tác tối thiểu.',
    ],
  },
  {
    gapType: 'ambiguous_requirements_or_tradeoff',
    re: /(?:ý\s*tôi\s*là|không\s*phải\s*ý\s*này|mơ\s*hồ|khác\s*yêu\s*cầu|khác\s*(?:với\s*)?quy\s*định|chưa\s*khớp\s*(?:với\s*cách)?|không\s*đúng\s*cách|quy\s*định\s*bên\s*mình|kế\s*toán|chiết\s*khấu|thuế|vat\b|công\s*thức|chưa\s*đúng\s*ý|đổi\s*ý|ưu\s*tiên|trade-?off|ambiguous|unclear|not\s+what\s+i\s+meant|expected\s+different)/i,
    askUser: [
      'Chốt lại DoD 4 dòng (Mục tiêu / Phạm vi / Xong khi / Ngoài phạm vi).',
      'Cho 1–2 ví dụ đầu vào → đầu ra mong đợi (golden sample) hoặc công thức/quy định chuẩn để agent viết ca kiểm.',
    ],
  },
];

const STOP_WORDS = new Set([
  'sửa', 'lại', 'chỉnh', 'đổi', 'làm', 'trang', 'cho', 'của', 'và', 'thành', 'giúp', 'mình', 'tôi',
  'bạn', 'ơi', 'ở', 'về', 'này', 'đi', 'nhé', 'hãy', 'the', 'and', 'for', 'this', 'that', 'with',
]);

function contentTokens(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .split(/[^\p{L}\p{N}_]+/u)
      .filter((t) => t.length >= 3 && !STOP_WORDS.has(t))
  );
}

function avgPairwiseJaccard(texts) {
  if (texts.length < 2) return 0;
  const sets = texts.map(contentTokens);
  let sum = 0;
  let pairs = 0;
  for (let i = 0; i < sets.length; i++) {
    for (let j = i + 1; j < sets.length; j++) {
      const a = sets[i];
      const b = sets[j];
      if (a.size === 0 && b.size === 0) continue;
      let inter = 0;
      for (const tok of a) if (b.has(tok)) inter++;
      const union = a.size + b.size - inter;
      sum += union > 0 ? inter / union : 0;
      pairs++;
    }
  }
  return pairs > 0 ? sum / pairs : 0;
}

function inferTopicBucket(text) {
  for (const b of TOPIC_BUCKETS) {
    if (b.re.test(text)) return b.id;
  }
  return 'general';
}

function inferFailureBucket(subject, files = []) {
  const hay = `${subject} ${files.join(' ')}`;
  if (/revert/i.test(subject)) return 'revert';
  if (/(?:auth|login|token|oauth|401|403|perm)/i.test(hay)) return 'auth';
  if (/(?:persist|save|reload|db|sqlite|storage|cache)/i.test(hay)) return 'persist';
  if (/(?:contract|schema|types|interface|api|500|504|404|timeout)/i.test(hay)) return 'contract';
  if (/(?:layout|css|ui|style|responsive|mobile|clip)/i.test(hay)) return 'layout';
  if (/(?:video|audio|media|export|pdf|slide|render)/i.test(hay)) return 'export_media';
  if (/(?:retry|duplicate|race|lock|worktree)/i.test(hay)) return 'retry';
  if (/(?:path|cwd|env|config|hook|mcp)/i.test(hay)) return 'config_path';
  if (/(?:test|spec|build|lint)/i.test(hay)) return 'build_test';
  return 'logic';
}

function extractCommitScope(subject) {
  const m = /^(?:fix|revert|hotfix|bugfix)\(([^)]+)\)/i.exec(subject.trim());
  if (m) return m[1].trim().toLowerCase();
  const rev = /^revert\s+["']?(?:fix|feat|refactor)?(?:\(([^)]+)\))?/i.exec(subject.trim());
  if (rev && rev[1]) return rev[1].trim().toLowerCase();
  return null;
}

function mapToCatalogId(bucket, text) {
  if (bucket === 'auth' || /\b(?:401|403|permission|unauthorized|quyền)\b/i.test(text)) return 'permissions';
  if (bucket === 'persist' || /(?:mất dữ liệu|mở lại|persist|reload)/i.test(text)) return 'persist';
  if (bucket === 'contract' || /(?:contract|schema|payload|api)/i.test(text)) return 'contract';
  if (bucket === 'layout' || /(?:layout|clipped|màn hình hẹp|responsive)/i.test(text)) return 'layout';
  if (bucket === 'export_media' || /(?:video|seek|media|pdf|export)/i.test(text)) return /video|seek|media/i.test(text) ? 'media' : 'export';
  if (bucket === 'retry' || /(?:retry|duplicate|trùng bản ghi)/i.test(text)) return 'retry';
  if (bucket === 'config_path' || /(?:config|cấu hình|path|đường dẫn)/i.test(text)) return /path|đường dẫn/i.test(text) ? 'path' : 'config';
  if (/(?:timeout|500|504|error|fail|đứng im|không tải)/i.test(text)) return 'failure';
  return CATALOG_IDS.has('regression') ? 'regression' : 'failure';
}

function buildTestStub(caseId, catalogId, scopeKey) {
  const safeId = caseId.replace(/[^a-zA-Z0-9_-]/g, '-');
  return [
    `import test from 'node:test';`,
    `import assert from 'node:assert/strict';`,
    ``,
    `// Draft regression case (${safeId} -> catalog: ${catalogId}, scope: ${scopeKey})`,
    `test('regression: ${safeId} fails before fix and passes after', () => {`,
    `  // TODO: thay bằng thao tác tái hiện tối thiểu với dữ liệu giả đã khử nhạy cảm`,
    `  assert.fail('Chưa điền ca tái hiện cho ${safeId}');`,
    `});`,
    ``,
    `test('control: ${safeId} keeps neighbor behavior intact', () => {`,
    `  // TODO: kiểm ca đối chứng gần giống vẫn PASS`,
    `  assert.ok(true);`,
    `});`,
  ].join('\n');
}

export function scanGitHunkHotspots(repoPath, { days = 30, maxCommits = 80, minHunkRepeat = 3, coveredFiles = new Set() } = {}) {
  const abs = path.resolve(repoPath);
  if (!fs.existsSync(abs)) return { available: false, hotspots: [] };
  let raw = '';
  try {
    raw = execFileSync(
      'git',
      ['-C', abs, 'log', '-n', String(maxCommits), `--since=${days} days ago`, '-U0', '--format====COMMIT===%n%H%n%aI%n%s'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 16 * 1024 * 1024 }
    );
  } catch {
    return { available: false, hotspots: [] };
  }

  const bandMap = new Map(); // file::band -> { file, band, commits: Map<hash, {hash,date,subject}> }
  const blocks = raw.split('===COMMIT===\n').map((b) => b.trim()).filter(Boolean);
  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    if (lines.length < 3) continue;
    const hash = lines[0].slice(0, 8);
    const date = lines[1];
    const subject = redactSecrets(lines[2]);
    let curFile = null;
    for (let i = 3; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('+++ b/')) {
        curFile = line.slice(6).trim();
        continue;
      }
      if (curFile && line.startsWith('@@ ')) {
        const m = /\+(\d+)/.exec(line);
        if (!m) continue;
        const startLine = Number(m[1]);
        const band = Math.floor(startLine / 15);
        const key = `${curFile}::${band}`;
        if (!bandMap.has(key)) bandMap.set(key, { file: curFile, band, commits: new Map() });
        bandMap.get(key).commits.set(hash, { hash, date, subject });
      }
    }
  }

  const hotspots = [];
  const seenFiles = new Set();
  for (const entry of bandMap.values()) {
    if (coveredFiles.has(entry.file) || seenFiles.has(entry.file)) continue;
    if (entry.commits.size >= minHunkRepeat) {
      seenFiles.add(entry.file);
      const commits = [...entry.commits.values()];
      const scopeKey = entry.file.includes('/') ? entry.file.split('/')[0] : entry.file;
      const lineStart = entry.band * 15;
      hotspots.push({
        source: 'git',
        matchType: 'hunk_overlap',
        scopeKey,
        failureBucket: 'hunk_churn',
        lineBand: `${lineStart}-${lineStart + 14}`,
        count: commits.length,
        files: [entry.file],
        commits,
        sampleText: commits.map((c) => c.subject).join(' | '),
      });
    }
  }
  hotspots.sort((a, b) => b.count - a.count);
  return { available: true, hotspots };
}

export function scanGitRepeatedFailures(repoPath, { days = 30, maxCommits = 120, minRepeat = 2, minHunkRepeat = 3 } = {}) {
  const abs = path.resolve(repoPath);
  if (!fs.existsSync(abs)) {
    return { available: false, reason: 'REPO_NOT_FOUND', commitsScanned: 0, repairCommits: 0, clusters: [] };
  }
  try {
    execFileSync('git', ['-C', abs, 'rev-parse', '--is-inside-work-tree'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return { available: false, reason: 'NOT_A_GIT_REPO', commitsScanned: 0, repairCommits: 0, clusters: [] };
  }

  let raw = '';
  try {
    raw = execFileSync(
      'git',
      ['-C', abs, 'log', '-n', String(maxCommits), `--since=${days} days ago`, '--name-only', '--format====COMMIT===%n%H%n%aI%n%s'],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
    );
  } catch {
    return { available: false, reason: 'GIT_LOG_FAILED', commitsScanned: 0, repairCommits: 0, clusters: [] };
  }

  const blocks = raw.split('===COMMIT===\n').map((b) => b.trim()).filter(Boolean);
  const commits = [];
  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    if (lines.length < 3) continue;
    const [hash, date, subject, ...rest] = lines;
    const files = rest.map((f) => f.trim()).filter(Boolean);
    commits.push({
      hash: hash.slice(0, 8),
      date,
      subject: redactSecrets(subject),
      files,
    });
  }

  const repairCommits = commits.filter((c) => REPAIR_COMMIT_RE.test(c.subject));
  const byScopeBucket = new Map();
  const byFile = new Map();

  for (const c of repairCommits) {
    const bucket = inferFailureBucket(c.subject, c.files);
    const firstFileDir = c.files[0]?.includes('/') ? c.files[0].split('/')[0] : (c.files[0] || 'root');
    const scopeKey = extractCommitScope(c.subject) || firstFileDir;
    const sbKey = `${scopeKey}::${bucket}`;
    if (!byScopeBucket.has(sbKey)) {
      byScopeBucket.set(sbKey, { scopeKey, failureBucket: bucket, commits: [], files: new Set() });
    }
    const grp = byScopeBucket.get(sbKey);
    grp.commits.push({ hash: c.hash, date: c.date, subject: c.subject });
    for (const f of c.files) grp.files.add(f);

    for (const f of c.files) {
      if (!byFile.has(f)) byFile.set(f, { file: f, commits: [], buckets: new Set() });
      const fg = byFile.get(f);
      fg.commits.push({ hash: c.hash, date: c.date, subject: c.subject });
      fg.buckets.add(bucket);
    }
  }

  const clusters = [];
  const coveredCommitHashes = new Set();
  const coveredFiles = new Set();

  for (const grp of byScopeBucket.values()) {
    if (grp.commits.length >= minRepeat) {
      for (const c of grp.commits) coveredCommitHashes.add(c.hash);
      for (const f of grp.files) coveredFiles.add(f);
      clusters.push({
        source: 'git',
        matchType: 'scope_and_bucket',
        scopeKey: grp.scopeKey,
        failureBucket: grp.failureBucket,
        count: grp.commits.length,
        files: [...grp.files],
        commits: grp.commits,
        sampleText: grp.commits.map((c) => c.subject).join(' | '),
      });
    }
  }

  for (const fg of byFile.values()) {
    if (fg.commits.length < minRepeat) continue;
    const hasUncovered = fg.commits.some((c) => !coveredCommitHashes.has(c.hash));
    if (!hasUncovered) continue;
    coveredFiles.add(fg.file);
    const scopeKey = fg.file.includes('/') ? fg.file.split('/')[0] : fg.file;
    const failureBucket = [...fg.buckets][0] || 'logic';
    clusters.push({
      source: 'git',
      matchType: 'repeated_file',
      scopeKey,
      failureBucket,
      count: fg.commits.length,
      files: [fg.file],
      commits: fg.commits,
      sampleText: fg.commits.map((c) => c.subject).join(' | '),
    });
  }

  const hunkRes = scanGitHunkHotspots(abs, { days, maxCommits: Math.min(80, maxCommits), minHunkRepeat, coveredFiles });
  for (const hs of hunkRes.hotspots) {
    clusters.push(hs);
  }

  clusters.sort((a, b) => b.count - a.count);
  return {
    available: true,
    commitsScanned: commits.length,
    repairCommits: repairCommits.length,
    hunkHotspots: hunkRes.hotspots.length,
    clusters,
  };
}

export function scanChatRevisionLoops(messages = [], { minRevisionsExclusive = 2 } = {}) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { messagesScanned: 0, revisionMessages: 0, clusters: [] };
  }

  const userMsgs = messages
    .filter((m) => m && m.role === 'user' && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({
      threadId: m.threadId || 'default-thread',
      timestamp: m.timestamp || '',
      text: redactSecrets(m.text.trim()),
    }))
    .sort((a, b) => (Date.parse(a.timestamp) || 0) - (Date.parse(b.timestamp) || 0));

  const byThreadTopic = new Map();
  let revisionMessages = 0;

  for (const msg of userMsgs) {
    const isDissatisfied = DISSATISFACTION_RE.test(msg.text);
    const isNeutralEdit = NEUTRAL_EDIT_RE.test(msg.text);
    if (!isDissatisfied && !isNeutralEdit) continue;
    revisionMessages++;
    const topicBucket = inferTopicBucket(msg.text);
    const key = `${msg.threadId}::${topicBucket}`;
    if (!byThreadTopic.has(key)) {
      byThreadTopic.set(key, {
        source: 'chat',
        threadId: msg.threadId,
        scopeKey: topicBucket,
        failureBucket: topicBucket,
        messages: [],
        dissatisfiedCount: 0,
      });
    }
    const grp = byThreadTopic.get(key);
    if (isDissatisfied) grp.dissatisfiedCount++;
    grp.messages.push({
      timestamp: msg.timestamp,
      text: msg.text.slice(0, 300),
      isDissatisfied,
    });
  }

  const clusters = [];
  for (const grp of byThreadTopic.values()) {
    if (grp.messages.length <= minRevisionsExclusive) continue;
    // Anti-FP gate: require >= 2 dissatisfaction cues OR repeated same target (Jaccard >= 0.25)
    const jaccard = avgPairwiseJaccard(grp.messages.map((m) => m.text));
    if (grp.dissatisfiedCount < 2 && jaccard < 0.25) continue;

    clusters.push({
      source: 'chat',
      matchType: 'repeated_user_revisions',
      threadId: grp.threadId,
      scopeKey: grp.scopeKey,
      failureBucket: grp.failureBucket,
      count: grp.messages.length,
      revisionCount: grp.messages.length,
      dissatisfiedCount: grp.dissatisfiedCount,
      targetOverlap: Number(jaccard.toFixed(3)),
      files: [],
      commits: [],
      messages: grp.messages.map(({ timestamp, text }) => ({ timestamp, text })),
      sampleText: grp.messages.map((m) => m.text).join(' | '),
    });
  }

  clusters.sort((a, b) => b.count - a.count);
  return {
    messagesScanned: userMsgs.length,
    revisionMessages,
    clusters,
  };
}

export function classifyRecurringSignal(signal) {
  const sampleText = redactSecrets(signal.sampleText || '');
  const humanGaps = [];
  for (const rule of HUMAN_GAP_RULES) {
    if (signal.source === 'git' && rule.gapType === 'missing_external_access_or_credential') {
      if (!/(?:captcha|mfa|2fa|hết\s*gói|subscription|thanh\s*toán|payment)/i.test(sampleText)) continue;
    }
    if (rule.re.test(sampleText)) {
      humanGaps.push({ gapType: rule.gapType, askUser: rule.askUser });
    }
  }

  const hasPureAestheticComplaint = humanGaps.some((g) => g.gapType === 'subjective_aesthetic_design');
  const hasTechnicalDefect = signal.source === 'git' || TECHNICAL_DEFECT_RE.test(sampleText);

  let classification;
  if (hasTechnicalDefect && humanGaps.length > 0) {
    classification = 'mixed';
  } else if (humanGaps.length > 0 && (!hasTechnicalDefect || hasPureAestheticComplaint)) {
    classification = 'human_collaboration_needed';
  } else {
    classification = 'agent_regression';
  }

  const confidence = (signal.source === 'git' || (signal.dissatisfiedCount ?? 0) >= 2) ? 'high' : 'medium';
  const catalogId = mapToCatalogId(signal.failureBucket, sampleText);
  const suggestedCaseId = `${signal.source}-${signal.scopeKey}-${signal.failureBucket}`.toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 48);

  const judgePayload = {
    source: signal.source,
    scopeKey: signal.scopeKey,
    failureBucket: signal.failureBucket,
    count: signal.count,
    currentClassification: classification,
    samples: (signal.source === 'git'
      ? (signal.commits || []).slice(0, 4).map((c) => redactSecrets(c.subject))
      : (signal.messages || []).slice(0, 4).map((m) => redactSecrets(m.text.slice(0, 140)))),
  };

  const proposal = {
    source: signal.source,
    matchType: signal.matchType || null,
    scopeKey: signal.scopeKey,
    failureBucket: signal.failureBucket,
    lineBand: signal.lineBand || null,
    count: signal.count,
    classification,
    confidence,
    stopBlindRetry: classification === 'human_collaboration_needed' || classification === 'mixed',
    evidenceRefs: signal.source === 'git'
      ? (signal.commits || []).map((c) => `${c.hash}: ${redactSecrets(c.subject)}`)
      : (signal.messages || []).map((m) => `${m.timestamp || 'msg'}: ${redactSecrets(m.text.slice(0, 120))}`),
    files: signal.files || [],
    judgePayload,
  };

  if (classification === 'agent_regression' || classification === 'mixed') {
    proposal.regressionDraft = {
      suggestedCaseId,
      catalogId,
      catalogLabel: CATALOG_LABELS.get(catalogId) || catalogId,
      reproductionHint: `Tái hiện tình huống lỗi lặp (${signal.count} lần) ở phạm vi '${signal.scopeKey}' (${signal.failureBucket}) bằng dữ liệu giả đã khử nhạy cảm.`,
      controlCaseHint: `Thêm ca đối chứng liền kề trong '${signal.scopeKey}' đảm bảo vẫn PASS sau khi sửa.`,
      checkMjsPayload: {
        cases: [
          {
            id: catalogId,
            target: 2,
            facts: {},
            evidence: {
              change: `<diff sửa ${signal.scopeKey}>`,
              test: { pass: false, ref: `<lệnh chạy test cho ${suggestedCaseId}>` },
            },
          },
        ],
      },
      nodeTestStub: buildTestStub(suggestedCaseId, catalogId, signal.scopeKey),
    };
  }

  if (classification === 'human_collaboration_needed' || classification === 'mixed') {
    proposal.humanCollaboration = {
      primaryGapType: humanGaps[0].gapType,
      allGapTypes: humanGaps.map((g) => g.gapType),
      questionsForUser: [...new Set(humanGaps.flatMap((g) => g.askUser))],
      rationale: classification === 'human_collaboration_needed'
        ? 'Vấn đề lặp lại nằm ngoài khả năng tự kiểm chứng tất định của agent hoặc thiếu dữ kiện từ người dùng; không nên tiếp tục thử-sai mù hay tạo unit test giả.'
        : 'Vừa có lỗi kỹ thuật lặp lại cần ca hồi quy, vừa thiếu dữ kiện/quyết định từ người dùng để xử lý dứt điểm.',
    };
  }

  return proposal;
}

function applyMicroJudge(proposals, judgeCmd, { timeoutMs = 15000 } = {}) {
  if (!judgeCmd || !Array.isArray(proposals) || proposals.length === 0) return proposals;
  const validClasses = new Set(['agent_regression', 'human_collaboration_needed', 'mixed']);
  for (const p of proposals) {
    const res = spawnSync(judgeCmd, {
      shell: true,
      input: JSON.stringify(p.judgePayload),
      encoding: 'utf8',
      timeout: timeoutMs,
    });
    if (res.status !== 0 || !res.stdout) continue;
    try {
      const judged = JSON.parse(res.stdout.trim());
      if (judged && validClasses.has(judged.classification)) {
        p.classification = judged.classification;
        p.judgedBy = 'external_micro_judge';
        p.stopBlindRetry = p.classification === 'human_collaboration_needed' || p.classification === 'mixed';
        if (judged.reason) p.judgeReason = redactSecrets(String(judged.reason).slice(0, 240));
      }
    } catch {}
  }
  return proposals;
}

function loadMessagesFromFile(filePath) {
  const abs = path.resolve(filePath);
  const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.messages)) return raw.messages;
  return [];
}

export function analyzeRegressionLoop(options = {}) {
  const repoPath = path.resolve(options.repoPath || '.');
  const days = Number.isFinite(options.days) ? options.days : 30;
  const gitRepeat = Number.isFinite(options.gitRepeat) ? options.gitRepeat : 2;
  const minHunkRepeat = Number.isFinite(options.minHunkRepeat) ? options.minHunkRepeat : 3;
  const userRevisions = Number.isFinite(options.userRevisions) ? options.userRevisions : 2;

  const gitResult = scanGitRepeatedFailures(repoPath, { days, minRepeat: gitRepeat, minHunkRepeat });
  let messages = Array.isArray(options.messages) ? options.messages : [];
  let readErrors = [];

  if (options.chatFile) {
    messages = messages.concat(loadMessagesFromFile(options.chatFile));
  }
  if (options.includeSessionHistory) {
    const sh = loadCodexSessionsForRepo({
      repoPath,
      days,
      codexHome: options.codexHome || null,
      exclude: options.exclude || null,
      maxThreads: 15,
    });
    messages = messages.concat(sh.messages);
    readErrors = readErrors.concat(sh.readErrors);
  }

  const chatResult = scanChatRevisionLoops(messages, { minRevisionsExclusive: userRevisions });
  const allSignals = [...gitResult.clusters, ...chatResult.clusters];
  const proposals = applyMicroJudge(allSignals.map(classifyRecurringSignal), options.judgeCmd || null);

  return {
    generatedAt: new Date().toISOString(),
    repoPath,
    thresholds: { days, gitRepeat, minHunkRepeat, userRevisionsExclusive: userRevisions },
    git: {
      available: gitResult.available,
      reason: gitResult.reason || null,
      commitsScanned: gitResult.commitsScanned,
      repairCommits: gitResult.repairCommits,
      hunkHotspots: gitResult.hunkHotspots || 0,
      clusterCount: gitResult.clusters.length,
    },
    chat: {
      messagesScanned: chatResult.messagesScanned,
      revisionMessages: chatResult.revisionMessages,
      clusterCount: chatResult.clusters.length,
      readErrors,
    },
    summary: {
      totalProposals: proposals.length,
      agentRegressions: proposals.filter((p) => p.classification === 'agent_regression').length,
      humanCollaborationNeeded: proposals.filter((p) => p.classification === 'human_collaboration_needed').length,
      mixed: proposals.filter((p) => p.classification === 'mixed').length,
    },
    proposals,
  };
}

export function formatProposalMarkdown(report) {
  const lines = [
    '# Đề xuất đóng vòng lặp lỗi thật & cộng tác người dùng',
    '',
    `- **Repo:** \`${report.repoPath}\``,
    `- **Thời gian tạo:** \`${report.generatedAt}\``,
    `- **Ngưỡng:** git lặp >= ${report.thresholds.gitRepeat} commit (${report.thresholds.days} ngày), hunk >= ${report.thresholds.minHunkRepeat} · chat chỉnh sửa > ${report.thresholds.userRevisionsExclusive} lần`,
    `- **Tổng hợp:** ${report.summary.totalProposals} đề xuất (${report.summary.agentRegressions} \`agent_regression\`, ${report.summary.humanCollaborationNeeded} \`human_collaboration_needed\`, ${report.summary.mixed} \`mixed\`)`,
    '',
  ];

  if (report.proposals.length === 0) {
    lines.push('Không phát hiện lỗi lặp lại hoặc chuỗi chỉnh sửa vượt ngưỡng.');
    return lines.join('\n') + '\n';
  }

  for (let i = 0; i < report.proposals.length; i++) {
    const p = report.proposals[i];
    lines.push(`## ${i + 1}. [${p.classification}] \`${p.scopeKey}\` / \`${p.failureBucket}\` (${p.count} lần — ${p.source}${p.matchType ? `:${p.matchType}` : ''})`);
    lines.push('');
    lines.push('**Bằng chứng (đã khử secret):**');
    for (const ref of p.evidenceRefs.slice(0, 6)) {
      lines.push(`- ${ref}`);
    }
    if (p.humanCollaboration) {
      lines.push('');
      lines.push(`**Cần cộng tác từ người dùng (\`${p.humanCollaboration.primaryGapType}\`):**`);
      lines.push(`- Lý do: ${p.humanCollaboration.rationale}`);
      for (const q of p.humanCollaboration.questionsForUser) {
        lines.push(`- [ ] ${q}`);
      }
    }
    if (p.regressionDraft) {
      lines.push('');
      lines.push(`**Bản nháp ca hồi quy (\`${p.regressionDraft.suggestedCaseId}\` → catalog \`${p.regressionDraft.catalogId}\`):**`);
      lines.push(`- ${p.regressionDraft.reproductionHint}`);
      lines.push(`- ${p.regressionDraft.controlCaseHint}`);
      lines.push('');
      lines.push('```js');
      lines.push(p.regressionDraft.nodeTestStub);
      lines.push('```');
    }
    lines.push('');
  }
  return lines.join('\n');
}

function parseCliArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') { opts.json = true; continue; }
    if (a === '--summary') { opts.summary = true; continue; }
    if (a === '--session-history') { opts.includeSessionHistory = true; continue; }
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = argv[i + 1];
    if (next !== undefined && !next.startsWith('--')) {
      opts[key] = next;
      i++;
    } else {
      opts[key] = 'true';
    }
  }
  return opts;
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isCli) {
  const opts = parseCliArgs(process.argv.slice(2));
  const report = analyzeRegressionLoop({
    repoPath: opts.repo || '.',
    days: opts.days !== undefined ? Number(opts.days) : 30,
    gitRepeat: opts['git-repeat'] !== undefined ? Number(opts['git-repeat']) : 2,
    minHunkRepeat: opts['hunk-repeat'] !== undefined ? Number(opts['hunk-repeat']) : 3,
    userRevisions: opts['user-revisions'] !== undefined ? Number(opts['user-revisions']) : 2,
    chatFile: opts['chat-file'] || null,
    includeSessionHistory: Boolean(opts.includeSessionHistory),
    codexHome: opts['codex-home'] || null,
    exclude: opts.exclude || null,
    judgeCmd: opts['judge-cmd'] || null,
  });

  if (opts['write-draft']) {
    const outPath = path.resolve(opts['write-draft']);
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, formatProposalMarkdown(report));
  }

  if (opts.json) {
    console.log(JSON.stringify(report, null, 2));
  } else if (opts.summary) {
    const s = report.summary;
    console.log(
      `auto-regression: proposals=${s.totalProposals} (regression=${s.agentRegressions}, human_collab=${s.humanCollaborationNeeded}, mixed=${s.mixed}) git=${report.git.available ? `${report.git.repairCommits}/${report.git.commitsScanned} hunks=${report.git.hunkHotspots}` : report.git.reason}`
    );
  } else {
    process.stdout.write(formatProposalMarkdown(report));
  }
}
