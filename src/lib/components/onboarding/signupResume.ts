// The Members row this tab's signup created, so a fresh mount of the form
// updates it instead of creating a second one: the server never matches by
// email, so the id is the only thing that prevents a duplicate. When a remount
// happens: docs/join-form-flow.md, "Resuming after a remount".
//
// sessionStorage is per tab and per top-level site, so an iframe on a chapter
// site keeps its own copy.

import {
	CONSENT_VERSION,
	INTENTS,
	intentKey,
	type IntentKey,
	asksChapterQuestion,
	isChapterAnswer,
	type ChapterAnswer,
	type Intent
} from './options'
import type { OnboardingMessages } from './messages'
import { usNoteText } from './chapterShare'
import { SIGNUP_MAX_AGE_MS } from './signupMaxAge'

const STORAGE_KEY = 'pauseai-onboarding-signup'

export type SavedSignup = {
	recordId: string
	// The server's proof that this tab may update the row; '' when it issued none.
	recordToken: string
	// What the row holds for the two fields every update rewrites from the post
	// (`Email subscription`, `Intent`), so a resumed form reposts them instead of
	// its unticked, unselected defaults.
	keepInformed: boolean
	intent: Intent
	// The chapter-sharing answer the row holds and the country it was given for, so
	// a resumed form does not ask again for that country; null when it holds none (a
	// US signup, or a row from before the question).
	chapterAnswer: SavedChapterAnswer | null
	// The consent_version the post that saved it carried: the wording set its
	// Volunteer or Lead was ticked under. '' for a version 2 form; loadSignup also
	// reads one saved before this was recorded as '' (only version 2 forms did that).
	consentVersion?: string
	// The country the post that saved it was for: a Volunteer or Lead request is for
	// that country's chapter (keptIntent). '' when unknown.
	country?: string
}

// The Volunteer or Lead request a signup picked up again keeps when its boxes are
// left unticked: only one ticked under the wording this form shows
// (CONSENT_VERSION). Anything else was made without today's line saying who gets
// the person's details: a version 2 row's, which the post that picks it up moves
// to version 3 (where a volunteer or lead goes to the chapter whatever its box
// says), or one ticked under an earlier wording. It is not carried over; the
// person ticks it again on step 2 if they still want it (droppedIntent). Also only
// for the country it was made for (its line named that country's chapter), and never
// in the US, which has no Volunteer or Lead.
export function keptIntent(saved: SavedSignup, country: string): Intent | null {
	if (saved.consentVersion !== CONSENT_VERSION) return null
	const sameCountry = saved.country?.trim().toLowerCase() === country.trim().toLowerCase()
	if (!asksChapterQuestion(country) || !saved.country || !sameCountry) {
		return null
	}
	return saved.intent
}

// The Volunteer or Lead request the browse card's post would drop, for it to say so
// before it is sent, for the country it sends: of the signup picked up (`held`) while
// the card's email is the one it was picked up for (none for a signup created in this
// mount); otherwise of the saved signup the post would pick up for that email
// (`saved`), since the post starts over for another email.
export function browseDropped(
	recordId: string,
	pickedUpFor: string | null,
	held: SavedSignup | null,
	email: string,
	saved: SavedSignup | null,
	country: string
): 'Volunteer' | 'Lead' | null {
	const holdsThisEmail = !!recordId && (pickedUpFor === null || sameEmail(pickedUpFor, email))
	const signup = holdsThisEmail ? held : saved
	return signup ? droppedIntent(signup, country) : null
}

// The Volunteer or Lead box step 2 shows ticked for a signup picked up again: the
// request it keeps (keptIntent), so the screen matches what the post sends, the
// person can untick it to withdraw it, and a volunteer goes on to the volunteer step.
// None where it is dropped, or in the US, which has neither box.
export function resumedIntentKey(saved: SavedSignup, country: string): IntentKey | null {
	const kept = keptIntent(saved, country)
	return kept ? intentKey(kept) : null
}

export type IntentBoxes = { volunteer: boolean; lead: boolean }

// Step 2's Volunteer and Lead boxes after a picked-up request is applied for a country
// (on the pick-up, and after each change of country): a box the person has touched
// keeps their choice; any other follows the request kept for that country (`kept`,
// resumedIntentKey), so a request made for one country is never left ticked under
// another's line.
export function nextIntentBoxes(
	current: IntentBoxes,
	touched: IntentBoxes,
	kept: IntentKey | null
): IntentBoxes {
	return {
		volunteer: touched.volunteer ? current.volunteer : kept === 'volunteer',
		lead: touched.lead ? current.lead : kept === 'lead'
	}
}

