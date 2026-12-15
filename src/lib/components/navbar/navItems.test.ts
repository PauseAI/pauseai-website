import { describe, expect, it } from 'vitest'
import * as m from '$lib/paraglide/messages.js'
import { getNavItems } from './navItems'

describe('getNavItems', () => {
	it("sends 'Join an event' to our own events page", () => {
		const community = getNavItems().find((item) => item.label === m.header_community())
		const joinEvent = community?.children?.find((item) => item.label === m.header_join_event())
		expect(joinEvent).toEqual({ label: m.header_join_event(), href: '/events' })
	})
})
