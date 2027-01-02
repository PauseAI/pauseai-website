import type { Component } from 'svelte'
import { render } from 'svelte/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { OpenRole } from '$lib/server/openRoles'

vi.mock('$app/state', () => ({ page: { url: new URL('https://pauseai.info/vacancies') } }))

const { default: OpenRoles } = await import('./OpenRoles.svelte')
const { fetchOpenRoles } = await import('./openRoles')
const { load } = await import('./+page')

const WORKABLE_PAGE = 'href="https://apply.workable.com/pauseai/"'

const role = (fields: Partial<OpenRole> = {}): OpenRole => ({
	title: 'Example Organiser',
	location: 'Remote',
	department: 'Campaigns',
	url: 'https://apply.workable.com/j/ABC123',
	...fields
})

/** The list's HTML, with whitespace collapsed */
const html = (roles: OpenRole[] | 'loading' | 'failed') =>
	render(OpenRoles, { props: { roles } }).body.replace(/\s+/g, ' ')

describe('the open roles on /vacancies', () => {
	it('lists each role with its place and department, linking to its page', () => {
		const body = html([role(), role({ title: 'Second', department: '' })])
		expect(body.match(/<li\b/g)).toHaveLength(2)
		expect(body).toContain('href="https://apply.workable.com/j/ABC123"')
		expect(body).toContain('Remote · Campaigns')
		expect(body).not.toContain('Remote ·  ')
	})

	it('shows a title as text, not markup', () => {
		const body = html([role({ title: '<img src=x onerror=alert(1)>' })])
		expect(body).not.toContain('<img')
		expect(body).toContain('&lt;img')
	})

	it('says so when there are none', () => {
		const body = html([])
		expect(body).toContain('We have no open roles at the moment.')
		expect(body).not.toContain('<li')
	})

	it('links to Workable when the roles could not be loaded, and without JavaScript', () => {
		expect(html('failed')).toContain(WORKABLE_PAGE)
		expect(html('loading')).toMatch(new RegExp(`<noscript>.*${WORKABLE_PAGE}.*</noscript>`))
	})
})

describe('fetchOpenRoles', () => {
	afterEach(() => {
		vi.unstubAllGlobals()
		vi.useRealTimers()
	})

	const answering = (fetchFn: typeof fetch) => {
		vi.spyOn(console, 'error').mockImplementation(() => {})
		vi.stubGlobal('fetch', vi.fn(fetchFn))
		return fetchOpenRoles()
	}

	it('reads the roles from this site, never from Workable', async () => {
		expect(await answering(() => Promise.resolve(Response.json([role()])))).toEqual([role()])
		expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual(['/api/open-roles'])
	})

	it('gives "failed" on an error or no connection', async () => {
		expect(await answering(() => Promise.resolve(new Response('', { status: 502 })))).toBe('failed')
		expect(await answering(() => Promise.reject(new TypeError('offline')))).toBe('failed')
	})

	it('gives up on an answer that never comes', async () => {
		vi.useFakeTimers()
		const roles = answering(
			(_, init) =>
				new Promise((_resolve, reject) => {
					init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
				})
		)
		await vi.advanceTimersByTimeAsync(8000)
		expect(await roles).toBe('failed')
	})
})

describe('the /vacancies load', () => {
	it('keeps the text staff edit in the CMS', async () => {
		const post = await load({ depends: () => {}, data: {} } as never)
		expect(post).toMatchObject({ slug: 'vacancies', meta: { title: 'Vacancies at PauseAI' } })
		expect(render((post as { content: Component }).content).body).toContain(
			'vacancies@pauseai.info'
		)
	})
})
