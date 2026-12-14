import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { onboardingMessages } from './messages.js'
import { CONSENT_VERSION } from './options.js'
import { SIGNUP_MAX_AGE_MS } from './signupMaxAge.js'
import {
	afterChapterAnswerMissing,
	afterRecordGone,
	failureMessage,
	forgetChapterAnswer,
	keptIntent,
	droppedIntent,
	resumedIntentKey,
	nextIntentBoxes,
	browseIntent,
	browseDropped,
	chapterAnswerFor,
	heldChapterAnswer,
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

describe('signupResume', () => {
	beforeEach(() => vi.stubGlobal('sessionStorage', memoryStorage()))
	afterEach(() => vi.unstubAllGlobals())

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
			country: ''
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
			if (consentVersion) formData.set('consent_version', consentVersion)
			return formData
		}
		// Ticked under the line saying the chapter gets the details: kept, and step 2
		// shows it ticked, so the screen matches the post and it can be unticked.
		saveSignupFromPost(post(CONSENT_VERSION), 'rec1', 'tok1', null)
		expect(keptIntent(loadSignup('ada@example.org')!, 'France')).toBe('Volunteer')
		expect(resumedIntentKey(loadSignup('ada@example.org')!, 'France')).toBe('volunteer')
		// Never in the US, which has no Volunteer or Lead box.
		expect(resumedIntentKey(loadSignup('ada@example.org')!, 'United States')).toBeNull()
		// Nor for another country: its line named France's chapter, not Germany's. It is
		// dropped there and asked again.
		expect(resumedIntentKey(loadSignup('ada@example.org')!, 'Germany')).toBeNull()
		expect(droppedIntent(loadSignup('ada@example.org')!, 'Germany')).toBe('Volunteer')
		// Back in France it is kept again, so a trip through another country loses nothing.
		expect(resumedIntentKey(loadSignup('ada@example.org')!, 'France')).toBe('volunteer')
		expect(droppedIntent(loadSignup('ada@example.org')!, 'France')).toBeNull()
		// Ticked under the previous wording set (join-2026-12-13.1, before the label
		// change): dropped, and asked again under today's.
		saveSignupFromPost(post('join-2026-12-13.1'), 'rec1', 'tok1', null)
		expect(keptIntent(loadSignup('ada@example.org')!, 'France')).toBeNull()
		expect(droppedIntent(loadSignup('ada@example.org')!, 'France')).toBe('Volunteer')
		// Ticked under another wording set: not carried into a post stamped with this one.
		saveSignupFromPost(post('join-2099-01-01.1'), 'rec1', 'tok1', null)
		expect(keptIntent(loadSignup('ada@example.org')!, 'France')).toBeNull()
		// From a version 2 form (no consent_version): the request was made without that
		// line, and picking it up moves the row to version 3, so it isn't carried over.
		saveSignupFromPost(post(), 'rec1', 'tok1', null)
		expect(keptIntent(loadSignup('ada@example.org')!, 'France')).toBeNull()
		expect(resumedIntentKey(loadSignup('ada@example.org')!, 'France')).toBeNull()
		// The browse card, which has no box for it, says it was dropped.
		expect(droppedIntent(loadSignup('ada@example.org')!, 'France')).toBe('Volunteer')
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
		expect(keptIntent(loadSignup('ada@example.org')!, 'France')).toBeNull()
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

	it('sends from the browse card what step 2 would, per box', () => {
		const none = { volunteer: false, lead: false }
		// No snapshot (the card's own post picks the signup up): the request kept for the
		// country.
		expect(browseIntent(null, none, 'volunteer', true)).toBe('Volunteer')
		expect(browseIntent(null, none, null, true)).toBeNull()
		// Lead ticked and unticked, Volunteer shown ticked and untouched: Volunteer stays.
		expect(
			browseIntent(
				{ volunteer: true, lead: false },
				{ volunteer: false, lead: true },
				'volunteer',
				true
			)
		).toBe('Volunteer')
		// Volunteer unticked by the person: withdrawn.
		expect(browseIntent(none, { volunteer: true, lead: false }, 'volunteer', true)).toBeNull()
		// Another country than the request's (kept null): an untouched box doesn't carry it.
		expect(browseIntent({ volunteer: true, lead: false }, none, null, false)).toBeNull()
		// Lead ticked by the person wins, as on step 2.
		expect(
			browseIntent(
				{ volunteer: true, lead: true },
				{ volunteer: false, lead: true },
				'volunteer',
				true
			)
		).toBe('Lead')
		// But not for another country than the one it was ticked for: its line named
		// another chapter.
		expect(
			browseIntent({ volunteer: true, lead: true }, { volunteer: false, lead: true }, null, false)
		).toBeNull()
	})

	it("tells the browse card about the dropped request of the email it's for", () => {
		const v2Volunteer = {
			recordId: 'recB',
			recordToken: 'tokB',
			keepInformed: false,
			intent: 'Volunteer' as const,
			chapterAnswer: null,
			consentVersion: ''
		}
		const v2Lead = { ...v2Volunteer, intent: 'Lead' as const }
		// A request kept for France, held: dropped for a card sending Germany.
		const keptFrance = { ...v2Volunteer, consentVersion: CONSENT_VERSION, country: 'France' }
		expect(browseDropped('recA', 'a@x.org', keptFrance, 'a@x.org', null, 'France')).toBeNull()
		expect(browseDropped('recA', 'a@x.org', keptFrance, 'a@x.org', null, 'Germany')).toBe(
			'Volunteer'
		)
		// Nothing held: the signup the post would pick up for this email.
		expect(browseDropped('', null, null, 'b@x.org', v2Volunteer, 'France')).toBe('Volunteer')
		expect(browseDropped('', null, null, 'b@x.org', null, 'France')).toBeNull()
		// Held for this email: what its post would drop.
		expect(browseDropped('recA', 'a@x.org', v2Lead, ' A@x.org', null, 'France')).toBe('Lead')
		// Held for another email: the post starts over, so the new email's own signup.
		expect(browseDropped('recA', 'a@x.org', v2Lead, 'b@x.org', v2Volunteer, 'France')).toBe(
			'Volunteer'
		)
		expect(browseDropped('recA', 'a@x.org', v2Lead, 'b@x.org', null, 'France')).toBeNull()
		// Created in this mount: nothing was dropped.
		expect(browseDropped('recC', null, null, 'c@x.org', v2Volunteer, 'France')).toBeNull()
	})

	it('says a dropped request in every locale, as plain text', () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			for (const intent of ['Volunteer', 'Lead'] as const) {
				// Shown before the browse card is sent, with a button back to step 1, whose
				// Continue picks the same signup up again, rather than a link to a fresh form.
				expect(msgs.onboarding_request_not_carried(intent), locale).not.toContain('<a')
				expect(msgs.onboarding_request_tick_again(intent), locale).not.toBe('')
			}
			expect(msgs.onboarding_request_choose_again, locale).not.toBe('')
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
			country: ''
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
			country: ''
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
			country: ''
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
