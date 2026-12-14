import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('/events/past', () => {
	it("can't be shadowed by an event page called past", () => {
		// SvelteKit prefers the static /events/past route anyway; this keeps the two from meaning different things
		expect(existsSync('src/posts/events/past.md')).toBe(false)
		expect(existsSync('src/routes/events/past/+page.svelte')).toBe(true)
	})
})
