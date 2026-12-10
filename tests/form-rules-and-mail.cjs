const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const cache = new Map();

function load(relative) {
  const file = path.join(root, relative);
  if (cache.has(file)) return cache.get(file);
  if (file.endsWith('.mjs')) return require(file);
  if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const module = {exports: {}};
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  new Function('module', 'exports', 'require', code)(module, module.exports, name => {
    if (name === 'server-only') return {};
    if (name.startsWith('@/') || name.startsWith('.')) {
      const base = name.startsWith('@/')
        ? path.join(root, 'src', name.slice(2))
        : path.resolve(path.dirname(file), name);
      const target = ['.ts', '.tsx', '.json', '/index.ts'].map(ext => base + ext).find(fs.existsSync)
        || (fs.existsSync(base) && fs.statSync(base).isFile() ? base : null);
      if (target) return load(path.relative(root, target));
    }
    return require(name);
  });
  cache.set(file, module.exports);
  return module.exports;
}

// 1. Field rules & conditional visibility
const rules = load('src/lib/workspace/field-rules.ts');
assert.equal(rules.isValidEmail('client@example.com'), true);
assert.equal(rules.isValidEmail('bad-email'), false);
assert.equal(rules.isValidPhone('+61 448 760 417'), true);
assert.equal(rules.isValidPhone('123'), false);
assert.equal(rules.isValidCalendarDate('2026-02-28'), true);
assert.equal(rules.isValidCalendarDate('2026-02-30'), false);

// Fixed may_be_empty -> optionalWhen semantics
const condSpec = {
  key: 'abn_reason',
  label: 'Reason',
  type: 'text',
  required: true,
  optionalWhen: {trigger: 'one', rules: [{field: 'existing', logic: 'equal', value: 'Yes'}]},
};
assert.equal(rules.isFieldRequired(condSpec, {existing: 'No'}), true);
assert.equal(rules.isFieldRequired(condSpec, {existing: 'Yes'}), false);

// Tag interpolation on second branch (fieldAnd/valueAnd)
assert.equal(
  rules.evaluateRule(
    {field: 'a', logic: 'equal', value: '1', fieldAnd: 'b', logicAnd: 'equal', valueAnd: '{a}', andMethod: 'and'},
    {a: '1', b: '1'},
  ),
  true,
);

// Hidden-value cleanup
const specs = [
  {key: 'has_company', label: 'Has Company', type: 'text'},
  {
    key: 'company_name',
    label: 'Company Name',
    type: 'text',
    visibility: {action: 'show', trigger: 'all', rules: [{field: 'has_company', logic: 'equal', value: 'Yes'}]},
  },
];
assert.deepEqual(rules.clearHiddenValues(specs, {has_company: 'No', company_name: 'Acme Pty Ltd'}), {
  has_company: 'No',
  company_name: '',
});

// Digit masks, ranges, cross-field lessThan
assert.ok(rules.validateFieldValue({key: 'pc', label: 'Postcode', type: 'text', digitMask: '9999'}, '500'));
assert.equal(rules.validateFieldValue({key: 'pc', label: 'Postcode', type: 'text', digitMask: '9999'}, '5083'), null);
assert.equal(rules.validateFieldValue({key: 'bsb', label: 'BSB', type: 'text', digitMask: '999999'}, '062-000'), null);
assert.equal(rules.validateFieldValue({key: 'abn', label: 'ABN', type: 'text', digitMask: '99999999999'}, '51 824 753 556'), null);
assert.ok(rules.validateFieldValue({key: 'tfn', label: 'TFN', type: 'text', digitRange: {min: 8, max: 9}}, '1234567'));
assert.equal(rules.validateFieldValue({key: 'tfn', label: 'TFN', type: 'text', digitRange: {min: 8, max: 9}}, '123456789'), null);
assert.ok(rules.validateFieldValue({key: 'rented', label: 'Rented', type: 'number', lessThanField: 'available'}, '55', {available: '52'}));
assert.equal(rules.validateFieldValue({key: 'rented', label: 'Rented', type: 'number', lessThanField: 'available'}, '40', {available: '52'}), null);

