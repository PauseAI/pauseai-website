import { afterEach, describe, expect, it, vi } from 'vitest'
import {
	followUp,
	leadOffer,
	chapterFor,
	onHostSite,
	contactLineFor,
	chapterContactFor,
	chapterContactText,
	contactText,
	waitsForChapterList,
	privacyFooter,
	chapterQuestion,
	chapterShareWording,
	inTouch,
	intentWording,
	possibleIntentWordings,
	possibleWordings,
	shownAnswer,
	type ChapterLookup,
	type ListedChapter
} from './chapterShare.js'
import { onboardingMessages, retiredChapterWordings } from './messages.js'
import { CONSENT_VERSION } from './options.js'
import { inCountry, IN_COUNTRY_NAMES } from './inCountry.js'

const en = onboardingMessages.en

// A chapter list, by the names on it: each row covers the one country it is named after.
const listing = (chapters: ListedChapter[], failed = false): ChapterLookup => ({ chapters, failed })
const listOf = (...names: string[]) =>
	listing(names.map((name) => ({ name, countryCodes: [], ownLegalEntity: false })))
const chapterName = (country: string, names: string[]) =>
	chapterFor(country, listOf(...names))?.name ?? null
const chapterIsOwnEntity = (country: string, lookup: ChapterLookup | null) =>
	chapterFor(country, lookup)?.separate ?? false
// While the list can't be read: the chapters the form knows without it.
const FAILED = listing(
	['United Kingdom', 'France'].map((name) => ({ name, countryCodes: [] })),
	true
)

