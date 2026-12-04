import 'server-only';
import {createHash} from 'node:crypto';
import type {SupabaseClient} from '@supabase/supabase-js';
import type {ClientIntakeFormData} from '@/conveyancing/types';
import formCatalog from './form-catalog.json';
import {answerText, buildAnswerRows, readableField} from './submission-answers';

export type EmailRow = {
  label: string;
  value: string;
  signatureCid?: string;
  linkHref?: string;
  linkText?: string;
};

export type EmailSection = {
  number: string;
  title: string;
  subheading?: string;
  rows: EmailRow[];
};

export type UploadedEmailFile = {
  id: string;
  originalName: string;
  bytes: number;
  verifiedMime?: string;
};

export type InlineImageAttachment = {
  filename: string;
  content: Buffer;
  contentType: string;
  cid: string;
  contentDisposition: 'inline';
};

export type AdminEmailInput = {
  submissionId: string;
  formSlug: string;
  formTitle: string;
  reference: string;
  submittedAt?: Date | string;
  eyebrow?: string;
  bannerText?: string;
  applicant: {name?: string; email?: string; phone?: string};
  branchCode?: string;
  atAGlanceExtra?: Array<{label: string; value: string}>;
  sections: EmailSection[];
  inlineImages?: InlineImageAttachment[];
};

const GENERAL_ADMIN_RECIPIENTS = ['r@rcorpo.com', 'office@rcorpo.com'] as const;
const CONVEYANCING_ADMIN_RECIPIENTS = ['admin@rcorpo.com', 'admin1@rcorpo.com', 'admin2@rcorpo.com'] as const;
const PLACEHOLDER_EMAILS = new Set(['callback@rcorpo.com', ...GENERAL_ADMIN_RECIPIENTS, ...CONVEYANCING_ADMIN_RECIPIENTS]);

export function adminRecipientsForForm(slug: string): string[] {
  return slug === 'conveyancing-intake'
    ? [...CONVEYANCING_ADMIN_RECIPIENTS]
    : [...GENERAL_ADMIN_RECIPIENTS];
}

export function isValidClientReceiptEmail(email: string | undefined | null): email is string {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return false;
  return !PLACEHOLDER_EMAILS.has(normalized);
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]!));
}

export function formatAdelaideTimestamp(input: Date | string = new Date()): string {
  const date = input instanceof Date ? input : new Date(input);
  const parts = new Intl.DateTimeFormat('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Australia/Adelaide',
  }).formatToParts(Number.isFinite(date.getTime()) ? date : new Date());
  const byType = Object.fromEntries(parts.map(p => [p.type, p.value]));
  const period = (byType.dayPeriod || '').toLowerCase();
  return `${byType.day} ${byType.month} ${byType.year}, ${byType.hour}:${byType.minute} ${period} (Adelaide time)`;
}

function formatOfficeLabel(branchCode?: string): string {
  if (branchCode === 'BNE') return 'Brisbane Office';
  if (branchCode === 'PER') return 'Perth Office';
  return 'Adelaide Office';
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function extractInlinePngSignature(
  dataUrl: string,
  cidPrefix: string,
): InlineImageAttachment | null {
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(dataUrl)) return null;
  const content = Buffer.from(dataUrl.slice(22), 'base64');
  if (content.length < 50 || content.length > 300000) return null;
  const digest = createHash('sha256').update(content).digest('hex').slice(0, 12);
  return {
    filename: `signature-${digest}.png`,
    content,
    contentType: 'image/png',
    cid: `${cidPrefix}-${digest}@raikan`,
    contentDisposition: 'inline',
  };
}

