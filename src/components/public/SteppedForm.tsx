'use client';

import {useEffect, useId, useRef, useState, type FormEvent, type FormHTMLAttributes} from 'react';
import {ArrowLeft, ArrowRight, Check} from 'lucide-react';
import {buildFormSteps} from '@/lib/workspace/form-steps';
import FormCompletionTime from './FormCompletionTime';

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type Answer = {label: string; value: string};
type Props = Omit<FormHTMLAttributes<HTMLFormElement>, 'onSubmit'> & {
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  errorFieldIds?: string[];
  firstStepSize?: number;
};

/** Presentation only: existing form state, validation rules and submission handlers stay intact. */
export default function SteppedForm({children, className = '', onSubmit, errorFieldIds = [], firstStepSize, ...props}: Props) {
  const {steps, messages, actions} = buildFormSteps(children, firstStepSize);
  const [page, setPage] = useState(0);
  const [review, setReview] = useState<Answer[][]>([]);
  const form = useRef<HTMLFormElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const pending = useRef(false);
  const hasNavigated = useRef(false);
  const uid = useId();
  const current = Math.min(page, steps.length);
  const isReview = current === steps.length;
  const errorKey = errorFieldIds.join('\0');

  // Associate the original legacy labels with their inputs without altering answer keys.
  useEffect(() => {
    form.current?.querySelectorAll<HTMLElement>('[data-form-question]').forEach((question, index) => {
      const inputs = question.querySelectorAll<Control>('input, select, textarea');
      if (inputs.length !== 1) return;
      const input = inputs[0];
      if (!input.id) input.id = `${uid}-question-${index}`;
      const label = question.querySelector('label');
      if (label && !label.htmlFor) label.htmlFor = input.id;
    });
  });

  useEffect(() => {
    if (!hasNavigated.current) return;
    heading.current?.focus({preventScroll: true});
    form.current?.scrollIntoView({block: 'start', behavior: 'instant'});
  }, [current]);

  useEffect(() => {
    if (!errorKey) return;
    const ids = new Set(errorKey.split('\0'));
    const input = Array.from(form.current?.querySelectorAll<Control>('input,select,textarea') || []).find(control => ids.has(control.id));
    const step = input?.closest<HTMLElement>('[data-form-step]');
    if (!input || !step) return;
    hasNavigated.current = true;
    setPage(Number(step.dataset.formStep));
    requestAnimationFrame(() => input.focus());
  }, [errorKey]);

  function go(next: number) {hasNavigated.current = true; setPage(next);}
  function invalidStep(index: number): Control | undefined {
    return Array.from(form.current?.querySelectorAll<Control>(`[data-form-step="${index}"] input, [data-form-step="${index}"] select, [data-form-step="${index}"] textarea`) || [])
      .find(input => !input.disabled && !input.checkValidity());
  }
  function showInvalid(index: number, input: Control) {
    go(index);
    requestAnimationFrame(() => {input.focus(); input.reportValidity();});
  }
  function readAnswers(): Answer[][] {
    return steps.map((_, index) => Array.from(form.current?.querySelectorAll<HTMLElement>(`[data-form-step="${index}"] [data-form-question]`) || []).map(question => {
      const inputs = Array.from(question.querySelectorAll<Control>('input, select, textarea'));
      const label = question.querySelector('label')?.cloneNode(true) as HTMLLabelElement | undefined;
      label?.querySelectorAll('input,select,textarea').forEach(control => control.remove());
      const value = inputs.filter(input => input.type !== 'radio' || (input as HTMLInputElement).checked).map(input => {
        if (input.type === 'checkbox') return (input as HTMLInputElement).checked ? 'Yes' : 'No';
        if (input.type === 'file') {
          const files = Array.from((input as HTMLInputElement).files || []);
          return files.map(f => f.name).join(', ');
        }
        if (input instanceof HTMLSelectElement) return input.value ? input.selectedOptions[0]?.textContent || input.value : '';
        if (input.type === 'radio') return input.closest('label')?.textContent?.trim() || input.value;
        if (input.value.startsWith('data:image/png;base64,')) return 'Drawn signature provided';
        if (input.value.startsWith('typed:')) return `Typed signature: ${input.value.slice(6).trim()}`;
        return input.value;
      }).filter(Boolean).join(', ');
      return {label: label?.textContent?.trim().replace(/\s+/g, ' ') || inputs[0]?.name || 'Answer', value: value || 'Not provided'};
    }));
  }
  function next() {
    const invalid = invalidStep(current);
    if (invalid) {showInvalid(current, invalid); return;}
    if (current + 1 === steps.length) setReview(readAnswers());
    go(current + 1);
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    if (!isReview) {next(); return;}
    for (let index = 0; index < steps.length; index++) {
      const invalid = invalidStep(index);
      if (invalid) {showInvalid(index, invalid); return;}
    }
    pending.current = true;
    try {await onSubmit?.(event);} finally {pending.current = false;}
  }

  return <form {...props} ref={form} noValidate onSubmit={submit} className={`guided-form ${className}`} onKeyDown={event => {
    props.onKeyDown?.(event);
    if (event.defaultPrevented) return;
    // Enter moves forward; on review, submission requires activating the final button.
    if (event.key === 'Enter' && !event.nativeEvent.isComposing && event.target instanceof HTMLInputElement && !['checkbox', 'radio'].includes(event.target.type)) {
      event.preventDefault(); if (!isReview) next();
    }
  }}>
    <header className="guided-form-header">
      {current === 0 && <FormCompletionTime/>}
      <h2 ref={heading} tabIndex={-1}>{isReview ? 'Check your answers' : steps[current]?.title}</h2>
      <p>{isReview ? 'Check each section before sending. You can still change your answers.' : 'Complete this section to continue. You can go back at any time.'}</p>
    </header>
    {messages.length > 0 && <div role="alert" className="guided-form-messages">{messages}</div>}
    {steps.map((step, index) => <section key={index} data-form-step={index} hidden={current !== index} aria-label={step.title} className="guided-form-step">
      {step.questions.map((question, questionIndex) => <div key={questionIndex} data-form-question className="guided-form-question">{question.before}{question.content}{question.after}</div>)}
    </section>)}
    {isReview && <div className="guided-form-review">{steps.map((step, index) => <details key={index} open={index === 0}>
      <summary><Check size={16}/><span>{index + 1}. {step.title}</span></summary>
      <dl>{review[index]?.map((answer, answerIndex) => <div key={answerIndex}><dt>{answer.label}</dt><dd>{answer.value}</dd></div>)}</dl>
      <button type="button" onClick={() => go(index)} aria-label={`Change section ${index + 1}: ${step.title}`}>Change answers <ArrowRight size={16}/></button>
    </details>)}</div>}
    <footer className="guided-form-navigation">
      {current > 0 && <button type="button" className="guided-form-back" onClick={() => go(current - 1)} disabled={pending.current}><ArrowLeft size={17}/>Back</button>}
      {!isReview ? <button type="button" className="guided-form-next" onClick={next}>{current + 1 === steps.length ? 'Review answers' : 'Next'}<ArrowRight size={17}/></button>
        : <div className="guided-form-submit">{actions}</div>}
    </footer>
    <p className="guided-form-note">Your form is sent only when you submit on the final step. Keep this page open until then.</p>
  </form>;
}
