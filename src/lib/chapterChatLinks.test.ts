import { describe, expect, it } from 'vitest'
import type { NationalGroup } from '$lib/types'
import { chatLinksOf, chatLinksWithFallback, httpsLink } from './chapterChatLinks'

const group = (links: Partial<NationalGroup>): NationalGroup =>
	({ id: 'South Korea', name: 'South Korea', public: true, ...links }) as NationalGroup

const stored = [
	{ label: '한국어', url: 'https://open.kakao.com/o/gFH2MgRi' },
	{ label: 'English', url: 'https://open.kakao.com/o/pnOIX4Xi' }
]

describe('chatLinksOf', () => {
	it('labels the KakaoTalk groups by language, Korean first', () => {
		expect(
			chatLinksOf(
				group({
					kakaotalkEnLink: 'https://open.kakao.com/o/en',
					kakaotalkKoLink: 'https://open.kakao.com/o/ko'
				})
			)
		).toEqual([
			{ label: '한국어', url: 'https://open.kakao.com/o/ko' },
			{ label: 'English', url: 'https://open.kakao.com/o/en' }
		])
	})

	it('makes links https and leaves out empty fields and anything not a web link', () => {
		expect(chatLinksOf(group({ kakaotalkKoLink: ' open.kakao.com/o/ko ' }))).toEqual([
			{ label: '한국어', url: 'https://open.kakao.com/o/ko' }
		])
		expect(chatLinksOf(group({ kakaotalkEnLink: 'http://open.kakao.com/o/en' }))).toEqual([
			{ label: 'English', url: 'https://open.kakao.com/o/en' }
		])
		expect(
			chatLinksOf(group({ kakaotalkKoLink: 'javascript:alert(1)', kakaotalkEnLink: '' }))
		).toEqual([])
	})
})

describe('httpsLink', () => {
	it('gives every web link a lower-case https scheme', () => {
		expect(httpsLink('HTTPS://open.kakao.com/o/x')).toBe('https://open.kakao.com/o/x')
		expect(httpsLink('Http://open.kakao.com/o/x')).toBe('https://open.kakao.com/o/x')
		expect(httpsLink('open.kakao.com/o/x')).toBe('https://open.kakao.com/o/x')
	})

	it('drops values without a host, with spaces, or that are not web links', () => {
		for (const value of [
			'https://',
			'https://localhost',
			'https://open kakao.com',
			'mailto:a@b.c',
			'',
			undefined
		]) {
			expect(httpsLink(value)).toBe('')
		}
	})
})

describe('chatLinksWithFallback', () => {
	it('keeps the stored links while the API serves none', () => {
		expect(chatLinksWithFallback(group({}), stored)).toEqual(stored)
		expect(chatLinksWithFallback(group({ kakaotalkKoLink: '' }), stored)).toEqual(stored)
		expect(chatLinksWithFallback(group({}))).toEqual([])
	})

	it("takes the API's links once it serves any", () => {
		expect(
			chatLinksWithFallback(group({ kakaotalkKoLink: 'https://open.kakao.com/o/new' }), stored)
		).toEqual([{ label: '한국어', url: 'https://open.kakao.com/o/new' }])
	})
})
