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
		expect(body).toContain(`${notableSignatories.length} notable signatories`)
		for (const { name, country, distinction, affiliation } of notableSignatories) {
			expect(body).toContain(escape(name))
			expect(body).toContain(escape(country))
			expect(body).toContain(escape(distinction))
			if (affiliation) expect(body).toContain(escape(affiliation))
		}
	})

	it('lists the current notable signatories, newest last', () => {
		const { body } = render(NotableSignatories)
		expect(body).toContain('7 notable signatories')
		expect(notableSignatories.slice(-2).map((s) => s.name)).toEqual([
			'Nicola Spaldin',
			'Prof. Jacob Tsimerman'
		])
	})

	it('joins distinction, affiliation and country, skipping a missing affiliation', () => {
		const { body } = render(NotableSignatories, {
			props: {
				signatories: [
					{ name: 'With', country: 'X', distinction: 'D', affiliation: 'Some University' },
					{ name: 'Without', country: 'Y', distinction: 'D' }
				]
			}
		})
		expect(body).toContain('D · Some University · X')
		expect(body).toContain('D · Y')
		expect(body).not.toContain('undefined')
	})

	it('allows two signatories with the same name', () => {
		const same = { name: 'Same Name', country: 'X', distinction: 'D' }
		const { body } = render(NotableSignatories, { props: { signatories: [same, same] } })
		expect(body.match(/Same Name/g)).toHaveLength(2)
	})

	it('says "signatory" for a list of one', () => {
		const { body } = render(NotableSignatories, {
			props: { signatories: [{ name: 'A', country: 'B', distinction: 'C' }] }
		})
		expect(body).toContain('1 notable signatory<')
	})

	it('counts the signatories it is given in the heading', () => {
		const one = { name: 'A', country: 'B', distinction: 'C' }
		const { body } = render(NotableSignatories, { props: { signatories: [one, one, one] } })
		expect(body).toContain('3 notable signatories')
	})

	it('renders nothing when the list is empty', () => {
		const { body } = render(NotableSignatories, { props: { signatories: [] } })
		expect(body).not.toMatch(/notable signator/)
	})
})