describe('the chapter email box', () => {
	it('is one box naming the chapter as the sender, saying the details are passed to it', () => {
		const label = 'Email me news, events and campaigns from PauseAI UK'
		expect(chapterQuestion(en, 'box', 'United Kingdom', 'PauseAI UK')).toEqual({
			kind: 'box',
			heading: '',
			body: "We'll share the details you give on this form with PauseAI UK, a separate organisation, so they can email you.",
			yes: label,
			no: label
		})
	})

	it('puts no contact line under the box, in any locale (Harry, 17 Dec evening)', () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			for (const box of [
				chapterQuestion(msgs, 'box', 'France', 'Pause IA')!,
				chapterQuestion(msgs, 'box', 'Germany', 'PauseAI Deutschland', false, false)!,
				chapterQuestion(msgs, 'box', 'Portugal', null)!
			]) {
				expect(box.contact, locale).toBeUndefined()
				expect(chapterShareWording(box, 'yes'), locale).not.toContain('privacy@pauseai.info')
			}
		}
	})

	it('has no line under the box for a chapter that is part of Stichting PauseAI', () => {
		const local = chapterQuestion(en, 'box', 'Netherlands', 'PauseAI Netherlands', false, false)!
		expect(local.yes).toBe('Email me news, events and campaigns from PauseAI Netherlands')
		expect(local.body).toBe('')
		expect(chapterShareWording(local, 'yes')).toBe(
			'[ticked] Email me news, events and campaigns from PauseAI Netherlands'
		)
		for (const msgs of Object.values(onboardingMessages)) {
			expect(
				chapterQuestion(msgs, 'box', 'Germany', 'PauseAI Deutschland', false, false)!.body
			).toBe('')
		}
		// The UK and France always, whatever the list says (legal-pack #28).
		expect(chapterIsOwnEntity('United Kingdom', null)).toBe(true)
		expect(chapterIsOwnEntity('france', null)).toBe(true)
		expect(chapterIsOwnEntity('Germany', null)).toBe(false)
		// Others by the list, each country on its own: Germany marked, the UK not.
		const lookup = listing([
			{ name: 'Germany', countryCodes: ['DE'], ownLegalEntity: true },
			{ name: 'United Kingdom', countryCodes: ['GB'], ownLegalEntity: false },
			{ name: 'France', countryCodes: ['FR'], ownLegalEntity: false }
		])
		expect(chapterIsOwnEntity('Germany', lookup)).toBe(true)
		expect(chapterIsOwnEntity('Netherlands', lookup)).toBe(false)
		expect(chapterIsOwnEntity('United Kingdom', lookup)).toBe(true)
		expect(chapterIsOwnEntity('France', lookup)).toBe(true)
		// The server accepts either for a chapter the list decides, as it does not read
		// the list.
		const offered = possibleWordings(['box'], 'Netherlands', 'yes')
		expect(offered).toContain(chapterShareWording(local, 'yes'))
		expect(offered).toContain(
			chapterShareWording(chapterQuestion(en, 'box', 'Netherlands', 'PauseAI Netherlands')!, 'yes')
		)
	})

	it('accepts the UK and France box with its line (pauseai.info) or without (their own site)', () => {
		for (const [country, name] of [
			['United Kingdom', 'PauseAI UK'],
			['France', 'Pause IA']
		]) {
			for (const answer of ['yes', 'no'] as const) {
				const offered = possibleWordings(['box'], country, answer)
				for (const msgs of Object.values(onboardingMessages)) {
					const onSite = chapterQuestion(msgs, 'box', country, name, false, true, true)!
					const separate = chapterQuestion(msgs, 'box', country, name)!
					expect(onSite.body).toBe('')
					expect(offered).toContain(chapterShareWording(onSite, answer))
					expect(offered).toContain(chapterShareWording(separate, answer))
				}
			}
		}
	})

	it('names Pause IA for France, the incorporated French chapter', () => {
		const name = chapterName('France', ['France'])
		expect(name).toBe('Pause IA')
		// Whatever case the chapter list spells the country in.
		expect(chapterName('France', ['france'])).toBe('Pause IA')
		expect(chapterName('united kingdom', ['United Kingdom'])).toBe('PauseAI UK')
		const box = chapterQuestion(en, 'box', 'France', name)
		expect(box?.yes).toBe('Email me news, events and campaigns from Pause IA')
		expect(box?.body).toBe(
			"We'll share the details you give on this form with Pause IA, a separate organisation, so they can email you."
		)
	})

	it('names the chapter in every locale', () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			const question = chapterQuestion(msgs, 'box', 'Germany', 'PauseAI Deutschland')!
			expect(question.yes, locale).toContain('PauseAI Deutschland')
			expect(question.body, locale).toContain('PauseAI Deutschland')
			expect(question.body, locale).toBe(msgs.onboarding_chapter_box_body('PauseAI Deutschland'))
			// Opting out is by the unsubscribe link, not by writing in.
			expect(question.body, locale).not.toContain('privacy@pauseai.info')
		}
	})

	it('shows the launch notice box where the country has no named chapter, and stores a note saying so', () => {
		const question = chapterQuestion(en, 'box', 'Portugal', null)!
		expect(question.kind).toBe('none')
		expect(question.yes).toBe('Tell me when a PauseAI chapter starts in Portugal')
		expect(question.body).toBe(
			'PauseAI Global will email you when a chapter starts, with a link to sign up for its updates.'
		)
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			expect(chapterQuestion(msgs, 'box', 'Portugal', null)!.yes, locale).toContain('Portugal')
		}
		expect(chapterShareWording(question, 'no')).toBe(
			'No PauseAI chapter in Portugal yet, so no chapter email box was shown.'
		)
		// Nothing to tick, so the note is never accepted with a Yes. (A box naming a
		// chapter is, for any country: a form on a newer chapter list may show one.)
		expect(possibleWordings(['box'], 'Portugal', 'yes')).not.toContain(
			chapterShareWording(question, 'no')
		)
		expect(possibleWordings(['box'], 'Portugal', 'no')).toContain(
			chapterShareWording(question, 'no')
		)
	})

	it('says the chapter list could not be read, rather than that there is no chapter', () => {
		const question = chapterQuestion(en, 'box', 'United Kingdom', null, true)!
		expect(question.kind).toBe('none')
		// Whether there is a chapter is unknown, so no launch notice box either.
		expect(question.yes).toBe('')
		const note = chapterShareWording(question, 'no')
		expect(note).toBe(
			'The chapter list could not be loaded, so no chapter email box was shown for United Kingdom.'
		)
		// Accepted only from a form loaded before join-2026-12-17.2: today's form holds the
		// signup until the list loads rather than posting the note (Harry, 17 Dec).
		expect(possibleWordings(['box'], 'United Kingdom', 'no', 'join-2026-12-15.2')).toContain(note)
		expect(possibleWordings(['box'], 'United Kingdom', 'no', CONSENT_VERSION)).not.toContain(note)
		expect(possibleWordings(['box'], 'United Kingdom', 'yes')).not.toContain(note)
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			expect(msgs.onboarding_chapter_lookup_failed, locale).not.toBe('')
			expect(msgs.onboarding_chapter_launch_body, locale).not.toMatch(
				/once|einmalig|un seul|único|una sola/
			)
		}
	})

	it('holds the signup while the chapter list cannot be read, on /join and on a chapter site', () => {
		// Sweden (?country=Sweden on its own site, or picked on /join): the list failed,
		// so the form waits, whatever the host.
		expect(waitsForChapterList('Sweden', FAILED)).toBe(true)
		// Loaded: no wait, whether Sweden has a chapter or not.
		expect(waitsForChapterList('Sweden', listOf('Sweden'))).toBe(false)
		expect(waitsForChapterList('Portugal', listOf('Sweden'))).toBe(false)
		// The UK and France are known without the list, so their box still shows.
		expect(waitsForChapterList('United Kingdom', FAILED)).toBe(false)
		expect(waitsForChapterList('France', FAILED)).toBe(false)
		// The US is never asked.
		expect(waitsForChapterList('United States', FAILED)).toBe(false)
	})

	it('words PauseAI Canada as its own legal entity: the box, its contact line and Volunteer', () => {
		// As the chapter list marks it (ownLegalEntity), on pauseai.info.
		const lookup = listing([{ name: 'Canada', countryCodes: ['CA'], ownLegalEntity: true }])
		const separate = chapterIsOwnEntity('Canada', lookup)
		expect(separate).toBe(true)
		const box = chapterQuestion(en, 'box', 'Canada', 'PauseAI Canada', false, separate)!
		expect(chapterShareWording(box, 'yes').split('\n')).toEqual([
			'[ticked] Email me news, events and campaigns from PauseAI Canada',
			"We'll share the details you give on this form with PauseAI Canada, a separate organisation, so they can email you.",
			"You can unsubscribe at any time. See PauseAI Canada's contact details and Privacy policy.",
			"You can unsubscribe at any time. PauseAI Global's address and contact details are in our Privacy policy"
		])
		const ca = followUp('Canada', 'PauseAI Canada', true, separate)
		expect(inTouch(en, 'volunteer', ca)).toBe(
			"We'll share the details you give on this form with PauseAI Canada, a separate organisation, so it can contact you about volunteering."
		)
		// The server accepts both, in every language.
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			const own = chapterQuestion(msgs, 'box', 'Canada', 'PauseAI Canada', false, true)!
			expect(possibleWordings(['box'], 'Canada', 'yes', CONSENT_VERSION), locale).toContain(
				chapterShareWording(own, 'yes')
			)
			expect(possibleIntentWordings('Canada', 'Volunteer'), locale).toContain(
				intentWording(msgs, { volunteer: true, lead: false }, ca)
			)
		}
		// On pauseai.ca's own embed (?country=Canada): no line under the box, the contact
		// line stays, and Volunteer just says PauseAI Canada will contact them.
		const onSite = chapterQuestion(en, 'box', 'Canada', 'PauseAI Canada', false, true, true)!
		expect(onSite.body).toBe('')
		expect(onSite.chapterContact).toBeDefined()
		expect(inTouch(en, 'volunteer', followUp('Canada', 'PauseAI Canada', true, true, true))).toBe(
			'PauseAI Canada will contact you about volunteering.'
		)
	})

	it("adds Canada's contact lines (CASL): PauseAI Global's with the email boxes, PauseAI Canada's under its box", () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			const contact = contactLineFor(msgs, 'Canada')!
			expect(contact.before, locale).not.toBe('')
			expect(contact.policy, locale).not.toBe('')
			// Only Canada: other countries keep the form as it is.
			expect(contactLineFor(msgs, 'United Kingdom'), locale).toBeUndefined()
			expect(contactLineFor(msgs, 'Portugal'), locale).toBeUndefined()
			// PauseAI Canada's box shows, with its own line under it; both lines stored.
			const canada = chapterQuestion(msgs, 'box', 'Canada', 'PauseAI Canada', false, false)!
			expect(canada.kind, locale).toBe('box')
			const line = canada.chapterContact!
			expect(chapterContactText(line), locale).toContain('PauseAI Canada')
			for (const answer of ['yes', 'no'] as const) {
				const stored = chapterShareWording(canada, answer)
				expect(stored.split('\n'), locale).toEqual([
					`${answer === 'yes' ? '[ticked]' : '[not ticked]'} ${msgs.onboarding_chapter_box_label('PauseAI Canada')}`,
					chapterContactText(line),
					contactText(contact)
				])
				expect(possibleWordings(['box'], 'Canada', answer, CONSENT_VERSION), locale).toContain(
					stored
				)
			}
			// The UK's box has neither line, nor a no-chapter country's note.
			const uk = chapterQuestion(msgs, 'box', 'United Kingdom', 'PauseAI UK')!
			expect(uk.contact, locale).toBeUndefined()
			expect(uk.chapterContact, locale).toBeUndefined()
			expect(chapterQuestion(msgs, 'box', 'Portugal', null)!.contact).toBeUndefined()
		}
		// English, and the French pages for the French form (links checked by hand).
		const enLine = chapterContactFor(en, 'PauseAI Canada')!
		expect(chapterContactText(enLine)).toBe(
			"You can unsubscribe at any time. See PauseAI Canada's contact details and Privacy policy."
		)
		expect([enLine.contactUrl, enLine.privacyUrl]).toEqual([
			'https://pauseai.ca/en/about',
			'https://pauseai.ca/en/privacy'
		])
		const frLine = chapterContactFor(onboardingMessages.fr, 'PauseAI Canada')!
		expect([frLine.contactUrl, frLine.privacyUrl]).toEqual([
			'https://pauseai.ca/fr/a-propos',
			'https://pauseai.ca/fr/confidentialite'
		])
		// Other languages link the English pages.
		expect(chapterContactFor(onboardingMessages.de, 'PauseAI Canada')!.contactUrl).toBe(
			'https://pauseai.ca/en/about'
		)
		expect(contactText(contactLineFor(en, 'Canada'))).toBe(
			"You can unsubscribe at any time. PauseAI Global's address and contact details are in our Privacy policy"
		)
		// Volunteer and Lead work for Canada as elsewhere.
		const ca = followUp('Canada', 'PauseAI Canada', true, false)
		expect(inTouch(en, 'volunteer', ca)).toBe(
			"PauseAI Global's volunteer organisers in Canada will get the details you give on this form and contact you about volunteering."
		)
	})

	it('reads an untouched box as a No, never a Yes', () => {
		const box = chapterQuestion(en, 'box', 'United Kingdom', 'PauseAI UK')
		expect(shownAnswer(box, null)).toBe('no')
		expect(shownAnswer(box, 'yes')).toBe('yes')
		expect(shownAnswer(chapterQuestion(en, 'box', 'Portugal', null), 'yes')).toBe('no')
		// Version 2's yes/no had no default.
		expect(shownAnswer(chapterQuestion(en, 'join', 'Germany', 'PauseAI Germany'), null)).toBeNull()
		expect(shownAnswer(null, 'yes')).toBeNull()
	})

	it('stores the label marked ticked or not, and the line under it if there is one', () => {
		const box = chapterQuestion(en, 'box', 'United Kingdom', 'PauseAI UK')!
		expect(chapterShareWording(box, 'yes')).toBe(`[ticked] ${box.yes}\n${box.body}`)
		expect(chapterShareWording(box, 'no')).toBe(`[not ticked] ${box.yes}\n${box.body}`)
		const local = chapterQuestion(en, 'box', 'Netherlands', 'PauseAI Netherlands', false, false)!
		expect(chapterShareWording(local, 'no')).toBe(`[not ticked] ${local.yes}`)
	})

	it('accepts only the box wordings for the box, and none of version 2', () => {
		const box = possibleWordings(['box'], 'United Kingdom', 'yes')
		expect(box).toContain(
			chapterShareWording(chapterQuestion(en, 'box', 'United Kingdom', 'PauseAI UK')!, 'yes')
		)
		expect(box).not.toContain(
			chapterShareWording(chapterQuestion(en, 'join', 'United Kingdom', 'PauseAI UK')!, 'yes')
		)
		expect(possibleWordings(['join'], 'United Kingdom', 'yes')).not.toContain(box[0])
	})

	it('says who will contact a volunteer or lead, by the chapter type and site (Harry, 28 Dec)', () => {
		const uk = { chapter: 'PauseAI UK', unknown: false, separate: true, country: 'United Kingdom' }
		const ukOwnSite = { ...uk, embedded: true }
		const se = { chapter: 'PauseAI Sweden', unknown: false, separate: false, country: 'Sweden' }
		const none = { chapter: null, unknown: false }
		const unknown = { chapter: null, unknown: true }
		// Incorporated, on pauseai.info: the details go to it, a separate organisation.
		expect(inTouch(en, 'volunteer', uk)).toBe(
			"We'll share the details you give on this form with PauseAI UK, a separate organisation, so it can contact you about volunteering."
		)
		expect(inTouch(en, 'lead', uk)).toBe(
			"We'll share the details you give on this form with PauseAI UK, a separate organisation, so it can contact you about leading or starting a local group."
		)
		// On its own site: it just says it will.
		expect(inTouch(en, 'volunteer', ukOwnSite)).toBe(
			'PauseAI UK will contact you about volunteering.'
		)
		expect(inTouch(en, 'lead', ukOwnSite)).toBe(
			'PauseAI UK will contact you about leading or starting a local group.'
		)
		// Part of PauseAI Global, on either site: its volunteer organisers in the country.
		expect(inTouch(en, 'volunteer', se)).toBe(
			"PauseAI Global's volunteer organisers in Sweden will get the details you give on this form and contact you about volunteering."
		)
		expect(inTouch(en, 'lead', { ...se, embedded: true })).toBe(
			"PauseAI Global's volunteer organisers in Sweden will get the details you give on this form and contact you about leading or starting a local group."
		)
		expect(inTouch(en, 'volunteer', none)).toBe(
			'PauseAI Global will contact you about volunteering.'
		)
		expect(inTouch(en, 'lead', none)).toBe('PauseAI Global will contact you about leading.')
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			for (const key of ['volunteer', 'lead'] as const) {
				expect(inTouch(msgs, key, uk), locale).toContain('PauseAI UK')
				expect(inTouch(msgs, key, se), locale).toContain('PauseAI Global')
				// The country as it reads after "in" in each language (inCountry).
				expect(inTouch(msgs, key, se), locale).toContain(
					inCountry(locale as 'en' | 'de' | 'fr' | 'es' | 'it', 'Sweden')
				)
				expect(inTouch(msgs, key, se), locale).not.toContain('Sweden)')
			}
			// While the chapter list can't be read, who follows up isn't known: no line,
			// and the form holds the signup (Harry, 17 Dec).
			expect(inTouch(msgs, 'volunteer', unknown), locale).toBe('')
			expect(inTouch(msgs, 'lead', unknown), locale).toBe('')
		}
		// followUp carries the country as posted.
		expect(followUp(' Sweden ', 'PauseAI Sweden', true, false)).toEqual({ ...se, embedded: false })
		// On its own site only for an incorporated chapter.
		expect(followUp('United Kingdom', 'PauseAI UK', true, true, true).embedded).toBe(true)
		expect(followUp('Sweden', 'PauseAI Sweden', true, false, true).embedded).toBe(false)
	})

	it("says the people who coordinate PauseAI Global's volunteers in the country, in every language (Harry, 28 Dec)", () => {
		const se = { chapter: 'PauseAI Sverige', unknown: false, separate: false, country: 'Sweden' }
		const lines: Record<string, [string, string]> = {
			en: [
				"PauseAI Global's volunteer organisers in Sweden will get the details you give on this form and contact you about volunteering.",
				"PauseAI Global's volunteer organisers in Sweden will get the details you give on this form and contact you about leading or starting a local group."
			],
			de: [
				'Die Personen, die die Freiwilligen von PauseAI Global in Schweden koordinieren, bekommen die Angaben, die du in diesem Formular machst, und melden sich bei dir wegen der Mitarbeit.',
				'Die Personen, die die Freiwilligen von PauseAI Global in Schweden koordinieren, bekommen die Angaben, die du in diesem Formular machst, und melden sich bei dir wegen der Leitung oder Gründung einer lokalen Gruppe.'
			],
			fr: [
				'Les personnes qui coordonnent les bénévoles de PauseAI Global en Suède recevront les informations que tu donnes dans ce formulaire et te contacteront au sujet du bénévolat.',
				"Les personnes qui coordonnent les bénévoles de PauseAI Global en Suède recevront les informations que tu donnes dans ce formulaire et te contacteront au sujet de la direction ou de la création d'un groupe local."
			],
			es: [
				'Las personas que coordinan a los voluntarios de PauseAI Global en Suecia recibirán los datos que indiques en este formulario y se pondrán en contacto contigo sobre el voluntariado.',
				'Las personas que coordinan a los voluntarios de PauseAI Global en Suecia recibirán los datos que indiques en este formulario y se pondrán en contacto contigo para dirigir o crear un grupo local.'
			],
			it: [
				'Le persone che coordinano i volontari di PauseAI Global in Svezia riceveranno i dati che fornisci in questo modulo e ti contatteranno per il volontariato.',
				'Le persone che coordinano i volontari di PauseAI Global in Svezia riceveranno i dati che fornisci in questo modulo e ti contatteranno per guidare o avviare un gruppo locale.'
			]
		}
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			expect(inTouch(msgs, 'volunteer', se), locale).toBe(lines[locale][0])
			expect(inTouch(msgs, 'lead', se), locale).toBe(lines[locale][1])
		}
		expect(CONSENT_VERSION).toBe('join-2026-12-28.3')
	})

	it('writes "in <country>" by hand for every chapter country, in every language', () => {
		expect(inCountry('en', 'Netherlands')).toBe('in the Netherlands')
		expect(inCountry('de', 'Switzerland')).toBe('in der Schweiz')
		expect(inCountry('fr', 'Canada')).toBe('au Canada')
		expect(inCountry('fr', 'Netherlands')).toBe('aux Pays-Bas')
		expect(inCountry('it', 'Netherlands')).toBe('nei Paesi Bassi')
		expect(inCountry('es', 'Sweden')).toBe('en Suecia')
		// A country added later reads as a value until it is written out.
		expect(inCountry('en', 'Atlantis')).toBe('in the selected country (Atlantis)')
		expect(inCountry('fr', 'Atlantis')).toBe('dans le pays sélectionné (Atlantis)')
		// Every chapter country on the live list (28 Dec), but the US (no chapter question).
		for (const country of [
			'Australia',
			'Austria',
			'Belgium',
			'Canada',
			'Czech Republic',
			'France',
			'Germany',
			'Ghana',
			'India',
			'Ireland',
			'Israel',
			'Italy',
			'Japan',
			'Kenya',
			'Netherlands',
			'Nigeria',
			'Poland',
			'Romania',
			'Serbia',
			'South Korea',
			'Spain',
			'Sweden',
			'Switzerland',
			'Uganda',
			'United Kingdom'
		]) {
			expect(IN_COUNTRY_NAMES, country).toContain(country)
		}
	})

	it('treats the US as having no chapter: PauseAI Global follows up, People for a Pause gets nothing', () => {
		// Harry, 14 Dec: no US chapter and no US data to People for a Pause; the form
		// points US volunteers there instead (onboarding_us_note).
		const name = chapterName('United States', ['United States'])
		expect(name).not.toBe('People for a Pause')
		const us = followUp('United States', name, true)
		expect(us).toEqual({ chapter: null, unknown: false })
		// Even while the chapter list is unknown.
		expect(followUp('United States', null, false)).toEqual({ chapter: null, unknown: false })
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			for (const key of ['volunteer', 'lead'] as const) {
				expect(inTouch(msgs, key, us), locale).not.toContain('People for a Pause')
			}
			expect(msgs.onboarding_us_note, locale).toContain(
				'href="https://peopleforapause.org/get-involved"'
			)
		}
		expect(en.onboarding_us_note).toBe(
			'In the US, People for a Pause organises volunteering. Head over to <a target="_blank" rel="noopener noreferrer" href="https://peopleforapause.org/get-involved">People for a Pause</a> to get involved.'
		)
		// The plain-text copy for toasts says the same, with the address.
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			expect(msgs.onboarding_us_note_text, locale).toContain('peopleforapause.org/get-involved')
			expect(msgs.onboarding_us_note_text, locale).not.toContain('<')
		}
		// No chapter question, so no box.
		expect(chapterQuestion(en, 'box', 'United States', name)).toBeNull()
	})

	it('knows who follows up only once the chapter list is known', () => {
		expect(followUp('Netherlands', 'PauseAI Netherlands', true)).toEqual({
			chapter: 'PauseAI Netherlands',
			country: 'Netherlands',
			unknown: false,
			separate: false,
			embedded: false
		})
		expect(followUp('Portugal', null, true)).toEqual({
			chapter: null,
			country: 'Portugal',
			unknown: false,
			separate: false,
			embedded: false
		})
		// Loading or failed: unknown, so the line doesn't promise PauseAI Global alone.
		expect(followUp('Netherlands', null, false)).toEqual({
			chapter: null,
			country: 'Netherlands',
			unknown: true,
			separate: false,
			embedded: false
		})
		// A chapter the form knows without the list is named even then.
		expect(followUp('France', 'Pause IA', false)).toEqual({
			chapter: 'Pause IA',
			country: 'France',
			unknown: false,
			separate: false,
			embedded: false
		})
	})

	it('tells a would-be lead on step 3 that their chapter follows up, where there is one', () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			const text = msgs.onboarding_lead_next_steps_chapter('Pause IA')
			expect(text, locale).toContain('Pause IA')
			// Not PauseAI Global's director, as step 2 said the chapter would be in touch.
			expect(text, locale).not.toContain('Irina')
		}
	})

	it('says a separate organisation only under the box of an incorporated chapter, off its own site', () => {
		const phrases: Record<string, string> = {
			en: 'a separate organisation',
			de: 'eine eigenständige Organisation',
			fr: 'une organisation distincte',
			es: 'una organización independiente',
			it: "un'organizzazione indipendente"
		}
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			const phrase = phrases[locale]
			expect(chapterQuestion(msgs, 'box', 'France', 'Pause IA')!.body, locale).toContain(
				`Pause IA, ${phrase},`
			)
			expect(
				chapterQuestion(msgs, 'box', 'France', 'Pause IA', false, true, true)!.body,
				locale
			).toBe('')
			// Volunteer and Lead too, on pauseai.info only (Harry, 28 Dec).
			const own = { chapter: 'Pause IA', unknown: false, separate: true, country: 'France' }
			for (const key of ['volunteer', 'lead'] as const) {
				expect(inTouch(msgs, key, own), locale).toContain(`Pause IA, ${phrase},`)
				expect(inTouch(msgs, key, { ...own, embedded: true }), locale).not.toContain(phrase)
			}
		}
		// followUp says which for a chapter it names.
		expect(followUp('France', 'Pause IA', true, true).separate).toBe(true)
		expect(followUp('Portugal', null, true, true).separate).toBe(false)
	})

	it('still accepts the 15 Dec box text, but only with its own ids', () => {
		const v15 =
			"[ticked] Email me news, events and campaigns from PauseAI UK\nWe'll share your name, email and location with PauseAI UK, a separate organisation, so they can email you.\nQuestions, or to stop: privacy@pauseai.info · Privacy policy"
		for (const id of ['join-2026-12-15.1', 'join-2026-12-15.2']) {
			expect(possibleWordings(['box'], 'United Kingdom', 'yes', id), id).toContain(v15)
		}
		expect(possibleWordings(['box'], 'United Kingdom', 'yes', CONSENT_VERSION)).not.toContain(v15)
		// Nor today's text under a past id: the text stored always matches its id.
		const today = possibleWordings(['box'], 'United Kingdom', 'yes', CONSENT_VERSION)[0]
		expect(today).toContain('Email me news, events and campaigns from PauseAI UK')
		expect(possibleWordings(['box'], 'United Kingdom', 'yes', 'join-2026-12-15.2')).not.toContain(
			today
		)
		expect(possibleWordings(['box'], 'United Kingdom', 'yes', 'join-2026-12-14.1')).not.toContain(
			v15
		)
	})

	it('stores what Volunteer and Lead said as Intent wording, and accepts only lines a form shows', () => {
		const uk = { chapter: 'PauseAI UK', unknown: false, separate: true, country: 'United Kingdom' }
		expect(intentWording(en, { volunteer: true, lead: false }, uk)).toBe(
			"[chosen] I want to volunteer\nWe'll share the details you give on this form with PauseAI UK, a separate organisation, so it can contact you about volunteering."
		)
		// Both ticked: both lines, in the form's order.
		expect(intentWording(en, { volunteer: true, lead: true }, uk).split('\n')).toEqual([
			'[chosen] I want to volunteer',
			inTouch(en, 'volunteer', uk),
			'[chosen] I want to lead or start a group',
			inTouch(en, 'lead', uk)
		])
		expect(intentWording(en, { volunteer: false, lead: false }, uk)).toBe('')
		const offered = possibleIntentWordings('United Kingdom')
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			for (const contact of [uk, { ...uk, embedded: true }, { chapter: null, unknown: false }]) {
				expect(offered, locale).toContain(
					intentWording(msgs, { volunteer: true, lead: true }, contact)
				)
			}
		}
		// The UK is always incorporated: never PauseAI Global's members there.
		expect(offered).not.toContain(
			intentWording(en, { volunteer: true, lead: false }, { ...uk, separate: false })
		)
		// A chapter the list decides: either line, the Stichting one naming the country.
		const nl = { chapter: 'PauseAI Netherlands', unknown: false, country: 'Netherlands' }
		for (const separate of [true, false]) {
			expect(possibleIntentWordings('Netherlands')).toContain(
				intentWording(en, { volunteer: true, lead: false }, { ...nl, separate })
			)
		}
		expect(possibleIntentWordings('Netherlands')).toContain(
			"[chosen] I want to volunteer\nPauseAI Global's volunteer organisers in the Netherlands will get the details you give on this form and contact you about volunteering."
		)
		// Not another country's.
		expect(offered).not.toContain(
			intentWording(en, { volunteer: true, lead: false }, { ...nl, separate: true })
		)
	})

	it("shows the joint privacy footer only on an incorporated chapter's own site", () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			// pauseai.uk embedding with ?country=United Kingdom, UK picked.
			const joint = privacyFooter(msgs, 'PauseAI UK', true, true, true)
			expect(joint, locale).toBe(
				msgs.onboarding_joint_privacy(
					'PauseAI UK',
					'<a target="_blank" rel="noopener noreferrer" href="https://pauseai.uk/privacy">PauseAI UK</a>'
				)
			)
			expect(joint, locale).toContain('href="/privacy">PauseAI Global</a>')
			// pauseai.info, a Stichting chapter's own site, or no chapter: the policy link.
			for (const footer of [
				privacyFooter(msgs, 'PauseAI UK', true, false, true),
				privacyFooter(msgs, 'PauseAI Sweden', false, true, true),
				privacyFooter(msgs, null, false, true, true),
				// The UK's own site, but nothing ticked that goes to PauseAI UK (Harry).
				privacyFooter(msgs, 'PauseAI UK', true, true, false)
			]) {
				expect(footer, locale).toBe(msgs.onboarding_privacy_notice)
				expect(footer, locale).toContain('href="/privacy"')
				expect(footer, locale).not.toMatch(/agree|stimmst|acceptes|aceptas|accetti/)
			}
		}
		expect(privacyFooter(en, 'PauseAI UK', true, true, true)).toBe(
			'PauseAI UK and PauseAI Global hold your details together. Privacy: <a target="_blank" rel="noopener noreferrer" href="https://pauseai.uk/privacy">PauseAI UK</a> · <a target="_blank" rel="noopener noreferrer" href="/privacy">PauseAI Global</a>'
		)
		expect(privacyFooter(en, 'PauseAI en Español', true, true, true)).toContain(
			'href="https://pauseai.es/privacy">PauseAI en Español</a>'
		)
		// An incorporated chapter without a known policy is named without a link.
		expect(privacyFooter(en, 'PauseAI Deutschland', true, true, true)).toContain(
			'Privacy: PauseAI Deutschland · '
		)
	})

	it("drops the line only on the host chapter's own site: the embed's ?country= picked", () => {
		const box = (host: string, country: string) =>
			chapterQuestion(
				en,
				'box',
				country,
				chapterName(country, [country]),
				false,
				true,
				onHostSite(host, country, null)
			)!.body
		// Embed on pauseai.uk (?country=United Kingdom), UK picked: no line.
		expect(onHostSite('United Kingdom', 'United Kingdom', null)).toBe(true)
		expect(onHostSite(' united kingdom ', 'United Kingdom', null)).toBe(true)
		expect(box('United Kingdom', 'United Kingdom')).toBe('')
		// The same embed, France picked: the notice stays.
		expect(onHostSite('United Kingdom', 'France', null)).toBe(false)
		expect(box('United Kingdom', 'France')).toContain('Pause IA, a separate organisation')
		// An embed without ?country=, and pauseai.info (no host): the notice stays.
		expect(onHostSite('', 'United Kingdom', null)).toBe(false)
		expect(box('', 'United Kingdom')).toContain('PauseAI UK, a separate organisation')
	})

	it('names the group in the launch box, and keeps the unsubscribe line', () => {
		expect(onboardingMessages.fr.onboarding_chapter_launch_body).toContain('du groupe')
		expect(onboardingMessages.es.onboarding_chapter_launch_body).toContain('del grupo')
		expect(onboardingMessages.it.onboarding_chapter_launch_body).toContain('del gruppo')
		expect(en.onboarding_unsubscribe_any).toBe('You can unsubscribe from any of these at any time.')
	})

	it('still accepts the 14 Dec box text, but only with its own id', () => {
		const v14 =
			"[ticked] Email me news, events and campaigns from PauseAI UK\nWe'll share your name, email and location with PauseAI UK so they can email you.\nQuestions, or to stop: privacy@pauseai.info · Privacy policy"
		expect(possibleWordings(['box'], 'United Kingdom', 'yes', 'join-2026-12-14.1')).toContain(v14)
		expect(possibleWordings(['box'], 'United Kingdom', 'yes', CONSENT_VERSION)).not.toContain(v14)
		// Nor with another past id: each id only with its own text.
		expect(possibleWordings(['box'], 'United Kingdom', 'yes', 'join-2026-12-13.1')).not.toContain(
			v14
		)
		expect(
			possibleWordings(['box'], 'United Kingdom', 'yes', 'join-2026-12-14.1').some((w) =>
				w.includes('Email me updates from')
			)
		).toBe(false)
	})

	it("offers PauseAI Global's urgent alerts as their own box, and no longer says they come anyway", () => {
		expect(en.onboarding_urgent_alerts_label).toBe('Email me urgent alerts from PauseAI Global')
		expect(en.onboarding_urgent_alerts_sub).toBe(
			'Rare, time-critical calls to action, for example after a major AI incident.'
		)
		expect(en.onboarding_confirm_urgent_alerts).toBe(
			"You'll get urgent alerts from PauseAI Global."
		)
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			expect(msgs.onboarding_urgent_alerts_label, locale).toContain('PauseAI Global')
			// Counsel, 15 Dec: no message says critical alerts come whatever is ticked.
			expect(JSON.stringify(msgs), locale).not.toMatch(
				/even if you don't tick|keine dieser Optionen ankreuzt|nichts davon ankreuzt|critical alert|alerte critique|aviso importante|avviso importante|dringende Mitteilung/i
			)
		}
	})

	it("confirms each email by its sender, in the label's words", () => {
		expect(en.onboarding_confirm_keep_informed).toBe(
			"You'll get news, events and campaigns from PauseAI Global."
		)
		expect(en.onboarding_confirm_chapter_email('Pause IA')).toBe(
			"You'll get news, events and campaigns from Pause IA."
		)
	})

	it('labels every email box the same way, naming its sender (GDPR, PECR and CASL)', () => {
		expect(en.onboarding_intent_keep_informed_label).toBe(
			'Email me news, events and campaigns from PauseAI Global'
		)
		expect(en.onboarding_browse_keep_informed_title).toBe(en.onboarding_intent_keep_informed_label)
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			// Global's box is the chapter box's label with PauseAI Global as the sender.
			expect(msgs.onboarding_intent_keep_informed_label, locale).toBe(
				msgs.onboarding_chapter_box_label('PauseAI Global')
			)
		}
	})

	it('still accepts the chapter box text from before the label change, as it was', () => {
		// A form loaded before the change posts join-2026-12-13.1 and its box text.
		for (const answer of ['yes', 'no'] as const) {
			const offered = possibleWordings(['box'], 'United Kingdom', answer)
			const mark = answer === 'yes' ? '[ticked] ' : '[not ticked] '
			expect(offered).toContain(
				`${mark}Email me updates from PauseAI UK\nWe'll share your name, email and location with PauseAI UK, a separate organisation, so they can email you.`
			)
		}
		// Only for a post from a form loaded before the change: with today's id, the text
		// stored must be today's.
		const today = possibleWordings(['box'], 'United Kingdom', 'yes', CONSENT_VERSION)
		expect(today.some((wording) => wording.includes('Email me updates from'))).toBe(false)
		expect(
			possibleWordings(['box'], 'United Kingdom', 'yes', 'join-2026-12-13.1').some((wording) =>
				wording.includes('Email me updates from PauseAI UK')
			)
		).toBe(true)
		// Not its local-chapter variant for the UK, which is always a separate organisation.
		expect(possibleWordings(['box'], 'United Kingdom', 'yes').join('\n')).not.toContain(
			"Email me updates from PauseAI UK\nPauseAI UK is PauseAI's local chapter"
		)
	})

	it('names PauseAI Global as the sender of its own email and Substack', () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			expect(msgs.onboarding_intent_keep_informed_label, locale).toContain('PauseAI Global')
			expect(msgs.onboarding_browse_keep_informed_title, locale).toContain('PauseAI Global')
			expect(msgs.onboarding_intent_newsletter_label, locale).toContain('PauseAI Global')
		}
	})
})

