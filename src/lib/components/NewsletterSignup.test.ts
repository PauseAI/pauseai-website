import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import NewsletterSignup from './NewsletterSignup.svelte'

describe('NewsletterSignup', () => {
	it('sends the email in a POST body, never in an address', () => {
		const form = /<form[^>]*>/.exec(render(NewsletterSignup).body)![0]
		expect(form).toContain('method="POST"')
		expect(form).toContain('action="https://pauseai.substack.com/api/v1/free"')
	})
})
