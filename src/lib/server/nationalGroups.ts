// The active national chapters, read from CiviCRM's chapter directory
// (PauseaiChapterDetails.publicList, with the website API account's key; the contract is
// pauseai-civicrm's docs/intake-endpoint-plan.md, "The chapter directory") at most once
// per TTL per server instance: /api/national-groups is fetched by every onboarding form
// mount (the CDN absorbs most of those), and the onboarding emails read it on every render.
import type { NationalGroup } from '$lib/types.js'
import { callCrmRows, failureDetails, isRow } from '$lib/server/crmIntake'
import { building, dev } from '$app/environment'
import { error } from '@sveltejs/kit'
import { BUILD_FAILURE } from '$lib/buildFailure.js'
import { GLOBAL_CALENDAR_ID } from '$lib/clients/luma/calendar'
import { listedChapters } from '$lib/nationalGroups'
import { SENTRY_ENVIRONMENT } from '$lib/sentry'
import { flushReports, reportError, reportMessage } from '$lib/server/sentry'
import { readLastGood, saveLastGood } from '$lib/server/lastGood'

const TTL_MS = 10 * 60 * 1000
/**
 * After a failed read, the last good list (or none) is served this long before trying again, so
 * an outage costs one read a minute. Answers made without the list are cached this long.
 */
export const RETRY_AFTER_FAILURE_SECONDS = 60
const RETRY_AFTER_FAILURE_MS = RETRY_AFTER_FAILURE_SECONDS * 1000
// The first failed read of an outage is reported at once, then at most this often.
const REPORT_FAILING_EVERY_MS = 60 * 60 * 1000
const TIMEOUT_MS = 5000
const STORED_COPY_TIMEOUT_MS = 1000
const STORED_COPY = 'chapters'

// Served in development when the CRM is not configured.
// Each says whether it is its own legal entity, as the CRM's list does: the form treats
// a list in which no row has that flag as an old cached copy (chapterShare.ts, readNationalGroups).
const FALLBACK_ROWS: Record<string, unknown>[] = [
	{
		country: '[FALLBACK DATA] Example Group 1',
		own_legal_entity: false,
		website_email: 'fall.mcback@example.com',
		website: 'http://example.com',
		country_codes: ['NL'],
		lat: 52.24,
		lon: 5.53,
		country_local: 'Voorbeeldland',
		luma_calendar_id: null
	},
	{
		country: '[FALLBACK DATA] Example Group 2',
		own_legal_entity: false,
		country_codes: ['DE'],
		lat: 51.16,
		lon: 10.45
	},
	{
		country: '[FALLBACK DATA] Example Group 3',
		own_legal_entity: false,
		website_email: 'example3@example.com',
		kakaotalk_ko: 'https://example.com/chat-ko',
		kakaotalk_en: 'https://example.com/chat-en',
		country_codes: ['KR'],
		lat: 36.64,
		lon: 127.7,
		country_local: '예시'
	},
	{
		country: '[FALLBACK DATA] Example Group 4 (not on the map)',
		own_legal_entity: false,
		discord: 'https://discord.gg/example',
		country_codes: ['CA'],
		lat: null,
		lon: null
	},
	{
		country: '[FALLBACK DATA] Example Group 5 (left out, US)',
		own_legal_entity: false,
		website: 'https://example.com/us',
		country_codes: ['US'],
		lat: 39.78,
		lon: -100.45
	}
]

const text = (value: unknown): string => (typeof value === 'string' ? value : '')

const COUNTRY_CODE = /^[A-Z]{2}$/
// The calendar id goes into Luma API URLs.
const LUMA_CALENDAR_ID = /^cal-[A-Za-z0-9]+$/

const countryCodesOf = (value: unknown): string[] =>
	Array.isArray(value) ? value.filter((code): code is string => COUNTRY_CODE.test(text(code))) : []

/**
 * A chapter's own Luma calendar. PauseAI's calendar is never one: its events would count under
 * that chapter's country.
 */
function calendarIdOf(value: unknown): string | undefined {
	const id = text(value)
	return LUMA_CALENDAR_ID.test(id) && id !== GLOBAL_CALENDAR_ID ? id : undefined
}

const coordinate = (value: unknown, limit: number): number | undefined =>
	typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit
		? value
		: undefined

/** A map point, or none without both coordinates */
function mapPoint(point: { lat?: unknown; lon?: unknown }): { lat?: number; lon?: number } {
	const lat = coordinate(point.lat, 90)
	const lon = coordinate(point.lon, 180)
	return lat !== undefined && lon !== undefined ? { lat, lon } : {}
}

