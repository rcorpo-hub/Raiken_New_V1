const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ts = require('typescript');
const React = require('react');
const {renderToStaticMarkup} = require('react-dom/server');
const root = path.resolve(__dirname, '..');
const cache = new Map();
let abnExistingClient = false;
function load(relative) {
  const file = path.join(root, relative);
  if (cache.has(file)) return cache.get(file);
  const module = {exports: {}};
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX,
    esModuleInterop: true
  }}).outputText;
  new Function('module', 'exports', 'require', code)(module, module.exports, name => {
    if (name === 'react') return {...React, useState(initial) {
      const [value, setter] = React.useState(initial);
      return [abnExistingClient && value?.Are_you_existing_client === 'NO' ? {...value, Are_you_existing_client: 'YES'} : value, setter];
    }};
    if (name.endsWith('.css')) return {};
    if (name.endsWith('/SteppedForm')) return {__esModule: true, default: CaptureForm};
    if (name.startsWith('@/') || name.startsWith('.')) {
      const base = name.startsWith('@/') ? path.join(root, 'src', name.slice(2)) : path.resolve(path.dirname(file), name);
      const target = ['.ts', '.tsx', '/index.ts'].map(ext => base + ext).find(fs.existsSync);
      if (target) return load(path.relative(root, target));
    }
    return require(name);
  });
  cache.set(file, module.exports);
  return module.exports;
}
const {buildFormSteps} = load('src/lib/workspace/form-steps.tsx');
const h = React.createElement;
const controls = html => (html.match(/<(?:input|select|textarea)\b[^>]*>/g) || []).sort();
let captures = 0;
function CaptureForm({children, firstStepSize}) {
  const result = buildFormSteps(children, firstStepSize);
  const original = renderToStaticMarkup(h('div', null, children));
  const stepped = renderToStaticMarkup(h('div', null,
    React.Children.toArray(result.messages), result.steps.flatMap((step, stepIndex) => step.questions.map((question, questionIndex) =>
      h('div', {key:`${stepIndex}-${questionIndex}`}, React.Children.toArray(question.before), question.content, React.Children.toArray(question.after)))), React.Children.toArray(result.actions)));
  assert.deepEqual(controls(stepped), controls(original), 'No field, validation attribute or default value may be lost');
  assert.equal(result.actions.length, 1, 'Exactly one final submission action');
  assert.ok(result.steps.length > 1);
  assert.ok(result.steps.every((step, index) => step.questions.length <= (step.questions[0].stepSize ?? (index === 0 ? firstStepSize ?? 4 : 4))));
  if (original.includes('name="Are_you_existing_client"')) {
    const stepHtml = index => renderToStaticMarkup(h('div', null, result.steps[index].questions.map(question => question.content)));
    for (const name of ['first_name', 'Middle_Name', 'last_name']) {
      assert.ok(stepHtml(0).includes(`name="${name}"`), `ABN: ${name} stays on the first step`);
    }
    assert.ok(!stepHtml(1).includes('name="last_name"'), 'ABN: last name is not repeated on the contact step');
    for (const name of ['Contact_No', 'email']) assert.ok(stepHtml(1).includes(`name="${name}"`), 'ABN: contact details stay together');
    const existing = original.includes('name="field_Afgci"');
    const birthKey = existing ? 'field_Afgci' : 'field_nIUHS';
    assert.ok(stepHtml(0).includes(`name="${birthKey}"`), 'ABN: birth date stays on the first page');
    assert.equal(controls(original).filter(control => control.includes(`name="${birthKey}"`)).length, 1, 'ABN: birth date appears once');
    const names = index => controls(stepHtml(index)).map(control => control.match(/name="([^"]+)"/)?.[1]).sort();
    assert.deepEqual(names(2), (existing
      ? ['field_GuDfP', 'field_OlxFP', 'field_uIugc', 'field_wKOAC', 'field_awnQn']
      : ['field_EyzGY', 'field_ZgAeb', 'field_hDLfK', 'field_ILniz', 'field_LhAeY']).sort(), 'ABN: address and state share one screen');
    assert.equal(result.steps[2].title, 'Residential Address');
    if (!existing) {
      const bankingIndex = result.steps.findIndex(step => step.title === 'Banking Details');
      assert.deepEqual(names(bankingIndex), ['Account_No', 'BSB', 'bank_name'], 'ABN: banking screen contains only banking fields');
    } else {
      assert.ok(!original.includes('name="Account_No"'), 'ABN: existing clients are not asked for new-client banking details');
    }
    const middle = controls(original).find(control => control.includes('name="Middle_Name"'));
    assert.ok(!middle.includes('required'), 'ABN: middle name is optional in the rendered form');
    for (const name of ['first_name', 'last_name']) {
      assert.ok(controls(original).find(control => control.includes(`name="${name}"`)).includes('required'), `ABN: ${name} stays required`);
    }
  }
  captures++;
  return h('div');
}
for (const entry of fs.readdirSync(path.join(root, 'src/app/(public)'), {withFileTypes: true})) {
  if (!entry.isDirectory()) continue;
  const relative = `src/app/(public)/${entry.name}/LegacyForm.tsx`;
  if (fs.existsSync(path.join(root, relative))) renderToStaticMarkup(h(load(relative).default));
}
assert.equal(captures, 9, 'Cover every standard public form');
abnExistingClient = true;
renderToStaticMarkup(h(load('src/app/(public)/new-individual-abn-application/LegacyForm.tsx').default));
abnExistingClient = false;
assert.equal(captures, 10, 'Cover the existing-client ABN path too');
renderToStaticMarkup(h(load('src/components/public/ManagedForm.tsx').default, {
  slug: 'synthetic-only', versionId: '00000000-0000-4000-8000-000000000000',
  definition: {engine: 'managed', title: 'Synthetic form', description: '', fields: [
    {key:'note', label:'Note', type:'textarea', required:true},
    {key:'choice', label:'Choice', type:'select', required:true, options:[{value:'a',label:'Option A'}]},
    {key:'consent', label:'Consent', type:'checkbox', required:true}
  ]}
}));
assert.equal(captures, 11, 'Owner-created forms use the same flow');
const radio = buildFormSteps(h(React.Fragment, null,
  h('div', null, h('label', null, 'Meeting format'), ['phone','office','online'].map(value =>
    h('label', {key:value}, h('input', {type:'radio',name:'format',value}), value))),
  h('button', {type:'submit'}, 'Send')));
