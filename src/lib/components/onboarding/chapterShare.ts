// The chapter email box on /join, the browse signup and /subscribe, and the copy
// that depends on it. Rules: docs/join-form-flow.md, "Email consents" and "Chapter
// sharing".
import type { NationalGroupsApiResponse } from '$api/national-groups/+server.js'
import { countryCode } from '$lib/eventCountries'
import { chapterCountryCodes, chapterForCountry, sameCountry } from '$lib/nationalGroups'
import type { NationalGroup } from '$lib/types'
import {
	onboardingMessages,
	retiredBoxWordings,
	retiredChapterWordings,
	type OnboardingMessages
} from './messages'
import { CONSENT_VERSION, asksChapterQuestion, type ChapterAnswer } from './options'

const CHOSEN_PREFIX = '[chosen] '
const TICKED_PREFIX = '[ticked] '
const NOT_TICKED_PREFIX = '[not ticked] '

// 'box' is what every form shows (Form version 3, docs/join-form-flow.md "Email
// consents"): one unticked checkbox naming the chapter, whose tick both passes the
// person's details to that chapter and lets it email them. Unticked is a No. Where
// the country has no named chapter yet nothing is shown, and the stored wording says
// so. Where the lookup failed, the form holds the signup until the list loads
// (waitsForChapterList); only a page loaded before join-2026-12-17.2 posted a note
// saying the list could not be loaded.
//
// The others are the forms version 2 showed, a yes/no question about sharing alone,
// kept so a form loaded before version 3 shipped can still post what it showed
// (possibleWordings, legacy); no form renders them. 'chapter-site' was the
// required checkbox on a chapter's own site.
export type LegacyChapterForm = 'join' | 'subscribe' | 'chapter-site'
export type ChapterForm = 'box' | LegacyChapterForm

// `kind` is how the form shows it: 'box' a checkbox (`yes` is its label, `body` the
// line under it), 'none' no chapter box (`no` is the stored note; `yes` and `body`
// are the launch notice box shown in its place, empty when the lookup failed),
// 'choice' version 2's yes/no.
export type ChapterQuestion = {
	kind: 'choice' | 'box' | 'none'
	heading: string
	body: string
	yes: string
	no: string
	// The chapter's own contact line under its box (chapterContactFor: PauseAI Canada),
	// stored after the line under the box.
	chapterContact?: ChapterContact
	// The contact line stored as its last line (contactText): PauseAI Global's for the
	// country (contactLineFor, shown with the email boxes), or a retired box text's.
	contact?: BoxContact
}

// A contact line: the text before the policy and the policy's name, which the form
// links to /privacy. A country's (contactLineFor), or a retired box text's
// (retiredBoxWordings).
export type BoxContact = { before: string; policy: string }

// Countries whose rules want the sender's contact details and an unsubscribe note
// wherever someone is asked for permission to email them: Canada's CASL (Harry, 28
// Dec). Others keep the form as it is. The person's own country, not their chapter's:
// it is the law where they are.
const CONTACT_LINE_COUNTRIES = ['Canada']

// The contact line for `country`, or none: shown with the email boxes
// (CountryContactLine) and stored with the chapter wording.
export function contactLineFor(msgs: OnboardingMessages, country: string): BoxContact | undefined {
	if (!CONTACT_LINE_COUNTRIES.some((name) => sameCountry(name, country))) return undefined
	return {
		before: msgs.onboarding_country_contact_lead,
		policy: msgs.onboarding_country_contact_policy
	}
}

// Chapters whose country's rules want their own contact details under their box
// (Canada's CASL), by the name the form gives them: their contact page (postal address)
// and privacy policy (email address), English and, where it exists, French (Harry, 28 Dec).
// PauseAI Canada has been asked to put its postal address on its privacy page; once
// it has, the line can become one link: drop `contact` here and in
// onboarding_chapter_contact.
const CHAPTER_CONTACT_PAGES: Partial<
	Record<string, { contact: Record<string, string>; privacy: Record<string, string> }>
