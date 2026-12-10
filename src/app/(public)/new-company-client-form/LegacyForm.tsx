'use client';

import React, {useState} from 'react';
import {
  BranchOfficeSelect,
  CheckboxField,
  LegacyFormShell,
  RadioGroupField,
  SelectField,
  StateSelect,
  TextField,
} from '@/components/public/LegacyFieldPrimitives';
import SignatureField from '@/components/public/SignatureField';
import {getApplicant} from '@/lib/workspace/applicant';
import {useFormSubmit} from '@/lib/workspace/submit-form';

const SERVICES_OPTIONS = [
  'Company Tax Return',
  'Individual Tax Returns of individuals related with company',
  'Quarterly GST Return / Annual GST Return',
  'Bookkeeping',
  'Payroll',
  'ASIC Services',
] as const;

const INITIAL_DATA = (): Record<string, string | boolean | string[]> => ({
  Select_Branch_Office: 'r@rcorpo.com',
  Company_Name: '',
  ABN: '',
  ACN: '',
  Address_Line_1: '',
  Address_Line_2: '',
  suburb: '',
  zipcode: '',
  state: '',
  Contact_Person: '',
  Contact_No: '',
  Email_Address: '',
  Position_Held: '',
  Services_Required: [] as string[],
  previous_accountant: 'NO',
  prev_acc_company: '',
  prev_acc_contact_person: '',
  prev_acc_phone: '',
  prev_acc_email: '',
  prev_acc_addr_1: '',
  prev_acc_addr_2: '',
  prev_acc_suburb: '',
  prev_acc_zipcode: '',
  prev_acc_state: '',
  fee_payment: '',
  terms_accepted: false,
  date_1: '',
  Authorizes_Ms_Raikan_Corporation_Pty_Ltd: false,
  field_UmEox: false,
  signature: '',
  Name: '',
  Position: '',
  Date: new Date().toISOString().slice(0, 10),
});

