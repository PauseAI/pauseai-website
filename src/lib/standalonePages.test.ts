import { expect, it } from 'vitest'
import { isStandalonePage } from './standalonePages'

it('knows which paths the client-side router must leave alone', () => {
	expect(isStandalonePage('/year-in-review-2026')).toBe(true)
	expect(isStandalonePage('/year-in-review-2026/')).toBe(true)
	expect(isStandalonePage('/')).toBe(false)
	expect(isStandalonePage('/faq')).toBe(false)
	expect(isStandalonePage('/year-in-review-2026-notes')).toBe(false)
})
