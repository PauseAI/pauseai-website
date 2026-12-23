import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import OnboardingFlow from './OnboardingFlow.svelte'
import { onboardingMessages } from './messages'

describe('the join form for the United States', () => {
	it('asks the same first step as elsewhere and sends nobody to another site', () => {
		const { body } = render(OnboardingFlow, { props: { initialCountry: 'United States' } })
		expect(body).toContain('id="ob-city"')
		expect(body).toContain(onboardingMessages.en.onboarding_btn_continue)
		expect(body).not.toContain('peopleforapause.org')
	})
})