> = {
	'PauseAI Canada': {
		contact: { en: 'https://pauseai.ca/en/about', fr: 'https://pauseai.ca/fr/a-propos' },
		privacy: { en: 'https://pauseai.ca/en/privacy', fr: 'https://pauseai.ca/fr/confidentialite' }
	}
}

// A chapter's contact line: its text in parts, and the two pages it links.
export type ChapterContact = ReturnType<OnboardingMessages['onboarding_chapter_contact']> & {
	contactUrl: string
	privacyUrl: string
}

// The line under `chapter`'s box, or none for a chapter that needs none.
export function chapterContactFor(
	msgs: OnboardingMessages,
	chapter: string
): ChapterContact | undefined {
	const pages = CHAPTER_CONTACT_PAGES[chapter]
	if (!pages) return undefined
	const locale = msgs === onboardingMessages.fr ? 'fr' : 'en'
	return {
		...msgs.onboarding_chapter_contact(chapter),
		contactUrl: pages.contact[locale] ?? pages.contact.en,
		privacyUrl: pages.privacy[locale] ?? pages.privacy.en
	}
}

// The chapter's contact line as stored.
export const chapterContactText = (line: ChapterContact | undefined): string =>
	line ? `${line.before}${line.contact}${line.between}${line.privacy}${line.after}` : ''

// A retired box text's contact line, stored whole: as a BoxContact whose text is
// all `before`, so contactText gives it back unchanged.
const retiredContact = (text: string): BoxContact => ({ before: text, policy: '' })

// The contact line as shown and stored.
export const contactText = (contact: BoxContact | undefined): string =>
	contact ? `${contact.before}${contact.policy}` : ''

// The chapter list names a chapter only by one country, whatever others it covers, so a
// chapter whose own name is not "PauseAI <country>" is listed here, keyed by that country.
// Add one when a chapter goes by another name: the name is part of the wording
// stored on each record, so it must be the one the chapter uses. It is also the
// sender the chapter email box names, so for a separately incorporated chapter it
// must be the organisation's own name (legal-pack #28: PauseAI UK and Pause IA).
const CHAPTER_DISPLAY_NAMES: Record<string, string> = {
	France: 'Pause IA',
	Germany: 'PauseAI Deutschland',
	Spain: 'PauseAI en Español',
	Sweden: 'PauseAI Sverige',
	'United Kingdom': 'PauseAI UK'
}

// Chapters, by the list's name for them, that are their own legal entity whatever the
// list says (legal-pack #28): the box never calls them PauseAI's local chapter, only
// names them, and the server refuses the local wording for them (possibleWordings).
// They are also the chapters the form knows of when the chapter list can't be read,
// so their box is offered even then.
const OWN_ENTITY_CHAPTERS = ['United Kingdom', 'France']

// What the form reads of a chapter on the list. `name` is the country the list names it
// by ("Spain"), one of those it covers; without `countryCodes` it covers that one alone.
export type ListedChapter = Pick<NationalGroup, 'name' | 'countryCodes' | 'ownLegalEntity'>

const chapterNamed = (name: string): ListedChapter => ({ name, countryCodes: [] })
const KNOWN_CHAPTERS: readonly ListedChapter[] = OWN_ENTITY_CHAPTERS.map(chapterNamed)

// A chapter the form always knows of stays known, even if the list leaves it out. For the
// form and the server's check alike, or the two give its country different chapters.
const withKnownChapters = (chapters: readonly ListedChapter[]): readonly ListedChapter[] => [
	...chapters,
	...KNOWN_CHAPTERS.filter((known) => !chapters.some((c) => sameCountry(c.name, known.name)))
]

const isBuiltInOwnEntity = ({ name }: ListedChapter) =>
	OWN_ENTITY_CHAPTERS.some((entity) => sameCountry(entity, name))

// The name the form gives a chapter for someone in `country`: the sender its box names.
// Matched without regard to case, and a chapter named after `country` spelled as that is,
// so the list's spelling cannot change the sender.
function displayName(chapter: ListedChapter, country: string): string {
	const name = sameCountry(chapter.name, country) ? country : chapter.name
	const key = Object.keys(CHAPTER_DISPLAY_NAMES).find((entry) => sameCountry(entry, name))
	return key ? CHAPTER_DISPLAY_NAMES[key] : `PauseAI ${name.trim()}`
}

