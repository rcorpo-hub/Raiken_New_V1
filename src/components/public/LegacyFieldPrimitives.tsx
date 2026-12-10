'use client';

import React from 'react';
import {AlertCircle, ArrowLeft, CheckCircle2, Plus, Send, ShieldCheck, Trash2} from 'lucide-react';
import Link from 'next/link';
import SteppedForm from './SteppedForm';
import {AU_STATES, BRANCH_OFFICE_OPTIONS, COUNTRIES_LIST} from '@/lib/workspace/au-countries';

const inputCls =
  'w-full bg-gray-50 border border-gray-300 rounded-lg px-4 py-2.5 text-sm text-gray-900 focus:bg-white focus:outline-none focus:border-[#087caa]';
const labelCls = 'block text-xs font-bold uppercase tracking-wider text-gray-700 mb-2';

export function LegacyFormShell({
  badge,
  title,
  subtitle,
  status,
  reference,
  errorMessage,
  onReset,
  onSubmit,
  firstStepSize,
  children,
}: {
  badge: string;
  title: string;
  subtitle?: string;
  status: 'idle' | 'submitting' | 'success' | 'error';
  reference: string | null;
  errorMessage: string;
  onReset: () => void;
  onSubmit: (e: React.FormEvent) => void;
  firstStepSize?: number;
  children: React.ReactNode;
}) {
  return (
    <div className="w-full font-sans bg-[#fafafa] min-h-screen py-16 sm:py-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <Link
          href="/forms"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#087caa] hover:underline mb-8"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Forms Directory
        </Link>

        <div className="text-center mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-100 text-[#087caa] text-xs font-semibold mb-3">
            <ShieldCheck className="w-3.5 h-3.5 text-[#087caa]" />
            {badge}
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 tracking-tight mb-2">
            {title}
          </h1>
          <div className="w-16 h-1 bg-[#087caa] mx-auto mb-4" />
          <p className="text-sm text-gray-600 max-w-xl mx-auto">
            {subtitle || 'Please complete the fields below. All information is handled with statutory privacy compliance.'}
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-8 sm:p-10 shadow-xs">
          {status === 'success' ? (
            <div className="text-center py-10">
              <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-5">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Form Received Successfully</h2>
              <p className="text-sm text-gray-600 max-w-md mx-auto mb-6">
                Your submission for <strong>{title}</strong> has been logged with our advisory team.
              </p>
              <div className="inline-block bg-gray-100 border border-gray-200 rounded-lg px-6 py-3 text-sm font-mono text-gray-800 mb-8">
                Reference: <strong className="text-[#087caa]">{reference}</strong>
              </div>
              <div>
                <button
                  type="button"
                  onClick={onReset}
                  className="px-6 py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider text-[#087caa] bg-cyan-50 hover:bg-cyan-100 border border-cyan-200 transition-colors"
                >
                  Submit Another Form
                </button>
              </div>
            </div>
          ) : (
            <SteppedForm onSubmit={onSubmit} firstStepSize={firstStepSize} className="space-y-6">
              {status === 'error' && (
                <div role="alert" className="p-4 rounded-lg bg-rose-50 border border-rose-200 flex items-center gap-3 text-rose-800 text-sm">
                  <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {children}

              <div className="pt-4 border-t border-gray-200">
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="inline-flex items-center gap-2 px-8 py-3.5 rounded-lg text-sm font-bold uppercase tracking-wider text-white bg-[#087caa] hover:bg-[#065b7d] shadow-sm transition-all disabled:opacity-70"
                >
                  <Send className="w-4 h-4" />
                  {status === 'submitting' ? 'Submitting Form...' : 'Submit Form'}
                </button>
              </div>
            </SteppedForm>
          )}
        </div>
      </div>
    </div>
  );
}

export function Req({required}: {required?: boolean}) {
  return required ? <span className="text-rose-500"> *</span> : null;
}

export function BranchOfficeSelect({
  name = 'officeemail',
  label = 'Select Branch Office',
  value,
  required = true,
  onChange,
}: {
  name?: string;
  label?: string;
  value: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label className={labelCls}>
        {label}
        <Req required={required} />
      </label>
      <select
        name={name}
        required={required}
        value={value}
        onChange={e => onChange(e.target.value)}
        className={inputCls}
      >
        <option value="">Please select</option>
        {BRANCH_OFFICE_OPTIONS.map(opt => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function TextField({
  label,
  name,
  value,
  onChange,
  required,
  type = 'text',
  placeholder,
  minLength,
  maxLength,
  pattern,
  inputMode,
  colSpan2,
  multiline,
}: {
  label: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: 'text' | 'email' | 'tel' | 'date' | 'number';
  placeholder?: string;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  colSpan2?: boolean;
  multiline?: boolean;
}) {
  return (
    <div className={colSpan2 ? 'sm:col-span-2' : undefined}>
      <label className={labelCls}>
        {label}
        <Req required={required} />
      </label>
      {multiline ? (
        <textarea
          name={name}
          rows={3}
          required={required}
          maxLength={maxLength ?? 12000}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder ?? label}
          className={inputCls}
        />
      ) : (
        <input
          name={name}
          type={type}
          required={required}
          minLength={minLength ?? (type === 'tel' ? 6 : undefined)}
          maxLength={maxLength ?? (type === 'tel' ? 30 : type === 'email' ? 254 : 500)}
          pattern={pattern ?? (type === 'tel' ? '[+()0-9\\s.\\-]{5,30}' : undefined)}
          inputMode={inputMode}
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={placeholder ?? label}
          className={inputCls}
        />
      )}
    </div>
  );
}

export function SelectField({
  label,
  name,
  value,
  options,
  required,
  onChange,
  colSpan2,
}: {
  label: string;
  name?: string;
  value: string;
  options: ReadonlyArray<string | {value: string; label: string}>;
  required?: boolean;
  onChange: (value: string) => void;
  colSpan2?: boolean;
}) {
  return (
    <div className={colSpan2 ? 'sm:col-span-2' : undefined}>
      <label className={labelCls}>
        {label}
        <Req required={required} />
      </label>
      <select
        name={name}
        required={required}
        value={value}
        onChange={e => onChange(e.target.value)}
        className={inputCls}
      >
        <option value="">Please select</option>
        {options.map(opt => {
          const val = typeof opt === 'string' ? opt : opt.value;
          const lbl = typeof opt === 'string' ? opt : opt.label;
          return (
            <option key={val} value={val}>
              {lbl}
            </option>
          );
        })}
      </select>
    </div>
  );
}

export function RadioGroupField({
  label,
  name,
  value,
  options,
  required,
  onChange,
  colSpan2 = true,
}: {
  label: string;
  name: string;
  value: string;
  options: ReadonlyArray<string | {value: string; label: string}>;
  required?: boolean;
  onChange: (value: string) => void;
  colSpan2?: boolean;
}) {
  return (
    <div className={colSpan2 ? 'sm:col-span-2' : undefined}>
      <label className={labelCls}>
        {label}
        <Req required={required} />
      </label>
      <div className="flex flex-wrap gap-3">
        {options.map(opt => {
          const val = typeof opt === 'string' ? opt : opt.value;
          const lbl = typeof opt === 'string' ? opt : opt.label;
          const selected = value === val;
          return (
            <label
              key={val}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm cursor-pointer transition-colors ${
                selected
                  ? 'border-[#087caa] bg-cyan-50 text-[#065b7d] font-semibold'
                  : 'border-gray-300 bg-gray-50 text-gray-800 hover:bg-white'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={val}
                required={required}
                checked={selected}
                onChange={() => onChange(val)}
                className="accent-[#087caa]"
              />
              <span>{lbl}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function CheckboxField({
  name,
  checked,
  required,
  onChange,
  children,
}: {
  name: string;
  checked: boolean;
  required?: boolean;
  onChange: (checked: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="sm:col-span-2">
      <label className="flex items-start gap-3 rounded-lg border border-gray-200 bg-gray-50 p-3.5 text-sm text-gray-800 cursor-pointer hover:bg-white">
        <input
          type="checkbox"
          name={name}
          required={required}
          checked={checked}
          onChange={e => onChange(e.target.checked)}
          className="mt-0.5 h-4 w-4 shrink-0 accent-[#087caa]"
        />
        <span className="leading-relaxed">
          {children}
          <Req required={required} />
        </span>
      </label>
    </div>
  );
}

export function StateSelect({
  label = 'State',
  name,
  value,
  required,
  onChange,
}: {
  label?: string;
  name?: string;
  value: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <SelectField
      label={label}
      name={name}
      value={value}
      options={AU_STATES}
      required={required}
      onChange={onChange}
    />
  );
}

export function CountrySelect({
  label = 'Country',
  name,
  value,
  required,
  onChange,
}: {
  label?: string;
  name?: string;
  value: string;
  required?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <SelectField
      label={label}
      name={name}
      value={value}
      options={COUNTRIES_LIST}
      required={required}
      onChange={onChange}
    />
  );
}

export function RepeaterControls({
  itemLabel,
  count,
  max = 20,
  onAdd,
  onRemoveLast,
}: {
  itemLabel: string;
  count: number;
  max?: number;
  onAdd: () => void;
  onRemoveLast?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 pt-2">
      {count < max && (
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#087caa] bg-cyan-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-[#087caa] hover:bg-cyan-100 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add another {itemLabel} ({count}/{max})
        </button>
      )}
      {onRemoveLast && count > 1 && (
        <button
          type="button"
          onClick={onRemoveLast}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Remove last {itemLabel}
        </button>
      )}
    </div>
  );
}

BranchOfficeSelect.isFormQuestion = true;
TextField.isFormQuestion = true;
SelectField.isFormQuestion = true;
RadioGroupField.isFormQuestion = true;
CheckboxField.isFormQuestion = true;
StateSelect.isFormQuestion = true;
CountrySelect.isFormQuestion = true;
