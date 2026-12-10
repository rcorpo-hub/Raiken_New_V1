import {z} from 'zod';
import {validSignature} from '@/lib/conveyancing/signature';
import {
  isValidCalendarDate,
  isValidEmail,
  isValidPhone,
  validateFieldValue,
  type FieldRuleSpec,
} from './field-rules';
import type {ManagedField} from './validation';

const requiredText = z.string().trim().min(1).max(12000);
const contracts = {
  'appointment-booking-form': z.object({
    name: requiredText,
    email: z.string().trim().refine(isValidEmail, 'Enter a valid email address.'),
    phone: z.string().trim().refine(isValidPhone, 'Enter a valid phone number.'),
    preferredDate: z.string().trim().refine(isValidCalendarDate, 'Enter a valid preferred date.'),
    preferredTimeSlot: z.enum(['morning', 'afternoon', 'evening']),
    format: z.enum(['office', 'phone', 'online']),
  }),
  'call-now': z.object({
    name: requiredText,
    phone: z.string().trim().refine(isValidPhone, 'Enter a valid phone number.'),
  }),
};

const LEGACY_FIELD_RULES: Record<string, FieldRuleSpec[]> = {
  'new-individual-client-form': [
    {key: 'officeemail', label: 'Select Branch Office', type: 'email', required: true},
    {key: 'first_name', label: 'First Name', type: 'text', required: true, maxLength: 120},
    {key: 'last_name', label: 'Last Name', type: 'text', required: true, maxLength: 120},
    {key: 'Date_of_Birth', label: 'Date of Birth', type: 'date'},
    {key: 'Contact_No', label: 'Contact No', type: 'tel', required: true},
    {key: 'email', label: 'Email Address', type: 'email', required: true},
    {key: 'addressline-1', label: 'Address Line 1', type: 'textarea', required: true},
    {key: 'zipcode', label: 'Zip Code', type: 'text', digitMask: '9999'},
    {key: 'state', label: 'State', type: 'text', required: true},
    {key: 'TFN', label: 'TFN', type: 'text', required: true, digitRange: {min: 8, max: 9}},
    {key: 'BSB', label: 'BSB', type: 'text', required: true, digitMask: '999999'},
    {key: 'Account_No', label: 'Account No', type: 'text', required: true, digitRange: {min: 4, max: 20}},
    {key: 's_first_name', label: 'Spouse First Name', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_You_Have_Spouse', logic: 'equal', value: 'yes'}]}},
    {key: 's_last_name', label: 'Spouse Last Name', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_You_Have_Spouse', logic: 'equal', value: 'yes'}]}},
    {key: 's_dob', label: 'Spouse Date of Birth', type: 'date', visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_You_Have_Spouse', logic: 'equal', value: 'yes'}]}},
    {key: 'want_appointment', label: 'I want to book appointment?', type: 'text', required: true},
    {key: 'photo_id_confirmed', label: 'I have uploaded Photo ID', type: 'checkbox', required: true},
    {key: 'Authorize', label: 'Tax Authorisation', type: 'checkbox', required: true},
    {key: 'field_cXXvh', label: 'Privacy Policy', type: 'checkbox', required: true},
    {key: 'signature', label: 'Signature', type: 'signature', required: true},
    {key: 'submission_date', label: 'Submission Date', type: 'date'},
  ],
  'new-individual-tax-file-number-application': [
    {key: 'officeemail', label: 'Select Branch Office', type: 'email', required: true},
    {key: 'first_name', label: 'First Name', type: 'text', required: true, maxLength: 120},
    {key: 'Middle_Name', label: 'Middle Name', type: 'text', required: false, maxLength: 120},
    {key: 'last_name', label: 'Last Name', type: 'text', required: true, maxLength: 120},
    {key: 'email', label: 'Email Address', type: 'email', required: true},
    {key: 'Contact_No', label: 'Contact No', type: 'tel', required: true},
    {key: 'Date_of_Birth', label: 'Date of Birth', type: 'date', required: true},
    {key: 'gender', label: 'Gender', type: 'select', required: true},
    {key: 'address_line_1', label: 'Address Line 1', type: 'textarea', required: true},
    {key: 'address_line_2', label: 'Address Line 2', type: 'textarea', required: false},
    {key: 'zip_code', label: 'Zip Code', type: 'text', digitMask: '9999'},
    {key: 'Passport_No', label: 'Passport No', type: 'text', required: true},
    {key: 'country_of_passport', label: 'Country of passport', type: 'select', required: true},
    {key: 'any_other_name', label: 'Known by any other names', type: 'text', required: true},
    {key: 'Number_of_Previous_Name', label: 'Number of Previous Name', type: 'select', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'any_other_name', logic: 'equal', value: 'YES'}]}},
    {key: 'Do_You_Have_Spouse', label: 'Do You Have Spouse?', type: 'text', required: true},
    {key: 's_first_name', label: 'Spouse First Name', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_You_Have_Spouse', logic: 'equal', value: 'YES'}]}},
    {key: 's_last_name', label: 'Spouse Last Name', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_You_Have_Spouse', logic: 'equal', value: 'YES'}]}},
    {key: 's_dob', label: 'Spouse Date of Birth', type: 'date', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_You_Have_Spouse', logic: 'equal', value: 'YES'}]}},
    {key: 'declaration_1', label: 'Declaration 1', type: 'checkbox', required: true},
    {key: 'declaration_2', label: 'Declaration 2', type: 'checkbox', required: true},
    {key: 'declaration_3', label: 'Declaration 3', type: 'checkbox', required: true},
    {key: 'declaration_4', label: 'Declaration 4', type: 'checkbox', required: true},
    {key: 'declaration_5', label: 'Declaration 5', type: 'checkbox', required: true},
    {key: 'signature', label: 'Signature', type: 'signature', required: true},
  ],
  'new-individual-abn-application': [
    {key: 'Select_Branch_Office', label: 'Select Branch Office', type: 'email', required: true},
    {key: 'Are_you_existing_client', label: 'Are you existing client?', type: 'text', required: true},
    {key: 'first_name', label: 'First Name', type: 'text', required: true, maxLength: 120},
    {key: 'Middle_Name', label: 'Middle Name', type: 'text', required: false, maxLength: 120},
    {key: 'last_name', label: 'Last Name', type: 'text', required: true, maxLength: 120},
    {key: 'Contact_No', label: 'Contact No', type: 'tel', required: true},
    {key: 'email', label: 'Email Address', type: 'email', required: true},
    {key: 'field_GuDfP', label: 'Address Line 1', type: 'textarea', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'YES'}]}},
    {key: 'field_wKOAC', label: 'Zipcode', type: 'text', digitMask: '9999', visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'YES'}]}},
    {key: 'field_Afgci', label: 'Date of Birth', type: 'date', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'YES'}]}},
    {key: 'field_EyzGY', label: 'Address Line 1', type: 'textarea', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}]}},
    {key: 'field_ILniz', label: 'Zipcode', type: 'text', digitMask: '9999', visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}]}},
    {key: 'field_nIUHS', label: 'Date of Birth', type: 'date', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}]}},
    {key: 'TFN', label: 'TFN', type: 'text', digitRange: {min: 8, max: 9}, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}]}},
    {key: 'BSB', label: 'BSB', type: 'text', required: true, digitMask: '999999', visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}]}},
    {key: 'Account_No', label: 'Account No', type: 'text', required: true, digitRange: {min: 4, max: 20}, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}]}},
    {key: 'bank_name', label: 'Bank Name', type: 'text', required: false, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}]}},
    {key: 'preferred_language', label: 'Preferred Language', type: 'select', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}]}},
    {key: 's_first_name', label: 'Spouse First Name', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}, {field: 'Do_You_Have_Spouse', logic: 'equal', value: 'YES'}]}},
    {key: 's_last_name', label: 'Spouse Last Name', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}, {field: 'Do_You_Have_Spouse', logic: 'equal', value: 'YES'}]}},
    {key: 's_dob', label: 'Spouse Date of Birth', type: 'date', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Are_you_existing_client', logic: 'equal', value: 'NO'}, {field: 'Do_You_Have_Spouse', logic: 'equal', value: 'YES'}]}},
    {key: 'abn_start_date', label: 'Start Date for ABN', type: 'date', required: true},
    {key: 'abn_reason_other', label: 'Other Reason', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'abn_reason', logic: 'equal', value: 'Other (Please specify)'}]}},
    {key: 'Authorizes', label: 'Authorizes', type: 'checkbox', required: true},
    {key: 'signature', label: 'Signature', type: 'signature', required: true},
  ],
  'new-company-client-form': [
    {key: 'Select_Branch_Office', label: 'Select Branch Office', type: 'email', required: true},
    {key: 'Company_Name', label: 'Company Name', type: 'text', required: true, maxLength: 200},
    {key: 'ABN', label: 'ABN', type: 'text', required: true, digitMask: '99999999999'},
    {key: 'ACN', label: 'ACN', type: 'text', required: true, digitMask: '999999999'},
    {key: 'Address_Line_1', label: 'Address Line 1', type: 'textarea', required: true},
    {key: 'zipcode', label: 'Zipcode', type: 'text', digitMask: '9999'},
    {key: 'Contact_Person', label: 'Contact Person', type: 'text', required: true},
    {key: 'Contact_No', label: 'Contact No', type: 'tel', required: true},
    {key: 'Email_Address', label: 'Email Address', type: 'email', required: true},
    {key: 'prev_acc_company', label: 'Previous Accountant Company', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'previous_accountant', logic: 'equal', value: 'YES'}]}},
    {key: 'prev_acc_phone', label: 'Previous Accountant Contact No', type: 'tel', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'previous_accountant', logic: 'equal', value: 'YES'}]}},
    {key: 'prev_acc_email', label: 'Previous Accountant Email', type: 'email', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'previous_accountant', logic: 'equal', value: 'YES'}]}},
    {key: 'prev_acc_addr_1', label: 'Previous Accountant Address Line 1', type: 'textarea', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'previous_accountant', logic: 'equal', value: 'YES'}]}},
    {key: 'prev_acc_suburb', label: 'Previous Accountant Suburb', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'previous_accountant', logic: 'equal', value: 'YES'}]}},
    {key: 'prev_acc_zipcode', label: 'Previous Accountant Zipcode', type: 'text', required: true, digitMask: '9999', visibility: {action: 'show', trigger: 'all', rules: [{field: 'previous_accountant', logic: 'equal', value: 'YES'}]}},
    {key: 'fee_payment', label: 'Fee Payment', type: 'text', required: true},
    {key: 'terms_accepted', label: 'Terms & Conditions', type: 'checkbox', required: true},
    {key: 'Authorizes_Ms_Raikan_Corporation_Pty_Ltd', label: 'Tax & ASIC Authorisation', type: 'checkbox', required: true},
    {key: 'field_UmEox', label: 'Signing Authority Confirmation', type: 'checkbox', required: true},
    {key: 'signature', label: 'Signature', type: 'signature', required: true},
    {key: 'Name', label: 'Name', type: 'text', required: true},
    {key: 'Date', label: 'Date', type: 'date'},
    {key: 'date_1', label: 'Terms Date', type: 'date'},
  ],
  'new-company-registration': [
    {key: 'Select_Branch_Office', label: 'Branch Office', type: 'email', required: true},
    {key: 'email', label: 'Email', type: 'email', required: true},
    {key: 'Name_of_the_Company', label: 'Name of the Company', type: 'text', required: true, maxLength: 200},
    {key: 'The_registration_State_of_the_company', label: 'Registration State', type: 'select', required: true},
    {key: 'Address_Line_1', label: 'Address Line 1', type: 'textarea', required: true},
    {key: 'Companys_contact_number', label: 'Company Contact Number', type: 'tel', required: true},
    {key: 'Companys_email', label: 'Company Email', type: 'email'},
    {key: 'zipcode', label: 'Zipcode', type: 'text', digitMask: '9999'},
    {key: 'Principal_Zipcode', label: 'Principal Zipcode', type: 'text', digitMask: '9999'},
    {key: 'From_which_date_you_require_your_Australian_Business_Number_to_be_activated_', label: 'ABN Activation Date', type: 'date'},
  ],
  'new-trust-client-form': [
    {key: 'Select_Branch_Office', label: 'Select Branch Office', type: 'email', required: true},
    {key: 'Name_of_Trust', label: 'Name of Trust', type: 'text', required: true, maxLength: 200},
    {key: 'Type_of_Trust', label: 'Type of Trust', type: 'select', required: true},
    {key: 'Other_Trust', label: 'Type of Trust (Other)', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Type_of_Trust', logic: 'equal', value: 'Other'}]}},
    {key: 'Trust_TFN', label: 'Trust TFN', type: 'text', digitRange: {min: 8, max: 9}},
    {key: 'email', label: 'Email Address', type: 'email', required: true},
    {key: 'Do_you_have_company_as_a_trustee', label: 'Company as Trustee?', type: 'text', required: true},
    {key: 'Company_Name', label: 'Company Name', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'ACN', label: 'ACN', type: 'text', required: true, digitMask: '999999999', visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'Address_Line_1', label: 'Address Line 1', type: 'textarea', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'zipcode', label: 'Zipcode', type: 'text', digitMask: '9999', visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'Contact_Person', label: 'Contact Person', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'Contact_No', label: 'Contact No', type: 'tel', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'Position_Held', label: 'Position Held', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'Email_Address', label: 'Corporate Email Address', type: 'email', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'Authorizes_Ms_Raikan_Corporation_Pty_Ltd', label: 'Corporate Authorisation', type: 'checkbox', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'corp_signature', label: 'Corporate Trustee Signature', type: 'signature', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'corp_name', label: 'Corporate Signatory Name', type: 'text', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'corp_terms_accepted', label: 'Terms & Conditions', type: 'checkbox', required: true, visibility: {action: 'show', trigger: 'all', rules: [{field: 'Do_you_have_company_as_a_trustee', logic: 'equal', value: 'YES'}]}},
    {key: 'has_trust_deed', label: 'Copy of Trust Deed', type: 'text', required: true},
    {key: 'signature', label: 'Signature', type: 'signature', required: false},
    {key: 'trust_sign_name', label: 'Name', type: 'text', required: true},
    {key: 'trust_sign_position', label: 'Position', type: 'text', required: true},
    {key: 'trust_sign_date', label: 'Date', type: 'date'},
  ],
  'new-trust-registration': [
    {key: 'Select_Branch_Office', label: 'Branch Office', type: 'email', required: true},
    {key: 'email', label: 'Email', type: 'email', required: true},
    {key: 'Trust_Name', label: 'Trust Name', type: 'text', required: true, maxLength: 200},
    {key: 'Address_Line_1', label: 'Address Line 1', type: 'textarea', required: true},
    {key: 'zipcode', label: 'Zipcode', type: 'text', digitMask: '9999'},
    {key: 'Settlor_Zipcode', label: 'Settlor Zipcode', type: 'text', digitMask: '9999'},
    {key: 'What_date_your_trust_deed_you_wish_to_be_established', label: 'Trust Deed Date', type: 'date'},
    {key: 'The_registration_State_of_the_company', label: 'Registration State', type: 'select', required: true},
    {key: 'Number_of_Trustees', label: 'Number of Trustees', type: 'text', required: true},
    {key: 'Number_of_Beneficiaries', label: 'Number of Beneficiaries', type: 'text', required: true},
  ],
  'rental-property-summary': [
    {key: 'first_name', label: 'First Name', type: 'text', required: true, maxLength: 120},
    {key: 'last_name', label: 'Last Name', type: 'text', required: true, maxLength: 120},
    {key: 'email', label: 'Email', type: 'email', required: true},
    {key: 'phonenumber', label: 'Phone Number', type: 'tel', required: true},
    {key: 'Property_Address', label: 'Property Street Address', type: 'text', required: true, maxLength: 240},
    {key: 'Postcode', label: 'Postcode', type: 'text', digitMask: '9999'},
    {key: 'Number_of_Weeks_Property_Was_rented', label: 'Weeks Rented in Tax Year', type: 'number', minNumber: 0, maxNumber: 52},
    {key: 'Ownership_', label: 'Ownership Percentage (%)', type: 'number', minNumber: 0, maxNumber: 100},
    {key: 'date', label: 'Date of Lodgement', type: 'date'},
    {key: 'signature', label: 'Signature', type: 'signature', required: true},
  ],
};