function renderRowsTable(rows: EmailRow[]): string {
  const body = rows.map(row => {
    const val = row.value.trim() || 'Not provided';
    let cell = `<span style="color:#0f172a;font-weight:600;">${escapeHtml(val)}</span>`;
    if (row.linkHref) {
      cell = `<a href="${escapeHtml(row.linkHref)}" style="color:#087caa;font-weight:600;text-decoration:underline;">${escapeHtml(row.linkText || val)}</a>`;
    }
    if (row.signatureCid) {
      cell += `<div style="margin-top:10px;border:1px solid #cbd5e1;border-radius:6px;background:#ffffff;padding:12px;text-align:center;">
        <img src="cid:${escapeHtml(row.signatureCid)}" alt="${escapeHtml(row.label)}" style="max-width:340px;width:100%;height:auto;display:inline-block;" />
      </div>`;
    }
    return `<tr>
      <td style="width:42%;padding:9px 12px 9px 0;border-bottom:1px solid #e2e8f0;vertical-align:top;color:#64748b;font-size:13px;line-height:1.45;">${escapeHtml(row.label)}</td>
      <td style="width:58%;padding:9px 0;border-bottom:1px solid #e2e8f0;vertical-align:top;font-size:13px;line-height:1.45;word-break:break-word;">${cell}</td>
    </tr>`;
  }).join('');
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;">${body}</table>`;
}

export function renderAdminSubmissionHtml(input: AdminEmailInput): {subject: string; html: string; text: string} {
  const submittedLabel = formatAdelaideTimestamp(input.submittedAt);
  const clientName = input.applicant.name?.trim() || 'Client submission';
  const eyebrow = input.eyebrow || (input.formSlug === 'conveyancing-intake' ? 'RAIKAN CONVEYANCING' : 'RAIKAN CORPORATION');
  const subject = `${input.formTitle} [${input.reference}] — ${clientName}`;

  const glanceRows: EmailRow[] = [
    {label: 'Primary client', value: clientName},
    {label: 'Email', value: input.applicant.email?.trim() || 'Not provided'},
    {label: 'Phone', value: input.applicant.phone?.trim() || 'Not provided'},
    {label: 'Form', value: input.formTitle},
    {label: 'Reference', value: input.reference},
    {label: 'Submitted', value: submittedLabel},
    ...(input.branchCode ? [{label: 'Office', value: formatOfficeLabel(input.branchCode)}] : []),
    ...(input.atAGlanceExtra || []),
  ];

  const sectionsHtml = input.sections.map(section => `
    <div style="margin-top:26px;">
      <h2 style="margin:0 0 10px 0;font-size:15px;font-weight:700;color:#0f2942;">${escapeHtml(section.number)}. ${escapeHtml(section.title)}</h2>
      ${section.subheading ? `<p style="margin:0 0 10px 0;font-size:13px;font-weight:700;color:#087caa;">${escapeHtml(section.subheading)}</p>` : ''}
      ${renderRowsTable(section.rows)}
    </div>
  `).join('');

  const bannerHtml = input.bannerText
    ? `<div style="margin-bottom:22px;padding:11px 14px;background:#ecfdf5;border-left:4px solid #16a34a;color:#14532d;font-size:13px;font-weight:600;">${escapeHtml(input.bannerText)}</div>`
    : '';

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" cellpadding="0" cellspacing="0" style="max-width:640px;width:100%;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
    <tr>
      <td style="background:#0c233c;padding:26px 28px;color:#ffffff;">
        <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#93c5fd;">${escapeHtml(eyebrow)}</p>
        <h1 style="margin:0 0 6px 0;font-size:24px;line-height:1.25;font-weight:700;color:#ffffff;">${escapeHtml(input.formTitle)}</h1>
        <p style="margin:0 0 4px 0;font-size:15px;color:#e2e8f0;">${escapeHtml(clientName)}</p>
        <p style="margin:0;font-size:12px;color:#94a3b8;">${escapeHtml(input.reference)} &middot; ${escapeHtml(submittedLabel)}</p>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        ${bannerHtml}
        <h2 style="margin:0 0 10px 0;font-size:15px;font-weight:700;color:#0f2942;">At a glance</h2>
        ${renderRowsTable(glanceRows)}
        ${sectionsHtml}
        <p style="margin:28px 0 0 0;padding-top:16px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
          ${escapeHtml(input.formSlug === 'conveyancing-intake' ? 'Raikan Conveyancing' : 'Raikan Corporation')} &middot; ${escapeHtml(input.reference)}
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const textLines = [
    `${input.formTitle} [${input.reference}]`,
    `Client: ${clientName}`,
    `Submitted: ${submittedLabel}`,
    '',
    'At a glance:',
    ...glanceRows.map(r => `- ${r.label}: ${r.value || 'Not provided'}`),
    ...input.sections.flatMap(s => [
      '',
      `${s.number}. ${s.title}${s.subheading ? ` (${s.subheading})` : ''}`,
      ...s.rows.map(r => `- ${r.label}: ${r.value || 'Not provided'}`),
    ]),
  ];

  return {subject, html, text: textLines.join('\n')};
}

