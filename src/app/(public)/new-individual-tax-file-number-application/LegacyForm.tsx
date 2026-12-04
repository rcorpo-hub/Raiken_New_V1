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
import {useFormSubmit} from '@/lib/workspace/submit-form';

type PreviousNameEntry = {
  title: string;
  familyName: string;
  firstGivenName: string;
  otherGivenNames: string;
  typeOfName: string;
};

const emptyPrevName = (): PreviousNameEntry => ({
  title: '',
  familyName: '',
  firstGivenName: '',
  otherGivenNames: '',
  typeOfName: '',
});

const NAME_TYPES = [
  'Name of Birth',
  'Maiden Name',
  'Indigenous Name',
  'Assumed Name (known as)',
  'Previous Married Name',
  'Shortened Name',
  'Anglicised Name',
  'Other Name',
] as const;

const INITIAL_DATA = (): Record<string, string | boolean> => ({
  officeemail: 'r@rcorpo.com',
  first_name: '',
  Middle_Name: '',
  last_name: '',
  email: '',
  Contact_No: '',
  Date_of_Birth: '',
  gender: '',
  address_line_1: '',
  address_line_2: '',
  suburb: '',
  zip_code: '',
  state: '',
  Passport_No: '',
  country_of_passport: '',
  any_other_name: 'NO',
  Number_of_Previous_Name: '1',
  Do_You_Have_Spouse: 'NO',
  s_first_name: '',
  s_last_name: '',
  s_dob: '',
  declaration_1: false,
  declaration_2: false,
  declaration_3: false,
  declaration_4: false,
  declaration_5: false,
  signature: '',
});

