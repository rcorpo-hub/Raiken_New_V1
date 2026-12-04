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
import FileUploadField, {uploadFormFiles} from '@/components/public/FileUploadField';
import {getApplicant} from '@/lib/workspace/applicant';
import {PREFERRED_LANGUAGES} from '@/lib/workspace/au-countries';
import {useFormSubmit} from '@/lib/workspace/submit-form';

const INITIAL_DATA = (): Record<string, string | boolean> => ({
  officeemail: 'r@rcorpo.com',
  first_name: '',
  last_name: '',
  Date_of_Birth: '',
  Contact_No: '',
  email: '',
  Refferred_By: '',
  'addressline-1': '',
  'addressline-2': '',
  suburb: '',
  zipcode: '',
  state: '',
  TFN: '',
  BSB: '',
  Account_No: '',
  bank_name: '',
  Do_You_Have_Spouse: 'no',
  s_first_name: '',
  s_last_name: '',
  s_dob: '',
  origin_country: '',
  origin_state: '',
  origin_city: '',
  preferred_language: '',
  want_appointment: 'No',
  pref_1: '',
  pref_2: '',
  pref_3: '',
  appointment_for: '',
  appointment_type: '',
  photo_id_confirmed: false,
  Authorize: false,
  field_cXXvh: false,
  signature: '',
  submission_date: new Date().toISOString().slice(0, 10),
});

