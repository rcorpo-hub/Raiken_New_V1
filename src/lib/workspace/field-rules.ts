export type ComparisonLogic =
  | 'equal'
  | 'not_equal'
  | 'contains'
  | 'not_contains'
  | 'greater_than'
  | 'less_than'
  | 'greater_than_or_equal'
  | 'less_than_or_equal'
  | 'empty'
  | 'not_empty';

export type ConditionRule = {
  field: string;
  logic?: ComparisonLogic;
  value?: string;
  fieldAnd?: string;
  logicAnd?: ComparisonLogic;
  valueAnd?: string;
  andMethod?: 'and' | 'or';
};

export type VisibilityConfig = {
  action: 'show' | 'hide';
  trigger?: 'all' | 'one';
  rules: ConditionRule[];
};

export type FieldRuleSpec = {
  key: string;
  label: string;
  type?: 'text' | 'email' | 'tel' | 'number' | 'currency' | 'date' | 'textarea' | 'select' | 'checkbox' | 'radio' | 'signature' | 'file';
  required?: boolean;
  optionalWhen?: {trigger?: 'all' | 'one'; rules: ConditionRule[]};
  minLength?: number;
  maxLength?: number;
  minNumber?: number;
  maxNumber?: number;
  digitMask?: string; // e.g. '999999999' or '9999'
  digitRange?: {min: number; max: number}; // e.g. TFN 8-9 digits
  lessThanField?: string;
  visibility?: VisibilityConfig;
  parentKey?: string;
};

export function interpolateTags(template: string, values: Record<string, unknown>): string {
  return String(template || '').replace(/\{([^}]+)\}/g, (_, rawName: string) => {
    const key = rawName.trim();
    const val = values[key];
    if (Array.isArray(val)) return val.map(String).join(', ');
    if (val === null || val === undefined) return '';
    return String(val);
  });
}

export function compareRuleValues(leftRaw: unknown, logic: ComparisonLogic = 'equal', rightRaw = ''): boolean {
  const left = String(leftRaw ?? '').trim();
  const right = String(rightRaw ?? '').trim();
  switch (logic) {
    case 'equal':
      return left === right;
    case 'not_equal':
      return left !== right;
    case 'contains':
      return left.includes(right);
    case 'not_contains':
      return !left.includes(right);
    case 'greater_than':
      return left !== '' && Number.isFinite(Number(left)) && Number.isFinite(Number(right)) && Number(left) > Number(right);
    case 'less_than':
      return left !== '' && Number.isFinite(Number(left)) && Number.isFinite(Number(right)) && Number(left) < Number(right);
    case 'greater_than_or_equal':
      return left !== '' && Number.isFinite(Number(left)) && Number.isFinite(Number(right)) && Number(left) >= Number(right);
    case 'less_than_or_equal':
      return left !== '' && Number.isFinite(Number(left)) && Number.isFinite(Number(right)) && Number(left) <= Number(right);
    case 'empty':
      return left === '';
    case 'not_empty':
      return left !== '';
    default:
      return false;
  }
}

export function evaluateRule(rule: ConditionRule, values: Record<string, unknown>): boolean {
  if (!rule.field) return false;
  const firstRight = interpolateTags(rule.value ?? '', values);
  const first = compareRuleValues(values[rule.field], rule.logic || 'equal', firstRight);
  if (!rule.fieldAnd) return first;
  // Fixes raiken-forms omission: interpolate {tags} on the second condition branch too.
  const secondRight = interpolateTags(rule.valueAnd ?? '', values);
  const second = compareRuleValues(values[rule.fieldAnd], rule.logicAnd || 'equal', secondRight);
  return rule.andMethod === 'or' ? (first || second) : (first && second);
}

export function evaluateConditions(
  rules: ConditionRule[],
  trigger: 'all' | 'one' = 'all',
  values: Record<string, unknown>,
): boolean {
  const valid = rules.filter(r => Boolean(r.field));
  if (!valid.length) return false;
  return trigger === 'one'
    ? valid.some(r => evaluateRule(r, values))
    : valid.every(r => evaluateRule(r, values));
}

export function isFieldVisible(
  spec: FieldRuleSpec,
  values: Record<string, unknown>,
  specMap: Map<string, FieldRuleSpec>,
  visited = new Set<string>(),
): boolean {
  if (visited.has(spec.key)) return true;
  visited.add(spec.key);
  if (spec.parentKey) {
    const parent = specMap.get(spec.parentKey);
    if (parent && !isFieldVisible(parent, values, specMap, visited)) return false;
  }
  if (!spec.visibility) return true;
  const matched = evaluateConditions(spec.visibility.rules, spec.visibility.trigger || 'all', values);
  return spec.visibility.action === 'show' ? matched : !matched;
}