// `separate`: its own legal entity, always for OWN_ENTITY_CHAPTERS, otherwise by the
// chapter list's `ownLegalEntity` (CiviCRM's "Own legal entity", pauseai-civicrm #1503).
// `national`: named after the person's country, rather than after another one it covers.
// `several`: it covers more than one country.
export type CountryChapter = {
	name: string
	separate: boolean
	national: boolean
	several: boolean
}

// The chapter for someone in `country`, or null where it has none yet. Until the list is
// read (`lookup` null), only the chapters the form knows without it.
export function chapterFor(country: string, lookup: ChapterLookup | null): CountryChapter | null {
	const chapter = chapterForCountry(lookup?.chapters ?? KNOWN_CHAPTERS, country)
	if (!chapter) return null
	return {
		name: displayName(chapter, country),
		separate: isBuiltInOwnEntity(chapter) || chapter.ownLegalEntity === true,
		national:
			sameCountry(chapter.name, country) || countryCode(chapter.name) === countryCode(country),
		several: chapterCountryCodes(chapter).length > 1
	}
}

// `lookupFailed`: the chapter list could not be read, so whether the country has a
// chapter is unknown. No box is shown then either, and the stored note says why
// rather than claiming there is no chapter.
// `separate`: whether the chapter is its own legal entity (CountryChapter). Only
// then is there a line under the box, saying the details go to it, a separate
// organisation, and not on its own site (`embedded`). A chapter that is part of
// Stichting PauseAI has no line under its box (Harry, 17 Dec evening).
export function chapterQuestion(
	msgs: OnboardingMessages,
	form: ChapterForm,
	country: string,
	chapter: string | null,
	lookupFailed = false,
	separate = true,
	// onHostSite: the visitor picked a country the host chapter covers on its own embed,
	// so the box has no line under it (Harry, 17 Dec).
	embedded = false
): ChapterQuestion | null {
	if (!asksChapterQuestion(country)) return null
	if (form === 'box') {
		const contact = contactLineFor(msgs, country)
		const chapterContact = chapter ? chapterContactFor(msgs, chapter) : undefined
		return chapter
			? {
					kind: 'box',
					heading: '',
					body: separate && !embedded ? msgs.onboarding_chapter_box_body(chapter) : '',
					yes: msgs.onboarding_chapter_box_label(chapter),
					no: msgs.onboarding_chapter_box_label(chapter),
					...(chapterContact ? { chapterContact } : {}),
					...(contact ? { contact } : {})
				}
			: {
					kind: 'none',
					heading: '',
					// In the chapter's place, the launch notice box, unless the lookup
					// failed and whether there is a chapter is unknown.
					body: lookupFailed ? '' : msgs.onboarding_chapter_launch_body,
					yes: lookupFailed ? '' : msgs.onboarding_chapter_launch_label(country),
					no: lookupFailed
						? msgs.onboarding_chapter_box_unavailable(country)
						: msgs.onboarding_chapter_box_none(country)
				}
	}
	return legacyChapterQuestion(msgs, form, country, chapter)
}

// Version 2's question. /subscribe's Yes also covered email; /join left chapter
// mail to Keep me informed.
function legacyChapterQuestion(
	msgs: OnboardingMessages,
	form: LegacyChapterForm,
	country: string,
	chapter: string | null
): ChapterQuestion {
	const subscribe = form === 'subscribe'
	if (chapter) {
		if (form === 'chapter-site') {
			return {
				kind: 'choice',
				heading: '',
				body: msgs.onboarding_chapter_site_body(chapter),
				yes: msgs.onboarding_chapter_site_label(chapter),
				no: msgs.onboarding_chapter_no
			}
		}
		return {
			kind: 'choice',
			heading: subscribe
				? msgs.onboarding_chapter_subscribe_heading(chapter)
				: msgs.onboarding_chapter_heading(chapter),
			body: subscribe
				? msgs.onboarding_chapter_subscribe_body(chapter)
				: msgs.onboarding_chapter_body(chapter),
			yes: subscribe
				? msgs.onboarding_chapter_subscribe_yes(chapter)
				: msgs.onboarding_chapter_yes(chapter),
			no: msgs.onboarding_chapter_no
		}
	}
	return {
		kind: 'choice',
		heading: subscribe
			? msgs.onboarding_chapter_none_subscribe_heading(country)
			: msgs.onboarding_chapter_none_heading(country),
		body: msgs.onboarding_chapter_none_body(country),
		yes: subscribe ? msgs.onboarding_chapter_none_subscribe_yes : msgs.onboarding_chapter_none_yes,
		no: msgs.onboarding_chapter_no
	}
}

