import { describe, expect, it } from 'vitest'
import * as m from '$lib/paraglide/messages.js'
import { getNavItems } from './navItems'

// The menu as approved: About, Learn, Get involved, then Join (the filled button) and Donate.
const shape = (items = getNavItems()) =>
	items.map((item) => ({
		href: item.href,
		button: item.button ?? false,
		c2a: item.c2a ?? false,
		children: item.children?.map((child) => child.href)
	}))

describe('getNavItems', () => {
	it('has About, Learn, Get involved, Join and Donate, in that order', () => {
		expect(shape()).toEqual([
			{ href: '/about', button: false, c2a: false, children: undefined },
			{
				href: undefined,
				button: false,
				c2a: false,
				children: ['/learn', '/proposal', '/theory-of-change', '/faq']
			},
			{
				href: undefined,
				button: false,
				c2a: false,
				children: ['/communities', '/events', '/action', '/national-groups', '/subscribe']
			},
			{ href: '/join', button: true, c2a: false, children: undefined },
			{ href: '/donate', button: false, c2a: true, children: undefined }
		])
	})

	it('labels the items with their messages', () => {
		const [about, learn, involved, join, donate] = getNavItems()
		expect(about.label).toBe(m.header_about())
		expect(learn.label).toBe(m.header_learn())
		expect(learn.children?.[1].label).toBe(m.header_proposal())
		expect(involved.label).toBe(m.header_get_involved())
		expect(involved.children?.map((child) => child.label)).toEqual([
			m.header_find_group(),
			m.header_events(),
			m.header_ways_to_help(),
			m.header_start_group(),
			m.header_email_updates()
		])
		expect(join.label).toBe(m.header_join())
		expect(donate.label).toBe(m.header_donate())
	})
})
