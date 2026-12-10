import {Children, Fragment, isValidElement, type ReactElement, type ReactNode} from 'react';

type Element = ReactElement<{children?: ReactNode; type?: string; name?: string; role?: string; 'data-form-step-size'?: number}>;
export type FormQuestion = {content: ReactNode; section: string; stepSize?: number; before: ReactNode[]; after: ReactNode[]};
export type FormStep = {title: string; questions: FormQuestion[]};

export function textContent(node: ReactNode): string {
  return Children.toArray(node).map(child => typeof child === 'string' || typeof child === 'number'
    ? String(child) : isValidElement(child) ? textContent((child as Element).props.children) : '').join(' ').replace(/\s+/g, ' ').trim();
}

function controls(node: ReactNode): Element[] {
  return Children.toArray(node).flatMap(child => {
    if (!isValidElement(child)) return [];
    const element = child as Element;
    if (['input', 'select', 'textarea'].includes(String(element.type))) return element.props.type === 'hidden' ? [] : [element];
    if (typeof element.type === 'function' && (element.type as {isFormQuestion?: boolean}).isFormQuestion) return [element];
    return controls(element.props.children);
  });
}

function containsSubmit(node: ReactNode): boolean {
  return Children.toArray(node).some(child => isValidElement(child) && (
    child.type === 'button' && (child as Element).props.type !== 'button' ||
    containsSubmit((child as Element).props.children)
  ));
}

/** Unwrap layout grids, retaining each question, radio group, instructions and totals.
 * The original controlled elements and callbacks remain the source of truth.
 */
export function buildFormSteps(children: ReactNode, firstStepSize = 4): {steps: FormStep[]; messages: ReactNode[]; actions: ReactNode[]} {
  const questions: FormQuestion[] = [];
  const messages: ReactNode[] = [];
  const actions: ReactNode[] = [];
  let pending: ReactNode[] = [];
  let section = '';
  let sectionStepSize: number | undefined;
  function walk(node: ReactNode) {
    Children.forEach(node, child => {
      if (child === null || child === undefined || typeof child === 'boolean') return;
      if (isValidElement(child)) {
        const element = child as Element;
        const fields = controls(element);
        if (containsSubmit(element)) {
          if (!fields.length) actions.push(element);
          else walk(element.props.children);
          return;
        }
        const radioGroup = fields.length > 0 && fields.every(field => field.props.type === 'radio' && field.props.name === fields[0].props.name);
        if (element.type === 'fieldset' && !radioGroup) {
          // A form can opt a related section into one larger screen without changing other forms.
          const previousStepSize = sectionStepSize;
          sectionStepSize = element.props['data-form-step-size'];
          walk(element.props.children);
          sectionStepSize = previousStepSize;
          return;
        }
        if (fields.length === 1 || radioGroup) {
          questions.push({content: element, section, stepSize: sectionStepSize, before: pending, after: []}); pending = []; return;
        }
        if (fields.length > 1 || element.type === Fragment) {walk(element.props.children); return;}
        if (/^h[2-6]$/.test(String(element.type)) || element.type === 'legend') {
          if (pending.length && questions.length) {questions[questions.length - 1].after.push(...pending); pending = [];}
          section = textContent(element).replace(/^\d+\.\s*/, ''); return;
        }
        if (element.props.role === 'alert' || /rose/.test(String((element.props as {className?: string}).className))) {messages.push(element); return;}
      }
      // Instructions before the next question; trailing totals stay with their section.
      pending.push(child);
    });
  }
  walk(children);
  if (pending.length && questions.length) questions[questions.length - 1].after.push(...pending);
  const steps: FormStep[] = [];
  for (const question of questions) {
    question.before = Children.toArray(question.before);
    question.after = Children.toArray(question.after);
    let step = steps.at(-1);
    const stepSize = question.stepSize ?? (steps.length === 1 ? firstStepSize : 4);
    if (!step || step.questions.length >= stepSize || question.section !== step.questions[0].section) {
      step = {title: question.section || 'Your details', questions: []}; steps.push(step);
    }
    step.questions.push(question);
  }
  // Give flat legacy schemas useful headings without changing any field or answer key.
  steps.forEach((step, index) => {
    if (step.title !== 'Your details') return;
    const labels = step.questions.map(question => textContent(question.content)).join(' ').toLowerCase();
    step.title = /bsb|bank|account no|tfn/.test(labels) ? 'Tax and banking details'
      : /address|suburb|postcode|zip code/.test(labels) ? 'Address details'
      : /signature|authoriz|declar/.test(labels) ? 'Final details'
      : index === 0 ? 'Getting started' : /email|phone|contact/.test(labels) ? 'Contact details' : 'More about you';
  });
  return {steps, messages: Children.toArray(messages), actions: Children.toArray(actions)};
}
