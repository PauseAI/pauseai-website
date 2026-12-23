import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import OnboardingFlow from './OnboardingFlow.svelte'
import { onboardingMessages } from './messages'
import { getIntentOptions } from './options'

describe('the join form for the United States', () => {
	it('asks the same first step as elsewhere and sends nobody to another site', () => {
		const { body } = render(OnboardingFlow, { props: { initialCountry: 'United States' } })
		expect(body).toContain('id="ob-city"')
		expect(body).toContain(onboardingMessages.en.onboarding_btn_continue)
		expect(body).not.toContain('peopleforapause.org')
	})

	it('offers volunteering but not leading a chapter', () => {
		const keys = (country: string) =>
			getIntentOptions(onboardingMessages.en, country).map(({ key }) => key)
		expect(keys('United States')).toEqual(['act-now', 'volunteer'])
		expect(keys('Spain')).toEqual(['act-now', 'volunteer', 'lead'])

		const { body } = render(OnboardingFlow, {
			props: { initialCountry: 'United States', initialRecordId: 'rec1', startStep: 2 }
		})
		expect(body).toContain(onboardingMessages.en.onboarding_intent_volunteer_label)
		expect(body).not.toContain(onboardingMessages.en.onboarding_intent_lead_label)
	})
})