// The answer a form holds for a question it shows: a box nobody ticked is a No, and
// where no box is shown the answer is No too. Only version 2's yes/no could be left
// unanswered. `chosen` is what the person picked, if anything.
export function shownAnswer(
	question: ChapterQuestion | null,
	chosen: ChapterAnswer | null
): ChapterAnswer | null {
	if (!question) return null
	if (question.kind === 'none') return 'no'
	if (question.kind === 'box') return chosen ?? 'no'
	return chosen
}

// What `GDPR chapter share wording` stores: the text the person saw, with what they
// picked, in the language it was shown in. For a box, its label marked ticked or not,
// the line under it where there is one (and a retired text's contact line); where no box was shown, the note saying so; for version 2's
// question, the heading, the explanation and the option picked, as in the mock-up the
// wording was agreed on. An empty heading or body is left out rather than stored as a
// blank line.
export function chapterShareWording(question: ChapterQuestion, answer: ChapterAnswer): string {
	if (question.kind === 'none') return question.no
	if (question.kind === 'box') {
		return [
			`${answer === 'yes' ? TICKED_PREFIX : NOT_TICKED_PREFIX}${question.yes}`,
			question.body,
			chapterContactText(question.chapterContact),
			contactText(question.contact)
		]
			.filter(Boolean)
			.join('\n')
	}
	const chosen = `${CHOSEN_PREFIX}${answer === 'yes' ? question.yes : question.no}`
	return [question.heading, question.body, chosen].filter(Boolean).join('\n')
}