describe('a chapter covering several countries', () => {
	const lookup = listing([
		{ name: 'Canada', countryCodes: ['CA'], ownLegalEntity: true },
		{ name: 'Germany', countryCodes: ['DE', 'AT'], ownLegalEntity: false },
		{ name: 'Spain', countryCodes: ['ES', 'MX', 'AR', 'CL'], ownLegalEntity: true },
		{ name: 'Chile', countryCodes: ['CL'], ownLegalEntity: false },
		{ name: 'United Kingdom', countryCodes: ['GB'], ownLegalEntity: true }
	])
	const enEspanol = { name: 'PauseAI en Español', separate: true, several: true }

	it('is the chapter of every country it covers, under its own name', () => {
		expect(chapterFor('Spain', lookup)).toEqual({ ...enEspanol, national: true })
		expect(chapterFor('Mexico', lookup)).toEqual({ ...enEspanol, national: false })
		expect(chapterFor('Argentina', lookup)).toEqual({ ...enEspanol, national: false })
		expect(chapterFor('Austria', lookup)).toMatchObject({
			name: 'PauseAI Deutschland',
			separate: false,
			national: false
		})
	})

	it('leaves every other country as it was', () => {
		// One with a chapter named after it has that one, whatever else covers it.
		expect(chapterFor('Chile', lookup)).toEqual({
			name: 'PauseAI Chile',
			separate: false,
			national: true,
			several: false
		})
		expect(chapterFor('Canada', lookup)?.name).toBe('PauseAI Canada')
		expect(chapterFor('United Kingdom', lookup)?.name).toBe('PauseAI UK')
		expect(chapterFor('Portugal', lookup)).toBeNull()
		expect(chapterFor('', lookup)).toBeNull()
		// The US is asked nothing, even where a chapter covers it.
		const withUs = listing([{ name: 'Spain', countryCodes: ['ES', 'US'], ownLegalEntity: true }])
		const chapter = chapterFor('United States', withUs)!
		expect(chapterQuestion(en, 'box', 'United States', chapter.name)).toBeNull()
		expect(followUp('United States', chapter.name, false).chapter).toBeNull()
	})

	it('is found under another spelling of the country it is named after', () => {
		const czech = listing([{ name: 'Czech Republic', countryCodes: ['CZ'] }])
		expect(chapterFor('Czechia', czech)).toMatchObject({ national: true, several: false })
	})

	it('is not known for the countries it only covers from a list without codes, or none', () => {
		const old = listing(lookup.chapters.map((chapter) => ({ ...chapter, countryCodes: [] })))
		expect(chapterFor('Spain', old)).toEqual({ ...enEspanol, national: true, several: false })
		expect(chapterFor('Mexico', old)).toBeNull()
		expect(waitsForChapterList('Mexico', old)).toBe(false)
		// Not read: the form holds the signup rather than say there is no chapter.
		expect(chapterFor('Mexico', FAILED)).toBeNull()
		expect(waitsForChapterList('Mexico', FAILED)).toBe(true)
	})

	it('offers a lead in a country it only covers a local group, claiming no national chapter', () => {
		const offer = (country: string, list: ChapterLookup | null) => {
			const chapter = chapterFor(country, list)
			const known = !!list && !list.failed
			return leadOffer(followUp(country, chapter?.name ?? null, known), chapter)
		}
		expect(offer('Mexico', lookup)).toEqual({ role: 'Local Group Lead', note: null })
		expect(offer('Spain', lookup)).toEqual({ role: 'Regional Group Lead', note: 'has-chapter' })
		expect(offer('Portugal', lookup)).toEqual({
			role: 'National Group Lead',
			note: 'check-chapter'
		})
		expect(offer('Mexico', FAILED)).toEqual({ role: 'Local Group Lead', note: 'check-chapter' })
	})

	it("is on its own site for each of its countries, whichever the site's embed names", () => {
		expect(onHostSite('Spain', 'Mexico', lookup)).toBe(true)
		expect(onHostSite('Mexico', 'Spain', lookup)).toBe(true)
		expect(onHostSite('Mexico', 'Argentina', lookup)).toBe(true)
		// Chile has its own chapter, and Portugal none.
		expect(onHostSite('Spain', 'Chile', lookup)).toBe(false)
		expect(onHostSite('Spain', 'Portugal', lookup)).toBe(false)
		expect(onHostSite('Portugal', 'Bolivia', lookup)).toBe(false)
		expect(onHostSite('', 'Mexico', lookup)).toBe(false)
		expect(onHostSite('Spain', 'Mexico', null)).toBe(false)
	})

	it('has its wordings accepted only for the countries the list gives it', () => {
		const { chapters } = lookup
		const box = (country: string, name: string, separate = true) =>
			chapterShareWording(chapterQuestion(en, 'box', country, name, false, separate)!, 'yes')
		const boxes = (country: string, list?: readonly ListedChapter[]) =>
			possibleWordings(['box'], country, 'yes', CONSENT_VERSION, list)
		const line = (country: string, name: string, separate = true) =>
			intentWording(
				en,
				{ volunteer: false, lead: true },
				{ chapter: name, unknown: false, separate, country }
			)
		const lines = (country: string, list?: readonly ListedChapter[]) =>
			possibleIntentWordings(country, 'Lead', list)

		expect(boxes('Mexico', chapters)).toContain(box('Mexico', 'PauseAI en Español'))
		expect(lines('Mexico', chapters)).toContain(line('Mexico', 'PauseAI en Español'))
		// Without the list, only a chapter named after the country can be told.
		expect(boxes('Mexico')).not.toContain(box('Mexico', 'PauseAI en Español'))
		expect(lines('Mexico')).not.toContain(line('Mexico', 'PauseAI en Español'))
		for (const name of ['PauseAI UK', 'PauseAI Mexico', 'PauseAI Spain', 'PauseAI Deutschland']) {
			expect(boxes('Mexico', chapters), name).not.toContain(box('Mexico', name))
			expect(lines('Mexico', chapters), name).not.toContain(line('Mexico', name))
		}
		for (const country of ['Chile', 'Portugal']) {
			expect(boxes(country, chapters)).not.toContain(box(country, 'PauseAI en Español'))
			expect(lines(country, chapters)).not.toContain(line(country, 'PauseAI en Español'))
		}
		// The form knows the UK chapter even where the list lacks it, and so does the check.
		const noUk = [{ name: 'Spain', countryCodes: ['ES', 'GB'], ownLegalEntity: true }]
		expect(boxes('United Kingdom', noUk)).toContain(box('United Kingdom', 'PauseAI UK'))
		expect(boxes('United Kingdom', noUk)).not.toContain(box('United Kingdom', 'PauseAI en Español'))
		expect(lines('United Kingdom', noUk)).not.toContain(
			line('United Kingdom', 'PauseAI en Español')
		)
		// The UK chapter is always its own legal entity, for another country it covers too.
		const uk = [{ name: 'United Kingdom', countryCodes: ['GB', 'IE'], ownLegalEntity: false }]
		expect(chapterFor('Ireland', listing(uk))?.separate).toBe(true)
		expect(boxes('Ireland', uk)).toContain(box('Ireland', 'PauseAI UK'))
		const retired = (country: string, list: readonly ListedChapter[]) =>
			possibleWordings(['box'], country, 'yes', undefined, list).join('\n')
		expect(retired('Austria', chapters)).toContain("is PauseAI's local chapter")
		expect(retired('Ireland', uk)).not.toContain("is PauseAI's local chapter")
		expect(lines('Ireland', uk)).toContain(line('Ireland', 'PauseAI UK'))
		expect(lines('Ireland', uk)).not.toContain(line('Ireland', 'PauseAI UK', false))
	})

	it("keeps Canada's contact line by the person's country, and the chapter's by the chapter", () => {
		const canada = listing([
			{ name: 'Canada', countryCodes: ['CA', 'JM'], ownLegalEntity: true },
			{ name: 'France', countryCodes: ['FR'], ownLegalEntity: true }
		])
		const jamaica = chapterQuestion(en, 'box', 'Jamaica', chapterFor('Jamaica', canada)!.name)!
		expect(jamaica.contact).toBeUndefined()
		expect(jamaica.chapterContact?.contactUrl).toBe('https://pauseai.ca/en/about')
	})
})

