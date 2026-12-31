import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { followUp, intentWording, type FollowUp } from './chapterShare.js'
import { onboardingMessages } from './messages.js'
import { CONSENT_VERSION } from './options.js'
import { SIGNUP_MAX_AGE_MS } from './signupMaxAge.js'
import {
	afterChapterAnswerMissing,
	afterRecordGone,
	failureMessage,
	confirmsChapterEmail,
	loadSignupFor,
	forgetChapterAnswer,
	keptIntent,
	droppedIntent,
	resumedIntentKey,
	resumeChoices,
	boxesInCountry,
	nextIntentBoxes,
	chapterAnswerFor,
	heldChapterAnswer,
	type LeftBoxes,
	forgetSignup,
	loadSignup,
	sameEmail,
	saveSignup,
	saveSignupFromPost
} from './signupResume.js'

function memoryStorage(): Storage {
	const items = new Map<string, string>()
	return {
		get length() {
			return items.size
		},
		clear: () => items.clear(),
		getItem: (key) => items.get(key) ?? null,
		key: (index) => [...items.keys()][index] ?? null,
		removeItem: (key) => void items.delete(key),
		setItem: (key, value) => void items.set(key, value)
	}
}

// Who follows up in `country`: PauseAI France in France, PauseAI Global elsewhere.
const contactIn = (country: string): FollowUp =>
	followUp(country, country === 'France' ? 'PauseAI France' : null, true, country === 'France')

const volunteerWording = (contact: FollowUp, msgs = onboardingMessages.en) =>
	intentWording(msgs, { volunteer: true, lead: false }, contact)

