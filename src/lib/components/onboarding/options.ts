// Controlled vocabularies for the onboarding pipeline form.
import type { OnboardingMessages } from './messages'

// 'None' is what both forms submit when the person picked no intent: /join step 2
// offers Volunteer / Lead, and /subscribe never asks. 'Act now' comes only from
// /join's browse signup, and from a cached copy of the older step 2 that offered it.
// No form emits 'Keep informed' any more. Both stay listed because the server
// validates posted intents against INTENTS (isIntent), so dropping one would start
// rejecting a post that is still legitimate. Each value must exist as an Airtable
// Intent select option and in the CRM's member_intent vocabulary.
export const INTENTS = ['None', 'Keep informed', 'Act now', 'Volunteer', 'Lead'] as const
export type Intent = (typeof INTENTS)[number]
export type IntentKey = 'volunteer' | 'lead'

export const INTENT_VALUES: Record<IntentKey, Intent> = { volunteer: 'Volunteer', lead: 'Lead' }

// null for an intent step 2 does not offer.
export const intentKey = (value: Intent): IntentKey | null =>
	(Object.keys(INTENT_VALUES) as IntentKey[]).find((key) => INTENT_VALUES[key] === value) ?? null

// `Form version`, stamped on a create next to `Signup source`: which rules the CRM
// applies to the row. Bump it together with the CRM's
// CRM_PauseaiCore_MemberRow::CURRENT_FORM_VERSION, and only when the rules a new row
// follows change; a new form, label or wording needs no bump.
//  2: the newsletter only on Keep me informed, which also carried chapter mail after
//     a Yes to sharing; a chapter only on a recorded Yes.
//  3: one named, unticked consent per sender (docs/join-form-flow.md, "Email
//     consents"): `Email subscription` is PauseAI Global email alone, and `GDPR
//     chapter share permission` is the named chapter's consent, sharing and email in
//     one answer. A volunteer is passed to their chapter for coordination whatever
//     that answer (pauseai-civicrm #1503).
// A post from a form loaded before version 3 shipped (no `consent_version`) still
// creates a version 2 row, since what it showed followed version 2's rules.
export const FORM_VERSION = 3
export const LEGACY_FORM_VERSION = 2

// `Consent version`: which set of email consent wordings a form showed, posted by
// every form that shows them as `consent_version` and stored with `Consent recorded
// at`. The wordings for an id are the chapter box and the opt-in labels in
// messages.ts as they stood under it. Change the id whenever any of them changes,
// and keep the old one in PAST_CONSENT_VERSIONS with a pointer to its wording, so
// every stored id can still be turned into the text the person saw.
// The Volunteer and Lead lines' notices that the person's details go to their chapter
// are part of the set, so a record shows which notice they saw.
// join-2026-12-15.2: PauseAI Global's urgent alerts get their own unticked box, and
// the line saying critical alerts come whatever is ticked is gone (Harry, 15 Dec,
// after counsel: PECR marketing needs an opt-in).
// join-2026-12-17.2 (Harry, 17 Dec evening, on pauseai-civicrm #1559): Volunteer and
// Lead say who will contact the person about it, the chapter by name where it is its
// own legal entity, else "PauseAI Global's members in the selected country (<country>)", and the tick is that
// sender's consent for those emails, stored as `Intent wording`. The chapter box has
// a line under it only for an incorporated chapter, off its own site; no contact line
// under it; the footer is a privacy policy link, or on an incorporated chapter's own
// site, when the details go to the chapter (its box, Volunteer or Lead ticked), both
// organisations' (privacyFooter). With it (Harry's addenda, 17 Dec): the
// launch box line without "once", and no hedged Volunteer or Lead line or "list could
// not be loaded" note, as the form holds the signup until the list loads. Final from
// abf499f9's follow-up; join-2026-12-17.1 and earlier drafts of 17.2 never shipped
// to production, so only the final text is accepted under it.
// join-2026-12-28.1 (Harry, 28 Dec): 17.2's wording, plus for Canada (CASL) PauseAI
// Global's contact line with the email boxes (contactLineFor) and PauseAI Canada's own
// line under its box (chapterContactFor), both stored after the box's text in the
// chapter wording. 17.2 never shipped to production, so it is not accepted.
// join-2026-12-28.2 (Harry, 28 Dec): 28.1, with new lines under Volunteer and Lead:
// an incorporated chapter on pauseai.info "We'll share the details you give on this
// form with PauseAI UK, a separate organisation, so it can contact you about …", on
// its own site "PauseAI UK will contact you about …", and a chapter part of PauseAI
// Global "PauseAI Global's volunteer organisers in Sweden will get the details you
// give on this form and contact you about …" (inCountry). 28.1 never shipped, so it
// is not accepted.
// join-2026-12-28.3 (Harry, 28 Dec): 28.2, with "volunteer organisers" translated as
// the people who coordinate PauseAI Global's volunteers (de, fr, es, it); English
// unchanged. 28.2 never shipped, so it is not accepted.
export const CONSENT_VERSION = 'join-2026-12-28.3'
// A bump also drops any Volunteer or Lead request a signup in progress made under
// the old id, if it is picked up again (keptIntent): the person is asked to tick it
// again under the new wording.

