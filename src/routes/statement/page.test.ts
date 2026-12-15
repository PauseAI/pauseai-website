import { render } from 'svelte/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('$app/state', () => ({
	page: { url: new URL('https://pauseai.info/statement') }
}))

const { default: StatementPage } = await import('./+page.svelte')

const data = {
	signatories: [{ name: 'Ada Example', country: 'United Kingdom', bio: undefined }],
	totalCount: 1234
}

describe('/statement page', () => {
	// One column on narrow screens follows the source order, so the form sits right
	// after the statement; wide screens move it to the sidebar with CSS grid.
	it('puts the sign form between the statement and the signatories', () => {
		const { body } = render(StatementPage, { props: { data } as never })
		const statement = body.indexOf('The statement:')
		const form = body.indexOf('<aside class="sign')
		const notable = body.indexOf('notable signatories')
		const everyone = body.indexOf('Ada Example')
		expect(statement).toBeGreaterThan(-1)
		expect(form).toBeGreaterThan(statement)
		expect(notable).toBeGreaterThan(form)
		expect(everyone).toBeGreaterThan(notable)
	})

	it('shows both groups of signatories by default, with checkboxes to filter them', () => {
		const { body } = render(StatementPage, { props: { data } as never })
		expect(body).toMatch(/<input type="checkbox" checked[^>]*\/?>\s*Notable signatories/)
		expect(body).toMatch(/<input type="checkbox" checked[^>]*\/?>\s*All signatories/)
		expect(body).toContain('All signatories (1,234)')
		expect(body).toContain('1,234 signatures.')
	})
})