// The Intent a set of boxes stands for: Lead wins, as on step 2.
export function boxesIntent(boxes: IntentBoxes): 'Volunteer' | 'Lead' | null {
	return boxes.lead ? 'Lead' : boxes.volunteer ? 'Volunteer' : null
}

// The Volunteer or Lead request the browse card's post sends for a picked-up signup:
// the boxes as step 2 last showed them (`shown`, all unticked when there's no
// snapshot), each one the person touched kept as they left it, but only while the card
// sends the country they were shown for (`sameCountry`: its line named that chapter);
// the others following the request kept for the country the card sends
// (nextIntentBoxes), as step 2 itself would.
export function browseIntent(
	shown: IntentBoxes | null,
	touched: IntentBoxes,
	kept: IntentKey | null,
	sameCountry: boolean
): 'Volunteer' | 'Lead' | null {
	const untouched = { volunteer: false, lead: false }
	return boxesIntent(nextIntentBoxes(shown ?? untouched, sameCountry ? touched : untouched, kept))
}

// The Volunteer or Lead request keptIntent drops, for the form to say so; none in the
// US, which offers neither (the form shows its note instead).
export function droppedIntent(saved: SavedSignup, country: string): 'Volunteer' | 'Lead' | null {
	if (!asksChapterQuestion(country) || keptIntent(saved, country) !== null) return null
	return saved.intent === 'Volunteer' || saved.intent === 'Lead' ? saved.intent : null
}

export type SavedChapterAnswer = { answer: ChapterAnswer; country: string }

// The saved answer only counts for the country it was given for: another country
// has another chapter, so the question is asked again.
export function chapterAnswerFor(
	saved: SavedChapterAnswer | null,
	country: string
): ChapterAnswer | null {
	return saved && saved.country.trim().toLowerCase() === country.trim().toLowerCase()
		? saved.answer
		: null
}

// The answer a picked-up row holds counts only while the form's email is still the
// one it was picked up for: another email starts a row of its own (see
// startOverUnlessFor in OnboardingFlow), which must be asked.
export function heldChapterAnswer(
	held: SavedChapterAnswer | null,
	pickedUpFor: string | null,
	email: string,
	country: string
): ChapterAnswer | null {
	if (pickedUpFor === null || !sameEmail(pickedUpFor, email)) return null
	return chapterAnswerFor(held, country)
}

function isSavedChapterAnswer(value: unknown): value is SavedChapterAnswer {
	if (typeof value !== 'object' || value === null) return false
	const { answer, country } = value as Record<string, unknown>
	return isChapterAnswer(answer) && typeof country === 'string'
}

type Stored = SavedSignup & { email: string; savedAt: number }

const normalise = (email: string) => email.trim().toLowerCase()

export const sameEmail = (a: string, b: string) => normalise(a) === normalise(b)

const isIntent = (value: unknown): value is Intent => INTENTS.some((intent) => intent === value)

export function posted(formData: FormData, name: string): string {
	const value = formData.get(name)
	return typeof value === 'string' ? value : ''
}

function storage(): Storage | null {
	try {
		return typeof sessionStorage === 'undefined' ? null : sessionStorage
	} catch {
		// Access throws when site data is blocked.
		return null
	}
}

export function saveSignup(email: string, signup: SavedSignup, now = Date.now()): void {
	const stored: Stored = { ...signup, email: normalise(email), savedAt: now }
	try {
		storage()?.setItem(STORAGE_KEY, JSON.stringify(stored))
	} catch {
		// Best-effort: without it a remount creates a row, as before.
	}
}

export function postedIntent(formData: FormData): Intent {
	const intent = posted(formData, 'intent')
	return isIntent(intent) ? intent : 'None'
}

