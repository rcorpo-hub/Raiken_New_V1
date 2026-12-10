const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
const root = path.resolve(__dirname, '..');

function loader(react = React, overrides = {}) {
  const cache = new Map();
  function load(relative) {
    const file = path.resolve(root, relative);
    if (cache.has(file)) return cache.get(file);
    const module = {exports: {}};
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
    }}).outputText;
    new Function('module', 'exports', 'require', code)(module, module.exports, name => {
      if (name === 'server-only' || name.endsWith('.css')) return {};
      if (name === 'react') return react;
      if (Object.hasOwn(overrides, name)) return overrides[name];
      if (name.startsWith('@/') || name.startsWith('.')) {
        const base = name.startsWith('@/') ? path.join(root, 'src', name.slice(2)) : path.resolve(path.dirname(file), name);
        const target = ['.ts', '.tsx', '/index.ts'].map(ext => base + ext).find(fs.existsSync);
        if (target) return load(target);
      }
      return require(name);
    });
    cache.set(file, module.exports);
    return module.exports;
  }
  return load;
}

// Lightweight hook harness: handlers and effects run, with all network access mocked.
function hooks(initialValue = value => value) {
  const slots = [];
  let cursor = 0;
  let effects = [];
  return {
    react: {...React,
      useState(initial) {
        const index = cursor++;
        if (!(index in slots)) slots[index] = initialValue(typeof initial === 'function' ? initial() : initial);
        return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value; }];
      },
      useRef(initial) {
        const index = cursor++;
        if (!(index in slots)) slots[index] = {current: initial};
        return slots[index];
      },
      useCallback: callback => callback,
      useEffect: callback => effects.push(callback),
    },
    render(callback) { cursor = 0; effects = []; return callback(); },
    mount() { return effects.map(effect => effect()).filter(cleanup => typeof cleanup === 'function'); },
  };
}

function find(node, predicate) {
  for (const element of React.Children.toArray(node)) {
    if (!React.isValidElement(element)) continue;
    if (predicate(element)) return element;
    const child = find(element.props.children, predicate);
    if (child) return child;
  }
}