describe('chapterQuestion, version 2 (accepted from forms loaded before version 3)', () => {
	it('names the chapter where the country has one', () => {
		expect(chapterName('Italy', ['Germany', 'italy'])).toBe('PauseAI Italy')
		expect(chapterName('Portugal', ['Germany', 'France'])).toBeNull()
		const question = chapterQuestion(en, 'join', 'Germany', 'PauseAI Germany')
		expect(question).toEqual({
			kind: 'choice',
			heading: 'Share your details with PauseAI Germany?',
			body: "If you say yes, PauseAI Germany's organisers will use your details to coordinate PauseAI's local activities. PauseAI Germany may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.",
			yes: 'Yes, share my details with PauseAI Germany',
			no: 'No, only PauseAI Global'
		})
	})

	it('accepts the default "PauseAI <country>" a form loaded before a display name was added posted', () => {
		const old = chapterShareWording(chapterQuestion(en, 'join', 'France', 'PauseAI France')!, 'yes')
		expect(possibleWordings(['join'], 'France', 'yes')).toContain(old)
		expect(possibleWordings(['box'], 'France', 'yes')).not.toContain(old)
	})

	it("uses a chapter's own name where it is not PauseAI <country>", () => {
		const chapters = ['Germany', 'Spain', 'Sweden', 'United Kingdom']
		expect(chapterName('United Kingdom', chapters)).toBe('PauseAI UK')
		expect(chapterName('Germany', chapters)).toBe('PauseAI Deutschland')
		expect(chapterName('Spain', chapters)).toBe('PauseAI en Español')
		expect(chapterName('Sweden', chapters)).toBe('PauseAI Sverige')
	})

	it('renders in every locale, with the chapter and country filled in', () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			for (const form of ['join', 'subscribe', 'chapter-site'] as const) {
				const withChapter = chapterQuestion(msgs, form, 'Germany', 'PauseAI Deutschland')!
				expect(withChapter.yes, locale).toContain('PauseAI Deutschland')
				expect(withChapter.body, locale).toContain('PauseAI Deutschland')
				// chapter-site's checkbox has no heading.
				if (form !== 'chapter-site') {
					expect(withChapter.heading, locale).toContain('PauseAI Deutschland')
				}
				const without = chapterQuestion(msgs, form, 'Portugal', null)!
				expect(without.heading, locale).toContain('Portugal')
				expect(without.body, locale).toContain('Portugal')
			}
		}
		expect(onboardingMessages.de.onboarding_chapter_no).toBe('Nein, nur PauseAI Global')
		expect(onboardingMessages.it.onboarding_chapter_no).toBe('No, solo PauseAI Global')
	})

	it('asks about a future chapter where the country has none', () => {
		const question = chapterQuestion(en, 'join', 'Portugal', chapterName('Portugal', ['Germany']))
		expect(question?.heading).toBe(
			'Share your details with a PauseAI chapter in Portugal when one starts?'
		)
		expect(question?.yes).toBe('Yes, share my details with the chapter when it starts')
	})

	it('uses the chapter-site variant: a single checkbox with a line under it, no heading', () => {
		const question = chapterQuestion(en, 'chapter-site', 'Germany', 'PauseAI Germany')!
		expect(question).toMatchObject({
			heading: '',
			body: "PauseAI Germany's organisers will use your details to coordinate PauseAI's local activities. PauseAI Germany may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.",
			yes: 'Share my details with PauseAI Germany',
			no: 'No, only PauseAI Global'
		})
		// No blank line for the empty heading.
		expect(chapterShareWording(question, 'yes')).toBe(
			"PauseAI Germany's organisers will use your details to coordinate PauseAI's local activities. PauseAI Germany may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.\n[chosen] Share my details with PauseAI Germany"
		)
	})

	it("uses /subscribe's variant, whose Yes covers email", () => {
		expect(chapterQuestion(en, 'subscribe', 'Germany', 'PauseAI Germany')).toMatchObject({
			heading: 'Hear from PauseAI Germany too?',
			body: "If you say yes, PauseAI Germany's organisers will use your details to coordinate PauseAI's local activities and email you local news. PauseAI Germany may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.",
			yes: 'Yes, share my details with PauseAI Germany so it can email me local news'
		})
	})

	it('is not asked in the United States', () => {
		expect(chapterQuestion(en, 'join', 'United States', null)).toBeNull()
		expect(chapterQuestion(en, 'box', 'United States', null)).toBeNull()
	})
})