// Every wording a form can show for `country` and store with `answer`, in each
// locale: naming the chapter as the form would, or as the none-yet variant, plus, for
// the legacy forms, their retired wordings (retiredChapterWordings). The server stores a
// posted wording only if it is one of these.
// `chapters`: the list to find the chapter on. Left out, the chapter is one named after
// `country`, whether or not there is one, so a form and the server holding different
// copies of the list cannot disagree on it. A chapter named after another country is
// offered only from a list that says it covers `country`, and only for the 'box' form:
// the legacy forms found a chapter by its name alone.
// `consentVersion`: the id the post carried. The chapter box's retired texts
// (retiredBoxWordings) are offered only for that id, never for CONSENT_VERSION, so
// the text stored always matches the id stored with it. Left out, every retired text
// is offered.
export function possibleWordings(
	forms: readonly ChapterForm[],
	country: string,
	answer: ChapterAnswer,
	consentVersion?: string,
	chapters: readonly ListedChapter[] = [chapterNamed(country)]
): string[] {
	const retiredBoxes = consentVersion !== CONSENT_VERSION
	const chapter = chapterForCountry(withKnownChapters(chapters), country)
	const named = chapter ? displayName(chapter, country) : null
	const builtInOwnEntity = !!chapter && isBuiltInOwnEntity(chapter)
	// A legacy form named a chapter missing from CHAPTER_DISPLAY_NAMES at the time
	// by the default "PauseAI <country>", which a form loaded then still posts.
	const legacyNames = [
		...new Set([displayName(chapterNamed(country), country), `PauseAI ${country.trim()}`])
	]
	return Object.entries(onboardingMessages).flatMap(([locale, msgs]) =>
		forms.flatMap((form) =>
			[...(form === 'box' ? [named] : legacyNames), null].flatMap((name) => {
				// The chapter-site checkbox could only be ticked, so it never posted a No.
				if (form === 'chapter-site' && answer === 'no') return []
				const question = chapterQuestion(msgs, form, country, name)
				if (!question) return []
				// Whether the chapter is its own legal entity comes from the form's copy of
				// the chapter list, which the server's may differ from: either variant may have
				// been shown, except for the chapters always shown as separate organisations.
				const local =
					form === 'box' && name && !builtInOwnEntity
						? [chapterQuestion(msgs, form, country, name, false, false)!]
						: []
				// Nor whether the form was on a chapter's own site, which drops "a separate
				// organisation".
				const embedded =
					form === 'box' && name
						? [chapterQuestion(msgs, form, country, name, false, true, true)!]
						: []
				// Where the chapter list could not be read, the note says so instead: only
				// from a form loaded before join-2026-12-17.2, which holds the signup until
				// the list loads rather than posting it (Harry, 17 Dec).
				const unavailable =
					form === 'box' && !name && retiredBoxes
						? [chapterQuestion(msgs, form, country, null, true)!]
						: []
				// Where no box is shown there is nothing to tick.
				if (question.kind === 'none' && answer === 'yes') return []
				const retired = !name
					? []
					: form === 'box'
						? (retiredBoxWordings[locale] ?? []).flatMap((wording) =>
								(builtInOwnEntity ? [true] : [true, false]).flatMap((separate) => {
									const { id, yes, body, contact } = wording(name, country, separate)
									// Only the text of the id the post carries (all of them where it's
									// not given), never today's id.
									if (!retiredBoxes || (consentVersion !== undefined && id !== consentVersion)) {
										return []
									}
									return [
										{
											kind: 'box' as const,
											heading: '',
											body,
											yes,
											no: yes,
											...(contact ? { contact: retiredContact(contact) } : {})
										}
									]
								})
							)
						: (retiredChapterWordings[locale]?.[form] ?? []).map((wording) => ({
								...wording(name),
								kind: 'choice' as const,
								no: question.no
							}))
				// A post carrying a past id is offered that id's box text only, not today's,
				// where a chapter is named (the none-yet and unavailable notes are unchanged).
				const current =
					form === 'box' && name && retiredBoxes && consentVersion !== undefined
						? []
						: [question, ...local, ...embedded]
				return [...current, ...unavailable, ...retired].map((shown) =>
					chapterShareWording(shown, answer)
				)
			})
		)
	)
}

// Whether a posted chapter wording is the note for a country with no chapter yet,
// the one case where the form shows the launch notice box.
export function offersLaunchNotice(country: string, wording: string): boolean {
	return Object.values(onboardingMessages).some(
		(msgs) => msgs.onboarding_chapter_box_none(country) === wording
	)
}

// Who follows up one to one on a Volunteer or Lead request, their option's sub-line:
// the chapter where the country has one, whatever its box says, since coordinating a
// volunteer or a would-be lead is not marketing, and PauseAI Global elsewhere. Never a
// chapter for a country not asked the chapter question (the US: Harry, 14 Dec, no US
// chapter, and no US data goes to People for a Pause; the form sends US volunteers
// there instead, onboarding_us_note), whatever the chapter list holds for it.
// `unknown`: the chapter list is not (yet) known, so who follows up is unknown: no
// line, and the form holds a Volunteer or Lead submit until it is (Harry, 17 Dec).
// `separate`: the chapter is its own legal entity (CountryChapter), so its lines
// name it; for a chapter that is part of PauseAI Global they name "PauseAI Global's
// volunteer organisers <in country>" (inCountry; Harry, 28 Dec). `country` is the
// country as posted (Country).
// `embedded`: on that chapter's own site (onHostSite), where an incorporated chapter
// just says it will contact the person (Harry, 28 Dec).
export type FollowUp = {
	chapter: string | null
	unknown: boolean
	separate?: boolean
	country?: string
	embedded?: boolean
}

