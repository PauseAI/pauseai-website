import { render } from 'svelte/server'
import { describe, expect, it } from 'vitest'
import NotableSignatories from './NotableSignatories.svelte'
import { notableSignatories } from './notable'

/** Text as it appears in server-rendered HTML. */
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

describe('NotableSignatories', () => {
	it('renders every notable signatory with their distinction, affiliation and country', () => {
		const { body } = render(NotableSignatories)
		expect(body).toMatch(/Notable signatories/)
		expect(notableSignatories.length).toBeGreaterThan(0)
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

	it('renders nothing when the list is empty', () => {
		const { body } = render(NotableSignatories, { props: { signatories: [] } })
		expect(body).not.toMatch(/Notable signatories/)
	})
})
