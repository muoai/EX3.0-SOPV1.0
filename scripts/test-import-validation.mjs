import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const html = readFileSync('白山羊EX3.0-SOP 流程圖與作業看板工具.html', 'utf8');
const RECOVERY_KEY = 'offline_eyecare_sop_builder_v1__recovery';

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
  'const RECOVERY_SNAPSHOT_VERSION = 2; const RECOVERY_SCHEMA_VERSION = 1;',
  extractFunction(html, 'function recoveryChecksum(value)'),
  extractFunction(html, 'function createRecoverySnapshot(value, timestamp = Date.now())'),
  extractFunction(html, 'function parseRecoverySnapshot(raw)'),
  extractFunction(html, 'function prepareJSONExport(value)'),
  extractFunction(html, 'function escapeHtml(str)'),
  extractFunction(html, 'function loadState()'),
  extractFunction(html, 'function saveState()'),
  extractFunction(html, 'function setFontSize(size, persist = true)'),
  extractFunction(html, 'function setTheme(theme, persist = true)'),
  `
    const STORAGE_KEY = 'offline_eyecare_sop_builder_v1';
    const RECOVERY_STORAGE_KEY = STORAGE_KEY + '__recovery';
    let state = createDefaultState();
    globalThis.readState = () => state;
    globalThis.replaceState = value => { state = value; };
  `
];

