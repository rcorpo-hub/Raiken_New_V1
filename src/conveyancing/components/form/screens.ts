import { ClientIntakeFormData } from '../../types/index';
import { stampDutyVisibility } from '../../utils/validation';
import { StepKey } from './formState';

/** Short screens own their validation keys; the server data and coarse saved stages are unchanged. */

export type PersonScreen = 'details' | 'contact' | 'address' | 'identity';
export type PropertyScreen = 'property' | 'propertyAddress' | 'finance';
export type StampDutyScreen = 'stampDuty' | 'contract' | 'eligibility';
export type ScreenId = PersonScreen | PropertyScreen | StampDutyScreen | 'review';

export interface Screen {
  id: ScreenId;
  /** Page heading. */
  title: string;
  /** Used in the button that leads here: "Continue to address". */
  short: string;
  owns: (fieldKey: string) => boolean;
}

const DETAILS_FIELDS = ['firstName', 'middleName', 'lastName', 'dob'];
const CONTACT_FIELDS = ['mobile', 'email', 'phoneCountryCode'];
const IDENTITY_FIELDS = ['residencyStatus', 'occupation'];

export function personScreens(partyId: string): Screen[] {
  const field = (key: string) => key.startsWith(`${partyId}-`) ? key.slice(partyId.length + 1) : '';
  return [
    {id: 'details', title: 'Personal details', short: 'personal details', owns: key => DETAILS_FIELDS.includes(field(key))},
    {id: 'contact', title: 'Contact details', short: 'contact details', owns: key => CONTACT_FIELDS.includes(field(key))},
    {id: 'address', title: 'Current address', short: 'address', owns: key => !!field(key) && ![...DETAILS_FIELDS, ...CONTACT_FIELDS, ...IDENTITY_FIELDS].includes(field(key))},
    {id: 'identity', title: 'A little more about you', short: 'residency and occupation', owns: key => IDENTITY_FIELDS.includes(field(key))}
  ];
}

const PROPERTY_ADDRESS_FIELDS = ['property-addressLine1', 'property-suburb', 'property-state', 'property-postcode'];
function propertyScreens(data: ClientIntakeFormData): Screen[] {
  const pages: Screen[] = [
    {id: 'property', title: 'Property details', short: 'property', owns: key => key.startsWith('property-') && !PROPERTY_ADDRESS_FIELDS.includes(key) || data.role === 'Vendor' && key.startsWith('finance-')},
    {id: 'propertyAddress', title: 'Property address', short: 'property address', owns: key => PROPERTY_ADDRESS_FIELDS.includes(key)}
  ];
  if (data.role !== 'Vendor') pages.push({id: 'finance', title: 'Mortgage', short: 'mortgage', owns: key => key.startsWith('finance-') || key === 'howDidYouHear'});
  return pages;
}

/** The eligibility criteria are long, so they get their own page (only for clients whose answers lead there). */
const ELIGIBILITY_FIELDS = ['stampDuty-meetsEligibilityCriteria'];
const CONTRACT_FIELDS = ['stampDuty-contractSignedOnOrAfter6Jul2024', 'stampDuty-contractSignedBetween15Jun2023And5Jul2024', 'stampDuty-underPriceThreshold'];

function stampDutyScreens(data: ClientIntakeFormData): Screen[] {
  const show = stampDutyVisibility(data.stampDuty);
  const screens: Screen[] = [
    { id: 'stampDuty', title: 'Stamp duty relief', short: 'stamp duty', owns: k => k.startsWith('stampDuty-') && ![...ELIGIBILITY_FIELDS, ...CONTRACT_FIELDS].includes(k) }
  ];
  if (show.signedAfter) screens.push({id: 'contract', title: 'Contract details', short: 'contract details', owns: key => CONTRACT_FIELDS.includes(key)});
  if (show.criteria) {
    screens.push({ id: 'eligibility', title: 'Eligibility criteria', short: 'eligibility', owns: k => ELIGIBILITY_FIELDS.includes(k) });
  }
  return screens;
}
const REVIEW_SCREEN: Screen = {
  id: 'review', title: 'Review your details', short: 'review', owns: k => k.startsWith('declaration-')
};

/** The pages of one step (for the people step: the pages of one person). */
export function screensFor(step: StepKey, data: ClientIntakeFormData, partyIndex = 0): Screen[] {
  switch (step) {
    case 'people': {
      const party = data.parties[Math.min(Math.max(partyIndex, 0), data.parties.length - 1)];
      return personScreens(party.id);
    }
    case 'property': return propertyScreens(data);
    case 'stampDuty': return stampDutyScreens(data);
    case 'review': return [REVIEW_SCREEN];
    default: return [];
  }
}
