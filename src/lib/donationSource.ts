export const DEFAULT_DONATION_SOURCE = 'website'

const SOURCE = /^[A-Za-z0-9_-]{1,64}$/
// The join form puts a member's id in client_reference_id, so a source that looks like one
// could be taken for that member paying.
const MEMBER_ID = /^(?:rec[A-Za-z0-9]{14}|mem[A-Za-z0-9]{22})$/

/** Where a donation came from: the `source` in the page's link if it's usable, else `fallback`. */
export function donationSource(value: unknown, fallback = DEFAULT_DONATION_SOURCE): string {
	return typeof value === 'string' && SOURCE.test(value) && !MEMBER_ID.test(value)
		? value
		: fallback
}