// Forms under these ids found a chapter only by the name of the person's country. A closed
// list: later ids go in PAST_CONSENT_VERSIONS alone.
const NAME_ONLY_CONSENT_VERSIONS: readonly string[] = [
	'join-2026-12-13.1',
	'join-2026-12-14.1',
	'join-2026-12-15.1',
	'join-2026-12-15.2'
]

// Ids a form loaded before the last change may still post; each stays valid.
// join-2026-12-13.1: every email box read "Email me updates from <sender>": the
// chapter box's text is in retiredBoxWordings (messages.ts), and PauseAI Global's
// box was that same label with "PauseAI Global" as the sender, in every locale.
// join-2026-12-14.1: today's labels and contact line, but no "a separate
// organisation" anywhere (its box text is in retiredBoxWordings too).
// join-2026-12-15.1: today's boxes without the urgent alerts box, and the line saying
// PauseAI Global may send a critical alert even if nothing is ticked.
// join-2026-12-15.2: the urgent alerts box, before the 17 Dec rewording. Its chapter box
// text, the same as 15.1's, is in retiredBoxWordings.
const PAST_CONSENT_VERSIONS: readonly string[] = [...NAME_ONLY_CONSENT_VERSIONS]

/** Whether a form posting this id may name a chapter the list says covers the country */
export const findsCoveringChapter = (consentVersion: string): boolean =>
	isConsentVersion(consentVersion) && !NAME_ONLY_CONSENT_VERSIONS.includes(consentVersion)

export function isConsentVersion(value: unknown): value is string {
	return value === CONSENT_VERSION || PAST_CONSENT_VERSIONS.includes(value as string)
}

// The form that showed the consent boxes: /join's step 2, the browse card,
// /subscribe, or a /subscribe continuation that asked the chapter box again. The
// browse card and /subscribe exist to sign up to PauseAI Global's email, so their
// `keep_informed` is the form's purpose rather than a ticked box.
export type ConsentForm = 'join' | 'browse' | 'subscribe' | 'continuation'

// What `Consent version` stores: the wording set's id and the form that showed it,
// e.g. "join-2026-12-14.1/browse", so the record tells the forms apart.
export function consentVersionFor(version: string, form: ConsentForm): string {
	return `${version}/${form}`
}

// `Signup source`, stamped on a create: a label for people and Airtable, which the CRM
// does not match (it reads FORM_VERSION, and the stored chapter-share wording for
// whether the question was asked). Airtable's "Subscriber becomes Volunteer/Lead"
// automation matches every /subscribe source by the phrase "subscribe form", so a
// /subscribe value must keep it. A US signup gets its own value because it is not asked
// the chapter question.
const SIGNUP_SOURCE = 'October 2026 onboarding flow'
const SUBSCRIBE_SIGNUP_SOURCE = 'October 2026 subscribe form'
const US_SOURCE_SUFFIX = ' (US)'