export default function NewIndividualTaxFileNumberApplicationPage() {
  const submitForm = useFormSubmit();
  const [formData, setFormData] = useState<Record<string, string | boolean>>(INITIAL_DATA);
  const [previousNames, setPreviousNames] = useState<PreviousNameEntry[]>([
    emptyPrevName(),
    emptyPrevName(),
    emptyPrevName(),
  ]);
  const [passportFiles, setPassportFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [reference, setReference] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const str = (key: string) => String(formData[key] ?? '');
  const bool = (key: string) => formData[key] === true;
  const setVal = (key: string, value: string | boolean) =>
    setFormData(prev => ({...prev, [key]: value}));

  const hasOtherName = str('any_other_name') === 'YES';
  const prevCount = Math.min(3, Math.max(1, Number(str('Number_of_Previous_Name')) || 1));
  const hasSpouse = str('Do_You_Have_Spouse') === 'YES';

  const updatePrevName = (idx: number, field: keyof PreviousNameEntry, val: string) => {
    setPreviousNames(prev => prev.map((item, i) => (i === idx ? {...item, [field]: val} : item)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMessage('');

    try {
      const uploadedFiles = await uploadFormFiles('new-individual-tax-file-number-application', [
        {fieldKey: 'Attach_copy_of_passport', files: passportFiles},
      ]);

      const cleaned: Record<string, unknown> = {...formData};
      if (!hasOtherName) {
        cleaned.Number_of_Previous_Name = '';
        cleaned.previous_names = [];
      } else {
        cleaned.previous_names = previousNames.slice(0, prevCount);
      }
      if (!hasSpouse) {
        cleaned.s_first_name = '';
        cleaned.s_last_name = '';
        cleaned.s_dob = '';
      }
      if (uploadedFiles.length) {
        cleaned.Attach_copy_of_passport = uploadedFiles.map(f => f.originalName).join(', ');
      }

      const res = await submitForm('/api/forms/new-individual-tax-file-number-application/submissions', {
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
      badge="Official Raikan Form 704 · 256-Bit SSL Transmission"
      title="New Individual TFN Application"
      status={status}
      reference={reference}
      errorMessage={errorMessage}
      onReset={() => {
        setStatus('idle');
        setFormData(INITIAL_DATA());
        setPreviousNames([emptyPrevName(), emptyPrevName(), emptyPrevName()]);
        setPassportFiles([]);
      }}
      onSubmit={handleSubmit}
    >
      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Personal &amp; Contact Details</legend>
        <BranchOfficeSelect value={str('officeemail')} onChange={v => setVal('officeemail', v)} />
        <TextField label="First Name" name="first_name" required value={str('first_name')} onChange={v => setVal('first_name', v)} />
        <TextField label="Middle Name" name="Middle_Name" required value={str('Middle_Name')} onChange={v => setVal('Middle_Name', v)} />
        <TextField label="Last Name" name="last_name" required value={str('last_name')} onChange={v => setVal('last_name', v)} />
        <TextField label="Email Address" name="email" type="email" required value={str('email')} onChange={v => setVal('email', v)} />
        <TextField label="Contact No" name="Contact_No" type="tel" required value={str('Contact_No')} onChange={v => setVal('Contact_No', v)} />
        <TextField label="Date of Birth" name="Date_of_Birth" type="date" required value={str('Date_of_Birth')} onChange={v => setVal('Date_of_Birth', v)} />
        <SelectField label="Gender" name="gender" required value={str('gender')} options={['Male', 'Female', 'Indeterminate']} onChange={v => setVal('gender', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Residential Address</legend>
        <TextField label="Address Line 1" name="address_line_1" required multiline colSpan2 value={str('address_line_1')} onChange={v => setVal('address_line_1', v)} />
        <TextField label="Address Line 2" name="address_line_2" required multiline colSpan2 value={str('address_line_2')} onChange={v => setVal('address_line_2', v)} />
        <TextField label="Suburb" name="suburb" value={str('suburb')} onChange={v => setVal('suburb', v)} />
        <TextField label="Zip Code" name="zip_code" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('zip_code')} onChange={v => setVal('zip_code', v)} />
        <StateSelect label="State" name="state" value={str('state')} onChange={v => setVal('state', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Passport &amp; Previous Names</legend>
        <TextField label="Passport No" name="Passport_No" required value={str('Passport_No')} onChange={v => setVal('Passport_No', v)} />
        <CountrySelect label="Country of passport?" name="country_of_passport" required value={str('country_of_passport')} onChange={v => setVal('country_of_passport', v)} />
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2">
            Attach Copy of Passport
          </label>
          <FileUploadField name="Attach_copy_of_passport" files={passportFiles} onChange={setPassportFiles} />
        </div>
        <RadioGroupField
          label="Are you, or have you been known by, any other names?"
          name="any_other_name"
          required
          value={str('any_other_name')}
          options={['YES', 'NO']}
          onChange={v => setVal('any_other_name', v)}
        />
        {hasOtherName && (
          <>
            <SelectField
              label="Number of Previous Name"
              name="Number_of_Previous_Name"
              required
              colSpan2
              value={str('Number_of_Previous_Name')}
              options={['1', '2', '3']}
              onChange={v => setVal('Number_of_Previous_Name', v)}
            />
            {Array.from({length: prevCount}).map((_, idx) => (
              <div key={idx} className="sm:col-span-2 rounded-xl border border-gray-200 bg-gray-50/70 p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <p className="sm:col-span-2 text-xs font-bold uppercase tracking-wider text-[#087caa]">
                  Previous Name {idx + 1}
                </p>
                <SelectField
                  label="Title"
                  name={`prev_title_${idx}`}
                  value={previousNames[idx].title}
                  options={['Mr.', 'Mis.']}
                  onChange={v => updatePrevName(idx, 'title', v)}
                />
                <TextField
                  label="Family name"
                  name={`prev_family_${idx}`}
                  required={idx === 0}
                  value={previousNames[idx].familyName}
                  onChange={v => updatePrevName(idx, 'familyName', v)}
                />
                <TextField
                  label="First given name"
                  name={`prev_first_${idx}`}
                  value={previousNames[idx].firstGivenName}
                  onChange={v => updatePrevName(idx, 'firstGivenName', v)}
                />
                <TextField
                  label="Other given names"
                  name={`prev_other_${idx}`}
                  value={previousNames[idx].otherGivenNames}
                  onChange={v => updatePrevName(idx, 'otherGivenNames', v)}
                />
                <SelectField
                  label="Type of name"
                  name={`prev_type_${idx}`}
                  required={idx === 0}
                  colSpan2
                  value={previousNames[idx].typeOfName}
                  options={NAME_TYPES}
                  onChange={v => updatePrevName(idx, 'typeOfName', v)}
                />
              </div>
            ))}
          </>
        )}
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Spouse, Declarations &amp; Signature</legend>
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
        <CheckboxField name="declaration_1" required checked={bool('declaration_1')} onChange={v => setVal('declaration_1', v)}>
          I declare that the information provided in this TFN application is true and correct.
        </CheckboxField>
        <CheckboxField name="declaration_2" required checked={bool('declaration_2')} onChange={v => setVal('declaration_2', v)}>
          I confirm that I am eligible to apply for an Australian Tax File Number and have provided valid identity details.
        </CheckboxField>
        <CheckboxField name="declaration_3" required checked={bool('declaration_3')} onChange={v => setVal('declaration_3', v)}>
          I authorise Raikan Corporation Pty Ltd to lodge this TFN application with the Australian Taxation Office on my behalf.
        </CheckboxField>
        <CheckboxField name="declaration_4" required checked={bool('declaration_4')} onChange={v => setVal('declaration_4', v)}>
          I understand that giving false or misleading information is a serious offence under Australian law.
        </CheckboxField>
        <CheckboxField name="declaration_5" required checked={bool('declaration_5')} onChange={v => setVal('declaration_5', v)}>
          I have read and agree to the Privacy Policy.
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
