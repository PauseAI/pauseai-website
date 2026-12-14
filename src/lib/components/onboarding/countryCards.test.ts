import { describe, expect, it } from 'vitest'
import { onboardingMessages } from './messages.js'
import {
	ACTION_HUB_URL,
	emailRepsCard,
	EMAIL_BUILDER_PATH,
	PAUSEAI_UK_EVENTS_URL,
	PAUSEAI_UK_PM_LETTER_URL,
	volunteerCard
} from './countryCards.js'

describe('volunteer card', () => {
	it('sends UK residents to the PauseAI UK events calendar', () => {
		const card = volunteerCard('United Kingdom')
		expect(card.href).toBe('https://luma.com/pauseai.uk')
		expect(card.href).toBe(PAUSEAI_UK_EVENTS_URL)
		expect(onboardingMessages.en[card.title]).toContain('PauseAI UK')
	})

	it('sends everyone else, and an unknown country, to the Action Hub', () => {
		for (const country of ['Germany', 'United States', 'Ireland', '']) {
			const card = volunteerCard(country)
			expect(card.href, country).toBe('https://action.pauseai.info')
			expect(card.href, country).toBe(ACTION_HUB_URL)
			expect(onboardingMessages.en[card.title], country).toContain('Action Hub')
		}
	})

	it('names the Action Hub in every language and never the old Catalyse name', () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			for (const country of ['United Kingdom', 'France']) {
				const { title, sub } = volunteerCard(country)
				expect(msgs[title], `${locale} ${country}`).toBeTruthy()
				expect(msgs[sub], `${locale} ${country}`).toBeTruthy()
			}
			expect(msgs.onboarding_action_hub_title, locale).toContain('Action Hub')
			expect(JSON.stringify(msgs), locale).not.toMatch(/catalyse/i)
		}
	})
})

describe('email your representatives card', () => {
	it("sends UK residents to PauseAI UK's tool for emailing their MP", () => {
		const card = emailRepsCard('United Kingdom')
		expect(card.href).toBe('https://pauseai.uk/campaigns/regulate-letter-pm')
		expect(card.href).toBe(PAUSEAI_UK_PM_LETTER_URL)
		expect(card.title).toBe('onboarding_action_uk_email_mp_title')
		expect(card.sub).toBe('onboarding_action_uk_email_mp_sub')
		expect(onboardingMessages.en[card.title]).toContain('MP')
	})

	it('sends everyone else, and an unknown country, to the Email Builder', () => {
		for (const country of ['Germany', 'United States', 'Ireland', '']) {
			const card = emailRepsCard(country)
			expect(card.href, country).toBe('/email-builder')
			expect(card.href, country).toBe(EMAIL_BUILDER_PATH)
			expect(card.title, country).toBe('onboarding_action_email_reps_title')
		}
	})

	it('has wording for both cards in every language', () => {
		for (const [locale, msgs] of Object.entries(onboardingMessages)) {
			for (const country of ['United Kingdom', 'France']) {
				const { title, sub } = emailRepsCard(country)
				expect(msgs[title], `${locale} ${country}`).toBeTruthy()
				expect(msgs[sub], `${locale} ${country}`).toBeTruthy()
			}
		}
	})
})
