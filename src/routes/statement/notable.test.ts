import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import NotableSignatories from './NotableSignatories.svelte'
import { notableSignatories } from './notable'

describe('NotableSignatories', () => {
	it('renders every notable signatory with their distinction, affiliation and country', () => {
		const { body } = render(NotableSignatories)
		expect(body).toMatch(/Notable signatories/)
		expect(notableSignatories).toHaveLength(5)
		for (const { name, country, distinction, affiliation } of notableSignatories) {
			expect(body).toContain(name)
			expect(body).toContain(country)
			expect(body).toContain(distinction)
			if (affiliation) expect(body).toContain(affiliation)
		}
	})

	it('omits the affiliation line when there is none', () => {
		const { body } = render(NotableSignatories, {
			props: { signatories: [{ name: 'A', country: 'B', distinction: 'C' }] }
		})
		expect(body).not.toMatch(/class="affiliation/)
	})

	it('renders nothing when the list is empty', () => {
		const { body } = render(NotableSignatories, { props: { signatories: [] } })
		expect(body).not.toMatch(/Notable signatories/)
	})
})
