'use client';

import React, {useState} from 'react';
import {
  BranchOfficeSelect,
  CheckboxField,
  LegacyFormShell,
  RadioGroupField,
  RepeaterControls,
  SelectField,
  StateSelect,
  TextField,
} from '@/components/public/LegacyFieldPrimitives';
import SignatureField from '@/components/public/SignatureField';
import FileUploadField, {uploadFormFiles} from '@/components/public/FileUploadField';
import {getApplicant} from '@/lib/workspace/applicant';
import {useFormSubmit} from '@/lib/workspace/submit-form';

const CORP_SERVICES = [
  'Company Tax Return',
  'Individual Tax Returns of individuals related with company',
  'Quarterly GST Return / Annual GST Return',
  'Bookkeeping',
  'Payroll',
  'ASIC Services',
] as const;

type BeneficiaryItem = {
  firstName: string;
  lastName: string;
  tfn: string;
  dob: string;
};

const emptyBeneficiary = (): BeneficiaryItem => ({
  firstName: '',
  lastName: '',
  tfn: '',
  dob: '',
});

const INITIAL_DATA = (): Record<string, string | boolean | string[]> => ({
  Select_Branch_Office: 'r@rcorpo.com',
  Name_of_Trust: '',
  Type_of_Trust: '',
  Other_Trust: '',
  Trust_TFN: '',
  Do_you_have_company_as_a_trustee: 'NO',
  email: '',
  // Corporate trustee conditional block (YES)
  Company_Name: '',
  ACN: '',
  Address_Line_1: '',
  Address_Line_2: '',
  suburb: '',
  zipcode: '',
  state: '',
  Contact_Person: '',
  Contact_No: '',
  Position_Held: '',
  Email_Address: '',
  Services_Required: [] as string[],
  Authorizes_Ms_Raikan_Corporation_Pty_Ltd: false,
  corp_signature: '',
  corp_name: '',
  corp_position: '',
  corp_date: '',
  corp_terms_accepted: false,
  date_1: '',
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
  // Always-visible bottom block
  has_trust_deed: 'NO',
  signature: '',
  trust_sign_name: '',
  trust_sign_position: '',
  trust_sign_date: '',
  fee_payment: '',
});