export function renderClientReceiptHtml(params: {
  formTitle: string;
  reference: string;
  showReference?: boolean;
  clientName?: string;
  submittedAt?: Date | string;
}): {subject: string; html: string; text: string} {
  const greeting = params.clientName?.trim() ? `Hello ${params.clientName.trim()},` : 'Hello,';
  const submittedLabel = formatAdelaideTimestamp(params.submittedAt);
  const showReference = params.showReference !== false;
  const subject = `Thank you — ${params.formTitle} received${showReference ? ` [${params.reference}]` : ''}`;

  const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:24px 12px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
    <tr>
      <td style="background:#0c233c;padding:24px 28px;color:#ffffff;">
        <p style="margin:0 0 8px 0;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#93c5fd;">RAIKAN CORPORATION</p>
        <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:700;color:#ffffff;">We have received your form</h1>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;font-size:14px;line-height:1.6;color:#334155;">
        <p style="margin:0 0 14px 0;">${escapeHtml(greeting)}</p>
        <p style="margin:0 0 18px 0;">Thank you, your <strong>${escapeHtml(params.formTitle)}</strong> form has been submitted successfully.</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;margin-bottom:18px;">
${showReference ? `          <tr>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-size:13px;width:40%;">Reference number</td>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-size:13px;font-weight:700;">${escapeHtml(params.reference)}</td>
          </tr>` : ''}
          <tr>
            <td style="padding:10px 14px;color:#64748b;font-size:13px;">Submitted</td>
            <td style="padding:10px 14px;color:#0f172a;font-size:13px;font-weight:600;">${escapeHtml(submittedLabel)}</td>
          </tr>
        </table>
        <p style="margin:0 0 14px 0;">Our team will review your submission and contact you if we need any further information. ${showReference ? 'Please keep your reference number for your records.' : ''}</p>
        <p style="margin:0 0 18px 0;font-size:12px;color:#64748b;">For your privacy, this confirmation email does not include your submitted answers, signatures, or uploaded documents.</p>
        <p style="margin:0;font-weight:600;color:#0f172a;">Kind regards,<br>Raikan Corporation</p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    greeting,
    '',
    `Thank you, your ${params.formTitle} form has been submitted successfully.`,
    ...(showReference ? [`Reference number: ${params.reference}`] : []),
    `Submitted: ${submittedLabel}`,
    '',
    'Our team will review your submission and contact you if we need any further information.',
    'For your privacy, this confirmation email does not include your submitted details.',
    '',
    'Kind regards,',
    'Raikan Corporation',
  ].join('\n');

  return {subject, html, text};
}

