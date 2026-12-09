import { describe, expect, it } from 'vitest'
import { preprocessMarkdown } from './utils'

describe('preprocessMarkdown', () => {
	it('removes comments containing headings or links and keeps others', () => {
		const out = preprocessMarkdown('a <!-- # h --> b <!-- [l](u) --> c <!-- keep --> d')
		expect(out).toBe('a  b  c <!-- keep --> d')
	})

	it('removes a heading comment formed by removing an inner comment', () => {
		const out = preprocessMarkdown('x <!<!-- [l](u) -->-- # h --> y')
		expect(out).toBe('x  y')
	})
})