export default function NewIndividualClientFormPage() {
  const submitForm = useFormSubmit();
  const [formData, setFormData] = useState<Record<string, string | boolean>>(INITIAL_DATA);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [reference, setReference] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const str = (key: string) => String(formData[key] ?? '');
  const bool = (key: string) => formData[key] === true;
  const setVal = (key: string, value: string | boolean) =>
    setFormData(prev => ({...prev, [key]: value}));

  const hasSpouse = str('Do_You_Have_Spouse').toLowerCase() === 'yes';
  const wantsAppointment = str('want_appointment').toLowerCase() === 'yes';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMessage('');

    try {
      const uploadedFiles = await uploadFormFiles('new-individual-client-form', [
        {fieldKey: 'file', files: attachedFiles},
      ]);

      const cleaned: Record<string, unknown> = {...formData};
      if (!hasSpouse) {
        cleaned.s_first_name = '';
        cleaned.s_last_name = '';
        cleaned.s_dob = '';
      }
      if (!wantsAppointment) {
        cleaned.pref_1 = '';
        cleaned.pref_2 = '';
        cleaned.pref_3 = '';
        cleaned.appointment_for = '';
        cleaned.appointment_type = '';
      }
      if (uploadedFiles.length) {
        cleaned.file = uploadedFiles.map(f => f.originalName).join(', ');
      }

      const res = await submitForm('/api/forms/new-individual-client-form/submissions', {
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
      badge="Official Raikan Form 627 · 256-Bit SSL Transmission"
      title="New Individual Client Form"
      status={status}
      reference={reference}
      errorMessage={errorMessage}
      onReset={() => {
        setStatus('idle');
        setFormData(INITIAL_DATA());
        setAttachedFiles([]);
      }}
      onSubmit={handleSubmit}
    >
      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Personal &amp; Contact Details</legend>
        <BranchOfficeSelect value={str('officeemail')} onChange={v => setVal('officeemail', v)} />
        <TextField label="First Name" name="first_name" required value={str('first_name')} onChange={v => setVal('first_name', v)} />
        <TextField label="Last Name" name="last_name" required value={str('last_name')} onChange={v => setVal('last_name', v)} />
        <TextField label="Date of Birth" name="Date_of_Birth" type="date" value={str('Date_of_Birth')} onChange={v => setVal('Date_of_Birth', v)} />
        <TextField label="Contact No" name="Contact_No" type="tel" required value={str('Contact_No')} onChange={v => setVal('Contact_No', v)} />
        <TextField label="Email Address" name="email" type="email" required value={str('email')} onChange={v => setVal('email', v)} />
        <TextField label="Referred By" name="Refferred_By" value={str('Refferred_By')} onChange={v => setVal('Refferred_By', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Residential Address</legend>
        <TextField label="Address Line 1" name="addressline-1" required multiline colSpan2 value={str('addressline-1')} onChange={v => setVal('addressline-1', v)} />
        <TextField label="Address Line 2" name="addressline-2" multiline colSpan2 value={str('addressline-2')} onChange={v => setVal('addressline-2', v)} />
        <TextField label="Suburb" name="suburb" value={str('suburb')} onChange={v => setVal('suburb', v)} />
        <TextField label="Zip Code" name="zipcode" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('zipcode')} onChange={v => setVal('zipcode', v)} />
        <StateSelect label="State" name="state" required value={str('state')} onChange={v => setVal('state', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Tax &amp; Banking Details</legend>
        <TextField label="TFN" name="TFN" required inputMode="numeric" minLength={8} maxLength={11} pattern="[0-9\s-]{8,11}" value={str('TFN')} onChange={v => setVal('TFN', v)} />
        <TextField label="BSB (Make sure it is correct !)" name="BSB" required inputMode="numeric" minLength={6} maxLength={7} pattern="[0-9\s-]{6,7}" placeholder="062-000" value={str('BSB')} onChange={v => setVal('BSB', v)} />
        <TextField label="Account No (Make sure it is correct !)" name="Account_No" required inputMode="numeric" maxLength={20} pattern="[0-9\s-]{4,20}" value={str('Account_No')} onChange={v => setVal('Account_No', v)} />
        <TextField label="Bank Name" name="bank_name" value={str('bank_name')} onChange={v => setVal('bank_name', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Spouse &amp; Background</legend>
        <SelectField
          label="Do You Have Spouse?"
          name="Do_You_Have_Spouse"
          value={str('Do_You_Have_Spouse')}
          options={[{value: 'no', label: 'No'}, {value: 'yes', label: 'Yes'}]}
          onChange={v => setVal('Do_You_Have_Spouse', v)}
        />
        {hasSpouse && (
          <>
            <TextField label="Spouse First Name" name="s_first_name" required value={str('s_first_name')} onChange={v => setVal('s_first_name', v)} />
            <TextField label="Spouse Last Name" name="s_last_name" required value={str('s_last_name')} onChange={v => setVal('s_last_name', v)} />
            <TextField label="Spouse Date of Birth" name="s_dob" type="date" value={str('s_dob')} onChange={v => setVal('s_dob', v)} />
          </>
        )}
        <CountrySelect label="Place of Origin — Country" name="origin_country" value={str('origin_country')} onChange={v => setVal('origin_country', v)} />
        <TextField label="Place of Origin — State" name="origin_state" value={str('origin_state')} onChange={v => setVal('origin_state', v)} />
        <TextField label="Place of Origin — City" name="origin_city" value={str('origin_city')} onChange={v => setVal('origin_city', v)} />
        <SelectField label="Preferred Language" name="preferred_language" value={str('preferred_language')} options={PREFERRED_LANGUAGES} onChange={v => setVal('preferred_language', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Appointment &amp; Photo ID</legend>
        <RadioGroupField
          label="I want to book appointment?"
          name="want_appointment"
          required
          value={str('want_appointment')}
          options={['Yes', 'No']}
          onChange={v => setVal('want_appointment', v)}
        />
        {wantsAppointment && (
          <>
            <TextField label="1st Preference" name="pref_1" value={str('pref_1')} onChange={v => setVal('pref_1', v)} />
            <TextField label="2nd Preference" name="pref_2" value={str('pref_2')} onChange={v => setVal('pref_2', v)} />
            <TextField label="3rd Preference" name="pref_3" value={str('pref_3')} onChange={v => setVal('pref_3', v)} />
            <TextField label="Booking Appointment For" name="appointment_for" value={str('appointment_for')} onChange={v => setVal('appointment_for', v)} />
            <TextField label="Type of Appointment" name="appointment_type" value={str('appointment_type')} onChange={v => setVal('appointment_type', v)} />
          </>
        )}
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            Please Upload Photo ID <span className="text-rose-500">*</span>
          </label>
          <FileUploadField name="file" files={attachedFiles} onChange={setAttachedFiles} />
        </div>
        <CheckboxField name="photo_id_confirmed" required checked={bool('photo_id_confirmed')} onChange={v => setVal('photo_id_confirmed', v)}>
          I have uploaded Photo ID
        </CheckboxField>
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Authorisation &amp; Signature</legend>
        <CheckboxField name="Authorize" required checked={bool('Authorize')} onChange={v => setVal('Authorize', v)}>
          I do hereby agree and authorizes M/s Raikan Corporation Pty Ltd (Mr. Bhavesh Chaudhari) to act and manage my tax affairs untill further written instruction to revoke this authorization.
        </CheckboxField>
        <CheckboxField name="field_cXXvh" required checked={bool('field_cXXvh')} onChange={v => setVal('field_cXXvh', v)}>
          I have read and agree to the Privacy Policy
        </CheckboxField>
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            Signature <span className="text-rose-500">*</span>
          </label>
          <SignatureField name="signature" required value={str('signature')} onChange={v => setVal('signature', v)} />
        </div>
        <TextField label="Submission Date" name="submission_date" type="date" value={str('submission_date')} onChange={v => setVal('submission_date', v)} />
      </fieldset>
    </LegacyFormShell>
  );
}