async function run() {
  const load = loader();
  const {conveyancingBackendConfigured} = load('src/lib/conveyancing/availability.ts');
  const valid = {SUPABASE_URL: 'https://example.invalid', SUPABASE_SECRET_KEY: 'synthetic', ENCRYPTION_MASTER_KEY: 'ab'.repeat(32)};
  assert.equal(conveyancingBackendConfigured({}), false);
  assert.equal(conveyancingBackendConfigured(valid), true);
  for (const key of Object.keys(valid)) assert.equal(conveyancingBackendConfigured({...valid, [key]: undefined}), false);
  assert.equal(conveyancingBackendConfigured({...valid, ENCRYPTION_MASTER_KEY: '0'.repeat(64)}), false);
  assert.equal(conveyancingBackendConfigured({NEXT_PUBLIC_SUPABASE_URL: valid.SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: 'synthetic', ENCRYPTION_MASTER_KEY: valid.ENCRYPTION_MASTER_KEY}), true);

  // Page sends a mode flag, never credentials, to the client component.
  for (const configured of [false, true]) {
    const pageLoad = loader(React, {'@/lib/conveyancing/availability': {conveyancingBackendConfigured: () => configured}});
    const page = pageLoad('src/app/(public)/nc/page.tsx').default();
    const wizard = find(page, element => element.type === pageLoad('src/conveyancing/components/ClientIntakeWizard.tsx').ClientIntakeWizard);
    assert.deepEqual(wizard.props, {preview: !configured});
  }

  const original = {fetch: global.fetch, window: global.window, document: global.document, setInterval: global.setInterval, setTimeout: global.setTimeout};
  const calls = [];
  let timers = 0;
  let response = {id: 'synthetic-session', revision: 0, formData: null, hasAnswers: false};
  global.fetch = async (url, options) => { calls.push({url, options}); return new Response(JSON.stringify(response), {status: 200}); };
  global.window = {scrollTo() {}, addEventListener() { throw new Error('Preview must not register sync listeners'); }, removeEventListener() {}};
  global.document = {querySelector: () => null};
  global.setInterval = () => { timers++; throw new Error('Preview must not start retry timers'); };
  global.setTimeout = () => { timers++; throw new Error('Preview must not schedule saves'); };
  try {
    const {ClientIntakeWizard} = load('src/conveyancing/components/ClientIntakeWizard.tsx');
    const html = renderToStaticMarkup(React.createElement(ClientIntakeWizard, {preview: true}));
    assert.ok(html.includes('Preview only') && !html.includes('Loading your form'));
    assert.ok(html.includes('Buying') || html.includes('buying'));
    assert.ok(renderToStaticMarkup(React.createElement(ClientIntakeWizard)).includes('Loading your form'));

    const h = hooks();
    const hookLoad = loader(h.react);
    const {useSessionSync} = hookLoad('src/conveyancing/components/form/useSecureSessionSync.ts');
    const sync = h.render(() => useSessionSync(true, true));
    const cleanups = h.mount();
    assert.equal(await sync.restore(), null);
    sync.queueSave({formData: {}, currentStep: 1, partyIndex: 0}, true);
    await sync.saveNow();
    await sync.startNewSession();
    cleanups.forEach(cleanup => cleanup());
    assert.equal(calls.length, 0);
    assert.equal(timers, 0);

    // A review visitor can choose a role and enter answers without creating a session.
    const wizardHooks = hooks();
    const wizardLoad = loader(wizardHooks.react);
    const Wizard = wizardLoad('src/conveyancing/components/ClientIntakeWizard.tsx').ClientIntakeWizard;
    const Setup = wizardLoad('src/conveyancing/components/SetupStep.tsx').SetupStep;
    const People = wizardLoad('src/conveyancing/components/form/PeopleStep.tsx').PeopleStep;
    let tree = wizardHooks.render(() => Wizard({preview: true}));
    wizardHooks.mount();
    find(tree, element => element.type === Setup).props.onContinue('Purchaser', 2, 'No');
    tree = wizardHooks.render(() => Wizard({preview: true}));
    wizardHooks.mount();
    const people = find(tree, element => element.type === People);
    assert.equal(people.props.formData.parties.length, 2);
    people.props.onUpdateParty(0, 'firstName', 'Synthetic');
    tree = wizardHooks.render(() => Wizard({preview: true}));
    assert.equal(find(tree, element => element.type === People).props.formData.parties[0].firstName, 'Synthetic');
    // Defence in depth: even invoking the confirmation handler directly cannot submit.
    const Modal = wizardLoad('src/conveyancing/components/PreSubmitModal.tsx').PreSubmitModal;
    await find(tree, element => element.type === Modal).props.onConfirm();
    const reviewHooks = hooks(value => value === 'start' ? 'review' : value);
    const reviewLoad = loader(reviewHooks.react);
    const ReviewWizard = reviewLoad('src/conveyancing/components/ClientIntakeWizard.tsx').ClientIntakeWizard;
    const reviewTree = reviewHooks.render(() => ReviewWizard({preview: true}));
    const submit = find(reviewTree, element => element.type === 'button' && element.props.className === 'rk-primary');
    assert.equal(submit.props.disabled, true, 'Preview final submission button is disabled');
    submit.props.onClick(); // Guard still applies if called outside the disabled button.
    assert.equal(calls.length, 0);
    assert.equal(timers, 0);

    // Configured deployments retain their real session creation, save and reset requests.
    const liveHooks = hooks();
    const liveSync = loader(liveHooks.react)('src/conveyancing/components/form/useSecureSessionSync.ts').useSessionSync;
    const live = liveHooks.render(() => liveSync(false));
    assert.equal(await live.restore(), null);
    assert.equal(live.getSessionId(), 'synthetic-session');
    global.setTimeout = original.setTimeout;
    live.queueSave({formData: {}, currentStep: 1, partyIndex: 0});
    response = {revision: 1, updatedAt: '2026-12-10T00:00:00Z'};
    await live.saveNow();
    await live.startNewSession();
    assert.deepEqual(calls.map(call => call.options.method), ['POST', 'PATCH', 'POST']);
    assert.ok(calls.every(call => call.url === '/api/conveyancing/session'));
    global.fetch = async () => new Response(JSON.stringify({error: 'Synthetic service failure'}), {status: 503});
    const failedHooks = hooks();
    const failedSync = loader(failedHooks.react)('src/conveyancing/components/form/useSecureSessionSync.ts').useSessionSync;
    const failed = failedHooks.render(() => failedSync(false));
    await assert.rejects(failed.restore(), /Synthetic service failure/, 'Configured backend failures must not silently enter preview');
  } finally {
    Object.assign(global, original);
  }
  console.log('PASS: missing-config preview opens, editable answers make no API calls or save timers, and configured session operations remain active. Synthetic tests only.');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
