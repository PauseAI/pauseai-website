import type { NationalGroup } from '$lib/types'

const chapter = (name: string, code: string, fields: Partial<NationalGroup>): NationalGroup => ({
	id: name,
	name,
	public: true,
	countryCodes: [code],
	xLink: '',
	blueskyLink: '',
	discordLink: '',
	whatsappLink: '',
	website: '',
	linktreeLink: '',
	instagramLink: '',
	tiktokLink: '',
	facebookLink: '',
	youtubeLink: '',
	linkedinLink: '',
	lumaLink: '',
	substackLink: '',
	kakaotalkKoLink: '',
	kakaotalkEnLink: '',
	email: '',
	...fields
})

/** National chapters as /api/national-groups serves them, for tests */
export const NATIONAL_GROUPS: NationalGroup[] = [
	chapter('Australia', 'AU', {
		lat: -25,
		lon: 134.5,
		lumaCalendarId: 'cal-gnpo62PdSdau7KQ',
		website: 'https://pauseai.org.au/'
	}),
	chapter('Austria', 'AT', {
		lat: 47.59397,
		lon: 14.12456,
		countryLocal: 'Österreich',
		website: 'https://pauseai.at'
	}),
	chapter('Belgium', 'BE', {
		lat: 50.6402809,
		lon: 4.6667145,
		lumaCalendarId: 'cal-UGDktH7dp8kRqiv',
		website: 'https://pauseai.be/'
	}),
	chapter('Canada', 'CA', {
		lat: 56,
		lon: -105,
		lumaCalendarId: 'cal-tsYv79s4aTQC16Q',
		website: 'https://pauseai.ca/en/'
	}),
	chapter('Czech Republic', 'CZ', {
		lat: 50,
		lon: 15,
		countryLocal: 'Česko',
		website: 'https://www.pauseai.cz/'
	}),
	chapter('France', 'FR', { lat: 47.8, lon: 2.6, website: 'https://pauseia.fr' }),
	chapter('Germany', 'DE', {
		lat: 51.1,
		lon: 10,
		countryLocal: 'Deutschland',
		lumaCalendarId: 'cal-B1ELepcLXLcAqMf',
		website: 'https://www.pause-ai.de/'
	}),
	chapter('Ghana', 'GH', { lat: 8.0300284, lon: -1.0800271, email: 'ghana@pauseai.info' }),
	chapter('India', 'IN', {
		lat: 22.3511148,
		lon: 78.6677428,
		whatsappLink: 'https://chat.whatsapp.com/JnlRNLPmwTGJASNNB44RN3'
	}),
	chapter('Ireland', 'IE', {
		lat: 52.865196,
		lon: -7.9794599,
		website: 'https://pauseaiireland.com/'
	}),
	chapter('Israel', 'IL', {
		lat: 30.8124247,
		lon: 34.8594762,
		countryLocal: 'ישראל',
		email: 'israel@pauseai.info'
	}),
	chapter('Italy', 'IT', {
		lat: 42.5,
		lon: 12.5,
		countryLocal: 'Italia',
		website: 'https://www.pauseai.it/'
	}),
	chapter('Japan', 'JP', {
		lat: 36.5748441,
		lon: 139.2394179,
		countryLocal: '日本',
		website: 'https://translation.agi-hub.ai/pauseai/'
	}),
	chapter('Kenya', 'KE', { lat: 0.5, lon: 38, xLink: 'https://x.com/Pauseaikenya' }),
	chapter('Netherlands', 'NL', {
		lat: 52,
		lon: 5.6,
		countryLocal: 'Nederland',
		lumaCalendarId: 'cal-0dMbO8NmMCgRASa',
		website: 'https://pauseai.nl'
	}),
	chapter('Nigeria', 'NG', {
		lat: 9.5,
		lon: 8,
		whatsappLink: 'https://chat.whatsapp.com/L4o2IiOX1HI2GWQi0J9ZJv'
	}),
	chapter('Poland', 'PL', {
		lat: 52,
		lon: 19.5,
		countryLocal: 'Polska',
		website: 'https://pauseai.pl/'
	}),
	chapter('Romania', 'RO', {
		lat: 44.5,
		lon: 26,
		countryLocal: 'România',
		website: 'https://pauseai.ro/'
	}),
	chapter('Serbia', 'RS', {
		lat: 44,
		lon: 21,
		countryLocal: 'Србија',
		website: 'https://pauseai.rs/'
	}),
	chapter('South Korea', 'KR', {
		lat: 36.638392,
		lon: 127.6961188,
		countryLocal: '대한민국',
		email: 'southkorea@pauseai.info',
		kakaotalkKoLink: 'https://open.kakao.com/o/gFH2MgRi',
		kakaotalkEnLink: 'https://open.kakao.com/o/pnOIX4Xi'
	}),
	chapter('Spain', 'ES', {
		lat: 41.3,
		lon: -4,
		countryLocal: 'España',
		website: 'https://pauseai.es'
	}),
	chapter('Sweden', 'SE', {
		lat: 65,
		lon: 17,
		countryLocal: 'Sverige',
		lumaCalendarId: 'cal-uTqRuOkL7KPhEu7',
		website: 'https://pauseai.se/'
	}),
	chapter('Switzerland', 'CH', {
		lat: 46.7985624,
		lon: 8.2319736,
		lumaCalendarId: 'cal-lMws4StD94Vb02J',
		website: 'https://pause-ai.ch/'
	}),
	chapter('Uganda', 'UG', { lat: 1.5333554, lon: 32.2166578, email: 'uganda@pauseai.info' }),
	chapter('United Kingdom', 'GB', {
		lat: 54.2,
		lon: -2.4,
		lumaCalendarId: 'cal-Z327EhtiFdHuVie',
		website: 'https://pauseai.uk/'
	}),
	chapter('United States', 'US', {
		lat: 39.78,
		lon: -100.45,
		website: 'https://www.pauseai-us.org/',
		lumaCalendarId: 'cal-UsChapterCalendar'
	})
]