// 2. Legacy validation contracts & rental math
const {validateLegacy} = load('src/lib/workspace/legacy-validation.ts');
const badRental = validateLegacy('rental-property-summary', {
  first_name: 'Alex',
  last_name: 'Smith',
  email: 'bad',
  phonenumber: '12',
  Property_Address: '10 Main St',
  Number_of_Weeks_Property_Was_rented: '60',
  Ownership_: '120',
  signature: '',
});
assert.ok(badRental.errors.email);
assert.ok(badRental.errors.phonenumber);
assert.ok(badRental.errors.Number_of_Weeks_Property_Was_rented);
assert.ok(badRental.errors.Ownership_);
assert.ok(badRental.errors.signature);

const okRental = validateLegacy('rental-property-summary', {
  first_name: 'Alex',
  last_name: 'Smith',
  email: 'alex@example.com',
  phonenumber: '0412 345 678',
  Property_Address: '10 Main St',
  Postcode: '5083',
  Number_of_Weeks_Property_Was_rented: '52',
  Ownership_: '50',
  Gross_Rent: '25000.50',
  Council_rates: '1200.25',
  signature: 'typed:Alex Smith',
});
assert.deepEqual(okRental.errors, {});
assert.equal(okRental.answers.Total_Income, '25000.50');
assert.equal(okRental.answers.Total_Expenses, '1200.25');
assert.equal(okRental.answers.Net_Rental_Income, '23800.25');

// 2b. Rebuilt legacy forms conditional & stale-schema safety
const abnAnswers = {
  Select_Branch_Office: 'r@rcorpo.com',
  Are_you_existing_client: 'YES',
  first_name: 'Sam',
  Middle_Name: 'J',
  last_name: 'Patel',
  Contact_No: '0412 345 678',
  email: 'sam@example.com',
  field_GuDfP: '10 King St',
  field_Afgci: '1990-05-12',
  abn_start_date: '2026-12-01',
  Authorizes: true,
  signature: 'typed:Sam Patel',
};
const abnYes = validateLegacy('new-individual-abn-application', abnAnswers);
assert.deepEqual(abnYes.errors, {});
for (const middle of ['', undefined, '   ']) {
  const answers = {...abnAnswers, Middle_Name: middle};
  if (middle === undefined) delete answers.Middle_Name;
  const result = validateLegacy('new-individual-abn-application', answers, [
    {key: 'Middle_Name', label: 'Middle Name', type: 'text', required: true},
  ]);
  assert.deepEqual(result.errors, {}, 'ABN accepts an empty middle name even with stale required metadata');
}
for (const key of ['first_name', 'last_name']) {
  assert.ok(validateLegacy('new-individual-abn-application', {...abnAnswers, [key]: ''}).errors[key], `ABN: ${key} remains required`);
}
assert.ok(validateLegacy('new-individual-abn-application', {...abnAnswers, Middle_Name: 'x'.repeat(121)}).errors.Middle_Name);

// Even if stale DB schema still had Contact_Person as tel, rebuilt rule accepts names.
const compClient = validateLegacy('new-company-client-form', {
  Select_Branch_Office: 'r@rcorpo.com',
  Company_Name: 'Acme Pty Ltd',
  ABN: '51 824 753 556',
  ACN: '004 085 616',
  Address_Line_1: '100 Main Rd',
  Contact_Person: 'Jane Doe',
  Contact_No: '08 7076 9899',
  Email_Address: 'jane@acme.com.au',
  Services_Required: ['Company Tax Return'],
  previous_accountant: 'NO',
  fee_payment: 'Upfront',
  terms_accepted: true,
  Authorizes_Ms_Raikan_Corporation_Pty_Ltd: true,
  field_UmEox: true,
  signature: 'typed:Jane Doe',
  Name: 'Jane Doe',
}, [{key: 'Contact_Person', label: 'Contact Person', type: 'tel', required: false, options: []}]);
assert.deepEqual(compClient.errors, {});