export function signupSource(form: 'join' | 'subscribe', country: string): string {
	const source = form === 'subscribe' ? SUBSCRIBE_SIGNUP_SOURCE : SIGNUP_SOURCE
	return asksChapterQuestion(country) ? source : source + US_SOURCE_SUFFIX
}

export type ChapterAnswer = 'yes' | 'no'

export function isChapterAnswer(value: unknown): value is ChapterAnswer {
	return value === 'yes' || value === 'no'
}

// PauseAI US is a separate organisation, not a chapter, so a US signup is not asked
// and no chapter answer is written for it.
export function asksChapterQuestion(country: string): boolean {
	return country !== 'United States'
}

// Full 196-country list from the Tally form.
export const COUNTRIES = [
	'Afghanistan',
	'Albania',
	'Algeria',
	'Andorra',
	'Angola',
	'Antigua & Barbuda',
	'Argentina',
	'Armenia',
	'Australia',
	'Austria',
	'Azerbaijan',
	'Bahamas',
	'Bahrain',
	'Bangladesh',
	'Barbados',
	'Belarus',
	'Belgium',
	'Belize',
	'Benin',
	'Bhutan',
	'Bolivia',
	'Bosnia & Herzegovina',
	'Botswana',
	'Brazil',
	'Brunei',
	'Bulgaria',
	'Burkina Faso',
	'Burundi',
	'Cabo Verde',
	'Cambodia',
	'Cameroon',
	'Canada',
	'Central African Republic',
	'Chad',
	'Chile',
	'China',
	'Colombia',
	'Comoros',
	'Congo',
	'Costa Rica',
	"Côte d'Ivoire",
	'Croatia',
	'Cuba',
	'Cyprus',
	'Czech Republic',
	'Denmark',
	'Djibouti',
	'Dominica',
	'Dominican Republic',
	'DR Congo',
	'Ecuador',
	'Egypt',
	'El Salvador',
	'Equatorial Guinea',
	'Eritrea',
	'Estonia',
	'Eswatini',
	'Ethiopia',
	'Fiji',
	'Finland',
	'France',
	'Gabon',
	'Gambia',
	'Georgia',
	'Germany',
	'Ghana',
	'Greece',
	'Grenada',
	'Guatemala',
	'Guinea',
	'Guinea-Bissau',
	'Guyana',
	'Haiti',
	'Honduras',
	'Hungary',
	'Iceland',
	'India',
	'Indonesia',
	'Iran',
	'Iraq',
	'Ireland',
	'Israel',
	'Italy',
	'Jamaica',
	'Japan',
	'Jordan',
	'Kazakhstan',
	'Kenya',
	'Kiribati',
	'Kuwait',
	'Kyrgyzstan',
	'Laos',
	'Latvia',
	'Lebanon',
	'Lesotho',
	'Liberia',
	'Libya',
	'Liechtenstein',
	'Lithuania',
	'Luxembourg',
	'Madagascar',
	'Malawi',
	'Malaysia',
	'Maldives',
	'Mali',
	'Malta',
	'Marshall Islands',
	'Mauritania',
	'Mauritius',
	'Mexico',
	'Micronesia',
	'Moldova',
	'Monaco',
	'Mongolia',
	'Montenegro',
	'Morocco',
	'Mozambique',
	'Myanmar',
	'Namibia',
	'Nauru',
	'Nepal',
	'Netherlands',
	'New Zealand',
	'Nicaragua',
	'Niger',
	'Nigeria',
	'North Korea',
	'North Macedonia',
	'Norway',
	'Oman',
	'Pakistan',
	'Palau',
	'Palestine',
	'Panama',
	'Papua New Guinea',
	'Paraguay',
	'Peru',
	'Philippines',
	'Poland',
	'Portugal',
	'Qatar',
	'Romania',
	'Russia',
	'Rwanda',
	'Saint Kitts & Nevis',
	'Saint Lucia',
	'Samoa',
	'San Marino',
	'Sao Tome & Principe',
	'Saudi Arabia',
	'Senegal',
	'Serbia',
	'Seychelles',
	'Sierra Leone',
	'Singapore',
	'Slovakia',
	'Slovenia',
	'Solomon Islands',
	'Somalia',
	'South Africa',
	'South Korea',
	'South Sudan',
	'Spain',
	'Sri Lanka',
	'St. Vincent & Grenadines',
	'Sudan',
	'Suriname',
	'Sweden',
	'Switzerland',
	'Syria',
	'Taiwan',
	'Tajikistan',
	'Tanzania',
	'Thailand',
	'Timor-Leste',
	'Togo',
	'Tonga',
	'Trinidad & Tobago',
	'Tunisia',
	'Turkey',
	'Turkmenistan',
	'Tuvalu',
	'Uganda',
	'Ukraine',
	'United Arab Emirates',
	'United Kingdom',
	'United States',
	'Uruguay',
	'Uzbekistan',
	'Vanuatu',
	'Vatican City',
	'Venezuela',
	'Vietnam',
	'Yemen',
	'Zambia',
	'Zimbabwe'
]

