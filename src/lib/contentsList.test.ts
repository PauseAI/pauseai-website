import { describe, expect, it } from 'vitest'
import { showsContentsList } from './contentsList'

describe('showsContentsList', () => {
	it('is off on /statement, which has its own sign form sidebar', () => {
		expect(showsContentsList('/statement')).toBe(false)
	})

	it('is off on the other non-article pages and the tools', () => {
		for (const path of [
			'/',
			'/communities',
			'/outcomes',
			'/pdoom',
			'/quotes',
			'/tools',
			'/tools/x'
		]) {
			expect(showsContentsList(path)).toBe(false)
		}
	})

	it('is on for article pages', () => {
		for (const path of ['/faq', '/risks', '/learn', '/statement-of-something', '/toolsy']) {
			expect(showsContentsList(path)).toBe(true)
		}
	})
})