function createHarness(storageOverrides = {}) {
  const storage = {
    value: null,
    recovery: null,
    shouldThrow: false,
    throwOnRecovery: false,
    throwOnPrimary: false,
    getItem(key) { return key === RECOVERY_KEY ? this.recovery : this.value; },
    setItem(key, value) {
      if (this.shouldThrow || (key === RECOVERY_KEY && this.throwOnRecovery) || (key !== RECOVERY_KEY && this.throwOnPrimary)) {
        throw new Error('QuotaExceededError');
      }
      if (key === RECOVERY_KEY) this.recovery = value;
      else this.value = value;
    },
    ...storageOverrides
  };
  const document = {
    documentElement: { style: { setProperty() {} }, setAttribute() {} },
    querySelectorAll() { return []; }
  };
  const context = vm.createContext({ localStorage: storage, document });
  vm.runInContext(sourceParts.join('\n') + `
    globalThis.validate = validateAndNormalizeState;
    globalThis.escape = escapeHtml;
    globalThis.load = loadState;
    globalThis.save = saveState;
    globalThis.makeSnapshot = createRecoverySnapshot;
    globalThis.readSnapshot = parseRecoverySnapshot;
    globalThis.prepareExport = prepareJSONExport;
    globalThis.setFont = setFontSize;
    globalThis.setThemeValue = setTheme;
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

test('recovery snapshots validate payload integrity and reject tampering', () => {
  const { context } = createHarness();
  const snapshot = context.makeSnapshot(validLegacy(), 1700000000000);
  const parsed = context.readSnapshot(snapshot);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.savedAt, 1700000000000);
  assert.equal(parsed.state.steps[0].title, '首件確認');

  const tampered = JSON.parse(snapshot);
  tampered.payload = tampered.payload.replace('首件確認', '遭竄改資料');
  assert.equal(context.readSnapshot(JSON.stringify(tampered)).ok, false);
  assert.equal(context.readSnapshot('{broken').ok, false);
});

test('loadState restores a valid recovery snapshot when primary data is damaged', () => {
  const { context, storage } = createHarness();
  const original = validLegacy();
  storage.value = '{damaged-primary';
  storage.recovery = context.makeSnapshot(original, 1700000000000);

  const result = context.load();
  assert.equal(result.source, 'recovery');
  assert.equal(result.recovered, true);
  assert.equal(context.readState().steps[0].title, '首件確認');
  assert.equal(storage.value, '{damaged-primary');
});

test('saveState snapshots the last valid primary state before replacing it', () => {
  const { context, storage } = createHarness();
  storage.value = JSON.stringify(validLegacy());

  assert.equal(context.save(), true);
  const recovered = context.readSnapshot(storage.recovery);
  assert.equal(recovered.ok, true);
  assert.equal(recovered.state.steps[0].title, '首件確認');
  assert.equal(JSON.parse(storage.value).steps[0].title, '工單與料號核對');
});

test('loadState prefers a valid primary record over an older recovery snapshot', () => {
  const { context, storage } = createHarness();
  const current = validLegacy();
  current.steps[0].title = '目前主要資料';
  storage.value = JSON.stringify(current);
  storage.recovery = context.makeSnapshot(validLegacy(), 1700000000000);

  const result = context.load();
  assert.equal(result.source, 'primary');
  assert.equal(context.readState().steps[0].title, '目前主要資料');
});

test('startup settings initialization does not overwrite damaged primary data after recovery', () => {
  const { context, storage } = createHarness();
  storage.value = '{damaged-primary';
  storage.recovery = context.makeSnapshot(validLegacy(), 1700000000000);

  const loaded = context.load();
  assert.equal(loaded.source, 'recovery');
  context.setFont(context.readState().settings.fontSize, false);
  context.setThemeValue(context.readState().settings.theme, false);

  assert.equal(storage.value, '{damaged-primary');
  assert.equal(context.readState().steps[0].title, '首件確認');
});

test('loadState keeps defaults when both primary and recovery data are invalid', () => {
  const { context, storage } = createHarness();
  storage.value = '{bad-primary';
  storage.recovery = '{bad-recovery';

  const result = context.load();
  assert.equal(result.source, 'default');
  assert.equal(result.invalidPrimary, true);
  assert.equal(context.readState().steps[0].id, 'step-1');
  assert.equal(storage.value, '{bad-primary');
  assert.equal(storage.recovery, '{bad-recovery');
});

test('saveState keeps the existing primary record when the main write fails', () => {
  const { context, storage } = createHarness();
  const previous = JSON.stringify(validLegacy());
  storage.value = previous;
  storage.throwOnPrimary = true;

  assert.equal(context.save(), false);
  assert.equal(storage.value, previous);
  assert.equal(context.readSnapshot(storage.recovery).ok, true);
});

test('saveState does not replace primary data when recovery snapshot write fails', () => {
  const { context, storage } = createHarness();
  const previous = JSON.stringify(validLegacy());
  storage.value = previous;
  storage.throwOnRecovery = true;

  assert.equal(context.save(), false);
  assert.equal(storage.value, previous);
});

test('saveState returns true on success and false on storage quota errors', () => {
  const { context, storage } = createHarness();
  assert.equal(context.save(), true);
  assert.equal(JSON.parse(storage.value).steps.length, context.readState().steps.length);

  storage.shouldThrow = true;
  assert.equal(context.save(), false);
});


test('JSON export validates and normalizes the complete state before serialization', () => {
  const { context } = createHarness();
  const valid = context.prepareExport(validLegacy());
  assert.equal(valid.ok, true);
  const parsed = JSON.parse(valid.json);
  assert.equal(parsed.steps[0].title, '首件確認');
  assert.equal(Array.isArray(parsed.sidebarCards), true);
  assert.equal(Array.isArray(parsed.tasks), true);

  const invalid = validLegacy();
  invalid.steps[0].id = '<bad-id>';
  const rejected = context.prepareExport(invalid);
  assert.equal(rejected.ok, false);
  assert.equal(rejected.json, undefined);
});

test('recovery snapshots use version 2 and validate their schema version', () => {
  const { context } = createHarness();
  const raw = context.makeSnapshot(validLegacy(), 1700000000000);
  const envelope = JSON.parse(raw);
  assert.equal(envelope.version, 2);
  assert.equal(envelope.schemaVersion, 1);
  assert.equal(context.readSnapshot(raw).ok, true);

  envelope.schemaVersion = 99;
  assert.equal(context.readSnapshot(JSON.stringify(envelope)).ok, false);
});

test('legacy version 1 recovery snapshots remain readable and migrate on recovery', () => {
  const { context, storage } = createHarness();
  const payload = JSON.stringify(validLegacy());
  const legacy = JSON.stringify({
    version: 1,
    savedAt: 1700000000000,
    payload,
    checksum: ''
  });
  const legacyEnvelope = JSON.parse(legacy);
  legacyEnvelope.checksum = vm.runInContext(
    'recoveryChecksum(' + JSON.stringify(payload) + ')',
    context
  );
  storage.value = '{damaged-primary';
  storage.recovery = JSON.stringify(legacyEnvelope);

  const parsed = context.readSnapshot(storage.recovery);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.version, 1);
  assert.equal(parsed.migrated, true);

  const loaded = context.load();
  assert.equal(loaded.source, 'recovery');
  assert.equal(loaded.migrated, true);
  const upgraded = JSON.parse(storage.recovery);
  assert.equal(upgraded.version, 2);
  assert.equal(upgraded.schemaVersion, 1);
  assert.equal(context.readSnapshot(storage.recovery).ok, true);
  assert.equal(storage.value, '{damaged-primary');
});

test('failed legacy snapshot migration keeps the readable legacy recovery intact', () => {
  const { context, storage } = createHarness();
  const payload = JSON.stringify(validLegacy());
  const checksum = vm.runInContext(
    'recoveryChecksum(' + JSON.stringify(payload) + ')',
    context
  );
  const legacyRaw = JSON.stringify({ version: 1, savedAt: 1700000000000, payload, checksum });
  storage.value = '{damaged-primary';
  storage.recovery = legacyRaw;
  storage.throwOnRecovery = true;

  const loaded = context.load();
  assert.equal(loaded.source, 'recovery');
  assert.equal(loaded.migrated, false);
  assert.equal(storage.recovery, legacyRaw);
  assert.equal(context.readState().steps[0].title, '首件確認');
});
