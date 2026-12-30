import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const htmlPath = '白山羊EX3.0-SOP 流程圖與作業看板工具.html';
const html = readFileSync(htmlPath, 'utf8');
const errors = [];

if (!/^<!doctype html>/i.test(html.trimStart())) errors.push('HTML doctype is missing.');
if (!/<html[^>]+lang=["']zh-Hant["']/i.test(html)) errors.push('Traditional Chinese document language is missing.');
if (!/<title>[^<]+<\/title>/i.test(html)) errors.push('Document title is missing.');

const requiredIds = [
  'view-flow', 'view-kanban', 'flow-column', 'sidebar-column',
  'kanban-grid', 'focus-modal', 'global-modal', 'step-modal',
  'side-modal', 'task-modal', 'confirm-modal', 'toast'
];
for (const id of requiredIds) {
  if (!html.includes('id="' + id + '"') && !html.includes("id='" + id + "'")) {
    errors.push('Required UI element is missing: #' + id);
  }
}

if (!html.includes("const STORAGE_KEY = 'offline_eyecare_sop_builder_v1'")) {
  errors.push('Expected V1.0 storage key was not found.');
}

const persistenceRequirements = [
  "const RECOVERY_STORAGE_KEY = STORAGE_KEY + '__recovery'",
  'function recoveryChecksum(value)',
  'function createRecoverySnapshot(value, timestamp = Date.now())',
  'function parseRecoverySnapshot(raw)',
  'const RECOVERY_SNAPSHOT_VERSION = 2',
  'const RECOVERY_SCHEMA_VERSION = 1',
  'function prepareJSONExport(value)',
  'function loadState()',
  'function saveState()'
];
for (const requirement of persistenceRequirements) {
  if (!html.includes(requirement)) errors.push('Data recovery requirement is missing: ' + requirement);
}
if (!html.includes('const prepared = prepareJSONExport(state)') ||
    !html.includes("showToast('匯出失敗：資料完整性檢查未通過，請先修復資料')")) {
  errors.push('JSON export must validate state before creating a backup.');
}
if (!html.includes("setFontSize(state.settings.fontSize || '16px', false)") ||
    !html.includes("setTheme(state.settings.theme || 'warm', false)")) {
  errors.push('Startup settings initialization must not write to localStorage.');
}

const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
if (scripts.length !== 1) errors.push('Expected exactly one inline JavaScript block; found ' + scripts.length + '.');
for (let i = 0; i < scripts.length; i++) {
  try {
    new vm.Script(scripts[i][1], { filename: htmlPath + ':inline-script-' + (i + 1) });
  } catch (error) {
    errors.push('Inline JavaScript syntax error: ' + error.message);
  }
}

if (errors.length) {
  console.error(errors.map((error) => '- ' + error).join('\n'));
  process.exit(1);
}
console.log('HTML baseline checks passed.');
console.log('Checked: document metadata, required UI anchors, storage key, and inline JavaScript syntax.');
