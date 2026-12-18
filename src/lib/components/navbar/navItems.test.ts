import { describe, expect, it } from 'vitest'
import * as m from '$lib/paraglide/messages.js'
import { getNavItems } from './navItems'
import messages from '../../../../messages/en.json'

describe('getNavItems', () => {
	it("sends 'Join an event' to our own events page", () => {
		const community = getNavItems().find((item) => item.label === m.header_community())
		const joinEvent = community?.children?.find((item) => item.label === m.header_join_event())
		expect(joinEvent).toEqual({ label: m.header_join_event(), href: '/events' })
	})

	it("has 'Join' to /join where 'Subscribe' was, before Donate", () => {
		const items = getNavItems()
		const join = items.findIndex((item) => item.href === '/join' && !item.children)
		expect(items[join]).toEqual({ label: m.header_join(), href: '/join' })
		expect(messages.header_join).toBe('Join')
		expect(items[join + 1]?.href).toBe('/donate')
		expect(items.some((item) => item.href === '/subscribe')).toBe(false)
	})
})
