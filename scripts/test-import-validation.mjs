import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('白山羊EX3.0-SOP 流程圖與作業看板工具.html', 'utf8');

function extractFunction(source, signature) {
  const start = source.indexOf(signature);
  assert.notEqual(start, -1, 'Missing function: ' + signature);
  const open = source.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error('Unclosed function: ' + signature);
}

const validatorSource = extractFunction(html, 'function validateAndNormalizeState(input)');
const sandbox = {
  IMPORT_LIMITS: {
    maxFileBytes: 2 * 1024 * 1024, maxSteps: 300, maxSidebarCards: 100,
    maxTasks: 500, maxChecksPerGroup: 200, maxTotalChecks: 5000,
    maxItemsPerCard: 100, maxTextLength: 2000, maxIdLength: 80
  },
  createDefaultState: () => ({
    settings: {
      title: 'Default title', subtitle: '', startLabel: 'Start', endLabel: 'End',
      loopEnabled: false, loopText: '', principle: '', fontSize: '16px', theme: 'warm'
    }
  })
};
vm.runInNewContext(validatorSource + '\nglobalThis.validateAndNormalizeState = validateAndNormalizeState;', sandbox);
const validate = sandbox.validateAndNormalizeState;

const validLegacy = () => ({
  settings: { title: '現場 SOP', theme: 'warm', fontSize: '19px' },
  steps: [{
    id: 'step-1', title: '首件確認', subtitle: '', color: 'blue', icon: 'clipboard',
    checks: [{ text: '確認尺寸', done: true }, { text: '確認外觀' }]
  }]
});

test('accepts valid legacy backups and supplies optional defaults', () => {
  const result = validate(validLegacy());
  assert.equal(result.ok, true);
  const normalized = JSON.parse(JSON.stringify(result.state));
  assert.equal(normalized.sidebarCards.length, 0);
  assert.equal(normalized.tasks.length, 0);
  assert.equal(normalized.steps[0].checks[1].done, false);
  assert.equal(normalized.settings.startLabel, 'Start');
});

test('rejects executable-looking or malformed IDs', () => {
  const input = validLegacy();
  input.steps[0].id = "step-1' onclick='alert(1)";
  assert.equal(validate(input).ok, false);
});

test('rejects duplicate IDs across collections', () => {
  const input = validLegacy();
  input.sidebarCards = [{ id: 'step-1', title: '卡片', color: 'amber', items: [] }];
  assert.equal(validate(input).ok, false);
});

test('rejects unsupported color, icon, theme, font size and task status', () => {
  for (const mutate of [
    x => { x.steps[0].color = 'url(javascript:alert(1))'; },
    x => { x.steps[0].icon = '<svg onload=alert(1)>'; },
    x => { x.settings.theme = 'unexpected'; },
    x => { x.settings.fontSize = '999px'; },
    x => { x.tasks = [{ id: 'task-1', code: 'A', owner: '', status: 'unknown', note: '', checks: [] }]; }
  ]) {
    const input = validLegacy();
    mutate(input);
    assert.equal(validate(input).ok, false);
  }
});

test('rejects malformed nested checks and non-boolean completion values', () => {
  const input = validLegacy();
  input.steps[0].checks[0].done = 'yes';
  assert.equal(validate(input).ok, false);
});

test('rejects duplicate IDs, oversized collections and overlong text', () => {
  const duplicate = validLegacy();
  duplicate.steps.push({ ...duplicate.steps[0] });
  assert.equal(validate(duplicate).ok, false);

  const tooMany = validLegacy();
  tooMany.steps = Array.from({ length: 301 }, (_, i) => ({
    id: 's' + i, title: '步驟', subtitle: '', color: 'blue', icon: 'clipboard', checks: []
  }));
  assert.equal(validate(tooMany).ok, false);

  const tooLong = validLegacy();
  tooLong.steps[0].title = 'x'.repeat(201);
  assert.equal(validate(tooLong).ok, false);
});

test('rejects malformed top-level structures', () => {
  assert.equal(validate({ settings: {}, steps: 'not-array' }).ok, false);
  assert.equal(validate({ settings: [], steps: [] }).ok, false);
});