/** Fixes raiken-forms' inverted may_be_empty check: optionalWhen returning true means optional. */
export function isFieldRequired(spec: FieldRuleSpec, values: Record<string, unknown>): boolean {
  if (!spec.required) return false;
  if (spec.optionalWhen && evaluateConditions(spec.optionalWhen.rules, spec.optionalWhen.trigger || 'one', values)) {
    return false;
  }
  return true;
}

export function clearHiddenValues(
  specs: FieldRuleSpec[],
  input: Record<string, unknown>,
): Record<string, unknown> {
  const result = {...input};
  const map = new Map(specs.map(s => [s.key, s]));
  for (let pass = 0; pass < 4; pass++) {
    let changed = false;
    for (const spec of specs) {
      if (!isFieldVisible(spec, result, map) && result[spec.key] !== undefined && result[spec.key] !== '') {
        result[spec.key] = spec.type === 'checkbox' ? false : '';
        changed = true;
      }
    }
    if (!changed) break;
  }
  return result;
}

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim();
  return trimmed.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function isValidPhone(value: string): boolean {
  const trimmed = value.trim();
  if (!/^[+()0-9\s.\-]{5,30}$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 6 && digits.length <= 15;
}

export function isValidNumeric(value: string): boolean {
  const cleaned = value.trim().replace(/[$,\s]/g, '');
  return cleaned !== '' && /^-?\d+(?:\.\d+)?$/.test(cleaned) && Number.isFinite(Number(cleaned));
}

export function isValidCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function normalizeDigits(value: string): string {
  return value.replace(/[\s-]+/g, '').trim();
}

export function validateFieldValue(
  spec: FieldRuleSpec,
  rawValue: unknown,
  allValues: Record<string, unknown> = {},
): string | null {
  const required = isFieldRequired(spec, allValues);

  if (spec.type === 'checkbox') {
    if (required && rawValue !== true) return `Please confirm ${spec.label}.`;
    return null;
  }

  const isEmpty = rawValue === undefined || rawValue === null ||
    (typeof rawValue === 'string' && !rawValue.trim()) ||
    (Array.isArray(rawValue) && rawValue.length === 0);

  if (isEmpty) {
    return required ? `Please complete ${spec.label}.` : null;
  }

  if (Array.isArray(rawValue)) return null;
  const str = String(rawValue).trim();

  if (spec.type === 'email' && !isValidEmail(str)) {
    return 'Please enter a valid email address.';
  }
  if (spec.type === 'tel' && !isValidPhone(str)) {
    return 'Please enter a valid phone number.';
  }
  if (spec.type === 'date' && !isValidCalendarDate(str)) {
    return 'Please enter a valid date.';
  }
  if ((spec.type === 'number' || spec.type === 'currency') && !isValidNumeric(str)) {
    return 'Please enter a valid number.';
  }
  if (spec.minLength !== undefined && str.length < spec.minLength) {
    return `Please enter at least ${spec.minLength} characters.`;
  }
  if (spec.maxLength !== undefined && str.length > spec.maxLength) {
    return `Please enter no more than ${spec.maxLength} characters.`;
  }
  if (spec.digitMask && /^9+$/.test(spec.digitMask)) {
    const digits = normalizeDigits(str);
    if (!new RegExp(`^\\d{${spec.digitMask.length}}$`).test(digits)) {
      return `Please enter exactly ${spec.digitMask.length} digits.`;
    }
  }
  if (spec.digitRange) {
    const digits = normalizeDigits(str);
    if (!new RegExp(`^\\d{${spec.digitRange.min},${spec.digitRange.max}}$`).test(digits)) {
      return spec.digitRange.min === spec.digitRange.max
        ? `Please enter exactly ${spec.digitRange.min} digits.`
        : `Please enter between ${spec.digitRange.min} and ${spec.digitRange.max} digits.`;
    }
  }
  if (spec.minNumber !== undefined && isValidNumeric(str) && Number(str.replace(/[$,\s]/g, '')) < spec.minNumber) {
    return `Please enter a value of at least ${spec.minNumber}.`;
  }
  if (spec.maxNumber !== undefined && isValidNumeric(str) && Number(str.replace(/[$,\s]/g, '')) > spec.maxNumber) {
    return `Please enter a value no greater than ${spec.maxNumber}.`;
  }
  if (spec.lessThanField) {
    const limitRaw = allValues[spec.lessThanField];
    if (limitRaw !== undefined && limitRaw !== '' && isValidNumeric(str) && isValidNumeric(String(limitRaw))) {
      const valNum = Number(str.replace(/[$,\s]/g, ''));
      const limitNum = Number(String(limitRaw).replace(/[$,\s]/g, ''));
      if (valNum >= limitNum) return `Please enter a value below ${limitNum}.`;
    }
  }
  if (spec.type === 'signature') {
    const isPng = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(str);
    const isTyped = str.startsWith('typed:');
    if (isTyped) {
      if (str.slice(6).trim().length < 2) return 'Please enter your full name for the signature.';
    } else if (!isPng && str.length < 2) {
      return 'Please draw or type your signature.';
    }
  }
  return null;
}