assert.equal(radio.steps[0].questions.length, 1, 'Radio choices remain one question');
const singleSection = buildFormSteps(h('fieldset', null, h('legend', null, 'Additional information'), h('label', null, 'Note', h('textarea'))));
assert.equal(singleSection.steps[0].title, 'Additional information', 'A one-question managed section keeps its own heading');

const {createInitialFormData, createParty} = load('src/conveyancing/components/form/formState.ts');
const {screensFor} = load('src/conveyancing/components/form/screens.ts');
const validation = load('src/conveyancing/utils/validation.ts');
for (const role of ['Purchaser','Vendor']) {
  const data = createInitialFormData(); data.role = role;
  data.parties = [createParty('p1'), createParty('p2'), createParty('p3')]; data.partyCount = 3;
  for (const party of data.parties) {
    const screens = screensFor('people', data, data.parties.indexOf(party));
    const keys = [...Object.keys(validation.validatePartyDetails(party)),
      ...Object.keys(validation.validatePartyAddress(party)).map(key => `addr-${key}`)];
    for (const key of keys) assert.equal(screens.filter(screen => screen.owns(`${party.id}-${key}`)).length, 1, `${role}: exactly one screen owns ${key}`);
  }
  for (const key of Object.keys(validation.validateProperty(data))) {
    assert.equal(screensFor('property', data).filter(screen => screen.owns(key.replace('.', '-'))).length, 1, `${role}: property validation ${key}`);
  }
  for (const patch of [
    {}, {reliefEligible:'No'}, {reliefEligible:'Yes',firstHomeBuyer:'Yes',propertyType:'Brand New Home'},
    {reliefEligible:'Yes',firstHomeBuyer:'Yes',propertyType:'Brand New Home',contractSignedOnOrAfter6Jul2024:'Yes'},
    {reliefEligible:'Yes',firstHomeBuyer:'Yes',propertyType:'Vacant Land',contractSignedOnOrAfter6Jul2024:'No',contractSignedBetween15Jun2023And5Jul2024:'Yes',underPriceThreshold:'Yes'}
  ]) {
    const stampDuty = {...createInitialFormData().stampDuty,...patch};
    const pages = screensFor('stampDuty', {...data,stampDuty});
    for (const key of Object.keys(validation.validateStampDuty(stampDuty))) {
      assert.equal(pages.filter(page => page.owns(key.replace('.', '-'))).length, 1, `Conditional stamp duty validation: ${key}`);
    }
  }
  const pages = data.parties.flatMap((_, index) => screensFor('people', data, index));
  assert.equal(pages.length, 12, 'All three people get all four screens');
}
console.log('PASS: all nine legacy forms and owner-created forms preserve every original control and constraint; radio groups stay together; all purchaser/vendor validation errors belong to exactly one screen; every person receives four screens. No network calls or submissions.');
