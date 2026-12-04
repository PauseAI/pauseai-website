// The chapter email box on /join, the browse signup and /subscribe, and the copy
// that depends on it. Rules: docs/join-form-flow.md, "Email consents" and "Chapter
// sharing".
import type { NationalGroupsApiResponse } from '$api/national-groups/+server.js'
import { onboardingMessages, retiredChapterWordings, type OnboardingMessages } from './messages'
import { asksChapterQuestion, type ChapterAnswer } from './options'

const CHOSEN_PREFIX = '[chosen] '
const TICKED_PREFIX = '[ticked] '
const NOT_TICKED_PREFIX = '[not ticked] '

// 'box' is what every form shows (Form version 3, docs/join-form-flow.md "Email
// consents"): one unticked checkbox naming the chapter, whose tick both passes the
// person's details to that chapter and lets it email them. Unticked is a No. Where
// the country has no named chapter (none yet, or the lookup failed) nothing is
// shown, and the stored wording says so.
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
}

// The chapter list names a chapter only by its country, so a chapter
// whose own name is not "PauseAI <country>" is listed here, keyed by that country.
// Add one when a chapter goes by another name: the name is part of the wording
// stored on each record, so it must be the one the chapter uses. It is also the
// sender the chapter email box names, so for a separately incorporated chapter it
// must be the organisation's own name (legal-pack #28: PauseAI UK and Pause IA).
const CHAPTER_DISPLAY_NAMES: Record<string, string> = {
	France: 'Pause IA',
	Germany: 'PauseAI Deutschland',
	Sweden: 'PauseAI Sverige',
	'United Kingdom': 'PauseAI UK'
}

// `chapter` is the chapter's name where the country has one, or null where it has
// none yet.
export function chapterName(country: string, chapterCountries: string[]): string | null {
	const trimmed = country.trim()
	const match = chapterCountries.find((name) => name.toLowerCase() === trimmed.toLowerCase())
	if (!match) return null
	// Matched without regard to case, so the list's spelling cannot change the sender.
	const displayKey = Object.keys(CHAPTER_DISPLAY_NAMES).find(
		(key) => key.toLowerCase() === trimmed.toLowerCase()
	)
	return displayKey ? CHAPTER_DISPLAY_NAMES[displayKey] : `PauseAI ${trimmed}`
}

// `lookupFailed`: the chapter list could not be read, so whether the country has a
// chapter is unknown. No box is shown then either, and the stored note says why
// rather than claiming there is no chapter.
export function chapterQuestion(
	msgs: OnboardingMessages,
	form: ChapterForm,
	country: string,
	chapter: string | null,
	lookupFailed = false
): ChapterQuestion | null {
	if (!asksChapterQuestion(country)) return null
	if (form === 'box') {
		return chapter
			? {
					kind: 'box',
					heading: '',
					body: msgs.onboarding_chapter_box_body(chapter),
					yes: msgs.onboarding_chapter_box_label(chapter),
					no: msgs.onboarding_chapter_box_label(chapter)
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
// picked, in the language it was shown in. For a box, its label marked ticked or not
// and the line under it; where no box was shown, the note saying so; for version 2's
// question, the heading, the explanation and the option picked, as in the mock-up the
// wording was agreed on. An empty heading or body is left out rather than stored as a
// blank line.
export function chapterShareWording(question: ChapterQuestion, answer: ChapterAnswer): string {
	if (question.kind === 'none') return question.no
	if (question.kind === 'box') {
		return [`${answer === 'yes' ? TICKED_PREFIX : NOT_TICKED_PREFIX}${question.yes}`, question.body]
			.filter(Boolean)
			.join('\n')
	}
	const chosen = `${CHOSEN_PREFIX}${answer === 'yes' ? question.yes : question.no}`
	return [question.heading, question.body, chosen].filter(Boolean).join('\n')
}

// Every wording a form can show for `country` and store with `answer`, in each
// locale: naming the chapter as the form would if its list has one for `country`,
// or as the none-yet variant, plus, for the legacy forms, their retired wordings
// (retiredChapterWordings). Independent of any chapter list, so a form and the
// server holding different copies of it cannot disagree. The server stores a posted
// wording only if it is one of these.
export function possibleWordings(
	forms: readonly ChapterForm[],
	country: string,
	answer: ChapterAnswer
): string[] {
	const named = chapterName(country, [country])
	// A legacy form named a chapter missing from CHAPTER_DISPLAY_NAMES at the time
	// by the default "PauseAI <country>", which a form loaded then still posts.
	const legacyNames = [...new Set([named, `PauseAI ${country.trim()}`])]
	return Object.entries(onboardingMessages).flatMap(([locale, msgs]) =>
		forms.flatMap((form) =>
			[...(form === 'box' ? [named] : legacyNames), null].flatMap((name) => {
				// The chapter-site checkbox could only be ticked, so it never posted a No.
				if (form === 'chapter-site' && answer === 'no') return []
				const question = chapterQuestion(msgs, form, country, name)
				if (!question) return []
				// Where the chapter list could not be read, the note says so instead.
				const unavailable =
					form === 'box' && !name ? [chapterQuestion(msgs, form, country, null, true)!] : []
				// Where no box is shown there is nothing to tick.
				if (question.kind === 'none' && answer === 'yes') return []
				const retired =
					name && form !== 'box'
						? (retiredChapterWordings[locale]?.[form] ?? []).map((wording) => ({
								...wording(name),
								kind: 'choice' as const,
								no: question.no
							}))
						: []
				return [question, ...unavailable, ...retired].map((shown) =>
					chapterShareWording(shown, answer)
				)
			})
		)
	)
}

// Who follows up one to one on a Volunteer or Lead request, their option's sub-line:
// for volunteering, the chapter where the country has one, whatever its box says,
// since coordinating a volunteer is not marketing, and PauseAI Global elsewhere; for
// leading, PauseAI Global, whose application form the lead path opens.
export function inTouch(
	msgs: OnboardingMessages,
	key: 'volunteer' | 'lead',
	chapter: string | null
): string {
	return key === 'volunteer'
		? msgs.onboarding_in_touch_volunteer(chapter)
		: msgs.onboarding_in_touch_lead
}

// The national groups list, fetched once per page load. A failed or slow lookup
// counts as no chapters for the lead path's copy, and is reported as failed so the
// chapter box's stored note can say so: the box waits for it, so a hung request
// must not leave Submit disabled.
const CHAPTER_LOOKUP_TIMEOUT_MS = 5000
let nationalGroupsPromise: Promise<NationalGroupsApiResponse | null> | null = null

function loadNationalGroups(): Promise<NationalGroupsApiResponse | null> {
	nationalGroupsPromise ??= Promise.race([
		fetch('/api/national-groups')
			.then((response) =>
				response.ok ? (response.json() as Promise<NationalGroupsApiResponse>) : null
			)
			.catch(() => null),
		new Promise<null>((resolve) => setTimeout(() => resolve(null), CHAPTER_LOOKUP_TIMEOUT_MS))
	])
	return nationalGroupsPromise
}

export type ChapterLookup = { countries: string[]; failed: boolean }

export function loadChapterLookup(): Promise<ChapterLookup> {
	return loadNationalGroups().then((groups) =>
		groups
			? { countries: groups.map((group) => group.name), failed: false }
			: { countries: [], failed: true }
	)
}
