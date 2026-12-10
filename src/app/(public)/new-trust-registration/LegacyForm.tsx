'use client';

import React, {useState} from 'react';
import {
  BranchOfficeSelect,
  LegacyFormShell,
  RepeaterControls,
  SelectField,
  StateSelect,
  TextField,
} from '@/components/public/LegacyFieldPrimitives';
import {getApplicant} from '@/lib/workspace/applicant';
import {useFormSubmit} from '@/lib/workspace/submit-form';

type IndividualPersonItem = {
  first_name: string;
  middle_name: string;
  last_name: string;
  addr_1: string;
  addr_2: string;
  suburb: string;
  zipcode: string;
  state: string;
};

type CorporateEntityItem = {
  company_name: string;
  acn: string;
  addr_1: string;
  addr_2: string;
  suburb: string;
  zipcode: string;
  state: string;
};

const emptyIndividual = (): IndividualPersonItem => ({
  first_name: '',
  middle_name: '',
  last_name: '',
  addr_1: '',
  addr_2: '',
  suburb: '',
  zipcode: '',
  state: '',
});

const emptyCorporate = (): CorporateEntityItem => ({
  company_name: '',
  acn: '',
  addr_1: '',
  addr_2: '',
  suburb: '',
  zipcode: '',
  state: '',
});

const hasAnyValue = (obj: Record<string, string>) =>
  Object.values(obj).some(v => v.trim() !== '');

const INITIAL_DATA = (): Record<string, string> => ({
  Select_Branch_Office: 'r@rcorpo.com',
  email: '',
  What_kind_of_trust_you_wish_to_register: '',
  Trust_Name: '',
  Address_Line_1: '',
  Address_Line_2: '',
  Suburb: '',
  zipcode: '',
  State: '',
  What_date_your_trust_deed_you_wish_to_be_established: '',
  The_registration_State_of_the_company: '',
  Settlor_first_name: '',
  Settlor_Middle_Name: '',
  Settlor_last_name: '',
  Settlor_Address_Line_1: '',
  Settlor_Address_Line_2: '',
  Settlor_Suburb: '',
  Settlor_Zipcode: '',
  Settlor_State: '',
  Number_of_Trustees: '1',
  Number_of_Beneficiaries: '1',
});

