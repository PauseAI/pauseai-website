import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import OnboardingFlow from './OnboardingFlow.svelte'

describe('OnboardingFlow step 2', () => {
	// The /subscribe continuation is the one way to render step 2 on the server; it
	// shows the same intent cards as /join's step 2, without the opt-ins above them.
	const { body } = render(OnboardingFlow, {
		props: { startStep: 2, initialRecordId: 'stub-rec', initialEmail: 'a@example.com' }
	})

	it('offers Volunteer and Lead, and no "act now" choice', () => {
		expect(body).toContain('I want to volunteer regularly')
		expect(body).toContain('I want to lead')
		expect(body).not.toContain('I just want to take action now')
		expect(body.match(/role="radio"/g)).toHaveLength(2)
	})
})