export function buildConveyancingAdminEmail(params: {
  submissionId: string;
  reference: string;
  data: ClientIntakeFormData;
  submittedAt?: Date | string;
}): AdminEmailInput {
  const {data, submissionId, reference, submittedAt} = params;
  const primary = data.parties[0];
  const fullName = (p: ClientIntakeFormData['parties'][number]) =>
    [p.firstName, p.middleName, p.lastName].filter(Boolean).join(' ') || 'Party';
  const propertySummary = [
    data.property.addressLine1,
    data.property.suburb,
    data.property.state,
    data.property.postcode,
  ].filter(Boolean).join(', ');
  const isVendor = data.role === 'Vendor';
  const formTitle = isVendor ? 'New vendor form' : 'New purchaser form';
  const clientName = fullName(primary);

  const inlineImages: InlineImageAttachment[] = [];
  const sigImage = extractInlinePngSignature(data.declaration.signatureDataUrl, `conv-${submissionId.slice(0, 8)}`);
  if (sigImage) inlineImages.push(sigImage);

  const sections: EmailSection[] = [];
  data.parties.forEach((party, index) => {
    const pName = fullName(party);
    const rows: EmailRow[] = [
      {label: 'First name', value: party.firstName || 'Not provided'},
      {label: 'Middle name', value: party.middleName || 'Not provided'},
      {label: 'Last name', value: party.lastName || 'Not provided'},
      {label: 'Single legal name', value: party.isSingleName ? 'Yes' : 'No'},
      {label: 'Date of birth', value: party.dob || 'Not provided'},
      {label: 'Email address', value: party.email || 'Not provided'},
      {label: 'Country dial code', value: party.phoneCountryCode || 'Not provided'},
      {label: 'Phone number', value: party.mobile || 'Not provided'},
      {label: 'Residency status', value: party.residencyStatus || 'Not provided'},
      {label: 'Occupation', value: party.occupation || 'Not provided'},
      {label: 'Address line 1', value: party.addressLine1 || 'Not provided'},
      {label: 'Address line 2', value: party.addressLine2 || 'Not provided'},
      {label: 'Suburb / city', value: party.suburb || 'Not provided'},
      {label: 'State', value: party.state || 'Not provided'},
      {label: 'Postcode', value: party.postcode || 'Not provided'},
      {label: 'Country', value: party.country || 'Not provided'},
    ];
    sections.push({
      number: '01',
      title: index === 0 ? 'Client details' : `Client details (${index + 1})`,
      subheading: `${data.role} ${index + 1} · ${pName}`,
      rows,
    });
  });

  sections.push({
    number: '02',
    title: 'Property',
    rows: [
      {label: 'Address line 1', value: data.property.addressLine1 || 'Not provided'},
      {label: 'Suburb', value: data.property.suburb || 'Not provided'},
      {label: 'State', value: data.property.state || 'Not provided'},
      {label: 'Postcode', value: data.property.postcode || 'Not provided'},
      {label: isVendor ? 'Sale price (AUD)' : 'Purchase price (AUD)', value: data.property.purchasePrice || 'Not provided'},
      {label: 'Settlement date', value: data.property.settlementDate || 'Not provided'},
      ...(!isVendor ? [
        {label: 'Intended use', value: data.property.intendedUse || 'Not provided'},
        ...(data.property.ownershipType ? [{label: 'Ownership type', value: data.property.ownershipType}] : []),
        {label: 'Stamp duty relief eligible', value: data.stampDuty?.reliefEligible || 'Not provided'},
        ...(data.stampDuty?.reliefEligible === 'Yes' ? [
          {label: 'First home buyer', value: data.stampDuty.firstHomeBuyer || 'Not provided'},
          {label: 'Property type', value: data.stampDuty.propertyType || 'Not provided'},
        ] : []),
      ] : []),
    ],
  });

  sections.push({
    number: '03',
    title: 'Finance',
    rows: [
      {label: isVendor ? 'Mortgage on the property' : 'Taking a mortgage', value: data.finance.mortgageRequired || 'Not provided'},
      {label: isVendor ? 'Bank holding the mortgage' : 'Lender / bank name', value: data.finance.lenderName || 'Not provided'},
      ...(!isVendor && data.finance.brokerOrBankerName ? [{label: 'Broker / banker name', value: data.finance.brokerOrBankerName}] : []),
      ...(!isVendor && data.finance.brokerPhone ? [{label: 'Broker phone', value: data.finance.brokerPhone}] : []),
      ...(!isVendor && data.finance.brokerEmail ? [{label: 'Broker email', value: data.finance.brokerEmail}] : []),
    ],
  });

  sections.push({
    number: '04',
    title: 'Declaration & signature',
    rows: [
      {label: 'Authority to act', value: data.declaration.authorityToAct ? 'Yes' : 'No'},
      ...(!isVendor ? [{label: 'Cooling-off acknowledged', value: data.declaration.coolingOffAcknowledged ? 'Yes' : 'No'}] : []),
      {label: 'Signed full name', value: data.declaration.signedName || 'Not provided'},
      {label: 'Signed date', value: data.declaration.signedDate || 'Not provided'},
      {
        label: 'Drawn signature',
        value: sigImage ? 'Provided' : (data.declaration.signatureDataUrl ? 'Provided' : 'Not provided'),
        signatureCid: sigImage?.cid,
      },
    ],
  });

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
  sections.push({
    number: '05',
    title: 'Documents',
    rows: [
      {
        label: 'Uploaded documents',
        value: 'None uploaded',
        ...(appUrl ? {linkHref: `${appUrl}/admin/submissions/${submissionId}`, linkText: 'Open in admin workspace'} : {}),
      },
    ],
  });

  return {
    submissionId,
    formSlug: 'conveyancing-intake',
    formTitle,
    reference,
    submittedAt,
    eyebrow: 'RAIKAN CONVEYANCING',
    bannerText: 'Submission received — saved securely in Raikan workspace',
    applicant: {
      name: clientName,
      email: primary.email,
      phone: `${primary.phoneCountryCode} ${primary.mobile}`.trim(),
    },
    atAGlanceExtra: [
      {label: 'Property', value: propertySummary || 'Not provided'},
      {label: 'Number of people', value: String(data.partyCount || data.parties.length)},
      {label: 'Client structure', value: data.isCompanyOrTrust === 'Yes' ? 'Company / Trust' : 'Individual / Group of Persons'},
    ],
    sections,
    inlineImages,
  };
}

