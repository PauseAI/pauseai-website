import { describe, expect, it } from 'vitest'
import { communities, popupHtml, type Community } from './communities'

const southKorea = communities.find((c) => c.type === 'national' && c.name === 'South Korea')

describe('national chapter chat links', () => {
	it('gives South Korea its Korean and English KakaoTalk groups and keeps its email', () => {
		expect(southKorea?.link).toBe('mailto:southkorea@pauseai.info')
		expect(southKorea?.chatLinks).toEqual([
			{ label: 'Korean', url: 'https://open.kakao.com/o/gFH2MgRi' },
			{ label: 'English', url: 'https://open.kakao.com/o/pnOIX4Xi' }
		])
	})

	it('only has labelled https chat links', () => {
		for (const community of communities) {
			for (const chatLink of community.chatLinks ?? []) {
				expect(chatLink.url).toMatch(/^https:\/\//)
				expect(chatLink.label.trim()).not.toBe('')
			}
		}
	})
})

describe('popupHtml', () => {
	it('lists the chat groups under the name', () => {
		const html = popupHtml(southKorea!)
		expect(html).toContain('<a href="mailto:southkorea@pauseai.info">South Korea</a>')
		expect(html).toContain('<a href="https://open.kakao.com/o/gFH2MgRi">Korean</a>')
		expect(html).toContain('<a href="https://open.kakao.com/o/pnOIX4Xi">English</a>')
	})

	it('shows only the name for a community without chat groups', () => {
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
