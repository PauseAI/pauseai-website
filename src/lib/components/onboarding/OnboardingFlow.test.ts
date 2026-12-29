import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import OnboardingFlow from './OnboardingFlow.svelte'

describe('OnboardingFlow step 2', () => {
	// The /subscribe continuation is the one way to render step 2 on the server; it
	// shows the same intent cards as /join's step 2, without the opt-ins above them.
	const { body } = render(OnboardingFlow, {
		props: { startStep: 2, initialRecordId: 'stub-rec', initialEmail: 'a@example.com' }
	})

	it('offers Volunteer and Lead as independent boxes, and no "act now" choice', () => {
		expect(body).toContain('I want to volunteer')
		expect(body).toContain('I want to lead or start a group')
		expect(body).not.toContain('I just want to take action now')
		// The continuation hides the email boxes: only Volunteer and Lead remain.
		expect(body.match(/role="checkbox"/g)).toHaveLength(2)
		expect(body).not.toMatch(/aria-checked="true"/)
	})
})
