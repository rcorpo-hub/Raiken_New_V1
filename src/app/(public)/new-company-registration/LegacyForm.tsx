'use client';

import React, {useState} from 'react';
import {
  BranchOfficeSelect,
  CountrySelect,
  LegacyFormShell,
  RepeaterControls,
  StateSelect,
  TextField,
} from '@/components/public/LegacyFieldPrimitives';
import {getApplicant} from '@/lib/workspace/applicant';
import {useFormSubmit} from '@/lib/workspace/submit-form';

type DirectorItem = {
  Directors_first_name: string;
  Directors_Middle_Name: string;
  Directors_Surname: string;
  field_YCjxq: string;
  field_NDdNJ: string;
  field_UaDMx: string;
  field_WsBGu: string;
  field_FIdbw: string;
  Directors_Date_of_Birth: string;
  Directors_Place_of_Birth: string;
  Directors_Country_of_Birth: string;
  Directors_Email_address: string;
  Directors_phone_number: string;
  Directors_Tax_File_Number: string;
  Directors_Number_Percentage_of_shares: string;
};

type ShareholderItem = {
  name: string;
  address: string;
  shares: string;
};

const emptyDirector = (): DirectorItem => ({
  Directors_first_name: '',
  Directors_Middle_Name: '',
  Directors_Surname: '',
  field_YCjxq: '',
  field_NDdNJ: '',
  field_UaDMx: '',
  field_WsBGu: '',
  field_FIdbw: '',
  Directors_Date_of_Birth: '',
  Directors_Place_of_Birth: '',
  Directors_Country_of_Birth: 'Australia',
  Directors_Email_address: '',
  Directors_phone_number: '',
  Directors_Tax_File_Number: '',
  Directors_Number_Percentage_of_shares: '',
});

const emptyShareholder = (): ShareholderItem => ({
  name: '',
  address: '',
  shares: '',
});

const INITIAL_DATA = (): Record<string, string> => ({
  Select_Branch_Office: 'r@rcorpo.com',
  email: '',
  Name_of_the_Company: '',
  The_registration_State_of_the_company: '',
  Address_Line_1: '',
  Address_Line_2: '',
  Suburb: '',
  zipcode: '',
  State: '',
  Companys_email: '',
  Companys_contact_number: '',
  Main_Business_Activity: '',
  From_which_date_you_require_your_Australian_Business_Number_to_be_activated_: '',
  Principal_Place_of_Business: '',
  Principal_Address_Line_1: '',
  Principal_Address_Line_2: '',
  Principal_Suburb: '',
  Principal_Zipcode: '',
  Principal_State: '',
});