export function buildGeneralFormAdminEmail(params: {
  submissionId: string;
  formSlug: string;
  formTitle: string;
  reference: string;
  branchCode: string;
  applicant: {name: string; email: string; phone?: string};
  answers: Record<string, unknown>;
  schema: unknown;
  uploadedFiles?: UploadedEmailFile[];
  submittedAt?: Date | string;
}): AdminEmailInput {
  const {submissionId, formSlug, formTitle, reference, branchCode, applicant, answers, schema, uploadedFiles = [], submittedAt} = params;
  const inlineImages: InlineImageAttachment[] = [];
  const isManaged = Boolean(schema && typeof schema === 'object' && 'engine' in schema && (schema as {engine?: string}).engine === 'managed');
  const catalogEntry = !isManaged ? formCatalog.find(entry => entry.slug === formSlug) : undefined;
  const effectiveSchema = catalogEntry ? {fields: catalogEntry.fields} : schema;
  const rows = buildAnswerRows(answers, effectiveSchema, isManaged
    ? {name: applicant.name, email: applicant.email, phone: applicant.phone || '', office: formatOfficeLabel(branchCode)}
    : undefined);

  const mappedRows: EmailRow[] = [];
  for (const row of rows) {
    if (row.key === 'branch' && !row.key.startsWith('@contact.')) continue;
    const raw = row.value;
    if ((row.key === 'officeemail' || row.key === 'Select_Branch_Office') && typeof raw === 'string') {
      const normalizedOffice = raw.trim().toLowerCase();
      if (normalizedOffice === 'r@rcorpo.com') {
        mappedRows.push({label: row.label, value: 'Bhavesh Chaudhari (Adelaide / Brisbane) (r@rcorpo.com)'});
        continue;
      }
      if (normalizedOffice === 'office@rcorpo.com') {
        mappedRows.push({label: row.label, value: 'Jagdishbhai Patel (Adelaide) (office@rcorpo.com)'});
        continue;
      }
    }
    if (typeof raw === 'string' && raw.startsWith('data:image/png;base64,')) {
      const sig = extractInlinePngSignature(raw, `sig-${submissionId.slice(0, 8)}-${row.key.replace(/[^a-z0-9]/gi, '')}`);
      if (sig) {
        inlineImages.push(sig);
        mappedRows.push({label: row.label, value: 'Provided', signatureCid: sig.cid});
        continue;
      }
    }
    if (typeof raw === 'string' && raw.startsWith('typed:')) {
      mappedRows.push({label: row.label, value: `Typed signature: ${raw.slice(6).trim() || 'Not provided'}`});
      continue;
    }
    const textVal = answerText(raw, row);
    if (textVal !== null) {
      mappedRows.push({label: row.label, value: textVal});
      continue;
    }
    if (Array.isArray(raw)) {
      const formatted = raw.map((item, idx) => {
        if (item && typeof item === 'object') {
          const details = Object.entries(item as Record<string, unknown>)
            .filter(([, v]) => v !== '' && v !== null && v !== undefined)
            .map(([k, v]) => `${readableField(k)}: ${String(v)}`)
            .join(' | ');
          return details ? `${idx + 1}. ${details}` : '';
        }
        return String(item);
      }).filter(Boolean).join('\n');
      mappedRows.push({label: row.label, value: formatted || 'Not provided'});
    } else if (raw && typeof raw === 'object') {
      const formatted = Object.entries(raw as Record<string, unknown>)
        .filter(([, v]) => v !== '' && v !== null && v !== undefined)
        .map(([k, v]) => `${readableField(k)}: ${String(v)}`)
        .join(' | ');
      mappedRows.push({label: row.label, value: formatted || 'Not provided'});
    } else {
      mappedRows.push({label: row.label, value: 'Not provided'});
    }
  }

  const sections: EmailSection[] = [];
  if (formSlug === 'rental-property-summary') {
    const ownerKeys = new Set(['first_name', 'last_name', 'email', 'phonenumber']);
    const propKeys = new Set(['Property_Address', 'Suburb_town_locality', 'State_territory', 'Postcode', 'Number_of_Weeks_Property_Was_rented', 'Ownership_']);
    const incomeKeys = new Set(['Gross_Rent', 'Other_Income_i_e_water_charges_etc']);
    const totalKeys = new Set(['Total_Income', 'Total_Expenses', 'Net_Rental_Income']);
    const declKeys = new Set(['signature', 'date']);
    const bucket = {owner: [] as EmailRow[], prop: [] as EmailRow[], income: [] as EmailRow[], expenses: [] as EmailRow[], totals: [] as EmailRow[], decl: [] as EmailRow[]};
    mappedRows.forEach((r, idx) => {
      const key = rows.filter(x => !(x.key === 'branch' && !x.key.startsWith('@contact.')))[idx]?.key || '';
      if (ownerKeys.has(key)) bucket.owner.push(r);
      else if (propKeys.has(key)) bucket.prop.push(r);
      else if (incomeKeys.has(key)) bucket.income.push(r);
      else if (totalKeys.has(key)) bucket.totals.push(r);
      else if (declKeys.has(key)) bucket.decl.push(r);
      else bucket.expenses.push(r);
    });
    if (bucket.owner.length) sections.push({number: '01', title: 'Owner & Contact Information', rows: bucket.owner});
    if (bucket.prop.length) sections.push({number: '02', title: 'Rental Property Identification', rows: bucket.prop});
    if (bucket.income.length) sections.push({number: '03', title: 'Rental Income Schedule', rows: bucket.income});
    if (bucket.expenses.length) sections.push({number: '04', title: 'Rental Deductions & Operating Expenses', rows: bucket.expenses});
    if (bucket.totals.length) sections.push({number: '05', title: 'Calculated Summary Totals', rows: bucket.totals});
    if (bucket.decl.length) sections.push({number: '06', title: 'Owner Declaration & Signature', rows: bucket.decl});
  } else {
    sections.push({
      number: '01',
      title: 'Submitted details',
      rows: mappedRows.length ? mappedRows : [{label: 'Details', value: 'No fields captured'}],
    });
  }

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/$/, '');
  const docSectionNum = String(sections.length + 1).padStart(2, '0');
  const docRows: EmailRow[] = uploadedFiles.length
    ? uploadedFiles.map(file => ({
        label: file.originalName,
        value: `${formatBytes(file.bytes)}${file.verifiedMime ? ` (${file.verifiedMime})` : ''}`,
        ...(appUrl ? {linkHref: `${appUrl}/admin/documents`, linkText: `${file.originalName} (${formatBytes(file.bytes)}) — Review in admin`} : {}),
      }))
    : [{
        label: 'Uploaded documents',
        value: 'None uploaded',
        ...(appUrl ? {linkHref: `${appUrl}/admin/submissions/${submissionId}`, linkText: 'Open submission in admin workspace'} : {}),
      }];
  sections.push({number: docSectionNum, title: 'Documents', rows: docRows});

  const atAGlanceExtra: Array<{label: string; value: string}> = [];
  if (formSlug === 'rental-property-summary') {
    if (answers.Net_Rental_Income !== undefined) atAGlanceExtra.push({label: 'Net rental income', value: `$${String(answers.Net_Rental_Income)}`});
  }

  return {
    submissionId,
    formSlug,
    formTitle,
    reference,
    submittedAt,
    eyebrow: 'RAIKAN CORPORATION',
    bannerText: 'Submission received — saved securely in Raikan workspace',
    applicant,
    branchCode,
    atAGlanceExtra,
    sections,
    inlineImages,
  };
}