const catalog = load('src/lib/workspace/form-catalog.json');
for (const entry of catalog) {
  for (const fld of entry.fields) {
    assert.notEqual(fld.label.toLowerCase(), 'icon', `${entry.slug}:${fld.key}`);
    assert.notEqual(fld.label.toLowerCase(), 'autosuggest_items', `${entry.slug}:${fld.key}`);
  }
}

// 3. Upload magic-byte & 10 MB checks
const uploads = load('src/lib/workspace/uploads.ts');
assert.equal(uploads.MAX_UPLOAD_BYTES, 10 * 1024 * 1024);
assert.equal(uploads.verifyBufferSignature(Buffer.from('%PDF-1.7\n'), 'pdf').valid, true);
assert.equal(uploads.verifyBufferSignature(Buffer.from('not-a-pdf'), 'pdf').valid, false);
assert.equal(uploads.verifyBufferSignature(Buffer.from([0x50, 0x4b, 0x03, 0x04, ...Buffer.from('vbaProject.bin')]), 'docx').valid, false);
assert.equal(uploads.verifyBufferSignature(Buffer.alloc(0), 'pdf').valid, false);

// 4. Mail recipient routing & PDF-style HTML output
const mail = load('src/lib/workspace/mail.ts');
assert.deepEqual(mail.adminRecipientsForForm('conveyancing-intake'), [
  'admin@rcorpo.com',
  'admin1@rcorpo.com',
  'admin2@rcorpo.com',
]);
assert.deepEqual(mail.adminRecipientsForForm('new-individual-client-form'), [
  'r@rcorpo.com',
  'office@rcorpo.com',
]);
assert.deepEqual(mail.adminRecipientsForForm('rental-property-summary'), [
  'r@rcorpo.com',
  'office@rcorpo.com',
]);
assert.equal(mail.isValidClientReceiptEmail('client@example.com'), true);
assert.equal(mail.isValidClientReceiptEmail('callback@rcorpo.com'), false);
assert.equal(mail.isValidClientReceiptEmail('admin@rcorpo.com'), false);

const adminDoc = mail.renderAdminSubmissionHtml({
  submissionId: '11111111-1111-4111-8111-111111111111',
  formSlug: 'new-individual-client-form',
  formTitle: 'New Individual Client Form',
  reference: 'RC-20261203-ABCD1234',
  applicant: {name: 'Greg Grigorakis', email: 'client@example.com', phone: '0448760417'},
  branchCode: 'ADE',
  sections: [
    {
      number: '01',
      title: 'Client details',
      rows: [
        {label: 'First Name', value: 'Greg'},
        {label: 'Drawn signature', value: 'Provided', signatureCid: 'sig-123@raikan'},
      ],
    },
  ],
});
assert.match(adminDoc.subject, /New Individual Client Form \[RC-20261203-ABCD1234\]/);
assert.match(adminDoc.html, /At a glance/);
assert.match(adminDoc.html, /01\. Client details/);
assert.match(adminDoc.html, /src="cid:sig-123@raikan"/);

const clientDoc = mail.renderClientReceiptHtml({
  formTitle: 'New Individual Client Form',
  reference: 'RC-20261203-ABCD1234',
  clientName: 'Greg',
});
assert.match(clientDoc.html, /Thank you, your <strong>New Individual Client Form<\/strong> form has been submitted/);
assert.ok(!clientDoc.html.includes('sig-123@raikan'));

console.log('PASS: field rules, conditional visibility, rental bounds, 10MB upload verification, fixed admin email routing, and PDF-style admin/client HTML rendering all verified.');
