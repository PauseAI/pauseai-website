import type { Entry } from '$lib/clients/luma/types/calendar/get-items'
import { lumaKey } from '$lib/upcomingEvents'

/** Our US affiliate: US events on our calendars are listed through it */
const US_AFFILIATE = 'people for a pause'
/** Its Luma calendar (lu.ma/pfp) */
const US_AFFILIATE_CALENDAR_ID = 'cal-XeW2m73s6p0QXko'

/** Luma events (slug or URL) never to list, for anything the rule below misses */
const EXCLUDED_LUMA_EVENTS = new Set(['march21', 'be3cxl2o', 'kbbtxd1z', 'm4t0jjrl'])

type LumaListing = Pick<Entry, 'event'> & Partial<Pick<Entry, 'calendar' | 'hosts'>>

function isInUs(entry: LumaListing): boolean {
	const geo = entry.event.geo_address_info
	return (
		geo?.country_code === 'US' ||
		/^(united states( of america)?|u\.?s\.?a?\.?)$/i.test((geo?.country ?? '').trim())
	)
}

function isAffiliateEvent(entry: LumaListing): boolean {
	if (entry.event.calendar_api_id === US_AFFILIATE_CALENDAR_ID) return true
	if (entry.calendar?.api_id === US_AFFILIATE_CALENDAR_ID) return true
	const names = [
		entry.event.name,
		entry.calendar?.name,
		...(entry.hosts ?? []).map((host) => host.name)
	]
	return names.some((name) => typeof name === 'string' && name.toLowerCase().includes(US_AFFILIATE))
}

/**
 * Whether a Luma event may be listed on our site (upcoming list, map, past events): not on the exclude list, and,
 * for an event in the US, run by our US affiliate: its calendar, a host, or (as a fallback) its title.
 */
export function isListedLumaEvent(entry: LumaListing): boolean {
	if (EXCLUDED_LUMA_EVENTS.has(lumaKey(entry.event.url))) return false
	return !isInUs(entry) || isAffiliateEvent(entry)
}