// Who follows up for `country` (see inTouch): the chapter to name, or none, and
// whether that is unknown because the chapter list could not be read (or is still
// loading).
export function followUp(
	country: string,
	chapter: string | null,
	listKnown: boolean,
	separate = false,
	embedded = false
): FollowUp {
	if (!asksChapterQuestion(country)) return { chapter: null, unknown: false }
	return {
		chapter,
		country: country.trim(),
		embedded: !!chapter && separate && embedded,
		unknown: !chapter && !listKnown && country.trim() !== '',
		separate: !!chapter && separate
	}
}

// The role the Lead page offers, and what it says about a chapter in the country. Where the
// list is unknown, or the chapter is named after another country, it claims neither that a
// national group exists nor that one can be founded.
export function leadOffer(
	contact: FollowUp,
	chapter: CountryChapter | null
): { role: string; note: 'has-chapter' | 'check-chapter' | null } {
	if (contact.chapter)
		return chapter?.national
			? { role: 'Regional Group Lead', note: 'has-chapter' }
			: { role: 'Local Group Lead', note: null }
	return {
		role: contact.unknown ? 'Local Group Lead' : 'National Group Lead',
		note: 'check-chapter'
	}
}

export function inTouch(
	msgs: OnboardingMessages,
	key: 'volunteer' | 'lead',
	{ chapter, unknown, separate = false, country = '', embedded = false }: FollowUp
): string {
	// While the chapter list can't be read, who follows up isn't known, and the form
	// holds the signup until it is (ChapterListUnavailable): no line.
	if (unknown) return ''
	return key === 'lead'
		? msgs.onboarding_in_touch_lead(chapter, country, separate, embedded)
		: msgs.onboarding_in_touch_volunteer(chapter, country, separate, embedded)
}

// The national groups list, fetched once per page load while it succeeds. A request
// that fails is dropped, so the next lookup asks again; one that is slow is kept, so
// a later lookup still gets its answer when it comes. Each lookup waits at most
// CHAPTER_LOOKUP_TIMEOUT_MS: the box waits for it, so a hung request must not leave
// Submit disabled.
const CHAPTER_LOOKUP_TIMEOUT_MS = 5000
let nationalGroupsRequest: Promise<NationalGroupsApiResponse | null> | null = null

// One read of the list. The directory never serves an empty list. A malformed
// response must also be retried, not cached as evidence that a country has no chapter.
// `stale`: no row has `ownLegalEntity`, so the list is an old copy (the browser keeps
// the answer for an hour, so right after a release it may hold one from before the
// flag), which can't say how to word a chapter. A fresh list has it on the rows the
// CRM marks; a row without it there (a chapter whose flag was never set) is simply
// not its own legal entity, as before, and doesn't hold every signup.
async function readNationalGroups(
	init?: RequestInit
): Promise<{ groups: NationalGroupsApiResponse; stale: boolean } | null> {
	const response = await fetch('/api/national-groups', init)
	if (!response.ok) return null
	const groups = (await response.json()) as NationalGroupsApiResponse
	if (
		!Array.isArray(groups) ||
		!groups.length ||
		!groups.every((group) => typeof group?.name === 'string' && group.name.trim())
	) {
		return null
	}
	return { groups, stale: !groups.some((group) => typeof group.ownLegalEntity === 'boolean') }
}

// The list, read once more past the browser's cache if the first answer is a stale
// copy; still stale then, it counts as unreadable, so the form holds the signup
// (waitsForChapterList) rather than wording a chapter it can't place (pauseai-civicrm
// #1559).
async function fetchNationalGroups(): Promise<NationalGroupsApiResponse | null> {
	const first = await readNationalGroups()
	if (!first) return null
	if (!first.stale) return first.groups
	const fresh = await readNationalGroups({ cache: 'reload' })
	return fresh && !fresh.stale ? fresh.groups : null
}

function loadNationalGroups(): Promise<NationalGroupsApiResponse | null> {
	const request = (nationalGroupsRequest ??= fetchNationalGroups().catch(() => null))
	void request.then((groups) => {
		if (!groups && nationalGroupsRequest === request) nationalGroupsRequest = null
	})
	return Promise.race([
		request,
		new Promise<null>((resolve) => setTimeout(() => resolve(null), CHAPTER_LOOKUP_TIMEOUT_MS))
	])
}