function cents(value: unknown): bigint {
  const text = String(value ?? '').replace(/[$,\s]/g, '');
  if (!text) return 0n;
  if (!/^-?\d{1,12}(\.\d{1,2})?$/.test(text)) {
    throw new Error('Amounts must be numbers with at most two decimal places.');
  }
  const negative = text.startsWith('-');
  const [whole, decimal = ''] = text.replace('-', '').split('.');
  const result = BigInt(whole) * 100n + BigInt(decimal.padEnd(2, '0'));
  return negative ? -result : result;
}
const amount = (value: bigint) =>
  `${value < 0n ? '-' : ''}${(value < 0n ? -value : value) / 100n}.${String((value < 0n ? -value : value) % 100n).padStart(2, '0')}`;
const sum = (answers: Record<string, unknown>, keys: string[]) =>
  keys.reduce((total, key) => total + cents(answers[key]), 0n);

export function validateLegacy(slug: string, answers: Record<string, unknown>, fields: ManagedField[] = []) {
  const errors: Record<string, string> = {};
  const contract = contracts[slug as keyof typeof contracts];
  if (contract) {
    const parsed = contract.safeParse(answers);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors[String(issue.path[0])] = issue.message || 'Check this required field.';
      }
    }
  } else if (slug in LEGACY_FIELD_RULES) {
    const rules = LEGACY_FIELD_RULES[slug];
    const isRuleVisible = (rule: FieldRuleSpec): boolean => {
      if (!rule.visibility) return true;
      const conds = rule.visibility.rules;
      const results = conds.map(c => String(answers[c.field] ?? '').trim() === String(c.value ?? '').trim());
      const matched = rule.visibility.trigger === 'one' ? results.some(Boolean) : results.every(Boolean);
      return rule.visibility.action === 'show' ? matched : !matched;
    };
    for (const rule of rules) {
      if (!isRuleVisible(rule) || errors[rule.key]) continue;
      const value = answers[rule.key];
      if (rule.type === 'signature' && typeof value === 'string' && value.startsWith('data:image/png;base64,')) {
        if (!validSignature(value)) {
          errors[rule.key] = 'Please draw a valid signature.';
        }
        continue;
      }
      const message = validateFieldValue(rule, value, answers);
      if (message) errors[rule.key] = message;
    }
    if (slug === 'new-company-client-form') {
      const srv = answers.Services_Required;
      const hasServices = Array.isArray(srv) ? srv.length > 0 : typeof srv === 'string' && srv.trim().length > 0;
      if (!hasServices) errors.Services_Required = 'Please select at least one service.';
    }
  } else {
    for (const field of fields) {
      const value = answers[field.key];
      if (field.required && (value === undefined || value === null || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length) || (field.type === 'checkbox' && value !== true))) {
        errors[field.key] = 'This field is required.';
      }
      if (value !== undefined && value !== '' && field.type === 'email' && !isValidEmail(String(value))) {
        errors[field.key] = 'Enter a valid email address.';
      }
      if (value !== undefined && value !== '' && field.type === 'tel' && !isValidPhone(String(value))) {
        errors[field.key] = 'Enter a valid phone number.';
      }
      if (value !== undefined && value !== '' && field.type === 'date' && !isValidCalendarDate(String(value))) {
        errors[field.key] = 'Enter a valid date.';
      }
    }
  }

  const result = {...answers};
  if (slug === 'rental-property-summary') {
    const income = sum(answers, ['Gross_Rent', 'Other_Income_i_e_water_charges_etc']);
    const expenses = sum(answers, [
      'Advertising',
      'Body_corporate_fees',
      'Borrowing_expenses',
      'Cleaning',
      'Council_rates',
      'Depreciable_items',
      'Gardeninglawn_mowing',
      'Insurance',
      'Interest_on_loans',
      'Land_tax',
      'Legal_fees',
      'Pest_control',
      'Property_management_feescommissions',
      'Repairs_and_maintenance',
      'Stationery_telephone_and_postage',
      'Water_charges',
      'Sundry_rental_expenses',
    ]);
    result.Total_Income = amount(income);
    result.Total_Expenses = amount(expenses);
    result.Net_Rental_Income = amount(income - expenses);
  }
  return {answers: result, errors};
}
