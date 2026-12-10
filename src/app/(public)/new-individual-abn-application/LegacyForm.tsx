'use client';

import React, {useState} from 'react';
import {
  BranchOfficeSelect,
  CheckboxField,
  CountrySelect,
  LegacyFormShell,
  RadioGroupField,
  SelectField,
  StateSelect,
  TextField,
} from '@/components/public/LegacyFieldPrimitives';
import SignatureField from '@/components/public/SignatureField';
import {getApplicant} from '@/lib/workspace/applicant';
import {PREFERRED_LANGUAGES} from '@/lib/workspace/au-countries';
import {useFormSubmit} from '@/lib/workspace/submit-form';

const ABN_REASONS = [
  'Rideshare / Taxi',
  'Rideshare & Delivery (incl food delivery)',
  'Only Food Delivery',
  'Truck Driving',
  'Other (Please specify)',
] as const;

const INITIAL_DATA = (): Record<string, string | boolean> => ({
  Select_Branch_Office: 'r@rcorpo.com',
  Are_you_existing_client: 'NO',
  first_name: '',
  Middle_Name: '',
  last_name: '',
  Contact_No: '',
  email: '',
  // Existing client = YES
  field_GuDfP: '',
  field_OlxFP: '',
  field_uIugc: '',
  field_wKOAC: '',
  field_awnQn: '',
  field_Afgci: '',
  // Existing client = NO
  field_EyzGY: '',
  field_ZgAeb: '',
  field_hDLfK: '',
  field_ILniz: '',
  field_LhAeY: '',
  field_nIUHS: '',
  TFN: '',
  BSB: '',
  Account_No: '',
  bank_name: '',
  Refferred_By: '',
  Do_You_Have_Spouse: 'NO',
  s_first_name: '',
  s_last_name: '',
  s_dob: '',
  origin_country: '',
  origin_state: '',
  origin_city: '',
  preferred_language: '',
  // ABN specifics
  abn_start_date: '',
  abn_reason: '',
  abn_reason_other: '',
  register_gst: '',
  Authorizes: false,
  signature: '',
});