/**
 * One publicList row. The CRM has no public chapter id, so the country stands in for one.
 * The row's `leaders` (people's names) is not served: we don't name chapter leads publicly.
 */
function rowToNationalGroup(row: Record<string, unknown>): NationalGroup {
	return {
		id: text(row.country),
		name: text(row.country),
		email: text(row.website_email),
		xLink: text(row.x),
		blueskyLink: text(row.bluesky),
		discordLink: text(row.discord),
		whatsappLink: text(row.whatsapp),
		website: text(row.website),
		linktreeLink: text(row.linktree),
		instagramLink: text(row.instagram),
		tiktokLink: text(row.tiktok),
		facebookLink: text(row.facebook),
		youtubeLink: text(row.youtube),
		linkedinLink: text(row.linkedin),
		lumaLink: text(row.luma),
		substackLink: text(row.substack),
		// KakaoTalk open chats, in Korean and in English
		kakaotalkKoLink: text(row.kakaotalk_ko),
		kakaotalkEnLink: text(row.kakaotalk_en),
		public: true,
		image: text(row.image) || undefined,
		// Served once the directory has it (pauseai-civicrm #1503); absent until then. The
		// join form reads a list in which no row carries it as a stale cached copy and holds
		// signups (chapterShare.ts, readNationalGroups), so the CRM must serve it first.
		ownLegalEntity: typeof row.own_legal_entity === 'boolean' ? row.own_legal_entity : undefined,
		countryCodes: countryCodesOf(row.country_codes),
		...mapPoint(row),
		countryLocal: text(row.country_local) || undefined,
		lumaCalendarId: calendarIdOf(row.luma_calendar_id)
	}
}

const withoutLeaders = ({ leaders: _leaders, ...row }: Record<string, unknown>) => row

const toGroups = (rows: Record<string, unknown>[]): NationalGroup[] =>
	rows.map(rowToNationalGroup).sort((a, b) => a.name.localeCompare(b.name))

/** The stored copy, or null if it isn't a non-empty list of rows. */
const asStoredRows = (value: unknown): Record<string, unknown>[] | null =>
	Array.isArray(value) && value.length > 0 && value.every(isRow) ? value : null

// A stored copy is cached with readAt -Infinity, so it is never fresh and is replaced by
// the next good read.
let cached: { groups: NationalGroup[]; readAt: number } | null = null
let outage: { since: number; lastFailedAt: number; reportedAt: number } | null = null
let pending: Promise<NationalGroup[] | null> | null = null
let backgroundWork: Promise<void> = Promise.resolve()

/**
 * Settles once the reports and the stored-copy write the last refresh started are done. Take
 * it after the read settles: work kept alive past the response waits for it, since the edge
 * runtime may stop once that work settles.
 */
export const nationalGroupsBackgroundWork = (): Promise<void> => backgroundWork

/** A failed read, with what may be reported about it. */
class ReadFailure extends Error {
	constructor(readonly details: Record<string, unknown>) {
		super(`Chapter directory read failed: ${String(details.cause)}`)
	}
}

async function readRows(): Promise<Record<string, unknown>[]> {
	const answer = await callCrmRows('PauseaiChapterDetails/publicList', {}, TIMEOUT_MS)
	if (!answer.ok) {
		// `dev` is compiled to false in any build, so a deployed site missing the CRM's
		// settings fails rather than caching example chapters.
		if (answer.cause === 'not_configured' && dev) {
			console.warn('⚠️ CRM not configured, using fallback national groups in development')
			return FALLBACK_ROWS
		}
		throw new ReadFailure(failureDetails(answer))
	}
	// Every page that offers a chapter would drop it, so the last good list is served instead.
	if (answer.rows.length === 0) throw new ReadFailure({ cause: 'empty' })
	return answer.rows
}

const outageFields = (since: number, now: number) => ({
	operation: 'getNationalGroups',
	failingSince: new Date(since).toISOString(),
	failingForMinutes: Math.round((now - since) / 60_000)
})

