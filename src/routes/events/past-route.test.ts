import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('/events/past', () => {
	it("can't be shadowed by an event page called past", () => {
		// SvelteKit prefers the static /events/past route anyway; this keeps the two from meaning different things
		expect(existsSync(new URL('../../posts/events/past.md', import.meta.url))).toBe(false)
		expect(existsSync(new URL('./past/+page.svelte', import.meta.url))).toBe(true)
	})
})
