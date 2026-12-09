import { describe, expect, it } from 'vitest'
import { stripHtmlComments } from './eslint-markdown-scripts.js'

describe('stripHtmlComments', () => {
	it('removes comments', () => {
		expect(stripHtmlComments('a<!-- x -->b<!--\ny\n-->c')).toBe('abc')
	})

	it('does not leave a comment opener behind when comments are nested', () => {
		expect(stripHtmlComments('<!<!-- x -->-- <script src="a.js"></script> -->')).not.toContain(
			'<!--'
		)
	})
})
