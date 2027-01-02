// The roles published on Workable, from its public list (no token needed):
// https://workable.readme.io/reference/jobs-1
import { isRow } from '$lib/server/crmIntake'
import { WORKABLE_ACCOUNT } from '$lib/workable'

const LIST_URL = `https://www.workable.com/api/accounts/${WORKABLE_ACCOUNT}`
const TIMEOUT_MS = 5000

export type OpenRole = {
	title: string
	/** Such as "London, United Kingdom" or "Remote", or '' when the role doesn't say */
	location: string
	/** '' when the role has none */
	department: string
	/** The role's page on Workable, always an https workable.com address */
	url: string
}

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '')

/** `value` as an https address on workable.com, or '' if it is anything else */
function workableUrl(value: unknown): string {
	try {
		const url = new URL(text(value))
		const onWorkable = url.hostname === 'workable.com' || url.hostname.endsWith('.workable.com')
		const plain = url.protocol === 'https:' && !url.username && !url.password
		return onWorkable && plain ? url.href : ''
	} catch {
		return ''
	}
}

const placeName = (place: Record<string, unknown>): string =>
	[text(place.city), text(place.country)].filter(Boolean).join(', ')

function placesOf(job: Record<string, unknown>): string[] {
	// `locations` is not in Workable's docs. It alone says which places the role's page hides,
	// so the documented single place is only used without it.
	const places = Array.isArray(job.locations)
		? job.locations.filter(isRow).filter((place) => place.hidden !== true)
		: [job]
	return places.map(placeName).filter(Boolean)
}

function locationText(places: Set<string>, remote: boolean): string {
	const names = [...places].join('; ')
	if (!remote) return names
	return names ? `Remote (${names})` : 'Remote'
}

type Listing = Pick<OpenRole, 'title' | 'department' | 'url'> & {
	places: string[]
	remote: boolean
}

/** A published job, or null without a title or a link to its page */
function toListing(job: unknown): Listing | null {
	if (!isRow(job)) return null
	const title = text(job.title)
	// The role's page. `application_url` is its application form: the docs have the two swapped.
	const url = workableUrl(job.url)
	if (!title || !url) return null
	const remote = job.telecommuting === true
	return { title, department: text(job.department), url, places: placesOf(job), remote }
}

/** One role per page: Workable lists a role in several places once for each, all with the same url. */
function mergePlaces(listings: Listing[]): OpenRole[] {
	return [...new Set(listings.map(({ url }) => url))].map((url) => {
		const same = listings.filter((listing) => listing.url === url)
		const { title, department } = same[0]
		const places = new Set(same.flatMap((listing) => listing.places))
		const remote = same.some((listing) => listing.remote)
		return { title, location: locationText(places, remote), department, url }
	})
}

/** The open roles, in Workable's order. Rejects when they can't be read. */
export async function getOpenRoles(): Promise<OpenRole[]> {
	const response = await fetch(LIST_URL, { signal: AbortSignal.timeout(TIMEOUT_MS) })
	if (!response.ok) throw new Error(`Workable answered with status ${response.status}`)
	const body: unknown = await response.json()
	if (!isRow(body) || !Array.isArray(body.jobs)) throw new Error('Workable gave no list of jobs')
	const listings = body.jobs.map(toListing).filter((listing) => listing !== null)
	const unusable = body.jobs.length - listings.length
	if (unusable > 0) console.error(`Left out ${unusable} Workable jobs without a title or link`)
	// Otherwise the page would say there are no open roles.
	if (unusable > 0 && listings.length === 0) throw new Error('Workable gave no usable jobs')
	return mergePlaces(listings)
}