function smtpSettings() {
  const mode = (process.env.MAIL_TRANSPORT || '').trim().toLowerCase();
  const host = process.env.SMTP_HOST?.trim() || '';
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS || '';
  const port = Number(process.env.SMTP_PORT || 587);
  const adminFrom = process.env.SMTP_FROM?.trim() || process.env.MAIL_FROM_ADDRESS?.trim() || user || 'info@rcorpo.com';
  const clientFrom = process.env.CLIENT_MAIL_FROM?.trim() || process.env.MAIL_FROM_ADDRESS?.trim() || adminFrom;
  const enabled = process.env.CONVEYANCING_TEST_MODE !== 'true' && mode === 'smtp' && Boolean(host && user && pass);
  return {enabled, host, port, user, pass, adminFrom, clientFrom};
}

async function logNotificationJob(
  db: SupabaseClient,
  params: {
    eventKey: string;
    submissionId: string;
    recipientEmail: string;
    state: 'sent' | 'captured' | 'failed';
    subject: string;
    kind: 'admin' | 'client';
    formSlug: string;
    reference: string;
    providerMessageId?: string;
    errorCode?: string;
  },
) {
  try {
    await db.from('notification_jobs').upsert({
      event_key: params.eventKey,
      submission_id: params.submissionId,
      channel: 'email',
      recipient_email: params.recipientEmail,
      payload_json: {
        kind: params.kind,
        formSlug: params.formSlug,
        reference: params.reference,
        subject: params.subject,
      },
      state: params.state,
      attempt_count: 1,
      provider_message_id: params.providerMessageId || null,
      last_error_code: params.errorCode || null,
      updated_at: new Date().toISOString(),
    }, {onConflict: 'event_key', ignoreDuplicates: !(params.formSlug === 'conveyancing-intake' && params.kind === 'client')});
  } catch {
    // Audit logging must never break a saved submission.
  }
}