/** Reads the list, adding the work it starts to `work`. */
async function readAndRecord(work: Promise<void>[]): Promise<NationalGroup[] | null> {
	let rows: Record<string, unknown>[]
	try {
		rows = await readRows()
	} catch (error) {
		const now = Date.now()
		outage ??= { since: now, lastFailedAt: now, reportedAt: -Infinity }
		outage.lastFailedAt = now
		console.error('Reading national groups failed:', error)
		const readStored = cached === null
		if (readStored) {
			const storedRows = asStoredRows(await readLastGood(STORED_COPY, STORED_COPY_TIMEOUT_MS))
			if (storedRows) cached = { groups: toGroups(storedRows), readAt: -Infinity }
		}
		const report = now - outage.reportedAt >= REPORT_FAILING_EVERY_MS
		if (report) {
			outage.reportedAt = now
			const servedStoredCopy = cached?.readAt === -Infinity
			await reportError(error, {
				...outageFields(outage.since, now),
				servedStale: cached !== null && !servedStoredCopy,
				servedStoredCopy,
				...(error instanceof ReadFailure ? error.details : {})
			})
		}
		// Not awaited: a caller waiting on the list should not also wait on Sentry.
		if (report || readStored) work.push(flushReports())
		// The last good list, however old, rather than none.
		return cached?.groups ?? null
	}
	const now = Date.now()
	const groups = toGroups(rows)
	cached = { groups, readAt: now }
	// Stored without the rows' `leaders` (lead names), which the site doesn't serve.
	work.push(saveLastGood(STORED_COPY, rows.map(withoutLeaders)))
	if (outage) {
		await reportMessage('Chapter directory reads recovered', outageFields(outage.since, now))
		work.push(flushReports())
		outage = null
	}
	return groups
}

async function refresh(): Promise<NationalGroup[] | null> {
	const work: Promise<void>[] = []
	try {
		return await readAndRecord(work)
	} finally {
		backgroundWork = Promise.all(work).then(() => {})
	}
}

// Null only when no read has ever succeeded on this instance. The first caller after
// the TTL waits for the read (up to TIMEOUT_MS) rather than refreshing in the
// background, since Edge Functions may not keep a promise alive past the response.
// `maxAgeMs`: a caller that needs a newer list than the TTL allows. It must still allow
// some age, or each such call reads the CRM.
export async function getNationalGroups(maxAgeMs = TTL_MS): Promise<NationalGroup[] | null> {
	const now = Date.now()
	if (cached && now - cached.readAt < maxAgeMs) return cached.groups
	// Before the retry shortcut: a refresh records the outage before its stored-copy read.
	if (pending) return pending
	if (outage && now - outage.lastFailedAt < RETRY_AFTER_FAILURE_MS) return cached?.groups ?? null
	pending = refresh().finally(() => (pending = null))
	return pending
}

/** Whether the last read failed, so the list getNationalGroups gives may be out of date */
export const nationalGroupsReadFailing = (): boolean => outage !== null

const LIVE_LIST_URL = 'https://pauseai.info/api/national-groups'
const LIVE_LIST_TIMEOUT_MS = 10_000

async function liveNationalGroups(): Promise<NationalGroup[] | null> {
	try {
		const response = await fetch(LIVE_LIST_URL, {
			signal: AbortSignal.timeout(LIVE_LIST_TIMEOUT_MS)
		})
		if (!response.ok) throw new Error(`HTTP ${response.status}`)
		const groups: unknown = await response.json()
		if (!Array.isArray(groups) || groups.length === 0 || !groups.every(isRow))
			throw new Error('not a list of chapters')
		return groups
			.filter((group) => typeof group.name === 'string')
			.map(({ lat, lon, ...group }) => ({
				...(group as NationalGroup),
				countryCodes: countryCodesOf(group.countryCodes),
				...mapPoint({ lat, lon }),
				lumaCalendarId: calendarIdOf(group.lumaCalendarId)
			}))
	} catch (error) {
		console.error(`Reading ${LIVE_LIST_URL} failed:`, error)
		return null
	}
}

async function readForBuild(): Promise<NationalGroup[]> {
	const groups = (await getNationalGroups()) ?? (await liveNationalGroups()) ?? []
	if (listedChapters(groups).length === 0 && building && SENTRY_ENVIRONMENT === 'production') {
		const failure = 'No national chapters to build with: neither the CRM nor pauseai.info gave any'
		// handleHttpError in svelte.config.js fails the build once this is set, which keeps the
		// previous deploy live.
		Reflect.set(globalThis, BUILD_FAILURE, failure)
		error(503, failure)
	}
	return groups
}

let forBuild: Promise<NationalGroup[]> | null = null

/**
 * The chapters for a page prerendered at deploy time, read once per build. A build that cannot
 * read the CRM (an outage, or a deploy preview without CRM_URL and CRM_KEY) publishes the list
 * pauseai.info serves now instead. Failing that too, a production build fails and any other
 * publishes none.
 */
export function getNationalGroupsForBuild(): Promise<NationalGroup[]> {
	// The dev server reads each time, so a changed chapter list shows without a restart.
	if (!building) return readForBuild()
	return (forBuild ??= readForBuild())
}

export function resetNationalGroupsCacheForTests(): void {
	cached = null
	outage = null
	pending = null
	forBuild = null
	backgroundWork = Promise.resolve()
}
