import { describe, expect, it } from 'vitest'
import {
	buildCommunities,
	chatLinkTitle,
	chatPlatform,
	popupHtml,
	type Community
} from './communities'

const communities = buildCommunities()

const southKorea = communities.find((c) => c.type === 'national' && c.name === 'South Korea')

describe('national chapter chat links', () => {
	it('gives South Korea its Korean and English KakaoTalk groups and keeps its email', () => {
		expect(southKorea?.link).toBe('mailto:southkorea@pauseai.info')
		expect(southKorea?.chatLinks).toEqual([
			{ label: '한국어', url: 'https://open.kakao.com/o/gFH2MgRi' },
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