export default function NewTrustRegistrationPage() {
  const submitForm = useFormSubmit();
  const [formData, setFormData] = useState<Record<string, string>>(INITIAL_DATA);
  const [individualTrustees, setIndividualTrustees] = useState<IndividualPersonItem[]>([emptyIndividual()]);
  const [corporateTrustees, setCorporateTrustees] = useState<CorporateEntityItem[]>([emptyCorporate()]);
  const [individualBeneficiaries, setIndividualBeneficiaries] = useState<IndividualPersonItem[]>([emptyIndividual()]);
  const [corporateBeneficiaries, setCorporateBeneficiaries] = useState<CorporateEntityItem[]>([emptyCorporate()]);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [reference, setReference] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const str = (key: string) => formData[key] || '';
  const setVal = (key: string, value: string) =>
    setFormData(prev => ({...prev, [key]: value}));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMessage('');

    try {
      const answers = {
        ...formData,
        individual_trustees: individualTrustees.filter(hasAnyValue),
        corporate_trustees: corporateTrustees.filter(hasAnyValue),
        individual_beneficiaries: individualBeneficiaries.filter(hasAnyValue),
        corporate_beneficiaries: corporateBeneficiaries.filter(hasAnyValue),
      };

      const res = await submitForm('/api/forms/new-trust-registration/submissions', {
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
      badge="Official Raikan Form 1055 · 256-Bit SSL Transmission"
      title="New Trust Registration"
      status={status}
      reference={reference}
      errorMessage={errorMessage}
      onReset={() => {
        setStatus('idle');
        setFormData(INITIAL_DATA());
        setIndividualTrustees([emptyIndividual()]);
        setCorporateTrustees([emptyCorporate()]);
        setIndividualBeneficiaries([emptyIndividual()]);
        setCorporateBeneficiaries([emptyCorporate()]);
      }}
      onSubmit={handleSubmit}
    >
      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Trust Details</legend>
        <BranchOfficeSelect name="Select_Branch_Office" label="Branch Office" value={str('Select_Branch_Office')} onChange={v => setVal('Select_Branch_Office', v)} />
        <TextField label="Email" name="email" type="email" required value={str('email')} onChange={v => setVal('email', v)} />
        <SelectField
          label="What kind of trust you wish to register?"
          name="What_kind_of_trust_you_wish_to_register"
          value={str('What_kind_of_trust_you_wish_to_register')}
          options={['Family Trust', 'Unit Trust', 'Hybrid Trust']}
          onChange={v => setVal('What_kind_of_trust_you_wish_to_register', v)}
        />
        <TextField label="Trust Name" name="Trust_Name" required value={str('Trust_Name')} onChange={v => setVal('Trust_Name', v)} />
      </fieldset>

      <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Address Details</legend>
        <TextField label="Address Line 1" name="Address_Line_1" required multiline colSpan2 value={str('Address_Line_1')} onChange={v => setVal('Address_Line_1', v)} />
        <TextField label="Address Line 2" name="Address_Line_2" multiline colSpan2 value={str('Address_Line_2')} onChange={v => setVal('Address_Line_2', v)} />
        <TextField label="Suburb" name="Suburb" value={str('Suburb')} onChange={v => setVal('Suburb', v)} />
        <TextField label="Zipcode" name="zipcode" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('zipcode')} onChange={v => setVal('zipcode', v)} />
        <StateSelect label="State" name="State" value={str('State')} onChange={v => setVal('State', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Trust Registration Details</legend>
        <TextField
          label="What date your trust deed you wish to be established?"
          name="What_date_your_trust_deed_you_wish_to_be_established"
          type="date"
          value={str('What_date_your_trust_deed_you_wish_to_be_established')}
          onChange={v => setVal('What_date_your_trust_deed_you_wish_to_be_established', v)}
        />
        <StateSelect label="The registration State of the company" name="The_registration_State_of_the_company" required value={str('The_registration_State_of_the_company')} onChange={v => setVal('The_registration_State_of_the_company', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Settlor Name</legend>
        <TextField label="Settlor First Name" name="Settlor_first_name" value={str('Settlor_first_name')} onChange={v => setVal('Settlor_first_name', v)} />
        <TextField label="Settlor Middle Name" name="Settlor_Middle_Name" value={str('Settlor_Middle_Name')} onChange={v => setVal('Settlor_Middle_Name', v)} />
        <TextField label="Settlor Last Name" name="Settlor_last_name" value={str('Settlor_last_name')} onChange={v => setVal('Settlor_last_name', v)} />
      </fieldset>

      <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Settlor Address</legend>
        <TextField label="Settlor Address Line 1" name="Settlor_Address_Line_1" multiline colSpan2 value={str('Settlor_Address_Line_1')} onChange={v => setVal('Settlor_Address_Line_1', v)} />
        <TextField label="Settlor Address Line 2" name="Settlor_Address_Line_2" multiline colSpan2 value={str('Settlor_Address_Line_2')} onChange={v => setVal('Settlor_Address_Line_2', v)} />
        <TextField label="Settlor Suburb" name="Settlor_Suburb" value={str('Settlor_Suburb')} onChange={v => setVal('Settlor_Suburb', v)} />
        <TextField label="Settlor Zipcode" name="Settlor_Zipcode" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={str('Settlor_Zipcode')} onChange={v => setVal('Settlor_Zipcode', v)} />
        <StateSelect label="Settlor State" name="Settlor_State" value={str('Settlor_State')} onChange={v => setVal('Settlor_State', v)} />
      </fieldset>

      <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <legend>Trustee Details</legend>
        <TextField label="Number of Trustees" name="Number_of_Trustees" required value={str('Number_of_Trustees')} onChange={v => setVal('Number_of_Trustees', v)} />
      </fieldset>

      {individualTrustees.map((t, idx) => {
        const started = hasAnyValue(t);
        return (
          <React.Fragment key={`ind-tr-${idx}`}>
            <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <legend>{`Individual Trustee ${idx + 1}: Name`}</legend>
              <TextField label="First Name" name={`ind_tr_${idx}_first`} required={started} value={t.first_name} onChange={v => setIndividualTrustees(prev => prev.map((x, i) => (i === idx ? {...x, first_name: v} : x)))} />
              <TextField label="Middle Name" name={`ind_tr_${idx}_mid`} value={t.middle_name} onChange={v => setIndividualTrustees(prev => prev.map((x, i) => (i === idx ? {...x, middle_name: v} : x)))} />
              <TextField label="Last Name" name={`ind_tr_${idx}_last`} required={started} value={t.last_name} onChange={v => setIndividualTrustees(prev => prev.map((x, i) => (i === idx ? {...x, last_name: v} : x)))} />
            </fieldset>

            <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <legend>{`Individual Trustee ${idx + 1}: Address`}</legend>
              <TextField label="Trustees Address Line 1" name={`ind_tr_${idx}_a1`} required={started} multiline colSpan2 value={t.addr_1} onChange={v => setIndividualTrustees(prev => prev.map((x, i) => (i === idx ? {...x, addr_1: v} : x)))} />
              <TextField label="Trustees Address Line 2" name={`ind_tr_${idx}_a2`} multiline colSpan2 value={t.addr_2} onChange={v => setIndividualTrustees(prev => prev.map((x, i) => (i === idx ? {...x, addr_2: v} : x)))} />
              <TextField label="Trustees Suburb" name={`ind_tr_${idx}_suburb`} value={t.suburb} onChange={v => setIndividualTrustees(prev => prev.map((x, i) => (i === idx ? {...x, suburb: v} : x)))} />
              <TextField label="Trustees Zipcode" name={`ind_tr_${idx}_zip`} inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={t.zipcode} onChange={v => setIndividualTrustees(prev => prev.map((x, i) => (i === idx ? {...x, zipcode: v} : x)))} />
              <StateSelect label="Trustees State" name={`ind_tr_${idx}_state`} value={t.state} onChange={v => setIndividualTrustees(prev => prev.map((x, i) => (i === idx ? {...x, state: v} : x)))} />
              {idx === individualTrustees.length - 1 && (
                <div className="sm:col-span-2">
                  <RepeaterControls
                    itemLabel="Individual Trustee"
                    count={individualTrustees.length}
                    onAdd={() => setIndividualTrustees(prev => [...prev, emptyIndividual()])}
                    onRemoveLast={() => setIndividualTrustees(prev => prev.slice(0, -1))}
                  />
                </div>
              )}
            </fieldset>
          </React.Fragment>
        );
      })}

      {corporateTrustees.map((t, idx) => {
        const started = hasAnyValue(t);
        return (
          <React.Fragment key={`corp-tr-${idx}`}>
            <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <legend>{`Corporate Trustee ${idx + 1}: Company Details`}</legend>
              <TextField label="Company Name" name={`corp_tr_${idx}_name`} required={started} value={t.company_name} onChange={v => setCorporateTrustees(prev => prev.map((x, i) => (i === idx ? {...x, company_name: v} : x)))} />
              <TextField label="ACN" name={`corp_tr_${idx}_acn`} required={started} inputMode="numeric" minLength={9} maxLength={12} pattern="[0-9\s-]{9,12}" value={t.acn} onChange={v => setCorporateTrustees(prev => prev.map((x, i) => (i === idx ? {...x, acn: v} : x)))} />
            </fieldset>

            <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <legend>{`Corporate Trustee ${idx + 1}: Address`}</legend>
              <TextField label="Corporate Trustees Address Line 1" name={`corp_tr_${idx}_a1`} required={started} multiline colSpan2 value={t.addr_1} onChange={v => setCorporateTrustees(prev => prev.map((x, i) => (i === idx ? {...x, addr_1: v} : x)))} />
              <TextField label="Corporate Trustees Address Line 2" name={`corp_tr_${idx}_a2`} multiline colSpan2 value={t.addr_2} onChange={v => setCorporateTrustees(prev => prev.map((x, i) => (i === idx ? {...x, addr_2: v} : x)))} />
              <TextField label="Corporate Trustees Suburb" name={`corp_tr_${idx}_suburb`} value={t.suburb} onChange={v => setCorporateTrustees(prev => prev.map((x, i) => (i === idx ? {...x, suburb: v} : x)))} />
              <TextField label="Corporate Trustees Zipcode" name={`corp_tr_${idx}_zip`} inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={t.zipcode} onChange={v => setCorporateTrustees(prev => prev.map((x, i) => (i === idx ? {...x, zipcode: v} : x)))} />
              <StateSelect label="Corporate Trustees State" name={`corp_tr_${idx}_state`} value={t.state} onChange={v => setCorporateTrustees(prev => prev.map((x, i) => (i === idx ? {...x, state: v} : x)))} />
              {idx === corporateTrustees.length - 1 && (
                <div className="sm:col-span-2">
                  <RepeaterControls
                    itemLabel="Corporate Trustee"
                    count={corporateTrustees.length}
                    onAdd={() => setCorporateTrustees(prev => [...prev, emptyCorporate()])}
                    onRemoveLast={() => setCorporateTrustees(prev => prev.slice(0, -1))}
                  />
                </div>
              )}
            </fieldset>
          </React.Fragment>
        );
      })}

      <fieldset className="grid grid-cols-1 gap-6">
        <legend>Beneficiaries Overview</legend>
        <TextField label="Number of Beneficiaries" name="Number_of_Beneficiaries" required value={str('Number_of_Beneficiaries')} onChange={v => setVal('Number_of_Beneficiaries', v)} />
      </fieldset>

      {individualBeneficiaries.map((b, idx) => {
        const started = hasAnyValue(b);
        return (
          <React.Fragment key={`ind-ben-${idx}`}>
            <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <legend>{`Individual Beneficiary ${idx + 1}: Name`}</legend>
              <TextField label="First Name" name={`ind_ben_${idx}_first`} required={started} value={b.first_name} onChange={v => setIndividualBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, first_name: v} : x)))} />
              <TextField label="Middle Name" name={`ind_ben_${idx}_mid`} value={b.middle_name} onChange={v => setIndividualBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, middle_name: v} : x)))} />
              <TextField label="Last Name" name={`ind_ben_${idx}_last`} required={started} value={b.last_name} onChange={v => setIndividualBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, last_name: v} : x)))} />
            </fieldset>

            <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <legend>{`Individual Beneficiary ${idx + 1}: Address`}</legend>
              <TextField label="Address Line 1" name={`ind_ben_${idx}_a1`} required={started} multiline colSpan2 value={b.addr_1} onChange={v => setIndividualBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, addr_1: v} : x)))} />
              <TextField label="Address Line 2" name={`ind_ben_${idx}_a2`} multiline colSpan2 value={b.addr_2} onChange={v => setIndividualBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, addr_2: v} : x)))} />
              <TextField label="Suburb" name={`ind_ben_${idx}_suburb`} value={b.suburb} onChange={v => setIndividualBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, suburb: v} : x)))} />
              <TextField label="Zipcode" name={`ind_ben_${idx}_zip`} inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={b.zipcode} onChange={v => setIndividualBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, zipcode: v} : x)))} />
              <StateSelect label="State" name={`ind_ben_${idx}_state`} value={b.state} onChange={v => setIndividualBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, state: v} : x)))} />
              {idx === individualBeneficiaries.length - 1 && (
                <div className="sm:col-span-2">
                  <RepeaterControls
                    itemLabel="Individual Beneficiary"
                    count={individualBeneficiaries.length}
                    onAdd={() => setIndividualBeneficiaries(prev => [...prev, emptyIndividual()])}
                    onRemoveLast={() => setIndividualBeneficiaries(prev => prev.slice(0, -1))}
                  />
                </div>
              )}
            </fieldset>
          </React.Fragment>
        );
      })}

      {corporateBeneficiaries.map((b, idx) => {
        const started = hasAnyValue(b);
        return (
          <React.Fragment key={`corp-ben-${idx}`}>
            <fieldset className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <legend>{`Corporate Beneficiary ${idx + 1}: Company Details`}</legend>
              <TextField label="Company Name" name={`corp_ben_${idx}_name`} required={started} value={b.company_name} onChange={v => setCorporateBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, company_name: v} : x)))} />
              <TextField label="ACN" name={`corp_ben_${idx}_acn`} required={started} inputMode="numeric" minLength={9} maxLength={12} pattern="[0-9\s-]{9,12}" value={b.acn} onChange={v => setCorporateBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, acn: v} : x)))} />
            </fieldset>

            <fieldset data-form-step-size={5} className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <legend>{`Corporate Beneficiary ${idx + 1}: Address`}</legend>
              <TextField label="Address Line 1" name={`corp_ben_${idx}_a1`} required={started} multiline colSpan2 value={b.addr_1} onChange={v => setCorporateBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, addr_1: v} : x)))} />
              <TextField label="Address Line 2" name={`corp_ben_${idx}_a2`} multiline colSpan2 value={b.addr_2} onChange={v => setCorporateBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, addr_2: v} : x)))} />
              <TextField label="Suburb" name={`corp_ben_${idx}_suburb`} value={b.suburb} onChange={v => setCorporateBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, suburb: v} : x)))} />
              <TextField label="Zipcode" name={`corp_ben_${idx}_zip`} inputMode="numeric" maxLength={4} pattern="[0-9]{4}" value={b.zipcode} onChange={v => setCorporateBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, zipcode: v} : x)))} />
              <StateSelect label="State" name={`corp_ben_${idx}_state`} value={b.state} onChange={v => setCorporateBeneficiaries(prev => prev.map((x, i) => (i === idx ? {...x, state: v} : x)))} />
              {idx === corporateBeneficiaries.length - 1 && (
                <div className="sm:col-span-2">
                  <RepeaterControls
                    itemLabel="Corporate Beneficiary"
                    count={corporateBeneficiaries.length}
                    onAdd={() => setCorporateBeneficiaries(prev => [...prev, emptyCorporate()])}
                    onRemoveLast={() => setCorporateBeneficiaries(prev => prev.slice(0, -1))}
                  />
                </div>
              )}
            </fieldset>
          </React.Fragment>
        );
      })}
    </LegacyFormShell>
  );
}
