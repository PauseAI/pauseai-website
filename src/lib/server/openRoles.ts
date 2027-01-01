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

function locationOf(job: Record<string, unknown>): string {
	// `locations` is not in Workable's docs. It alone says which places the role's page hides,
	// so the documented single place is only used without it.
	const places = Array.isArray(job.locations)
		? job.locations.filter(isRow).filter((place) => place.hidden !== true)
		: [job]
	const names = places.map(placeName).filter(Boolean).join('; ')
	if (job.telecommuting !== true) return names
	return names ? `Remote (${names})` : 'Remote'
}

/** A published job, or null without a title or a link to its page */
function toOpenRole(job: unknown): OpenRole | null {
	if (!isRow(job)) return null
	const title = text(job.title)
	// The role's page. `application_url` is its application form: the docs have the two swapped.
	const url = workableUrl(job.url)
	if (!title || !url) return null
	return { title, location: locationOf(job), department: text(job.department), url }
}

/** The open roles, in Workable's order. Rejects when they can't be read. */
export async function getOpenRoles(): Promise<OpenRole[]> {
	// TEMPORARY, for preview screenshots: made-up roles
	const job = (title: string, rest: object) => ({
		title,
		url: `https://apply.workable.com/j/EXAMPLE${title.length}`,
		...rest
	})
	const response = Response.json({
		jobs: [
			job('Example Campaigns Organiser', { telecommuting: true, department: 'Campaigns' }),
			job('Example Communications Officer', {
				department: 'Communications',
				locations: [{ city: 'London', country: 'United Kingdom' }]
			}),
			job('Example Senior Policy and Parliamentary Engagement Manager (fixed term, part time)', {
				telecommuting: true,
				department: 'Policy and Public Affairs',
				locations: [{ country: 'United Kingdom' }, { city: 'Brussels', country: 'Belgium' }]
			}),
			job('Example <b>Bookkeeper</b>', {}),
			job('Example link elsewhere, never shown', { url: 'https://example.com/' })
		]
	})
	if (!response.ok) throw new Error(`Workable answered with status ${response.status}`)
	const body: unknown = await response.json()
	if (!isRow(body) || !Array.isArray(body.jobs)) throw new Error('Workable gave no list of jobs')
	const roles = body.jobs.map(toOpenRole).filter((role) => role !== null)
	const unusable = body.jobs.length - roles.length
	if (unusable > 0) console.error(`Left out ${unusable} Workable jobs without a title or link`)
	// Otherwise the page would say there are no open roles.
	if (unusable > 0 && roles.length === 0) throw new Error('Workable gave no usable jobs')
	return roles
}
