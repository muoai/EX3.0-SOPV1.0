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

const limitsSource = html.match(/const IMPORT_LIMITS = \{[\s\S]*?\n    \};/)?.[0];
assert.ok(limitsSource, 'IMPORT_LIMITS declaration must exist');

const sourceParts = [
  limitsSource,
  extractFunction(html, 'function createDefaultState()'),
  extractFunction(html, 'function validateAndNormalizeState(input)'),
  extractFunction(html, 'function parseAndValidateImport(rawText, fileSize)'),
  extractFunction(html, 'function escapeHtml(str)'),
  extractFunction(html, 'function loadState()'),
  extractFunction(html, 'function saveState()'),
  `
    const STORAGE_KEY = 'offline_eyecare_sop_builder_v1';
    let state = createDefaultState();
    globalThis.readState = () => state;
    globalThis.replaceState = value => { state = value; };
  `
];

function createHarness(storageOverrides = {}) {
  const storage = {
    value: null,
    shouldThrow: false,
    getItem() { return this.value; },
    setItem(key, value) {
      if (this.shouldThrow) throw new Error('QuotaExceededError');
      this.value = value;
    },
    ...storageOverrides
  };
  const context = vm.createContext({ localStorage: storage });
  vm.runInContext(sourceParts.join('\n') + `
    globalThis.validate = validateAndNormalizeState;
    globalThis.escape = escapeHtml;
    globalThis.load = loadState;
    globalThis.save = saveState;
  `, context);
  return { context, storage };
}

const validLegacy = () => ({
  settings: { title: '現場 SOP', theme: 'warm', fontSize: '19px' },
  steps: [{
    id: 'step-1', title: '首件確認', subtitle: '', color: 'blue', icon: 'clipboard',
    checks: [{ text: '確認尺寸', done: true }, { text: '確認外觀' }]
  }]
});

test('the product default data passes its own import validator', () => {
  const { context } = createHarness();
  const defaults = vm.runInContext('createDefaultState()', context);
  const result = context.validate(defaults);
  assert.equal(result.ok, true, result.error);
  assert.equal(result.state.steps.length, defaults.steps.length);
  assert.equal(result.state.sidebarCards.length, defaults.sidebarCards.length);
  assert.equal(result.state.tasks.length, defaults.tasks.length);
});

test('accepts valid legacy backups and supplies optional defaults', () => {
  const { context } = createHarness();
  const result = context.validate(validLegacy());
  assert.equal(result.ok, true);
  assert.equal(result.state.sidebarCards.length, 0);
  assert.equal(result.state.tasks.length, 0);
  assert.equal(result.state.steps[0].checks[1].done, false);
  assert.equal(result.state.settings.startLabel, '開始作業：接收工單與備料');
});

test('rejects executable-looking or malformed IDs', () => {
  const { context } = createHarness();
  const input = validLegacy();
  input.steps[0].id = "step-1' onclick='alert(1)";
  assert.equal(context.validate(input).ok, false);
});

test('rejects duplicate IDs across collections', () => {
  const { context } = createHarness();
  const input = validLegacy();
  input.sidebarCards = [{ id: 'step-1', title: '卡片', color: 'amber', items: [] }];
  assert.equal(context.validate(input).ok, false);
});

test('rejects unsupported color, icon, theme, font size and task status', () => {
  const { context } = createHarness();
  for (const mutate of [
    x => { x.steps[0].color = 'url(javascript:alert(1))'; },
    x => { x.steps[0].icon = '<svg onload=alert(1)>'; },
    x => { x.settings.theme = 'unexpected'; },
    x => { x.settings.fontSize = '999px'; },
    x => { x.tasks = [{ id: 'task-1', code: 'A', owner: '', status: 'unknown', note: '', checks: [] }]; }
  ]) {
    const input = validLegacy();
    mutate(input);
    assert.equal(context.validate(input).ok, false);
  }
});