// Forgets a request still running, so the next lookup fetches afresh: what "Try
// again" does (ChapterListUnavailable), as a request that hangs would otherwise be
// reused for every later lookup.
export function forgetChapterLookup(): void {
	nationalGroupsRequest = null
}

// `failed`: the list could not be read (yet). `chapters` is then those the form knows of
// without it (OWN_ENTITY_CHAPTERS), so the UK and France keep their box.
export type ChapterLookup = { chapters: readonly ListedChapter[]; failed: boolean }

function lookupFrom(groups: NationalGroupsApiResponse | null): ChapterLookup {
	if (!groups) return { chapters: KNOWN_CHAPTERS, failed: true }
	const chapters = groups.map(({ name, countryCodes, ownLegalEntity }) => ({
		name,
		// Unchecked JSON: a row without them still covers the country it is named after.
		countryCodes: Array.isArray(countryCodes) ? countryCodes : [],
		ownLegalEntity
	}))
	return { chapters: withKnownChapters(chapters), failed: false }
}

export function loadChapterLookup(): Promise<ChapterLookup> {
	return loadNationalGroups().then(lookupFrom)
}

// Waits between lookups after one fails or times out: the form tries again rather
// than staying without the list for the whole visit.
const CHAPTER_LOOKUP_RETRIES_MS = [3_000, 10_000]

// Calls `onLookup` with the first lookup, and again after each retry while lookups
// fail, until one succeeds or the retries run out. Returns a function that stops it.
export function watchChapterLookup(onLookup: (lookup: ChapterLookup) => void): () => void {
	let stopped = false
	let timer: ReturnType<typeof setTimeout> | undefined
	const attempt = (retry: number) => {
		void loadChapterLookup().then((lookup) => {
			if (stopped) return
			onLookup(lookup)
			if (!lookup.failed) return
			const wait = CHAPTER_LOOKUP_RETRIES_MS[retry]
			if (wait !== undefined) {
				timer = setTimeout(() => attempt(retry + 1), wait)
				return
			}
			// Out of retries: a request still running counts whenever it answers.
			void nationalGroupsRequest?.then((groups) => {
				if (groups && !stopped) onLookup(lookupFrom(groups))
			})
		})
	}
	attempt(0)
	return () => {
		stopped = true
		clearTimeout(timer)
	}
}

// What a Volunteer or Lead tick agreed to, stored as `Intent wording` (CONSENT_VERSION
// join-2026-12-17.2, pauseai-civicrm #1559): for each option ticked, in the form's
// order, "[chosen] <label>" and its sub-line (inTouch) on the next line. The sub-line
// says who will contact the person about it (the chapter, or PauseAI Global's
// volunteer organisers in the country), so the CRM reads the tick as that sender's
// consent for those emails. Empty when neither is ticked.
export function intentWording(
	msgs: OnboardingMessages,
	ticked: { volunteer: boolean; lead: boolean },
	contact: FollowUp
): string {
	const options = [
		{ key: 'volunteer' as const, label: msgs.onboarding_intent_volunteer_label },
		{ key: 'lead' as const, label: msgs.onboarding_intent_lead_label }
	]
	return options
		.filter(({ key }) => ticked[key])
		.map(({ key, label }) => `${CHOSEN_PREFIX}${label}\n${inTouch(msgs, key, contact)}`)
		.join('\n')
}