describe('possibleWordings', () => {
	it("accepts the chapter-site checkbox's current and retired wordings, in every locale", () => {
		const offered = possibleWordings(['join', 'chapter-site'], 'United Kingdom', 'yes')
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			const question = chapterQuestion(msgs, 'chapter-site', 'United Kingdom', 'PauseAI UK')!
			expect(offered, locale).toContain(chapterShareWording(question, 'yes'))
			const retiredForLocale = retiredChapterWordings[locale]?.['chapter-site'] ?? []
			// Every locale shipped the earlier label, so each must keep one.
			expect(retiredForLocale.length, locale).toBeGreaterThan(0)
			for (const retired of retiredForLocale) {
				expect(offered, locale).toContain(
					chapterShareWording({ ...retired('PauseAI UK'), kind: 'choice', no: question.no }, 'yes')
				)
			}
		}
		expect(offered).toContain('[chosen] Share my details with PauseAI UK and PauseAI Global')
		// The checkbox can't post a No, so no chapter-site wording is accepted with one.
		const offeredNo = possibleWordings(['join', 'chapter-site'], 'United Kingdom', 'no')
		expect(offeredNo).not.toContain('[chosen] No, only PauseAI Global')
		expect(offeredNo).not.toContain(
			chapterShareWording(
				chapterQuestion(en, 'chapter-site', 'United Kingdom', 'PauseAI UK')!,
				'no'
			)
		)
		// Retired labels belong to the chapter-site form only.
		expect(possibleWordings(['join'], 'United Kingdom', 'yes')).not.toContain(
			'[chosen] Share my details with PauseAI UK and PauseAI Global'
		)
	})

	it('keeps an earlier /join and /subscribe wording in every locale, accepted with either answer', () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			for (const form of ['join', 'subscribe'] as const) {
				const retired = retiredChapterWordings[locale]?.[form] ?? []
				expect(retired.length, `${locale} ${form}`).toBeGreaterThan(0)
				for (const answer of ['yes', 'no'] as const) {
					const offered = possibleWordings([form], 'United Kingdom', answer)
					for (const wording of retired) {
						expect(offered, `${locale} ${form} ${answer}`).toContain(
							chapterShareWording(
								{ ...wording('PauseAI UK'), kind: 'choice', no: msgs.onboarding_chapter_no },
								answer
							)
						)
					}
				}
			}
		}
	})

	it("accepts the chapter question's earlier explanation on /join and /subscribe, with either answer", () => {
		for (const answer of ['yes', 'no'] as const) {
			const chosen =
				answer === 'yes' ? 'Yes, share my details with PauseAI UK' : 'No, only PauseAI Global'
			expect(possibleWordings(['join', 'chapter-site'], 'United Kingdom', answer)).toContain(
				`Share your details with PauseAI UK?\nIf you say yes, we share your signup details with PauseAI UK, which may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.\n[chosen] ${chosen}`
			)
		}
		expect(possibleWordings(['subscribe'], 'United Kingdom', 'yes')).toContain(
			'Hear from PauseAI UK too?\nIf you say yes, we share your signup details with PauseAI UK, which may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.\n[chosen] Yes, share my details with PauseAI UK so it can email me local news'
		)
		// Each form's own earlier wording only.
		expect(possibleWordings(['subscribe'], 'United Kingdom', 'yes')).not.toContain(
			'Share your details with PauseAI UK?\nIf you say yes, we share your signup details with PauseAI UK, which may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.\n[chosen] Yes, share my details with PauseAI UK'
		)
	})
})