// UK postcode, collected on step 1 for every "United Kingdom" signup and stored
// in the same Airtable `Zip code` field the US volunteer ZIP uses. The full
// postcode is required — the outward code alone ("SW1A") is not enough to
// identify a parliamentary constituency, which is what downstream routing needs.
// So the inward half (digit + two letters) is mandatory. Case-insensitive, and
// tolerant of a missing or repeated space between the two halves.
export const UK_POSTCODE_PATTERN = /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/

export function isValidUKPostcode(value: string): boolean {
	return UK_POSTCODE_PATTERN.test(value.trim())
}

// Uppercased, with exactly one space before the inward code ("SW1A 1AA"),
// however the visitor typed it. What we send to Airtable so rows are consistent.
// A value too short to split is returned compacted and left for validation to
// reject.
export function normaliseUKPostcode(value: string): string {
	const compact = value.trim().toUpperCase().replace(/\s+/g, '')
	if (compact.length < 5) return compact
	return `${compact.slice(0, -3)} ${compact.slice(-3)}`
}

// International dialing code per country, keyed by the COUNTRIES names above.
// Used to prefill the phone field's dial code from the country of residence.
export const COUNTRY_DIAL_CODES: Record<string, string> = {
	Afghanistan: '+93',
	Albania: '+355',
	Algeria: '+213',
	Andorra: '+376',
	Angola: '+244',
	'Antigua & Barbuda': '+1268',
	Argentina: '+54',
	Armenia: '+374',
	Australia: '+61',
	Austria: '+43',
	Azerbaijan: '+994',
	Bahamas: '+1242',
	Bahrain: '+973',
	Bangladesh: '+880',
	Barbados: '+1246',
	Belarus: '+375',
	Belgium: '+32',
	Belize: '+501',
	Benin: '+229',
	Bhutan: '+975',
	Bolivia: '+591',
	'Bosnia & Herzegovina': '+387',
	Botswana: '+267',
	Brazil: '+55',
	Brunei: '+673',
	Bulgaria: '+359',
	'Burkina Faso': '+226',
	Burundi: '+257',
	'Cabo Verde': '+238',
	Cambodia: '+855',
	Cameroon: '+237',
	Canada: '+1',
	'Central African Republic': '+236',
	Chad: '+235',
	Chile: '+56',
	China: '+86',
	Colombia: '+57',
	Comoros: '+269',
	Congo: '+242',
	'Costa Rica': '+506',
	"Côte d'Ivoire": '+225',
	Croatia: '+385',
	Cuba: '+53',
	Cyprus: '+357',
	'Czech Republic': '+420',
	Denmark: '+45',
	Djibouti: '+253',
	Dominica: '+1767',
	'Dominican Republic': '+1809',
	'DR Congo': '+243',
	Ecuador: '+593',
	Egypt: '+20',
	'El Salvador': '+503',
	'Equatorial Guinea': '+240',
	Eritrea: '+291',
	Estonia: '+372',
	Eswatini: '+268',
	Ethiopia: '+251',
	Fiji: '+679',
	Finland: '+358',
	France: '+33',
	Gabon: '+241',
	Gambia: '+220',
	Georgia: '+995',
	Germany: '+49',
	Ghana: '+233',
	Greece: '+30',
	Grenada: '+1473',
	Guatemala: '+502',
	Guinea: '+224',
	'Guinea-Bissau': '+245',
	Guyana: '+592',
	Haiti: '+509',
	Honduras: '+504',
	Hungary: '+36',
	Iceland: '+354',
	India: '+91',
	Indonesia: '+62',
	Iran: '+98',
	Iraq: '+964',
	Ireland: '+353',
	Israel: '+972',
	Italy: '+39',
	Jamaica: '+1876',
	Japan: '+81',
	Jordan: '+962',
	Kazakhstan: '+7',
	Kenya: '+254',
	Kiribati: '+686',
	Kuwait: '+965',
	Kyrgyzstan: '+996',
	Laos: '+856',
	Latvia: '+371',
	Lebanon: '+961',
	Lesotho: '+266',
	Liberia: '+231',
	Libya: '+218',
	Liechtenstein: '+423',
	Lithuania: '+370',
	Luxembourg: '+352',
	Madagascar: '+261',
	Malawi: '+265',
	Malaysia: '+60',
	Maldives: '+960',
	Mali: '+223',
	Malta: '+356',
	'Marshall Islands': '+692',
	Mauritania: '+222',
	Mauritius: '+230',
	Mexico: '+52',
	Micronesia: '+691',
	Moldova: '+373',
	Monaco: '+377',
	Mongolia: '+976',
	Montenegro: '+382',
	Morocco: '+212',
	Mozambique: '+258',
	Myanmar: '+95',
	Namibia: '+264',
	Nauru: '+674',
	Nepal: '+977',
	Netherlands: '+31',
	'New Zealand': '+64',
	Nicaragua: '+505',
	Niger: '+227',
	Nigeria: '+234',
	'North Korea': '+850',
	'North Macedonia': '+389',
	Norway: '+47',
	Oman: '+968',
	Pakistan: '+92',
	Palau: '+680',
	Palestine: '+970',
	Panama: '+507',
	'Papua New Guinea': '+675',
	Paraguay: '+595',
	Peru: '+51',
	Philippines: '+63',
	Poland: '+48',
	Portugal: '+351',
	Qatar: '+974',
	Romania: '+40',
	Russia: '+7',
	Rwanda: '+250',
	'Saint Kitts & Nevis': '+1869',
	'Saint Lucia': '+1758',
	Samoa: '+685',
	'San Marino': '+378',
	'Sao Tome & Principe': '+239',
	'Saudi Arabia': '+966',
	Senegal: '+221',
	Serbia: '+381',
	Seychelles: '+248',
	'Sierra Leone': '+232',
	Singapore: '+65',
	Slovakia: '+421',
	Slovenia: '+386',
	'Solomon Islands': '+677',
	Somalia: '+252',
	'South Africa': '+27',
	'South Korea': '+82',
	'South Sudan': '+211',
	Spain: '+34',
	'Sri Lanka': '+94',
	'St. Vincent & Grenadines': '+1784',
	Sudan: '+249',
	Suriname: '+597',
	Sweden: '+46',
	Switzerland: '+41',
	Syria: '+963',
	Taiwan: '+886',
	Tajikistan: '+992',
	Tanzania: '+255',
	Thailand: '+66',
	'Timor-Leste': '+670',
	Togo: '+228',
	Tonga: '+676',
	'Trinidad & Tobago': '+1868',
	Tunisia: '+216',
	Turkey: '+90',
	Turkmenistan: '+993',
	Tuvalu: '+688',
	Uganda: '+256',
	Ukraine: '+380',
	'United Arab Emirates': '+971',
	'United Kingdom': '+44',
	'United States': '+1',
	Uruguay: '+598',
	Uzbekistan: '+998',
	Vanuatu: '+678',
	'Vatican City': '+379',
	Venezuela: '+58',
	Vietnam: '+84',
	Yemen: '+967',
	Zambia: '+260',
	Zimbabwe: '+263'
}