export async function dispatchSubmissionEmails(
  db: SupabaseClient,
  adminInput: AdminEmailInput,
): Promise<{mode: 'smtp' | 'captured'; adminSent: number; clientSent: number; failed: number}> {
  const cfg = smtpSettings();
  const adminRecipients = adminRecipientsForForm(adminInput.formSlug);
  const renderedAdmin = renderAdminSubmissionHtml(adminInput);
  const clientEmail = isValidClientReceiptEmail(adminInput.applicant.email) ? adminInput.applicant.email.trim() : '';

  let transport: {sendMail: (mail: Record<string, unknown>) => Promise<{messageId?: string; accepted?: unknown[]}>; close: () => void} | null = null;
  if (cfg.enabled) {
    const {default: nodemailer} = await import('nodemailer');
    transport = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.port === 465,
      requireTLS: cfg.port !== 465,
      auth: {user: cfg.user, pass: cfg.pass},
      connectionTimeout: 15000,
      socketTimeout: 30000,
    });
  }

  let adminSent = 0;
  let clientSent = 0;
  let failed = 0;
  const appHost = (() => {
    try {
      return new URL(process.env.NEXT_PUBLIC_APP_URL || 'https://rcorpo.com').hostname;
    } catch {
      return 'rcorpo.com';
    }
  })();

  try {
    for (const to of adminRecipients) {
      const recipientHash = createHash('sha256').update(to.toLowerCase()).digest('hex').slice(0, 12);
      const eventKey = `email:admin:${adminInput.submissionId}:${recipientHash}`;
      if (!transport) {
        await logNotificationJob(db, {
          eventKey,
          submissionId: adminInput.submissionId,
          recipientEmail: to,
          state: 'captured',
          subject: renderedAdmin.subject,
          kind: 'admin',
          formSlug: adminInput.formSlug,
          reference: adminInput.reference,
        });
        continue;
      }
      try {
        const result = await transport.sendMail({
          from: cfg.adminFrom,
          to,
          subject: renderedAdmin.subject,
          html: renderedAdmin.html,
          text: renderedAdmin.text,
          attachments: adminInput.inlineImages || [],
          messageId: `<admin-${adminInput.submissionId}-${recipientHash}@${appHost}>`,
        });
        if (!result.accepted?.length) throw new Error('EMAIL_NOT_ACCEPTED');
        adminSent++;
        await logNotificationJob(db, {
          eventKey,
          submissionId: adminInput.submissionId,
          recipientEmail: to,
          state: 'sent',
          subject: renderedAdmin.subject,
          kind: 'admin',
          formSlug: adminInput.formSlug,
          reference: adminInput.reference,
          providerMessageId: result.messageId || undefined,
        });
      } catch (error) {
        failed++;
        await logNotificationJob(db, {
          eventKey,
          submissionId: adminInput.submissionId,
          recipientEmail: to,
          state: 'failed',
          subject: renderedAdmin.subject,
          kind: 'admin',
          formSlug: adminInput.formSlug,
          reference: adminInput.reference,
          errorCode: error instanceof Error ? error.message.slice(0, 120) : 'SMTP_SEND_FAILED',
        });
      }
    }

    if (clientEmail) {
      const clientHash = createHash('sha256').update(clientEmail.toLowerCase()).digest('hex').slice(0, 12);
      const eventKey = `email:client:${adminInput.submissionId}:${clientHash}`;
      if (adminInput.formSlug === 'conveyancing-intake') {
        const claim = await db.from('notification_jobs').upsert({
          event_key: eventKey, submission_id: adminInput.submissionId, channel: 'email',
          recipient_email: clientEmail, state: transport ? 'leased' : 'captured',
          payload_json: {kind: 'client', formSlug: adminInput.formSlug, reference: adminInput.reference},
        }, {onConflict: 'event_key', ignoreDuplicates: true}).select('id');
        if (claim.error) throw new Error('RECEIPT_CLAIM_FAILED');
        // A previous attempt may already have been accepted by SMTP. Never resend blindly.
        if (!claim.data?.length) return {mode: cfg.enabled ? 'smtp' : 'captured', adminSent, clientSent, failed};
      }
      const renderedClient = renderClientReceiptHtml({
        showReference: adminInput.formSlug !== 'conveyancing-intake',
        formTitle: adminInput.formTitle,
        reference: adminInput.reference,
        clientName: adminInput.applicant.name,
        submittedAt: adminInput.submittedAt,
      });
      if (!transport) {
        await logNotificationJob(db, {
          eventKey,
          submissionId: adminInput.submissionId,
          recipientEmail: clientEmail,
          state: 'captured',
          subject: renderedClient.subject,
          kind: 'client',
          formSlug: adminInput.formSlug,
          reference: adminInput.reference,
        });
      } else {
        try {
          const result = await transport.sendMail({
            from: cfg.clientFrom,
            to: clientEmail,
            subject: renderedClient.subject,
            html: renderedClient.html,
            text: renderedClient.text,
            messageId: `<client-${adminInput.submissionId}-${clientHash}@${appHost}>`,
          });
          if (!result.accepted?.length) throw new Error('EMAIL_NOT_ACCEPTED');
          clientSent++;
          await logNotificationJob(db, {
            eventKey,
            submissionId: adminInput.submissionId,
            recipientEmail: clientEmail,
            state: 'sent',
            subject: renderedClient.subject,
            kind: 'client',
            formSlug: adminInput.formSlug,
            reference: adminInput.reference,
            providerMessageId: result.messageId || undefined,
          });
        } catch (error) {
          failed++;
          await logNotificationJob(db, {
            eventKey,
            submissionId: adminInput.submissionId,
            recipientEmail: clientEmail,
            state: 'failed',
            subject: renderedClient.subject,
            kind: 'client',
            formSlug: adminInput.formSlug,
            reference: adminInput.reference,
            errorCode: error instanceof Error ? error.message.slice(0, 120) : 'SMTP_SEND_FAILED',
          });
        }
      }
    }
  } finally {
    transport?.close();
  }

  return {mode: cfg.enabled ? 'smtp' : 'captured', adminSent, clientSent, failed};
}
