import nationalChaptersJson from '$lib/data/national-chapters.json'
import { countryCode } from '$lib/eventCountries'

/** Each national chapter's Luma calendar id, mapped to its country code */
const countryByCalendar = new Map(
	nationalChaptersJson.communities
		.filter((chapter) => chapter.lumaCalendarId)
		.map((chapter) => [chapter.lumaCalendarId as string, countryCode(chapter.name)])
)

type LumaEventPlace = {
	geo_address_info?: { country_code?: string; country?: string } | null
	calendar_api_id?: string
}

/**
 * A Luma event's country code: from its address (code, or the country's name on older events), else, for an event
 * without an address, the country of the chapter whose calendar it is on (its own calendar, or the one we read it
 * from). Undefined for an event without an address on PauseAI's own calendar: it counts as Online.
 */
export function lumaCountryCode(
	event: LumaEventPlace,
	readFromCalendar?: string
): string | undefined {
	const geo = event.geo_address_info
	const fromAddress = geo?.country_code || countryCode(geo?.country ?? '')
	if (fromAddress) return fromAddress.toUpperCase()
	return (
		(event.calendar_api_id && countryByCalendar.get(event.calendar_api_id)) ||
		(readFromCalendar && countryByCalendar.get(readFromCalendar)) ||
		undefined
	)
}