// Languages: displayed in the language's own name, stored as the English
// canonical value (field-spec finding 10).
export const LANGUAGES: { display: string; stored: string }[] = [
	{ display: 'English', stored: 'English' },
	{ display: 'Español', stored: 'Spanish' },
	{ display: 'Français', stored: 'French' },
	{ display: 'Deutsch', stored: 'German' },
	{ display: 'Nederlands', stored: 'Dutch' },
	{ display: '中文', stored: 'Chinese' },
	{ display: '日本語', stored: 'Japanese' },
	{ display: 'हिन्दी', stored: 'Hindi' },
	{ display: 'Português', stored: 'Portuguese' },
	{ display: 'العربية', stored: 'Arabic' },
	{ display: 'Русский', stored: 'Russian' },
	{ display: 'Italiano', stored: 'Italian' },
	{ display: '한국어', stored: 'Korean' },
	{ display: 'Polski', stored: 'Polish' },
	{ display: 'Bahasa Indonesia', stored: 'Indonesian' },
	{ display: 'Türkçe', stored: 'Turkish' },
	{ display: 'Română', stored: 'Romanian' },
	{ display: 'Svenska', stored: 'Swedish' },
	{ display: 'Čeština', stored: 'Czech' },
	{ display: 'Srpski', stored: 'Serbian' },
	{ display: 'Filipino', stored: 'Filipino' },
	{ display: 'Dansk', stored: 'Danish' },
	{ display: 'Suomi', stored: 'Finnish' },
	{ display: 'עברית', stored: 'Hebrew' },
	{ display: 'Norsk', stored: 'Norwegian' },
	{ display: 'বাংলা', stored: 'Bengali' },
	{ display: 'తెలుగు', stored: 'Telugu' },
	{ display: 'தமிழ்', stored: 'Tamil' },
	{ display: 'ไทย', stored: 'Thai' },
	{ display: 'Tiếng Việt', stored: 'Vietnamese' },
	{ display: 'Other', stored: 'Other' }
]