export default function NewCompanyClientFormPage() {
  const submitForm = useFormSubmit();
  const [formData, setFormData] = useState<Record<string, string | boolean | string[]>>(INITIAL_DATA);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [reference, setReference] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const str = (key: string) => String(formData[key] ?? '');
  const bool = (key: string) => formData[key] === true;
  const services = Array.isArray(formData.Services_Required) ? formData.Services_Required : [];
  const setVal = (key: string, value: string | boolean | string[]) =>
    setFormData(prev => ({...prev, [key]: value}));

  const hasPrevAccountant = str('previous_accountant') === 'YES';

  const toggleService = (service: string) => {
    const next = services.includes(service)
      ? services.filter(s => s !== service)
      : [...services, service];
    setVal('Services_Required', next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!services.length) {
      setStatus('error');
      setErrorMessage('Please select at least one option under Services Required.');
      return;
    }
    setStatus('submitting');
    setErrorMessage('');

    try {
      const cleaned: Record<string, unknown> = {...formData};
      if (!hasPrevAccountant) {
        for (const k of ['prev_acc_company', 'prev_acc_contact_person', 'prev_acc_phone', 'prev_acc_email', 'prev_acc_addr_1', 'prev_acc_addr_2', 'prev_acc_suburb', 'prev_acc_zipcode', 'prev_acc_state']) {
          cleaned[k] = '';
        }
      }

      const res = await submitForm('/api/forms/new-company-client-form/submissions', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          branch_code: 'ADE',
          applicant: getApplicant(cleaned),
          answers: cleaned,
        }),
      });

      const result = await res.json();
      if (res.ok && result.success) {
        setStatus('success');
        setReference(result.reference || 'RC-NEW-SUBMITTED');
      } else {
        setStatus('error');
        setErrorMessage(result.error || 'Submission failed. Please verify your entries.');
      }
    } catch {
      setStatus('error');
      setErrorMessage('A network error occurred while submitting. Please try again.');
    }
  };

  const personLabel = str('Contact_Person') || '[Contact Person]';
  const companyLabel = str('Company_Name') || '[Company Name]';

  return (
    <LegacyFormShell
      badge="Official Raikan Form 716 · 256-Bit SSL Transmission"
      title="New Company Client Form"
      status={status}
      reference={reference}
      errorMessage={errorMessage}
      onReset={() => {
        setStatus('idle');
        setFormData(INITIAL_DATA());
      }}
      onSubmit={handleSubmit}
    >
      <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Company Details</legend>
        <BranchOfficeSelect name="Select_Branch_Office" value={str('Select_Branch_Office')} onChange={v => setVal('Select_Branch_Office', v)} />
        <TextField label="Company Name" name="Company_Name" required value={str('Company_Name')} onChange={v => setVal('Company_Name', v)} />
        <TextField label="ABN (i.e. 12 345 678 123)" name="ABN" required inputMode="numeric" minLength={11} maxLength={15} pattern="[0-9\s-]{11,15}" placeholder="12 345 678 123" value={str('ABN')} onChange={v => setVal('ABN', v)} />
        <TextField label="ACN (i.e. 345 678 123)" name="ACN" required inputMode="numeric" minLength={9} maxLength={12} pattern="[0-9\s-]{9,12}" placeholder="345 678 123" value={str('ACN')} onChange={v => setVal('ACN', v)} />
        <SelectField label="Position Held" name="Position_Held" value={str('Position_Held')} options={['Director', 'Shareholder', 'Public Officer']} onChange={v => setVal('Position_Held', v)} />
      </fieldset>

      <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Address Details</legend>
        <TextField label="Address Line 1" name="Address_Line_1" required multiline colSpan2 value={str('Address_Line_1')} onChange={v => setVal('Address_Line_1', v)} />
        <TextField label="Address Line 2" name="Address_Line_2" multiline colSpan2 value={str('Address_Line_2')} onChange={v => setVal('Address_Line_2', v)} />
        <TextField label="Suburb" name="suburb" value={str('suburb')} onChange={v => setVal('suburb', v)} />
        <TextField label="Zipcode" name="zipcode" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('zipcode')} onChange={v => setVal('zipcode', v)} />
        <StateSelect label="State" name="state" value={str('state')} onChange={v => setVal('state', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Primary Contact</legend>
        <TextField label="Contact Person" name="Contact_Person" required value={str('Contact_Person')} onChange={v => setVal('Contact_Person', v)} />
        <TextField label="Contact No" name="Contact_No" type="tel" required value={str('Contact_No')} onChange={v => setVal('Contact_No', v)} />
        <TextField label="Email Address" name="Email_Address" type="email" required value={str('Email_Address')} onChange={v => setVal('Email_Address', v)} />
      </fieldset>

      <fieldset data-form-step-size={SERVICES_OPTIONS.length} className="grid grid-cols-1 gap-3">
        <legend>Services Required *</legend>
        {SERVICES_OPTIONS.map(service => (
          <CheckboxField
            key={service}
            name="Services_Required"
            checked={services.includes(service)}
            onChange={() => toggleService(service)}
          >
            {service}
          </CheckboxField>
        ))}
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Previous Accountant &amp; Fee Payment</legend>
        <RadioGroupField
          label="Did you have a previous accountant for this company?"
          name="previous_accountant"
          required
          value={str('previous_accountant')}
          options={['YES', 'NO']}
          onChange={v => setVal('previous_accountant', v)}
        />
        {hasPrevAccountant && (
          <>
            <TextField label="Previous Accountant — Name of Company" name="prev_acc_company" required value={str('prev_acc_company')} onChange={v => setVal('prev_acc_company', v)} />
            <TextField label="Previous Accountant — Contact Person" name="prev_acc_contact_person" value={str('prev_acc_contact_person')} onChange={v => setVal('prev_acc_contact_person', v)} />
            <TextField label="Previous Accountant — Contact No" name="prev_acc_phone" type="tel" required value={str('prev_acc_phone')} onChange={v => setVal('prev_acc_phone', v)} />
            <TextField label="Previous Accountant — Email Address" name="prev_acc_email" type="email" required value={str('prev_acc_email')} onChange={v => setVal('prev_acc_email', v)} />
            <TextField label="Previous Accountant — Address Line 1" name="prev_acc_addr_1" required multiline colSpan2 value={str('prev_acc_addr_1')} onChange={v => setVal('prev_acc_addr_1', v)} />
            <TextField label="Previous Accountant — Address Line 2" name="prev_acc_addr_2" multiline colSpan2 value={str('prev_acc_addr_2')} onChange={v => setVal('prev_acc_addr_2', v)} />
            <TextField label="Previous Accountant — Suburb" name="prev_acc_suburb" required value={str('prev_acc_suburb')} onChange={v => setVal('prev_acc_suburb', v)} />
            <TextField label="Previous Accountant — Zipcode" name="prev_acc_zipcode" required inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('prev_acc_zipcode')} onChange={v => setVal('prev_acc_zipcode', v)} />
            <StateSelect label="Previous Accountant — State" name="prev_acc_state" value={str('prev_acc_state')} onChange={v => setVal('prev_acc_state', v)} />
          </>
        )}
        <RadioGroupField
          label="Would you like to pay fees"
          name="fee_payment"
          required
          value={str('fee_payment')}
          options={['Upfront', 'Monthly Direct Debit', 'Pay As You Go']}
          onChange={v => setVal('fee_payment', v)}
        />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Terms, Authorisation &amp; Signature</legend>
        <CheckboxField name="terms_accepted" required checked={bool('terms_accepted')} onChange={v => setVal('terms_accepted', v)}>
          Yes, I Accept All Terms &amp; Conditions
        </CheckboxField>
        <TextField label="Terms Date" name="date_1" type="date" value={str('date_1')} onChange={v => setVal('date_1', v)} />
        <CheckboxField name="Authorizes_Ms_Raikan_Corporation_Pty_Ltd" required checked={bool('Authorizes_Ms_Raikan_Corporation_Pty_Ltd')} onChange={v => setVal('Authorizes_Ms_Raikan_Corporation_Pty_Ltd', v)}>
          I do hereby agree and authorizes M/s Raikan Corporation Pty Ltd (Mr. Bhavesh Chaudhari) to act and manage my tax (ato) AND ASIC related affairs until further written instructions to revoke this authorization.
        </CheckboxField>
        <CheckboxField name="field_UmEox" required checked={bool('field_UmEox')} onChange={v => setVal('field_UmEox', v)}>
          I <strong>{personLabel}</strong> do hereby declare and confirm as signing person that I have authority to act on behalf of <strong>{companyLabel}</strong> including appointment of accountant etc.
        </CheckboxField>
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            Signature <span className="text-rose-500">*</span>
          </label>
          <SignatureField name="signature" required value={str('signature')} onChange={v => setVal('signature', v)} />
        </div>
        <TextField label="Name" name="Name" required value={str('Name')} onChange={v => setVal('Name', v)} />
        <TextField label="Position" name="Position" value={str('Position')} onChange={v => setVal('Position', v)} />
        <TextField label="Select a date" name="Date" type="date" value={str('Date')} onChange={v => setVal('Date', v)} />
      </fieldset>
    </LegacyFormShell>
  );
}