describe('signupResume', () => {
	beforeEach(() => vi.stubGlobal('sessionStorage', memoryStorage()))
	afterEach(() => vi.unstubAllGlobals())

	it.each(['yes', 'no'])(
		'resumes /subscribe → Join and a volunteer reload with the chapter answer %s',
		(answer) => {
			const data = new FormData()
			const email = 'ada@example.org'
			for (const [key, value] of Object.entries({
				email,
				country: 'France',
				subscribe_form: '1',
				consent_version: CONSENT_VERSION,
				consent_shown: '1',
				chapter_share: answer,
				keep_informed: 'on',
				intent: 'None'
			}))
				data.set(key, value)
			const held = saveSignupFromPost(data, 'rec1', 'tok1', null)
			const saved = loadSignup(email)!
			expect(resumeChoices(saved, 'France', null)).toEqual({
				keepInformed: true,
				finishWithoutPost: true
			})
			expect(resumeChoices(saved, 'France', 'volunteer')).toEqual({
				keepInformed: true,
				finishWithoutPost: false
			})
			expect(resumeChoices(saved, 'Germany', null)).toBeNull()
			expect(resumeChoices({ ...saved, consentVersion: '' }, 'France', null)).toBeNull()
			expect(
				resumeChoices({ ...saved, consentVersion: 'join-2026-12-13.1' }, 'France', null)
			).toBeNull()
			expect(resumeChoices({ ...saved, chapterAnswer: null }, 'France', null)).toBeNull()
			for (const key of ['subscribe_form', 'consent_shown', 'chapter_share']) data.delete(key)
			data.set('intent', 'Volunteer')
			data.set('intent_wording', volunteerWording(contactIn('France')))
			saveSignupFromPost(data, 'rec1', 'tok2', held)
			const reloaded = loadSignup(email)!
			expect(resumedIntentKey(reloaded, 'France', contactIn('France'))).toBe('volunteer')
			expect(resumeChoices(reloaded, 'France', 'volunteer')?.keepInformed).toBe(true)
			// Unticking that request must still be submitted.
			expect(resumeChoices(reloaded, 'France', null)?.finishWithoutPost).toBe(false)
			forgetChapterAnswer()
			expect(resumeChoices(loadSignup(email)!, 'France', null)).toBeNull()
		}
	)

	// It has no Volunteer or Lead box, so a request saved there could not be withdrawn.
	it.each(['None', 'Volunteer'] as const)(
		'finishes a US pickup holding %s without another post',
		(intent) => {
			const country = 'United States'
			expect(
				resumeChoices(
					{
						recordId: 'rec1',
						recordToken: 'tok1',
						country,
						consentVersion: CONSENT_VERSION,
						chapterAnswer: null,
						intent,
						keepInformed: false
					},
					country,
					null
				)
			).toEqual({ keepInformed: false, finishWithoutPost: true })
		}
	)

	it('returns the saved row for the same address, ignoring case and spaces', () => {
		saveSignup(
			'Ada@Example.org',
			{
				recordId: 'rec1',
				recordToken: 'tok1',
				keepInformed: true,
				intent: 'Act now',
				chapterAnswer: { answer: 'yes', country: 'Germany' }
			},
			0
		)
		expect(loadSignup(' ada@example.org ', 1000)).toEqual({
			recordId: 'rec1',
			recordToken: 'tok1',
			keepInformed: true,
			intent: 'Act now',
			chapterAnswer: { answer: 'yes', country: 'Germany' },
			consentVersion: '',
			country: '',
			intentWording: ''
		})
	})

	it('keeps the row from another address', () => {
		saveSignup(
			'ada@example.org',
			{
				recordId: 'rec1',
				recordToken: 'tok1',
				keepInformed: true,
				intent: 'Act now',
				chapterAnswer: { answer: 'yes', country: 'Germany' }
			},
			0
		)
		expect(loadSignup('grace@example.org', 1000)).toBeNull()
		expect(loadSignup('', 1000)).toBeNull()
	})

	it('expires after a day', () => {
		saveSignup(
			'ada@example.org',
			{
				recordId: 'rec1',
				recordToken: 'tok1',
				keepInformed: false,
				intent: 'None',
				chapterAnswer: null
			},
			0
		)
		expect(loadSignup('ada@example.org', SIGNUP_MAX_AGE_MS)).not.toBeNull()
		expect(loadSignup('ada@example.org', SIGNUP_MAX_AGE_MS + 1)).toBeNull()
	})

	it('keeps only the latest save, until forgotten', () => {
		saveSignup(
			'ada@example.org',
			{
				recordId: 'rec1',
				recordToken: 'tok1',
				keepInformed: false,
				intent: 'None',
				chapterAnswer: null
			},
			0
		)
		saveSignup(
			'ada@example.org',
			{
				recordId: 'rec2',
				recordToken: 'tok2',
				keepInformed: true,
				intent: 'Act now',
				chapterAnswer: { answer: 'yes', country: 'Germany' }
			},
			0
		)
		expect(loadSignup('ada@example.org', 0)).toMatchObject({
			recordId: 'rec2',
			recordToken: 'tok2'
		})
		forgetSignup()
		expect(loadSignup('ada@example.org', 0)).toBeNull()
	})

	it('defaults the intent of an entry saved without one to None', () => {
		sessionStorage.setItem(
			'pauseai-onboarding-signup',
			JSON.stringify({ recordId: 'rec1', email: 'ada@example.org', keepInformed: true, savedAt: 0 })
		)
		expect(loadSignup('ada@example.org', 0)?.intent).toBe('None')
	})

	it('loads an entry saved before tokens existed with no token', () => {
		sessionStorage.setItem(
			'pauseai-onboarding-signup',
			JSON.stringify({ recordId: 'rec1', email: 'ada@example.org', keepInformed: true, savedAt: 0 })
		)
		expect(loadSignup('ada@example.org', 0)?.recordToken).toBe('')
	})

	it('sends a 410 back to wherever consent is collected again', () => {
		expect(afterRecordGone('browse', false)).toBe('retry')
		expect(afterRecordGone('contact', false)).toBe('step-1')
		// The /subscribe continuation hides the consent, so its retry could only 400.
		expect(afterRecordGone('contact', true)).toBe('signup-form')
	})

	it('sends a missing chapter answer back to wherever the question can be shown', () => {
		expect(afterChapterAnswerMissing('browse')).toBe('stay')
		// The chapter box is on step 2, for /join and the /subscribe continuation alike.
		expect(afterChapterAnswerMissing('contact')).toBe('step-2')
	})

	it("shows the form's own copy for a failure the person can fix, in every locale", () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			expect(failureMessage({ formOutdated: true, message: 'English' }, msgs), locale).toBe(
				msgs.onboarding_form_outdated
			)
			expect(failureMessage({ chapterAnswerMissing: true, message: 'English' }, msgs), locale).toBe(
				msgs.onboarding_check_choices
			)
			expect(failureMessage({ chapterAnswerHeld: true, message: 'English' }, msgs), locale).toBe(
				msgs.onboarding_chapter_answer_held
			)
			expect(failureMessage({ emailChoiceNotSaved: true, message: 'English' }, msgs), locale).toBe(
				msgs.onboarding_email_choice_not_saved
			)
			// A chapter answer asked for on the browse card, which shows no box: the join form.
			expect(failureMessage({ chapterAnswerMissing: true }, msgs, true), locale).toBe(
				msgs.onboarding_email_choice_not_saved
			)
			// The US note, as plain text.
			const us = failureMessage({ usVolunteering: true, message: 'English' }, msgs)
			expect(us, locale).toContain('People for a Pause')
			expect(us, locale).not.toContain('<a')
			expect(us, locale).toContain('(peopleforapause.org/get-involved)')
			// It says who can change the answer.
			expect(msgs.onboarding_chapter_answer_held, locale).toContain('privacy@pauseai.info')
			expect(failureMessage({ message: 'From the server' }, msgs), locale).toBe('From the server')
			expect(failureMessage(undefined, msgs), locale).toBe(msgs.onboarding_error_generic)
		}
		expect(failureMessage({ formOutdated: true }, onboardingMessages.en)).toBe(
			'This form has been updated. Please reload the page and submit again.'
		)
	})

	it("keeps a picked-up row's Volunteer or Lead request only if a version 3 form made it", () => {
		const post = (consentVersion?: string) => {
			const formData = new FormData()
			formData.set('email', 'ada@example.org')
			formData.set('country', 'France')
			formData.set('intent', 'Volunteer')
			formData.set('intent_wording', volunteerWording(contactIn('France')))
			if (consentVersion) formData.set('consent_version', consentVersion)
			return formData
		}
		// Ticked under the line saying the chapter gets the details: kept, and step 2
		// shows it ticked, so the screen matches the post and it can be unticked.
		saveSignupFromPost(post(CONSENT_VERSION), 'rec1', 'tok1', null)
		expect(keptIntent(loadSignup('ada@example.org')!, 'France', contactIn('France'))).toBe(
			'Volunteer'
		)
		expect(resumedIntentKey(loadSignup('ada@example.org')!, 'France', contactIn('France'))).toBe(
			'volunteer'
		)
		// Never in the US, which has no Volunteer or Lead box.
		expect(
			resumedIntentKey(loadSignup('ada@example.org')!, 'United States', contactIn('United States'))
		).toBeNull()
		// Nor for another country: its line named France's chapter, not Germany's. It is
		// dropped there and asked again.
		expect(
			resumedIntentKey(loadSignup('ada@example.org')!, 'Germany', contactIn('Germany'))
		).toBeNull()
		expect(droppedIntent(loadSignup('ada@example.org')!, 'Germany', contactIn('Germany'))).toBe(
			'Volunteer'
		)
		// Back in France it is kept again, so a trip through another country loses nothing.
		expect(resumedIntentKey(loadSignup('ada@example.org')!, 'France', contactIn('France'))).toBe(
			'volunteer'
		)
		expect(droppedIntent(loadSignup('ada@example.org')!, 'France', contactIn('France'))).toBeNull()
		// Ticked under the previous wording set (join-2026-12-13.1, before the label
		// change): dropped, and asked again under today's.
		saveSignupFromPost(post('join-2026-12-13.1'), 'rec1', 'tok1', null)
		expect(keptIntent(loadSignup('ada@example.org')!, 'France', contactIn('France'))).toBeNull()
		expect(droppedIntent(loadSignup('ada@example.org')!, 'France', contactIn('France'))).toBe(
			'Volunteer'
		)
		// Ticked under another wording set: not carried into a post stamped with this one.
		saveSignupFromPost(post('join-2099-01-01.1'), 'rec1', 'tok1', null)
		expect(keptIntent(loadSignup('ada@example.org')!, 'France', contactIn('France'))).toBeNull()
		// From a version 2 form (no consent_version): the request was made without that
		// line, and picking it up moves the row to version 3, so it isn't carried over.
		saveSignupFromPost(post(), 'rec1', 'tok1', null)
		expect(keptIntent(loadSignup('ada@example.org')!, 'France', contactIn('France'))).toBeNull()
		expect(
			resumedIntentKey(loadSignup('ada@example.org')!, 'France', contactIn('France'))
		).toBeNull()
		expect(droppedIntent(loadSignup('ada@example.org')!, 'France', contactIn('France'))).toBe(
			'Volunteer'
		)
		// Saved by a form from before this was recorded: the same.
		sessionStorage.setItem(
			'pauseai-onboarding-signup',
			JSON.stringify({
				recordId: 'rec1',
				email: 'ada@example.org',
				intent: 'Lead',
				savedAt: Date.now()
			})
		)
		expect(keptIntent(loadSignup('ada@example.org')!, 'France', contactIn('France'))).toBeNull()
	})

	describe('a picked-up request whose line may now name another organisation', () => {
		const country = 'Mexico'
		const chapter = 'PauseAI en Español'
		const global = followUp(country, null, true)
		const separateChapter = followUp(country, chapter, true, true)
		const chapterOfGlobal = followUp(country, chapter, true, false)
		const unknown = followUp(country, null, false)

		const post = (intent: 'Volunteer' | 'Lead' | 'None', wording?: string) => {
			const formData = new FormData()
			formData.set('email', 'ada@example.org')
			formData.set('country', country)
			formData.set('intent', intent)
			formData.set('chapter_share', 'no')
			formData.set('consent_version', CONSENT_VERSION)
			if (wording) formData.set('intent_wording', wording)
			return formData
		}
		const savedAfter = (...posts: FormData[]) => {
			for (const formData of posts) saveSignupFromPost(formData, 'rec1', 'tok1', null)
			return loadSignup('ada@example.org')!
		}

		it.each([
			['a chapter now covers the country', global, separateChapter],
			['the chapter no longer covers it', separateChapter, global],
			['the chapter became its own legal entity', chapterOfGlobal, separateChapter]
		])('is dropped when %s', (_, before, now) => {
			const saved = savedAfter(post('Volunteer', volunteerWording(before)))
			expect(resumedIntentKey(saved, country, before)).toBe('volunteer')
			expect(droppedIntent(saved, country, before)).toBeNull()
			expect(resumedIntentKey(saved, country, now)).toBeNull()
			expect(droppedIntent(saved, country, now)).toBe('Volunteer')
			// The row still holds the request, so leaving it unticked has to be posted.
			expect(resumeChoices(saved, country, null)?.finishWithoutPost).toBe(false)
		})

		it('is kept while the chapter list is unknown', () => {
			const saved = savedAfter(post('Volunteer', volunteerWording(global)))
			expect(resumedIntentKey(saved, country, unknown)).toBe('volunteer')
			expect(droppedIntent(saved, country, unknown)).toBeNull()
		})

		it('is kept in another language', () => {
			for (const [locale, msgs] of Object.entries(onboardingMessages)) {
				const saved = savedAfter(post('Volunteer', volunteerWording(separateChapter, msgs)))
				expect(resumedIntentKey(saved, country, separateChapter), locale).toBe('volunteer')
			}
		})

		it("is kept on and off the chapter's own site", () => {
			const onItsSite = followUp(country, chapter, true, true, true)
			expect(volunteerWording(onItsSite)).not.toBe(volunteerWording(separateChapter))
			const saved = savedAfter(post('Volunteer', volunteerWording(onItsSite)))
			expect(resumedIntentKey(saved, country, separateChapter)).toBe('volunteer')
			expect(resumedIntentKey(saved, country, global)).toBeNull()
		})

		it('is judged by both lines where Lead was ticked with Volunteer', () => {
			const both = { volunteer: true, lead: true }
			const saved = savedAfter(post('Lead', intentWording(onboardingMessages.en, both, global)))
			expect(resumedIntentKey(saved, country, global)).toBe('lead')
			expect(droppedIntent(saved, country, separateChapter)).toBe('Lead')
		})

		it('keeps its wording through the volunteer step, which posts none', () => {
			const saved = savedAfter(post('Volunteer', volunteerWording(global)), post('Volunteer'))
			expect(saved.intentWording).toBe(volunteerWording(global))
			expect(savedAfter(post('None')).intentWording).toBe('')
		})

		it("never takes another row's wording", () => {
			saveSignupFromPost(post('Volunteer', volunteerWording(global)), 'rec0', 'tok0', null)
			expect(savedAfter(post('Volunteer')).intentWording).toBe('')
		})

		it('reads a wording posted with CRLF line breaks', () => {
			const crlf = volunteerWording(global).replaceAll('\n', '\r\n')
			expect(savedAfter(post('Volunteer', crlf)).intentWording).toBe(volunteerWording(global))
		})

		it('is dropped where its wording was never saved, but no request is not', () => {
			expect(droppedIntent(savedAfter(post('Volunteer')), country, global)).toBe('Volunteer')
			expect(keptIntent(savedAfter(post('None')), country, separateChapter)).toBe('None')
		})
	})

	it('keeps Volunteer and Lead ticks to the country they were made in', () => {
		const none = { volunteer: false, lead: false }
		const volunteer = { volunteer: true, lead: false }
		const both = { volunteer: true, lead: true }
		const left: LeftBoxes = {
			Germany: { boxes: volunteer, touched: volunteer },
			France: { boxes: both, touched: both },
			Sweden: { boxes: none, touched: volunteer }
		}
		const unticked = { boxes: none, touched: none }
		// Step 2 for the first time.
		expect(boxesInCountry(left, null, 'Mexico')).toEqual({ ...unticked, dropped: null })
		// From a country with a tick, which the form says; Lead where both were ticked.
		expect(boxesInCountry(left, 'Germany', 'Mexico')).toEqual({ ...unticked, dropped: 'Volunteer' })
		expect(boxesInCountry(left, 'France', 'Mexico')).toEqual({ ...unticked, dropped: 'Lead' })
		// From one with none.
		expect(boxesInCountry(left, 'Sweden', 'Mexico')).toEqual({ ...unticked, dropped: null })
		// Back in a country: as they were left, ticked or unticked by the person.
		expect(boxesInCountry(left, 'France', 'Germany')).toEqual({ ...left.Germany, dropped: null })
		expect(boxesInCountry(left, 'France', 'Sweden')).toEqual({ ...left.Sweden, dropped: null })
	})

	it("sets the boxes for a picked-up request per box, never over the person's own", () => {
		const none = { volunteer: false, lead: false }
		// The pick-up, untouched: the kept request.
		expect(nextIntentBoxes(none, none, 'volunteer')).toEqual({ volunteer: true, lead: false })
		// Another country, untouched: a request kept for France isn't left ticked for
		// Germany (kept is null there).
		expect(nextIntentBoxes({ volunteer: true, lead: false }, none, null)).toEqual(none)
		// They touched Lead only (ticked and unticked): Volunteer still follows the country.
		expect(
			nextIntentBoxes({ volunteer: true, lead: false }, { volunteer: false, lead: true }, null)
		).toEqual(none)
		// They unticked Volunteer: it stays unticked even where it would be kept.
		expect(
			nextIntentBoxes(
				{ volunteer: false, lead: false },
				{ volunteer: true, lead: false },
				'volunteer'
			)
		).toEqual(none)
		// They ticked Lead: it stays ticked.
		expect(
			nextIntentBoxes({ volunteer: false, lead: true }, { volunteer: false, lead: true }, null)
		).toEqual({ volunteer: false, lead: true })
	})

	it('moves the saved copy to the email the browse card changes it to', () => {
		const formData = new FormData()
		formData.set('email', 'ada@exmaple.org')
		formData.set('country', 'France')
		formData.set('intent', 'Volunteer')
		formData.set('consent_version', CONSENT_VERSION)
		saveSignupFromPost(formData, 'rec1', 'tok1', null)
		// Found by its row, whatever email it was saved under.
		const before = loadSignupFor('rec1')!
		expect(before.intent).toBe('Volunteer')
		expect(loadSignupFor('rec2')).toBeNull()
		formData.set('email', 'ada@example.org')
		formData.set('intent', 'Act now')
		saveSignupFromPost(formData, 'rec1', 'tok1', null, before)
		expect(loadSignup('ada@example.org')).toMatchObject({ recordId: 'rec1', intent: 'Volunteer' })
	})

	it('confirms chapter email only for a post that sent a ticked chapter box', () => {
		expect(confirmsChapterEmail(false, true)).toBe(true)
		// The browse card on an existing signup sends no chapter answer.
		expect(confirmsChapterEmail(true, true)).toBe(false)
		expect(confirmsChapterEmail(false, false)).toBe(false)
	})

	it('keeps the saved request after a browse post on the signup', () => {
		const formData = new FormData()
		formData.set('email', 'ada@example.org')
		formData.set('country', 'France')
		formData.set('intent', 'Volunteer')
		formData.set('intent_wording', volunteerWording(contactIn('France')))
		formData.set('chapter_share', 'yes')
		formData.set('consent_version', CONSENT_VERSION)
		saveSignupFromPost(formData, 'rec1', 'tok1', null)
		formData.set('intent', 'Act now')
		formData.set('mode', 'browse')
		// A browse post on the signup leaves its request, and the wording and country it
		// was made under, as they were.
		const before = loadSignup('ada@example.org')!
		formData.delete('chapter_share')
		formData.delete('intent_wording')
		formData.set('country', 'United States')
		formData.set('consent_version', 'join-2099-01-01.1')
		saveSignupFromPost(formData, 'rec1', 'tok1', null, before)
		expect(loadSignup('ada@example.org')).toMatchObject({
			intent: 'Volunteer',
			chapterAnswer: { answer: 'yes', country: 'France' },
			consentVersion: CONSENT_VERSION,
			country: 'France',
			intentWording: volunteerWording(contactIn('France'))
		})
	})

	it('says a dropped request in every locale, as plain text', () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			for (const intent of ['Volunteer', 'Lead'] as const) {
				expect(msgs.onboarding_request_tick_again(intent), locale).not.toBe('')
			}
		}
	})

	it('forgets only the stored chapter answer, keeping the row', () => {
		const saved = {
			recordId: 'rec1',
			recordToken: 'tok1',
			keepInformed: true,
			intent: 'Act now' as const,
			chapterAnswer: { answer: 'yes' as const, country: 'Germany' }
		}
		saveSignup('ada@example.org', saved)
		forgetChapterAnswer()
		expect(loadSignup('ada@example.org')).toEqual({
			...saved,
			chapterAnswer: null,
			consentVersion: '',
			country: '',
			intentWording: ''
		})
		forgetSignup()
		forgetChapterAnswer()
		expect(loadSignup('ada@example.org')).toBeNull()
	})

	it('compares addresses ignoring case and spaces', () => {
		expect(sameEmail(' Ada@Example.org', 'ada@example.org ')).toBe(true)
		expect(sameEmail('ada@example.org', 'grace@example.org')).toBe(false)
	})

	it('saves what a post wrote, with an unknown intent as None', () => {
		const formData = new FormData()
		formData.set('email', 'Ada@example.org')
		formData.set('keep_informed', 'on')
		formData.set('intent', 'Lead')
		saveSignupFromPost(formData, 'rec1', 'tok1', null)
		expect(loadSignup('ada@example.org')).toEqual({
			recordId: 'rec1',
			recordToken: 'tok1',
			keepInformed: true,
			intent: 'Lead',
			chapterAnswer: null,
			consentVersion: '',
			country: '',
			intentWording: ''
		})
		formData.set('intent', 'Overlord')
		formData.delete('keep_informed')
		saveSignupFromPost(formData, 'rec1', 'tok1', null)
		expect(loadSignup('ada@example.org')).toEqual({
			recordId: 'rec1',
			recordToken: 'tok1',
			keepInformed: false,
			intent: 'None',
			chapterAnswer: null,
			consentVersion: '',
			country: '',
			intentWording: ''
		})
	})

	it('keeps the answer the row held when a post carries none', () => {
		const formData = new FormData()
		formData.set('email', 'ada@example.org')
		formData.set('intent', 'None')
		formData.set('country', 'Germany')
		formData.set('chapter_share', 'no')
		const held = saveSignupFromPost(formData, 'rec1', 'tok1', null)
		expect(held).toEqual({ answer: 'no', country: 'Germany' })
		expect(loadSignup('ada@example.org')?.chapterAnswer).toEqual(held)

		// The /subscribe "do more" step, which does not ask again.
		formData.delete('chapter_share')
		formData.set('intent', 'Volunteer')
		expect(saveSignupFromPost(formData, 'rec1', 'tok2', held)).toEqual(held)
		expect(loadSignup('ada@example.org')?.chapterAnswer).toEqual(held)
	})

	it('returns the answer a post wrote, so a picked-up row is asked again for its old country', () => {
		const formData = new FormData()
		formData.set('email', 'ada@example.org')
		formData.set('intent', 'Volunteer')
		formData.set('country', 'France')
		formData.set('chapter_share', 'yes')
		// Picked up holding a No for Germany, then answered Yes for France.
		const pickedUp = { answer: 'no' as const, country: 'Germany' }
		const held = saveSignupFromPost(formData, 'rec1', 'tok1', pickedUp)
		expect(held).toEqual({ answer: 'yes', country: 'France' })
		expect(loadSignup('ada@example.org')?.chapterAnswer).toEqual(held)
		// Back to step 1 and Germany again: the row no longer holds Germany's answer.
		expect(heldChapterAnswer(held, 'ada@example.org', 'ada@example.org', 'Germany')).toBeNull()
		expect(heldChapterAnswer(held, 'ada@example.org', 'ada@example.org', 'France')).toBe('yes')
	})

	it('counts a saved answer only for the country it was given for', () => {
		const formData = new FormData()
		formData.set('email', 'ada@example.org')
		formData.set('intent', 'None')
		formData.set('country', 'Germany')
		formData.set('chapter_share', 'yes')
		saveSignupFromPost(formData, 'rec1', 'tok1', null)
		const saved = loadSignup('ada@example.org')?.chapterAnswer ?? null
		expect(chapterAnswerFor(saved, ' germany ')).toBe('yes')
		// Coming back and picking France asks again.
		expect(chapterAnswerFor(saved, 'France')).toBeNull()
		expect(chapterAnswerFor(null, 'Germany')).toBeNull()
	})

	it("counts a picked-up row's answer only while the email is the one it was picked up for", () => {
		const held = { answer: 'yes' as const, country: 'Germany' }
		expect(heldChapterAnswer(held, 'Ada@example.org', ' ada@example.org', 'Germany')).toBe('yes')
		// Back to step 1 and another email: that email gets a row of its own, so it is asked.
		expect(heldChapterAnswer(held, 'ada@example.org', 'grace@example.org', 'Germany')).toBeNull()
		// Nothing picked up (a row created in this mount, or none).
		expect(heldChapterAnswer(held, null, 'ada@example.org', 'Germany')).toBeNull()
		// Same email, another country: asked again.
		expect(heldChapterAnswer(held, 'ada@example.org', 'ada@example.org', 'France')).toBeNull()
	})

	it('drops the answer once a post lands in the United States', () => {
		const formData = new FormData()
		formData.set('email', 'ada@example.org')
		formData.set('intent', 'None')
		formData.set('country', 'United States')
		const held = { answer: 'yes' as const, country: 'Germany' }
		expect(saveSignupFromPost(formData, 'rec1', 'tok2', held)).toBeNull()
		expect(loadSignup('ada@example.org')?.chapterAnswer).toBeNull()
	})

	it('ignores an answer saved without its country', () => {
		sessionStorage.setItem(
			'pauseai-onboarding-signup',
			JSON.stringify({
				recordId: 'rec1',
				email: 'ada@example.org',
				chapterAnswer: 'yes',
				savedAt: 0
			})
		)
		expect(loadSignup('ada@example.org', 0)?.chapterAnswer).toBeNull()
	})

	it('loads an entry saved before the chapter question with no answer', () => {
		sessionStorage.setItem(
			'pauseai-onboarding-signup',
			JSON.stringify({ recordId: 'rec1', email: 'ada@example.org', keepInformed: true, savedAt: 0 })
		)
		expect(loadSignup('ada@example.org', 0)?.chapterAnswer).toBeNull()
	})

	it('treats unreadable or malformed storage as nothing saved', () => {
		sessionStorage.setItem('pauseai-onboarding-signup', '{not json')
		expect(loadSignup('ada@example.org', 0)).toBeNull()
		vi.stubGlobal('sessionStorage', {
			getItem: () => {
				throw new Error('blocked')
			},
			setItem: () => {
				throw new Error('blocked')
			}
		})
		expect(() =>
			saveSignup('ada@example.org', {
				recordId: 'rec1',
				recordToken: 'tok1',
				keepInformed: true,
				intent: 'Act now',
				chapterAnswer: null
			})
		).not.toThrow()
		expect(loadSignup('ada@example.org')).toBeNull()
	})
})