// Tally's `Event` / `Event/Presentation` near-duplicate collapsed to one (finding 5).
export const DISCOVERY_OPTIONS = [
	'PauseAI affiliated social media',
	'Non-PauseAI affiliated social media',
	'Friend/Family referral',
	'News article',
	'Event/Presentation',
	'Internet search',
	'Other'
]

// Discovery options that reveal a "Please specify" input (kept wide, per spec's
// conditional-logic table).
export const DISCOVERY_SPECIFY_TRIGGERS = [
	'Other',
	'Event/Presentation',
	'News article',
	'Non-PauseAI affiliated social media',
	'PauseAI affiliated social media'
]

export const MOTIVATIONS = [
	'AI Safety',
	'Need for democratic oversight',
	'Ethical technology',
	'AI Governance',
	'Job Displacement',
	'Misinformation',
	'Deepfake scams and harassment',
	'Concentration of power',
	'Privacy loss',
	'Environmental damage',
	'Technology addiction',
	'Autonomous weapons',
	'Cyberattacks',
	'Bioweapons',
	'Other'
]

export const SKILLS = [
	'Software Development',
	'Video Creation',
	'Social Media Management',
	'Event Organization',
	'Public Speaking/ Presentation',
	'Writing',
	'Graphic Design/ Visual Arts',
	'Research',
	'Communications/ PR',
	'Fundraising',
	'Community Organizing',
	'Political Advocacy/ Lobbying',
	'Education/ Teaching',
	'Administrative Support',
	'Legal Knowledge',
	'Other'
]

// Tally's `10+ hours` split into two brackets (plan: weekly hours).
export const WEEKLY_HOURS = [
	'Less than 3 hours',
	'3-6 hours',
	'6-10 hours',
	'10-20 hours',
	'20+ hours'
]

export function getDiscoveryOptions(msgs: OnboardingMessages): { value: string; label: string }[] {
	return [
		{ value: 'PauseAI affiliated social media', label: msgs.onboarding_discovery_pauseai_social },
		{ value: 'Non-PauseAI affiliated social media', label: msgs.onboarding_discovery_other_social },
		{ value: 'Friend/Family referral', label: msgs.onboarding_discovery_referral },
		{ value: 'News article', label: msgs.onboarding_discovery_news },
		{ value: 'Event/Presentation', label: msgs.onboarding_discovery_event },
		{ value: 'Internet search', label: msgs.onboarding_discovery_search },
		{ value: 'Other', label: msgs.onboarding_discovery_other }
	]
}