// After a post that returned `recordId`: what that post wrote is what the row holds.
// A post without a chapter answer left the row's alone, so `held`, the answer the
// row held before it, stands, except in the United States, where the server clears
// it. Returns the answer the row now holds, which the form must take as its own:
// asking again or not for a country follows it.
export function saveSignupFromPost(
	formData: FormData,
	recordId: string,
	recordToken: string,
	held: SavedChapterAnswer | null
): SavedChapterAnswer | null {
	const answer = posted(formData, 'chapter_share')
	const country = posted(formData, 'country')
	const chapterAnswer = !asksChapterQuestion(country)
		? null
		: isChapterAnswer(answer)
			? { answer, country }
			: held
	saveSignup(posted(formData, 'email'), {
		recordId,
		recordToken,
		keepInformed: posted(formData, 'keep_informed') === 'on',
		intent: postedIntent(formData),
		chapterAnswer,
		consentVersion: posted(formData, 'consent_version'),
		country
	})
	return chapterAnswer
}

function readStored(): Partial<Stored> {
	try {
		return (JSON.parse(storage()?.getItem(STORAGE_KEY) ?? 'null') as Partial<Stored> | null) ?? {}
	} catch {
		return {}
	}
}

// Where the form goes after a 410, which drops the id: the next post creates a
// row, and that needs the privacy consent again. The browse form posts its own
// and can retry; the contact flow collects it on step 1-2; a /subscribe
// continuation hides it, so it hands back to the subscribe form.
export function afterRecordGone(
	mode: 'contact' | 'browse',
	isContinuation: boolean
): 'retry' | 'step-1' | 'signup-form' {
	if (mode === 'browse') return 'retry'
	return isContinuation ? 'signup-form' : 'step-1'
}

// Where the form goes when the server finds no chapter answer for the row's country
// (the row's answer is for another country, or it holds none): back to the question.
// The browse form shows it itself; the contact flow, the /subscribe continuation
// included, shows the chapter box on its step 2.
export function afterChapterAnswerMissing(mode: 'contact' | 'browse'): 'stay' | 'step-2' {
	return mode === 'browse' ? 'stay' : 'step-2'
}

// What the form shows for a failed post: its own localised copy where the server
// flags a case the person can fix (ask the boxes again; reload an outdated form),
// otherwise the server's message.
export function failureMessage(
	data: Record<string, unknown> | undefined,
	msgs: Pick<
		OnboardingMessages,
		| 'onboarding_check_choices'
		| 'onboarding_form_outdated'
		| 'onboarding_chapter_answer_held'
		| 'onboarding_us_note'
		| 'onboarding_error_generic'
	>
): string {
	if (data?.chapterAnswerMissing === true) return msgs.onboarding_check_choices
	if (data?.formOutdated === true) return msgs.onboarding_form_outdated
	if (data?.chapterAnswerHeld === true) return msgs.onboarding_chapter_answer_held
	// The step 1 note, as plain text for the toast.
	if (data?.usVolunteering === true) return usNoteText(msgs)
	const message = data?.message
	return typeof message === 'string' && message ? message : msgs.onboarding_error_generic
}

// Drops the stored answer, keeping the row: the server says it does not hold one for
// the country posted, so a remount must ask again.
export function forgetChapterAnswer(): void {
	const stored = readStored()
	if (typeof stored.recordId !== 'string') return
	try {
		storage()?.setItem(STORAGE_KEY, JSON.stringify({ ...stored, chapterAnswer: null }))
	} catch {
		// Best-effort, as saveSignup.
	}
}

export function forgetSignup(): void {
	try {
		storage()?.removeItem(STORAGE_KEY)
	} catch {
		// Nothing to clear.
	}
}

// Only for the same address: someone else signing up in the same tab must get
// their own row, not overwrite the first person's.
export function loadSignup(email: string, now = Date.now()): SavedSignup | null {
	if (!email.trim()) return null
	const stored = readStored()
	if (
		typeof stored.recordId !== 'string' ||
		!stored.recordId ||
		stored.email !== normalise(email) ||
		typeof stored.savedAt !== 'number' ||
		now - stored.savedAt > SIGNUP_MAX_AGE_MS
	) {
		return null
	}
	return {
		recordId: stored.recordId,
		recordToken: typeof stored.recordToken === 'string' ? stored.recordToken : '',
		keepInformed: stored.keepInformed === true,
		intent: isIntent(stored.intent) ? stored.intent : 'None',
		chapterAnswer: isSavedChapterAnswer(stored.chapterAnswer) ? stored.chapterAnswer : null,
		consentVersion: typeof stored.consentVersion === 'string' ? stored.consentVersion : '',
		country: typeof stored.country === 'string' ? stored.country : ''
	}
}