export default function NewTrustClientFormPage() {
  const submitForm = useFormSubmit();
  const [formData, setFormData] = useState<Record<string, string | boolean | string[]>>(INITIAL_DATA);
  const [trustees, setTrustees] = useState<string[]>(['']);
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryItem[]>([emptyBeneficiary()]);
  const [trustDeedFiles, setTrustDeedFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [reference, setReference] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const str = (key: string) => String(formData[key] ?? '');
  const bool = (key: string) => formData[key] === true;
  const services = Array.isArray(formData.Services_Required) ? formData.Services_Required : [];
  const setVal = (key: string, value: string | boolean | string[]) =>
    setFormData(prev => ({...prev, [key]: value}));

  const isOtherTrust = str('Type_of_Trust') === 'Other';
  const hasCompanyTrustee = str('Do_you_have_company_as_a_trustee') === 'YES';
  const hasPrevAccountant = hasCompanyTrustee && str('previous_accountant') === 'YES';
  const hasTrustDeed = str('has_trust_deed') === 'YES';

  const toggleService = (service: string) => {
    const next = services.includes(service)
      ? services.filter(s => s !== service)
      : [...services, service];
    setVal('Services_Required', next);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMessage('');

    try {
      const uploadedFiles = hasTrustDeed
        ? await uploadFormFiles('new-trust-client-form', [
            {fieldKey: 'trust_deed_file', files: trustDeedFiles},
          ])
        : [];

      const cleaned: Record<string, unknown> = {
        ...formData,
        trustees,
        beneficiaries,
      };
      if (!isOtherTrust) cleaned.Other_Trust = '';
      if (!hasCompanyTrustee) {
        for (const k of ['Company_Name', 'ACN', 'Address_Line_1', 'Address_Line_2', 'suburb', 'zipcode', 'state', 'Contact_Person', 'Contact_No', 'Position_Held', 'Email_Address', 'corp_signature', 'corp_name', 'corp_position', 'corp_date', 'date_1', 'previous_accountant', 'prev_acc_company', 'prev_acc_contact_person', 'prev_acc_phone', 'prev_acc_email', 'prev_acc_addr_1', 'prev_acc_addr_2', 'prev_acc_suburb', 'prev_acc_zipcode', 'prev_acc_state']) {
          cleaned[k] = '';
        }
        cleaned.Services_Required = [];
        cleaned.Authorizes_Ms_Raikan_Corporation_Pty_Ltd = false;
        cleaned.corp_terms_accepted = false;
      } else if (!hasPrevAccountant) {
        for (const k of ['prev_acc_company', 'prev_acc_contact_person', 'prev_acc_phone', 'prev_acc_email', 'prev_acc_addr_1', 'prev_acc_addr_2', 'prev_acc_suburb', 'prev_acc_zipcode', 'prev_acc_state']) {
          cleaned[k] = '';
        }
      }
      if (uploadedFiles.length) {
        cleaned.trust_deed_file = uploadedFiles.map(f => f.originalName).join(', ');
      }

      const res = await submitForm('/api/forms/new-trust-client-form/submissions', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          branch_code: 'ADE',
          applicant: getApplicant(cleaned),
          answers: cleaned,
          uploaded_files: uploadedFiles.map(f => ({fileId: f.fileId, fieldKey: f.fieldKey})),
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
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'A network error occurred while submitting.');
    }
  };

  return (
    <LegacyFormShell
      badge="Official Raikan Form 719 · 256-Bit SSL Transmission"
      title="New Trust Client Form"
      status={status}
      reference={reference}
      errorMessage={errorMessage}
      onReset={() => {
        setStatus('idle');
        setFormData(INITIAL_DATA());
        setTrustees(['']);
        setBeneficiaries([emptyBeneficiary()]);
        setTrustDeedFiles([]);
      }}
      onSubmit={handleSubmit}
    >
      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Trust Basics</legend>
        <BranchOfficeSelect name="Select_Branch_Office" value={str('Select_Branch_Office')} onChange={v => setVal('Select_Branch_Office', v)} />
        <TextField label="Name of Trust" name="Name_of_Trust" required value={str('Name_of_Trust')} onChange={v => setVal('Name_of_Trust', v)} />
        <SelectField
          label="Type of Trust"
          name="Type_of_Trust"
          required
          value={str('Type_of_Trust')}
          options={[
            'Family Trust',
            'Unit Trust',
            {value: 'Other', label: 'Other (Please Specify)'},
          ]}
          onChange={v => setVal('Type_of_Trust', v)}
        />
        {isOtherTrust && (
          <TextField label="Type of Trust (Other)" name="Other_Trust" required value={str('Other_Trust')} onChange={v => setVal('Other_Trust', v)} />
        )}
        <TextField label="Trust TFN" name="Trust_TFN" inputMode="numeric" minLength={8} maxLength={11} pattern="[0-9\s-]{8,11}" value={str('Trust_TFN')} onChange={v => setVal('Trust_TFN', v)} />
        <TextField label="Email Address" name="email" type="email" required value={str('email')} onChange={v => setVal('email', v)} />
        <RadioGroupField
          label="Do you have company as a trustee?"
          name="Do_you_have_company_as_a_trustee"
          required
          value={str('Do_you_have_company_as_a_trustee')}
          options={['YES', 'NO']}
          onChange={v => setVal('Do_you_have_company_as_a_trustee', v)}
        />
      </fieldset>

      {hasCompanyTrustee && (
        <>
          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <legend>Corporate Trustee Details &amp; Authorisation</legend>
            <TextField label="Company Name" name="Company_Name" required value={str('Company_Name')} onChange={v => setVal('Company_Name', v)} />
            <TextField label="ACN (i.e. 345 678 123)" name="ACN" required inputMode="numeric" minLength={9} maxLength={12} pattern="[0-9\s-]{9,12}" value={str('ACN')} onChange={v => setVal('ACN', v)} />
            <TextField label="Address Line 1" name="Address_Line_1" required multiline colSpan2 value={str('Address_Line_1')} onChange={v => setVal('Address_Line_1', v)} />
            <TextField label="Address Line 2" name="Address_Line_2" multiline colSpan2 value={str('Address_Line_2')} onChange={v => setVal('Address_Line_2', v)} />
            <TextField label="Suburb" name="suburb" value={str('suburb')} onChange={v => setVal('suburb', v)} />
            <TextField label="Zipcode" name="zipcode" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('zipcode')} onChange={v => setVal('zipcode', v)} />
            <StateSelect label="State" name="state" value={str('state')} onChange={v => setVal('state', v)} />
            <TextField label="Contact Person" name="Contact_Person" required value={str('Contact_Person')} onChange={v => setVal('Contact_Person', v)} />
            <TextField label="Contact No" name="Contact_No" type="tel" required value={str('Contact_No')} onChange={v => setVal('Contact_No', v)} />
            <TextField label="Position Held (i.e. Director, Shareholder etc)" name="Position_Held" required value={str('Position_Held')} onChange={v => setVal('Position_Held', v)} />
            <TextField label="Corporate Email Address" name="Email_Address" type="email" required value={str('Email_Address')} onChange={v => setVal('Email_Address', v)} />
            {CORP_SERVICES.map(service => (
              <CheckboxField
                key={service}
                name="Services_Required"
                checked={services.includes(service)}
                onChange={() => toggleService(service)}
              >
                Service: {service}
              </CheckboxField>
            ))}
            <CheckboxField name="Authorizes_Ms_Raikan_Corporation_Pty_Ltd" required checked={bool('Authorizes_Ms_Raikan_Corporation_Pty_Ltd')} onChange={v => setVal('Authorizes_Ms_Raikan_Corporation_Pty_Ltd', v)}>
              I do hereby agree and authorizes M/s Raikan Corporation Pty Ltd (Mr. Bhavesh Chaudhari) to act and manage my tax (ato) AND ASIC related affairs until further written instructions to revoke this authorization.
            </CheckboxField>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
                Corporate Trustee Signature <span className="text-rose-500">*</span>
              </label>
              <SignatureField name="corp_signature" required value={str('corp_signature')} onChange={v => setVal('corp_signature', v)} />
            </div>
            <TextField label="Corporate Signatory Name" name="corp_name" required value={str('corp_name')} onChange={v => setVal('corp_name', v)} />
            <TextField label="Corporate Signatory Position" name="corp_position" value={str('corp_position')} onChange={v => setVal('corp_position', v)} />
            <TextField label="Corporate Signatory Date" name="corp_date" type="date" value={str('corp_date')} onChange={v => setVal('corp_date', v)} />
            <CheckboxField name="corp_terms_accepted" required checked={bool('corp_terms_accepted')} onChange={v => setVal('corp_terms_accepted', v)}>
              Yes, I Accept All Terms &amp; Conditions
            </CheckboxField>
            <TextField label="Engagement Date" name="date_1" type="date" value={str('date_1')} onChange={v => setVal('date_1', v)} />
          </fieldset>

          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <legend>Previous Accountant for Trust</legend>
            <RadioGroupField
              label="Did You have a Previous accountant For this TRUST?"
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
          </fieldset>
        </>
      )}

      {trustees.map((tName, idx) => (
        <fieldset key={`tr-${idx}`} className="grid grid-cols-1 gap-4">
          <legend>Trustee {idx + 1}</legend>
          <TextField
            label="Name of Trustee"
            name={`trustee_${idx}`}
            required
            value={tName}
            onChange={v => setTrustees(prev => prev.map((item, i) => (i === idx ? v : item)))}
          />
          {idx === trustees.length - 1 && (
            <RepeaterControls
              itemLabel="Trustee"
              count={trustees.length}
              onAdd={() => setTrustees(prev => [...prev, ''])}
              onRemoveLast={() => setTrustees(prev => prev.slice(0, -1))}
            />
          )}
        </fieldset>
      ))}

      {beneficiaries.map((ben, idx) => (
        <fieldset key={`ben-${idx}`} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <legend>Beneficiary {idx + 1}</legend>
          <TextField label="First Name" name={`ben_${idx}_first`} required value={ben.firstName} onChange={v => setBeneficiaries(prev => prev.map((item, i) => (i === idx ? {...item, firstName: v} : item)))} />
          <TextField label="Last Name" name={`ben_${idx}_last`} required value={ben.lastName} onChange={v => setBeneficiaries(prev => prev.map((item, i) => (i === idx ? {...item, lastName: v} : item)))} />
          <TextField label="TFN" name={`ben_${idx}_tfn`} required inputMode="numeric" minLength={8} maxLength={11} pattern="[0-9\s-]{8,11}" value={ben.tfn} onChange={v => setBeneficiaries(prev => prev.map((item, i) => (i === idx ? {...item, tfn: v} : item)))} />
          <TextField label="Date of Birth" name={`ben_${idx}_dob`} type="date" value={ben.dob} onChange={v => setBeneficiaries(prev => prev.map((item, i) => (i === idx ? {...item, dob: v} : item)))} />
          {idx === beneficiaries.length - 1 && (
            <div className="sm:col-span-2">
              <RepeaterControls
                itemLabel="Beneficiary"
                count={beneficiaries.length}
                onAdd={() => setBeneficiaries(prev => [...prev, emptyBeneficiary()])}
                onRemoveLast={() => setBeneficiaries(prev => prev.slice(0, -1))}
              />
            </div>
          )}
        </fieldset>
      ))}

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Trust Deed, Sign-Off &amp; Fees</legend>
        <RadioGroupField
          label="Do you have copy of trust deed"
          name="has_trust_deed"
          required
          value={str('has_trust_deed')}
          options={['YES', 'NO']}
          onChange={v => setVal('has_trust_deed', v)}
        />
        {hasTrustDeed && (
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
              Attach Trust Deed
            </label>
            <FileUploadField name="trust_deed_file" files={trustDeedFiles} onChange={setTrustDeedFiles} />
          </div>
        )}
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            Signature
          </label>
          <SignatureField name="signature" value={str('signature')} onChange={v => setVal('signature', v)} />
        </div>
        <TextField label="Name" name="trust_sign_name" required value={str('trust_sign_name')} onChange={v => setVal('trust_sign_name', v)} />
        <TextField label="Position (i.e. Trustee etc)" name="trust_sign_position" required value={str('trust_sign_position')} onChange={v => setVal('trust_sign_position', v)} />
        <TextField label="Select a date" name="trust_sign_date" type="date" value={str('trust_sign_date')} onChange={v => setVal('trust_sign_date', v)} />
        <RadioGroupField
          label="Would you like to pay fees"
          name="fee_payment"
          value={str('fee_payment')}
          options={['Upfront', 'Monthly Direct Debit', 'Pay AS you Go']}
          onChange={v => setVal('fee_payment', v)}
        />
      </fieldset>
    </LegacyFormShell>
  );
}