export function getMotivations(msgs: OnboardingMessages): { value: string; label: string }[] {
	return [
		{ value: 'AI Safety', label: msgs.onboarding_motivation_ai_safety },
		{
			value: 'Need for democratic oversight',
			label: msgs.onboarding_motivation_democratic_oversight
		},
		{ value: 'Ethical technology', label: msgs.onboarding_motivation_ethical_tech },
		{ value: 'AI Governance', label: msgs.onboarding_motivation_ai_governance },
		{ value: 'Job Displacement', label: msgs.onboarding_motivation_job_displacement },
		{ value: 'Misinformation', label: msgs.onboarding_motivation_misinformation },
		{ value: 'Deepfake scams and harassment', label: msgs.onboarding_motivation_deepfakes },
		{ value: 'Concentration of power', label: msgs.onboarding_motivation_power },
		{ value: 'Privacy loss', label: msgs.onboarding_motivation_privacy },
		{ value: 'Environmental damage', label: msgs.onboarding_motivation_environment },
		{ value: 'Technology addiction', label: msgs.onboarding_motivation_addiction },
		{ value: 'Autonomous weapons', label: msgs.onboarding_motivation_weapons },
		{ value: 'Cyberattacks', label: msgs.onboarding_motivation_cyber },
		{ value: 'Bioweapons', label: msgs.onboarding_motivation_bioweapons },
		{ value: 'Other', label: msgs.onboarding_motivation_other }
	]
}

export function getSkills(msgs: OnboardingMessages): { value: string; label: string }[] {
	return [
		{ value: 'Software Development', label: msgs.onboarding_skill_software },
		{ value: 'Video Creation', label: msgs.onboarding_skill_video },
		{ value: 'Social Media Management', label: msgs.onboarding_skill_social_media },
		{ value: 'Event Organization', label: msgs.onboarding_skill_events },
		{ value: 'Public Speaking/ Presentation', label: msgs.onboarding_skill_speaking },
		{ value: 'Writing', label: msgs.onboarding_skill_writing },
		{ value: 'Graphic Design/ Visual Arts', label: msgs.onboarding_skill_design },
		{ value: 'Research', label: msgs.onboarding_skill_research },
		{ value: 'Communications/ PR', label: msgs.onboarding_skill_comms },
		{ value: 'Fundraising', label: msgs.onboarding_skill_fundraising },
		{ value: 'Community Organizing', label: msgs.onboarding_skill_community },
		{ value: 'Political Advocacy/ Lobbying', label: msgs.onboarding_skill_advocacy },
		{ value: 'Education/ Teaching', label: msgs.onboarding_skill_education },
		{ value: 'Administrative Support', label: msgs.onboarding_skill_admin },
		{ value: 'Legal Knowledge', label: msgs.onboarding_skill_legal },
		{ value: 'Other', label: msgs.onboarding_skill_other }
	]
}

export function getWeeklyHours(msgs: OnboardingMessages): { value: string; label: string }[] {
	return [
		{ value: 'Less than 3 hours', label: msgs.onboarding_hours_under_3 },
		{ value: '3-6 hours', label: msgs.onboarding_hours_3_6 },
		{ value: '6-10 hours', label: msgs.onboarding_hours_6_10 },
		{ value: '10-20 hours', label: msgs.onboarding_hours_10_20 },
		{ value: '20+ hours', label: msgs.onboarding_hours_20_plus }
	]
}

// Step 2's Volunteer and Lead boxes (/join and the /subscribe continuation). Each
// option's sub-line is who follows up (chapterShare.ts, inTouch).
export function getIntentOptions(
	msgs: OnboardingMessages
): { key: IntentKey; icon: string; label: string }[] {
	return [
		{ key: 'volunteer', icon: '🤝', label: msgs.onboarding_intent_volunteer_label },
		{ key: 'lead', icon: '🚀', label: msgs.onboarding_intent_lead_label }
	]
}