// Every Intent wording a current form can post for `country`, in each locale, as
// possibleWordings does for the chapter box: the chapter named as the form names it,
// as its own legal entity or not, and
// PauseAI Global's, for `intent` where given. The server stores a posted Intent
// wording only if it is one of these. `chapters` as for possibleWordings.
export function possibleIntentWordings(
	country: string,
	intent?: string,
	chapters: readonly ListedChapter[] = [chapterNamed(country)]
): string[] {
	const chapter = chapterForCountry(withKnownChapters(chapters), country)
	const contacts: FollowUp[] = [
		{ chapter: null, unknown: false },
		// Whether the chapter is its own legal entity comes from the form's copy of the
		// chapter list, which the server's may differ from: either line, except for the
		// chapters always their own.
		// And for one that is, whether the form was on its own site (onHostSite).
		...(chapter
			? [
					{ separate: true, embedded: false },
					{ separate: true, embedded: true },
					...(isBuiltInOwnEntity(chapter) ? [] : [{ separate: false, embedded: false }])
				].map(({ separate, embedded }) => ({
					chapter: displayName(chapter, country),
					unknown: false,
					separate,
					embedded,
					country: country.trim()
				}))
			: [])
	]
	return contacts.flatMap((contact) => intentWordingsNaming(contact, intent))
}

// Every Intent wording that names `contact`, in each locale, for `intent` where given.
export function intentWordingsNaming(contact: FollowUp, intent?: string): string[] {
	// Volunteer is the volunteer line alone; Lead the lead line, with the volunteer
	// line too where both were ticked. Without an intent, any of them.
	const ticks = [
		{ volunteer: true, lead: false },
		{ volunteer: false, lead: true },
		{ volunteer: true, lead: true }
	].filter(({ lead }) => intent === undefined || lead === (intent === 'Lead'))
	return Object.values(onboardingMessages).flatMap((msgs) =>
		ticks.map((ticked) => intentWording(msgs, ticked, contact))
	)
}

// Whether the form is on the chapter's own site for `country`: embedded by the host
// chapter, which says a country of its own in the embed's ?country= (`hostCountry`), and
// the visitor picked that country or another the same chapter covers. Only then does the
// chapter's box have no line under it, and the footer name both organisations for an
// incorporated chapter (Harry, 17 Dec). Off the embed, or for another chapter's country,
// neither.
export function onHostSite(
	hostCountry: string,
	country: string,
	lookup: ChapterLookup | null
): boolean {
	const chapters = lookup?.chapters ?? KNOWN_CHAPTERS
	const host = chapterForCountry(chapters, hostCountry)
	return !!host && host === chapterForCountry(chapters, country)
}

// Each incorporated chapter's privacy policy, by the name the form gives it, for the
// footer on its own site (onboarding_joint_privacy). A chapter missing here is named
// without a link.
export const CHAPTER_PRIVACY_URLS: Readonly<Partial<Record<string, string>>> = {
	'PauseAI UK': 'https://pauseai.uk/privacy',
	'Pause IA': 'https://pauseia.fr/politique-de-confidentialite',
	'PauseAI en Español': 'https://pauseai.es/privacy'
}

// The footer's privacy line (HTML): on the host chapter's own site, for a chapter
// that is its own legal entity, and only when the details go to it (its box,
// Volunteer or Lead ticked: `sharesWithChapter`), that it and PauseAI Global hold
// the details together, with each one's privacy policy; otherwise a link to PauseAI
// Global's (Harry, 17 Dec evening).
export function privacyFooter(
	msgs: OnboardingMessages,
	chapter: string | null,
	separate: boolean,
	embedded: boolean,
	sharesWithChapter: boolean
): string {
	if (!chapter || !separate || !embedded || !sharesWithChapter)
		return msgs.onboarding_privacy_notice
	const url = CHAPTER_PRIVACY_URLS[chapter]
	const link = url
		? `<a target="_blank" rel="noopener noreferrer" href="${url}">${chapter}</a>`
		: chapter
	return msgs.onboarding_joint_privacy(chapter, link)
}

// Whether the form must hold the signup for the chapter list (ChapterListUnavailable):
// the country is asked the chapter question, the list couldn't be read, and its
// chapter isn't one the form knows without it (the UK and France). Then the form shows
// no chapter box, no Volunteer or Lead line, and a retryable error, and never posts
// the "list could not be loaded" note as a No (Harry, 17 Dec, pauseai-civicrm #1559).
// The same on pauseai.info and on a chapter's own site.
export function waitsForChapterList(country: string, lookup: ChapterLookup | null): boolean {
	return asksChapterQuestion(country) && !!lookup?.failed && !chapterFor(country, lookup)
}
