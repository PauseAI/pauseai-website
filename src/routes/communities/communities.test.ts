import { describe, expect, it } from 'vitest'
import { NATIONAL_GROUPS } from '$lib/nationalGroups.fixture'
import {
	buildCommunities,
	chatLinkTitle,
	chatPlatform,
	popupHtml,
	refreshCommunities,
	type Community
} from './communities'
import pauseAICommunitiesJson from './pauseai-communities.json'

const communities = buildCommunities(NATIONAL_GROUPS)
const national = (name: string) => communities.find((c) => c.type === 'national' && c.name === name)
const southKorea = national('South Korea')

describe('national chapters', () => {
	it('come from the chapter list, but for the United States', () => {
		expect(national('Belgium')).toMatchObject({ link: 'https://pauseai.be/', lat: 50.6402809 })
		expect(national('Czech Republic')?.countryLocal).toBe('Česko')
		expect(national('United States')).toBeUndefined()
	})

	it("link to the website, else a chat or profile, else the email, never a value that isn't a link", () => {
		expect(national('Nigeria')?.link).toMatch(/^https:\/\/chat\.whatsapp\.com\//)
		expect(national('Ghana')?.link).toBe('mailto:ghana@pauseai.info')
		const [typed] = buildCommunities([
			{ ...NATIONAL_GROUPS[0], website: 'javascript:alert(1)', email: 'not an email' }
		]).filter((c) => c.type === 'national')
		expect(typed.link).toBe('')
	})

	it('stay in the list without a map point', () => {
		const [unplaced] = buildCommunities([
			{ ...NATIONAL_GROUPS[0], lat: undefined, lon: undefined }
		]).filter((c) => c.type === 'national')
		expect(unplaced).toMatchObject({ name: 'Australia', lat: undefined, lon: undefined })
	})
})

describe('local communities', () => {
	it("all name a parent the chapter list has, by country (Czechia is the CRM's Czech Republic)", () => {
		for (const { name, parent_name } of pauseAICommunitiesJson.communities) {
			if (!parent_name) continue
			const local = communities.find((c) => c.type === 'local' && c.name === name)
			expect(national(local?.country ?? ''), `${name}: ${parent_name}`).toBeDefined()
		}
	})

	it("point an empty link to their chapter's, else to PauseAI Global's Discord", () => {
		const locals = communities.filter((c) => c.type === 'local')
		const inCzechia = locals.filter((c) => c.country === 'Czech Republic')
		expect(inCzechia.length).toBeGreaterThan(0)
		for (const local of locals) expect(local.link).not.toBe('')
		const orphan = buildCommunities([]).find((c) => c.type === 'local' && c.country === 'Czechia')
		expect(orphan?.link).toMatch(/^https:\/\//)
	})

	it("still show when the chapter list didn't load", () => {
		const withoutChapters = buildCommunities([])
		expect(withoutChapters.some((c) => c.type === 'national')).toBe(false)
		expect(withoutChapters.filter((c) => c.type === 'local')).toHaveLength(
			pauseAICommunitiesJson.communities.length
		)
		expect(withoutChapters.some((c) => c.type === 'adjacent')).toBe(true)
	})
})

describe('the chapter list read again in the browser', () => {
	const seed = buildCommunities(NATIONAL_GROUPS)

	it('keeps the seeded communities when the read failed', () => {
		expect(refreshCommunities(seed, null)).toEqual({ communities: seed, changed: false })
	})

	it('leaves the markers alone when the list is as it was at the build', () => {
		// As the API serves it: JSON, without the keys that have no value
		const served = JSON.parse(JSON.stringify(NATIONAL_GROUPS)) as typeof NATIONAL_GROUPS
		const { communities, changed } = refreshCommunities(seed, served)
		expect(changed).toBe(false)
		expect(communities).toEqual(seed)
	})

	it.each([
		['a new chapter', NATIONAL_GROUPS.slice(1), NATIONAL_GROUPS],
		[
			'a moved map point',
			NATIONAL_GROUPS,
			[{ ...NATIONAL_GROUPS[0], lat: 1 }, ...NATIONAL_GROUPS.slice(1)]
		],
		[
			'a new link, which local communities without one point to',
			NATIONAL_GROUPS,
			NATIONAL_GROUPS.map((group) =>
				group.name === 'Czech Republic' ? { ...group, website: 'https://pauseai.cz/new' } : group
			)
		]
	])('replaces the list and redraws the markers for %s', (_, atBuild, now) => {
		const { communities, changed } = refreshCommunities(buildCommunities(atBuild), now)
		expect(changed).toBe(true)
		expect(communities).toEqual(buildCommunities(now))
	})
})

describe('national chapter chat links', () => {
	it('gives South Korea its Korean and English KakaoTalk groups and keeps its email', () => {
		expect(southKorea?.link).toBe('mailto:southkorea@pauseai.info')
		expect(southKorea?.chatLinks).toEqual([
			{ label: '한국어', url: 'https://open.kakao.com/o/gFH2MgRi' },
			{ label: 'English', url: 'https://open.kakao.com/o/pnOIX4Xi' }
		])
	})

	it('names KakaoTalk in the title of a KakaoTalk group', () => {
		const korean = { label: '한국어', url: 'https://open.kakao.com/o/gFH2MgRi' }
		expect(chatPlatform(korean)).toBe('KakaoTalk')
		expect(chatLinkTitle(korean)).toBe('KakaoTalk 한국어 chat group')
		const other = { label: 'English', url: 'https://example.org/chat' }
		expect(chatPlatform(other)).toBeUndefined()
		expect(chatLinkTitle(other)).toBe('English chat group')
	})
})

describe('popupHtml', () => {
	it('lists the chat groups under the name', () => {
		expect(popupHtml(southKorea!)).toBe(
			'<h3><a href="mailto:southkorea@pauseai.info">South Korea</a></h3>' +
				'<p>KakaoTalk: ' +
				'<a href="https://open.kakao.com/o/gFH2MgRi" title="KakaoTalk 한국어 chat group">한국어</a> · ' +
				'<a href="https://open.kakao.com/o/pnOIX4Xi" title="KakaoTalk English chat group">English</a>' +
				'</p>'
		)
	})

	it('shows only the name, escaped, for a community without chat groups', () => {
		const community: Community = {
			name: 'A & B',
			lat: 0,
			lon: 0,
			link: 'https://example.org/?a=1&b=2',
			type: 'local'
		}
		expect(popupHtml(community)).toBe(
			'<h3><a href="https://example.org/?a=1&amp;b=2">A &amp; B</a></h3>'
		)
	})
})
