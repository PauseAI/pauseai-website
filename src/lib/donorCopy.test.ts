import { describe, expect, it } from 'vitest'

const posts = import.meta.glob<string>(
	'/src/posts/{donate,roadmap,theory-of-change,partnerships,tax-deductible-donations,about}.md',
	{ query: '?raw', import: 'default', eager: true }
)
const post = (name: string) => posts[`/src/posts/${name}.md`]

describe('donor-facing copy', () => {
	it('keeps every payment route on /donate', () => {
		const donate = post('donate')
		expect(donate).toContain('https://www.paypal.com/donate/?hosted_button_id=4TWZXY62EM5VE')
		expect(donate).toContain('https://bunq.me/pauseai')
		expect(donate).toContain('BIC/SWIFT: BUNQNL2A')
		expect(donate).toContain('<Donate />')
	})

	it('says who receives gifts', () => {
		const donate = post('donate')
		expect(donate).toContain('Your gift goes to **Stichting PauseAI**')
		expect(donate).not.toMatch(/in their free time/)
	})

	it('states the current ask on /donate and /roadmap', () => {
		for (const name of ['donate', 'roadmap']) {
			expect(post(name)).toMatch(/About \$5m/)
			expect(post(name)).toMatch(/About \$15m/)
		}
	})

	it('tells US donors gifts are not deductible, without an unconfirmed NGOsource claim', () => {
		expect(post('donate')).toMatch(/Giving from the US\?/)
		for (const name of ['donate', 'tax-deductible-donations']) {
			expect(post(name)).not.toMatch(/NGOsource|Equivalency Determination/i)
		}
	})

	it('uses one country count for the federation', () => {
		for (const name of ['roadmap', 'theory-of-change']) {
			expect(post(name)).not.toMatch(/15\+ countries/)
			expect(post(name)).toMatch(/25\+ countries/)
		}
	})

	it('names Nathaniel Cooke as the contact for funders and large gifts', () => {
		const contact =
			/Nathaniel Cooke(, Interim Executive Director,)? at \[partnerships@pauseai\.info\]/
		expect(post('donate').match(new RegExp(contact, 'g'))).toHaveLength(3)
		for (const name of ['partnerships', 'roadmap', 'tax-deductible-donations']) {
			expect(post(name)).toMatch(contact)
		}
		expect(post('roadmap')).toContain('**Nathaniel Cooke** (Interim Executive Director)')
	})

	it('no longer calls PauseAI fully volunteer-run on /partnerships', () => {
		expect(post('partnerships')).not.toMatch(/100% Volunteer-Run/)
		expect(post('partnerships')).toMatch(/## Funders and major donors/)
	})

	it('states the reach of our videos on /donate', () => {
		expect(post('donate')).toContain(
			'Videos and interviews by PauseAI, our President and campaigners close to us have been viewed over 13 million times.'
		)
	})

	it('links /about to donating and tax information', () => {
		expect(post('about')).toContain('(/donate)')
		expect(post('about')).toContain('(/tax-deductible-donations)')
	})
})