export default function NewIndividualAbnApplicationPage() {
  const submitForm = useFormSubmit();
  const [formData, setFormData] = useState<Record<string, string | boolean>>(INITIAL_DATA);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [reference, setReference] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const str = (key: string) => String(formData[key] ?? '');
  const bool = (key: string) => formData[key] === true;
  const setVal = (key: string, value: string | boolean) =>
    setFormData(prev => ({...prev, [key]: value}));

  const isExisting = str('Are_you_existing_client') === 'YES';
  const hasSpouse = !isExisting && str('Do_You_Have_Spouse') === 'YES';
  const isOtherReason = str('abn_reason') === 'Other (Please specify)';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMessage('');

    try {
      const cleaned: Record<string, unknown> = {...formData};
      if (isExisting) {
        for (const k of ['field_EyzGY', 'field_ZgAeb', 'field_hDLfK', 'field_ILniz', 'field_LhAeY', 'field_nIUHS', 'TFN', 'BSB', 'Account_No', 'bank_name', 'Refferred_By', 'Do_You_Have_Spouse', 's_first_name', 's_last_name', 's_dob', 'origin_country', 'origin_state', 'origin_city', 'preferred_language']) {
          cleaned[k] = '';
        }
      } else {
        for (const k of ['field_GuDfP', 'field_OlxFP', 'field_uIugc', 'field_wKOAC', 'field_awnQn', 'field_Afgci']) {
          cleaned[k] = '';
        }
        if (!hasSpouse) {
          cleaned.s_first_name = '';
          cleaned.s_last_name = '';
          cleaned.s_dob = '';
        }
      }
      if (!isOtherReason) cleaned.abn_reason_other = '';

      const res = await submitForm('/api/forms/new-individual-abn-application/submissions', {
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

  return (
    <LegacyFormShell
      badge="Official Raikan Form 713 · 256-Bit SSL Transmission"
      title="New Individual ABN Application"
      firstStepSize={6}
      status={status}
      reference={reference}
      errorMessage={errorMessage}
      onReset={() => {
        setStatus('idle');
        setFormData(INITIAL_DATA());
      }}
      onSubmit={handleSubmit}
    >
      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Client Status &amp; Personal Details</legend>
        <BranchOfficeSelect name="Select_Branch_Office" value={str('Select_Branch_Office')} onChange={v => setVal('Select_Branch_Office', v)} />
        <RadioGroupField
          label="Are you existing client ?"
          name="Are_you_existing_client"
          required
          value={str('Are_you_existing_client')}
          options={[{value: 'YES', label: 'Yes'}, {value: 'NO', label: 'No'}]}
          onChange={v => setVal('Are_you_existing_client', v)}
        />
        <TextField label="First Name" name="first_name" required value={str('first_name')} onChange={v => setVal('first_name', v)} />
        <TextField label="Middle Name" name="Middle_Name" value={str('Middle_Name')} onChange={v => setVal('Middle_Name', v)} />
        <TextField label="Last Name" name="last_name" required value={str('last_name')} onChange={v => setVal('last_name', v)} />
        <TextField label="Date of Birth" name={isExisting ? 'field_Afgci' : 'field_nIUHS'} type="date" required value={str(isExisting ? 'field_Afgci' : 'field_nIUHS')} onChange={v => setVal(isExisting ? 'field_Afgci' : 'field_nIUHS', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Contact Details</legend>
        <TextField label="Contact No" name="Contact_No" type="tel" required value={str('Contact_No')} onChange={v => setVal('Contact_No', v)} />
        <TextField label="Email Address" name="email" type="email" required value={str('email')} onChange={v => setVal('email', v)} />
      </fieldset>

      {isExisting ? (
        <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <legend>Residential Address</legend>
          <TextField label="Address Line 1" name="field_GuDfP" required multiline colSpan2 value={str('field_GuDfP')} onChange={v => setVal('field_GuDfP', v)} />
          <TextField label="Address Line 2" name="field_OlxFP" multiline colSpan2 value={str('field_OlxFP')} onChange={v => setVal('field_OlxFP', v)} />
          <TextField label="Suburb" name="field_uIugc" value={str('field_uIugc')} onChange={v => setVal('field_uIugc', v)} />
          <TextField label="Zipcode" name="field_wKOAC" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('field_wKOAC')} onChange={v => setVal('field_wKOAC', v)} />
          <StateSelect label="State" name="field_awnQn" value={str('field_awnQn')} onChange={v => setVal('field_awnQn', v)} />
        </fieldset>
      ) : (
        <>
          <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <legend>Residential Address</legend>
            <TextField label="Address Line 1" name="field_EyzGY" required multiline colSpan2 value={str('field_EyzGY')} onChange={v => setVal('field_EyzGY', v)} />
            <TextField label="Address Line 2" name="field_ZgAeb" multiline colSpan2 value={str('field_ZgAeb')} onChange={v => setVal('field_ZgAeb', v)} />
            <TextField label="Suburb" name="field_hDLfK" value={str('field_hDLfK')} onChange={v => setVal('field_hDLfK', v)} />
            <TextField label="Zipcode" name="field_ILniz" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('field_ILniz')} onChange={v => setVal('field_ILniz', v)} />
            <StateSelect label="State" name="field_LhAeY" value={str('field_LhAeY')} onChange={v => setVal('field_LhAeY', v)} />
          </fieldset>

          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <legend>Banking Details</legend>
            <TextField label="BSB (Make sure it is correct !)" name="BSB" required inputMode="numeric" minLength={6} maxLength={7} pattern="[0-9\s-]{6,7}" placeholder="062-000" value={str('BSB')} onChange={v => setVal('BSB', v)} />
            <TextField label="Account No (Make sure it is correct !)" name="Account_No" required inputMode="numeric" maxLength={20} pattern="[0-9\s-]{4,20}" value={str('Account_No')} onChange={v => setVal('Account_No', v)} />
            <TextField label="Bank Name" name="bank_name" value={str('bank_name')} onChange={v => setVal('bank_name', v)} />
          </fieldset>

          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <legend>Tax &amp; Referral Details</legend>
            <TextField label="TFN" name="TFN" inputMode="numeric" minLength={8} maxLength={11} pattern="[0-9\s-]{8,11}" value={str('TFN')} onChange={v => setVal('TFN', v)} />
            <TextField label="Referred By" name="Refferred_By" value={str('Refferred_By')} onChange={v => setVal('Refferred_By', v)} />
          </fieldset>

          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <legend>Spouse &amp; Place of Origin</legend>
            <RadioGroupField
              label="Do You Have Spouse?"
              name="Do_You_Have_Spouse"
              required
              value={str('Do_You_Have_Spouse')}
              options={['YES', 'NO']}
              onChange={v => setVal('Do_You_Have_Spouse', v)}
            />
            {hasSpouse && (
              <>
                <TextField label="Spouse First Name" name="s_first_name" required value={str('s_first_name')} onChange={v => setVal('s_first_name', v)} />
                <TextField label="Spouse Last Name" name="s_last_name" required value={str('s_last_name')} onChange={v => setVal('s_last_name', v)} />
                <TextField label="Spouse Date of Birth" name="s_dob" type="date" required value={str('s_dob')} onChange={v => setVal('s_dob', v)} />
              </>
            )}
            <CountrySelect label="Place of Origin — Country" name="origin_country" value={str('origin_country')} onChange={v => setVal('origin_country', v)} />
            <TextField label="Place of Origin — State" name="origin_state" value={str('origin_state')} onChange={v => setVal('origin_state', v)} />
            <TextField label="Place of Origin — City" name="origin_city" value={str('origin_city')} onChange={v => setVal('origin_city', v)} />
            <SelectField label="Preferred Language" name="preferred_language" required value={str('preferred_language')} options={PREFERRED_LANGUAGES} onChange={v => setVal('preferred_language', v)} />
          </fieldset>
        </>
      )}

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>ABN Details &amp; Signature</legend>
        <TextField label="Start Date for ABN" name="abn_start_date" type="date" required value={str('abn_start_date')} onChange={v => setVal('abn_start_date', v)} />
        <SelectField label="Reason you require ABN" name="abn_reason" value={str('abn_reason')} options={ABN_REASONS} onChange={v => setVal('abn_reason', v)} />
        {isOtherReason && (
          <TextField label="Other (Please specify)" name="abn_reason_other" required colSpan2 value={str('abn_reason_other')} onChange={v => setVal('abn_reason_other', v)} />
        )}
        <RadioGroupField
          label="Do you also wish to register for GST?"
          name="register_gst"
          value={str('register_gst')}
          options={['YES', 'NO (I m Not Sure)']}
          onChange={v => setVal('register_gst', v)}
        />
        <CheckboxField name="Authorizes" required checked={bool('Authorizes')} onChange={v => setVal('Authorizes', v)}>
          I do hereby agree and authorise M/s Raikan Corporation Pty Ltd to act on my behalf for this ABN registration.
        </CheckboxField>
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            Signature <span className="text-rose-500">*</span>
          </label>
          <SignatureField name="signature" required value={str('signature')} onChange={v => setVal('signature', v)} />
        </div>
      </fieldset>
    </LegacyFormShell>
  );
}