describe('chapterShareWording', () => {
	it('stores the heading, the explanation and the option picked', () => {
		const question = chapterQuestion(en, 'join', 'Germany', 'PauseAI Germany')!
		expect(chapterShareWording(question, 'no')).toBe(
			`${question.heading}\n${question.body}\n[chosen] No, only PauseAI Global`
		)
		expect(chapterShareWording(question, 'yes')).toMatch(
			/\n\[chosen\] Yes, share my details with PauseAI Germany$/
		)
	})
})

describe('the chapter list lookup', () => {
	const entities = ({ chapters }: ChapterLookup) =>
		chapters.filter(({ ownLegalEntity }) => ownLegalEntity).map(({ name }) => name)
	// A fresh module each time: it keeps the list for the page load.
	const fresh = async () => {
		vi.resetModules()
		return import('./chapterShare.js')
	}
	afterEach(() => {
		vi.useRealTimers()
		vi.unstubAllGlobals()
	})

	it.each(
		[[], [{ name: '' }], [{ name: 'France' }, null], { error: 'unavailable' }].map((body) => ({
			body
		}))
	)(
		'retries an unusable directory ($body) instead of offering a launch notice',
		async ({ body }) => {
			vi.stubGlobal(
				'fetch',
				vi
					.fn()
					.mockResolvedValueOnce(Response.json(body))
					.mockResolvedValueOnce(Response.json([{ name: 'Netherlands', ownLegalEntity: false }]))
			)
			const { loadChapterLookup, waitsForChapterList } = await fresh()
			const lookup = await loadChapterLookup()
			expect(waitsForChapterList('Netherlands', lookup)).toBe(true)
			expect(chapterFor('Netherlands', await loadChapterLookup())).not.toBeNull()
		}
	)

	it('refetches past the cache once when the list lacks ownLegalEntity (a cached old copy)', async () => {
		// Right after a release the browser may hold the old list for an hour, without
		// the flag: never word a chapter from it (pauseai-civicrm #1559).
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(Response.json([{ name: 'Canada' }, { name: 'Sweden' }]))
			.mockResolvedValueOnce(
				Response.json([
					{ name: 'Canada', ownLegalEntity: true },
					{ name: 'Sweden', ownLegalEntity: false }
				])
			)
		vi.stubGlobal('fetch', fetchMock)
		const { loadChapterLookup } = await fresh()
		const lookup = await loadChapterLookup()
		expect(fetchMock).toHaveBeenCalledTimes(2)
		expect(fetchMock.mock.calls[1][1]).toMatchObject({ cache: 'reload' })
		expect(lookup.failed).toBe(false)
		expect(entities(lookup)).toEqual(['Canada'])
	})

	it('holds the signup if the list still lacks ownLegalEntity after the refetch', async () => {
		const fetchMock = vi
			.fn()
			.mockImplementation(() => Promise.resolve(Response.json([{ name: 'Canada' }])))
		vi.stubGlobal('fetch', fetchMock)
		const { loadChapterLookup, waitsForChapterList } = await fresh()
		const lookup = await loadChapterLookup()
		// One refetch, not a loop.
		expect(fetchMock).toHaveBeenCalledTimes(2)
		expect(lookup.failed).toBe(true)
		expect(waitsForChapterList('Canada', lookup)).toBe(true)
		// A fresh list where one chapter's flag was never set isn't stale: that chapter
		// is simply not its own legal entity, and the rest still sign up.
		fetchMock.mockClear()
		fetchMock.mockImplementation(() =>
			Promise.resolve(Response.json([{ name: 'Canada', ownLegalEntity: true }, { name: 'Sweden' }]))
		)
		const current = await loadChapterLookup()
		expect(current.failed).toBe(false)
		expect(entities(current)).toEqual(['Canada'])
		expect(fetchMock).toHaveBeenCalledTimes(1)
	})

	it('keeps the UK and France when the list cannot be read, and asks again', async () => {
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(new Response('', { status: 502 }))
			.mockResolvedValueOnce(
				Response.json([
					{ name: 'Netherlands', ownLegalEntity: false },
					{ name: 'France', ownLegalEntity: true }
				])
			)
		vi.stubGlobal('fetch', fetchMock)
		const { loadChapterLookup } = await fresh()
		const failed = await loadChapterLookup()
		expect(failed.failed).toBe(true)
		expect(chapterFor('France', failed)?.name).toBe('Pause IA')
		expect(chapterFor('United Kingdom', failed)?.name).toBe('PauseAI UK')
		expect(chapterFor('Netherlands', failed)).toBeNull()
		// A failed request is not kept: the next lookup asks again.
		const next = await loadChapterLookup()
		expect(fetchMock).toHaveBeenCalledTimes(2)
		expect(next.failed).toBe(false)
		expect(next.chapters.map(({ name }) => name)).toEqual(
			expect.arrayContaining(['Netherlands', 'France', 'United Kingdom'])
		)
		expect(entities(next)).toEqual(['France'])
	})

	it('keeps the countries each chapter covers, and takes a row without them', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(() =>
				Promise.resolve(
					Response.json([
						{ name: 'Spain', countryCodes: ['ES', 'MX'], ownLegalEntity: true },
						{ name: 'Sweden', ownLegalEntity: false }
					])
				)
			)
		)
		const { loadChapterLookup } = await fresh()
		const lookup = await loadChapterLookup()
		expect(chapterFor('Mexico', lookup)?.name).toBe('PauseAI en Español')
		expect(chapterFor('Sweden', lookup)?.name).toBe('PauseAI Sverige')
	})

	it('retries a failed lookup and reports the list when it arrives', async () => {
		vi.useFakeTimers()
		const fetchMock = vi
			.fn()
			.mockResolvedValueOnce(new Response('', { status: 502 }))
			.mockResolvedValue(Response.json([{ name: 'Netherlands', ownLegalEntity: false }]))
		vi.stubGlobal('fetch', fetchMock)
		const { watchChapterLookup } = await fresh()
		const seen: boolean[] = []
		const stop = watchChapterLookup((lookup) => seen.push(lookup.failed))
		await vi.runAllTimersAsync()
		expect(seen).toEqual([true, false])
		stop()
	})

	it('still takes an answer that comes after the last retry', async () => {
		vi.useFakeTimers()
		let answer: (response: Response) => void = () => {}
		const late = new Promise<Response>((resolve) => (answer = resolve))
		vi.stubGlobal('fetch', vi.fn().mockReturnValue(late))
		const { watchChapterLookup } = await fresh()
		const seen: boolean[] = []
		const stop = watchChapterLookup((lookup) => seen.push(lookup.failed))
		await vi.runAllTimersAsync()
		// Three timed-out lookups (the first and two retries), then the answer arrives.
		expect(seen).toEqual([true, true, true])
		answer(Response.json([{ name: 'Netherlands', ownLegalEntity: false }]))
		await vi.runAllTimersAsync()
		expect(seen).toEqual([true, true, true, false])
		stop()
	})

	it("fetches afresh on 'Try again', not reusing a request that hangs", async () => {
		vi.useFakeTimers()
		const fetchMock = vi
			.fn()
			.mockReturnValueOnce(new Promise<Response>(() => {}))
			.mockResolvedValue(Response.json([{ name: 'Sweden', ownLegalEntity: false }]))
		vi.stubGlobal('fetch', fetchMock)
		const { watchChapterLookup, forgetChapterLookup } = await fresh()
		const seen: boolean[] = []
		let stop = watchChapterLookup((lookup) => seen.push(lookup.failed))
		await vi.runAllTimersAsync()
		// The hung request is reused by every retry: one fetch, all failed.
		expect(fetchMock).toHaveBeenCalledTimes(1)
		expect(seen.every(Boolean)).toBe(true)
		stop()
		forgetChapterLookup()
		seen.length = 0
		stop = watchChapterLookup((lookup) => seen.push(lookup.failed))
		await vi.runAllTimersAsync()
		expect(fetchMock).toHaveBeenCalledTimes(2)
		expect(seen).toEqual([false])
		stop()
	})
})