export default function NewCompanyRegistrationPage() {
  const submitForm = useFormSubmit();
  const [formData, setFormData] = useState<Record<string, string>>(INITIAL_DATA);
  const [directors, setDirectors] = useState<DirectorItem[]>([emptyDirector()]);
  const [shareholders, setShareholders] = useState<ShareholderItem[]>([emptyShareholder()]);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [reference, setReference] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const str = (key: string) => formData[key] || '';
  const setVal = (key: string, value: string) =>
    setFormData(prev => ({...prev, [key]: value}));

  const updateDirector = (idx: number, field: keyof DirectorItem, val: string) => {
    setDirectors(prev => prev.map((d, i) => (i === idx ? {...d, [field]: val} : d)));
  };

  const updateShareholder = (idx: number, field: keyof ShareholderItem, val: string) => {
    setShareholders(prev => prev.map((s, i) => (i === idx ? {...s, [field]: val} : s)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMessage('');

    try {
      const answers = {
        ...formData,
        Directors_first_name: directors[0]?.Directors_first_name || '',
        directors,
        shareholders: shareholders.filter(s => s.name || s.address || s.shares),
      };

      const res = await submitForm('/api/forms/new-company-registration/submissions', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          branch_code: 'ADE',
          applicant: getApplicant(answers),
          answers,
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
      badge="Official Raikan Form 995 · 256-Bit SSL Transmission"
      title="New Company Registration"
      status={status}
      reference={reference}
      errorMessage={errorMessage}
      onReset={() => {
        setStatus('idle');
        setFormData(INITIAL_DATA());
        setDirectors([emptyDirector()]);
        setShareholders([emptyShareholder()]);
      }}
      onSubmit={handleSubmit}
    >
      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Company Details</legend>
        <BranchOfficeSelect name="Select_Branch_Office" label="Branch Office" value={str('Select_Branch_Office')} onChange={v => setVal('Select_Branch_Office', v)} />
        <TextField label="Email" name="email" type="email" required value={str('email')} onChange={v => setVal('email', v)} />
        <TextField label="Name of the Company (Subject to availability)" name="Name_of_the_Company" required value={str('Name_of_the_Company')} onChange={v => setVal('Name_of_the_Company', v)} />
        <StateSelect label="The registration State of the company" name="The_registration_State_of_the_company" required value={str('The_registration_State_of_the_company')} onChange={v => setVal('The_registration_State_of_the_company', v)} />
      </fieldset>

      <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Registered Office Address</legend>
        <TextField label="Address Line 1" name="Address_Line_1" required multiline colSpan2 value={str('Address_Line_1')} onChange={v => setVal('Address_Line_1', v)} />
        <TextField label="Address Line 2" name="Address_Line_2" multiline colSpan2 value={str('Address_Line_2')} onChange={v => setVal('Address_Line_2', v)} />
        <TextField label="Suburb" name="Suburb" value={str('Suburb')} onChange={v => setVal('Suburb', v)} />
        <TextField label="Zipcode" name="zipcode" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('zipcode')} onChange={v => setVal('zipcode', v)} />
        <StateSelect label="State" name="State" value={str('State')} onChange={v => setVal('State', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Company Contact Details</legend>
        <TextField label="Company's Email" name="Companys_email" type="email" value={str('Companys_email')} onChange={v => setVal('Companys_email', v)} />
        <TextField label="Company's Contact Number" name="Companys_contact_number" type="tel" required value={str('Companys_contact_number')} onChange={v => setVal('Companys_contact_number', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Business Activity</legend>
        <TextField label="Main Business Activity" name="Main_Business_Activity" value={str('Main_Business_Activity')} onChange={v => setVal('Main_Business_Activity', v)} />
        <TextField
          label="From which date you require your Australian Business Number to be activated?"
          name="From_which_date_you_require_your_Australian_Business_Number_to_be_activated_"
          type="date"
          value={str('From_which_date_you_require_your_Australian_Business_Number_to_be_activated_')}
          onChange={v => setVal('From_which_date_you_require_your_Australian_Business_Number_to_be_activated_', v)}
        />
      </fieldset>

      <fieldset data-form-step-size={6} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Principal Place of Business</legend>
        <TextField label="Principal Place of Business" name="Principal_Place_of_Business" colSpan2 value={str('Principal_Place_of_Business')} onChange={v => setVal('Principal_Place_of_Business', v)} />
        <TextField label="Principal Address Line 1" name="Principal_Address_Line_1" multiline colSpan2 value={str('Principal_Address_Line_1')} onChange={v => setVal('Principal_Address_Line_1', v)} />
        <TextField label="Principal Address Line 2" name="Principal_Address_Line_2" multiline colSpan2 value={str('Principal_Address_Line_2')} onChange={v => setVal('Principal_Address_Line_2', v)} />
        <TextField label="Principal Suburb" name="Principal_Suburb" value={str('Principal_Suburb')} onChange={v => setVal('Principal_Suburb', v)} />
        <TextField label="Principal Zipcode" name="Principal_Zipcode" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('Principal_Zipcode')} onChange={v => setVal('Principal_Zipcode', v)} />
        <StateSelect label="Principal State" name="Principal_State" value={str('Principal_State')} onChange={v => setVal('Principal_State', v)} />
      </fieldset>

      {directors.map((dir, idx) => (
        <React.Fragment key={`dir-${idx}`}>
          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <legend>{`Director ${idx + 1}: Name & Date of Birth`}</legend>
            <TextField label="First Name" name={`dir_${idx}_first`} required value={dir.Directors_first_name} onChange={v => updateDirector(idx, 'Directors_first_name', v)} />
            <TextField label="Middle Name" name={`dir_${idx}_middle`} value={dir.Directors_Middle_Name} onChange={v => updateDirector(idx, 'Directors_Middle_Name', v)} />
            <TextField label="Last Name" name={`dir_${idx}_surname`} required value={dir.Directors_Surname} onChange={v => updateDirector(idx, 'Directors_Surname', v)} />
            <TextField label="Date of Birth" name={`dir_${idx}_dob`} type="date" required value={dir.Directors_Date_of_Birth} onChange={v => updateDirector(idx, 'Directors_Date_of_Birth', v)} />
          </fieldset>

          <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <legend>{`Director ${idx + 1}: Address`}</legend>
            <TextField label="Directors Address Line 1" name={`dir_${idx}_addr1`} required multiline colSpan2 value={dir.field_YCjxq} onChange={v => updateDirector(idx, 'field_YCjxq', v)} />
            <TextField label="Directors Address Line 2" name={`dir_${idx}_addr2`} multiline colSpan2 value={dir.field_NDdNJ} onChange={v => updateDirector(idx, 'field_NDdNJ', v)} />
            <TextField label="Directors Suburb" name={`dir_${idx}_suburb`} value={dir.field_UaDMx} onChange={v => updateDirector(idx, 'field_UaDMx', v)} />
            <TextField label="Directors Zipcode" name={`dir_${idx}_zip`} inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={dir.field_WsBGu} onChange={v => updateDirector(idx, 'field_WsBGu', v)} />
            <StateSelect label="Directors State" name={`dir_${idx}_state`} value={dir.field_FIdbw} onChange={v => updateDirector(idx, 'field_FIdbw', v)} />
          </fieldset>

          <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <legend>{`Director ${idx + 1}: Birth & Contact Details`}</legend>
            <TextField label="Place of Birth" name={`dir_${idx}_pob`} required value={dir.Directors_Place_of_Birth} onChange={v => updateDirector(idx, 'Directors_Place_of_Birth', v)} />
            <CountrySelect label="Country of Birth" name={`dir_${idx}_cob`} required value={dir.Directors_Country_of_Birth} onChange={v => updateDirector(idx, 'Directors_Country_of_Birth', v)} />
            <TextField label="E-mail Address" name={`dir_${idx}_email`} type="email" required value={dir.Directors_Email_address} onChange={v => updateDirector(idx, 'Directors_Email_address', v)} />
            <TextField label="Phone Number" name={`dir_${idx}_phone`} type="tel" required value={dir.Directors_phone_number} onChange={v => updateDirector(idx, 'Directors_phone_number', v)} />
            <TextField label="Tax File Number" name={`dir_${idx}_tfn`} required inputMode="numeric" minLength={8} maxLength={11} pattern="[0-9\s-]{8,11}" value={dir.Directors_Tax_File_Number} onChange={v => updateDirector(idx, 'Directors_Tax_File_Number', v)} />
            <TextField label="Directors Number/Percentage of shares" name={`dir_${idx}_shares`} required value={dir.Directors_Number_Percentage_of_shares} onChange={v => updateDirector(idx, 'Directors_Number_Percentage_of_shares', v)} />
            {idx === directors.length - 1 && (
              <div className="sm:col-span-2">
                <RepeaterControls
                  itemLabel="Director"
                  count={directors.length}
                  onAdd={() => setDirectors(prev => [...prev, emptyDirector()])}
                  onRemoveLast={() => setDirectors(prev => prev.slice(0, -1))}
                />
              </div>
            )}
          </fieldset>
        </React.Fragment>
      ))}

      {shareholders.map((sh, idx) => (
        <fieldset key={`sh-${idx}`} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <legend>Shareholder {idx + 1}</legend>
          <TextField label="Shareholder Full Name / Entity" name={`sh_${idx}_name`} value={sh.name} onChange={v => updateShareholder(idx, 'name', v)} />
          <TextField label="Number / Percentage of Shares" name={`sh_${idx}_shares`} value={sh.shares} onChange={v => updateShareholder(idx, 'shares', v)} />
          <TextField label="Shareholder Address" name={`sh_${idx}_addr`} multiline colSpan2 value={sh.address} onChange={v => updateShareholder(idx, 'address', v)} />
          {idx === shareholders.length - 1 && (
            <div className="sm:col-span-2">
              <RepeaterControls
                itemLabel="Shareholder"
                count={shareholders.length}
                onAdd={() => setShareholders(prev => [...prev, emptyShareholder()])}
                onRemoveLast={() => setShareholders(prev => prev.slice(0, -1))}
              />
            </div>
          )}
        </fieldset>
      ))}
    </LegacyFormShell>
  );
}
