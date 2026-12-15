import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import NotableSignatories from './NotableSignatories.svelte'
import { notableSignatories } from './notable'

/** Text as it appears in server-rendered HTML. */
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

describe('NotableSignatories', () => {
	it('renders every notable signatory with their distinction, affiliation and country', () => {
		const { body } = render(NotableSignatories)
		expect(notableSignatories.length).toBeGreaterThan(0)
		expect(body).toContain(`Notable signatories (${notableSignatories.length})`)
		for (const { name, country, distinction, affiliation } of notableSignatories) {
			expect(body).toContain(`<h3 class="name toc-exclude svelte-`)
			expect(body).toContain(escape(name))
			expect(body).toContain(escape(country))
			expect(body).toContain(escape(distinction))
			if (affiliation) expect(body).toContain(escape(affiliation))
		}
	})

	it('shows an affiliation line only for signatories that have one', () => {
		const { body } = render(NotableSignatories, {
			props: {
				signatories: [
					{ name: 'With', country: 'X', distinction: 'D', affiliation: 'Some University' },
					{ name: 'Without', country: 'Y', distinction: 'D' }
				]
			}
		})
		expect(body.match(/class="affiliation/g)).toHaveLength(1)
		expect(body).toContain('Some University')
		expect(body).not.toContain('undefined')
	})

	it('allows two signatories with the same name', () => {
		const same = { name: 'Same Name', country: 'X', distinction: 'D' }
		const { body } = render(NotableSignatories, { props: { signatories: [same, same] } })
		expect(body.match(/Same Name/g)).toHaveLength(2)
	})

	it('counts the signatories it is given in the heading', () => {
		const one = { name: 'A', country: 'B', distinction: 'C' }
		const { body } = render(NotableSignatories, { props: { signatories: [one, one, one] } })
		expect(body).toContain('Notable signatories (3)')
	})

	it('is a labelled, keyboard-scrollable carousel with labelled arrow buttons', () => {
		const { body } = render(NotableSignatories)
		const headingId = body.match(/<h2 id="([^"]+)"/)?.[1]
		expect(headingId).toBeTruthy()
		expect(body).toContain(`<section class="notable svelte-`)
		expect(body).toMatch(new RegExp(`<section[^>]*aria-labelledby="${headingId}"`))
		expect(body).toMatch(new RegExp(`<ul id="${headingId}-track"[^>]*tabindex="0"`))
		expect(body).toMatch(/<button[^>]*aria-label="Previous notable signatories"/)
		expect(body).toMatch(/<button[^>]*aria-label="Next notable signatories"/)
	})

	it('renders nothing when the list is empty', () => {
		const { body } = render(NotableSignatories, { props: { signatories: [] } })
		expect(body).not.toMatch(/Notable signatories/)
	})
})