test('rejects malformed task, card and nested checklist fields', () => {
  const { context } = createHarness();
  const badTask = validLegacy();
  badTask.tasks = [{ id: 'task-1', code: 'WO-1', owner: '', status: '待處理', note: '', checks: 'bad' }];
  assert.equal(context.validate(badTask).ok, false);

  const badCard = validLegacy();
  badCard.sidebarCards = [{ id: 'card-1', title: '注意事項', color: 'blue', items: [null] }];
  assert.equal(context.validate(badCard).ok, false);

  const badCheck = validLegacy();
  badCheck.steps[0].checks[0].done = 'yes';
  assert.equal(context.validate(badCheck).ok, false);
});

test('rejects duplicate IDs, oversized collections and overlong text', () => {
  const { context } = createHarness();
  const duplicate = validLegacy();
  duplicate.steps.push({ ...duplicate.steps[0] });
  assert.equal(context.validate(duplicate).ok, false);

  const tooMany = validLegacy();
  tooMany.steps = Array.from({ length: 301 }, (_, i) => ({
    id: 's' + i, title: '步驟', subtitle: '', color: 'blue', icon: 'clipboard', checks: []
  }));
  assert.equal(context.validate(tooMany).ok, false);

  const tooLong = validLegacy();
  tooLong.steps[0].title = 'x'.repeat(201);
  assert.equal(context.validate(tooLong).ok, false);
});

test('rejects malformed top-level structures and invalid settings types', () => {
  const { context } = createHarness();
  assert.equal(context.validate({ settings: {}, steps: 'not-array' }).ok, false);
  assert.equal(context.validate({ settings: [], steps: [] }).ok, false);
  const invalidLoop = validLegacy();
  invalidLoop.settings.loopEnabled = 'true';
  assert.equal(context.validate(invalidLoop).ok, false);
});

test('JSON import parser rejects oversized files and invalid byte sizes', () => {
  const { context } = createHarness();
  const validText = JSON.stringify(validLegacy());
  assert.equal(context.parseAndValidateImport(validText, 2 * 1024 * 1024 + 1).ok, false);
  assert.equal(context.parseAndValidateImport(validText, -1).ok, false);
  assert.equal(context.parseAndValidateImport(validText, Number.NaN).ok, false);
  assert.equal(context.parseAndValidateImport(validText, validText.length).ok, true);
});

test('JSON import parser rejects malformed JSON and invalid state without throwing', () => {
  const { context } = createHarness();
  assert.equal(context.parseAndValidateImport('{truncated', 10).ok, false);
  assert.equal(context.parseAndValidateImport('null', 4).ok, false);
  assert.equal(context.parseAndValidateImport(JSON.stringify(validLegacy()), 10000).ok, true);
});

test('HTML escaping keeps imported text inert', () => {
  const { context } = createHarness();
  assert.equal(
    context.escape('<img src=x onerror="alert(1)"> & \'test\''),
    '&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;test&#39;'
  );
});

test('loadState accepts valid saved data and normalizes old optional fields', () => {
  const { context, storage } = createHarness();
  storage.value = JSON.stringify(validLegacy());
  context.load();
  const loaded = context.readState();
  assert.equal(loaded.steps[0].title, '首件確認');
  assert.deepEqual(Array.from(loaded.tasks), []);
  assert.deepEqual(Array.from(loaded.sidebarCards), []);
});

test('loadState preserves defaults and does not overwrite corrupted stored data', () => {
  const { context, storage } = createHarness();
  storage.value = '{truncated-json';
  context.load();
  assert.equal(context.readState().steps.length > 0, true);
  assert.equal(storage.value, '{truncated-json');

  storage.value = JSON.stringify({ settings: {}, steps: [{ id: 'bad id' }] });
  context.load();
  assert.equal(context.readState().steps[0].id, 'step-1');
  assert.equal(storage.value, JSON.stringify({ settings: {}, steps: [{ id: 'bad id' }] }));
});

test('saveState returns true on success and false on storage quota errors', () => {
  const { context, storage } = createHarness();
  assert.equal(context.save(), true);
  assert.equal(JSON.parse(storage.value).steps.length, context.readState().steps.length);

  storage.shouldThrow = true;
  assert.equal(context.save(), false);
});
