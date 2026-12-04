// The MicroGrant application form's switch and limits, shared by the form and its action.
// Static (build-time) env on purpose, as in turnstile.ts: /microgrants is prerendered, so the
// switch takes effect on the next deploy.
import * as publicEnv from '$env/static/public'

/** "civicrm" shows the website's own form, which sends applications to the CRM; anything else keeps the Airtable form. */
export const micrograntsInCrm =
	(publicEnv as Record<string, string | undefined>).PUBLIC_MICROGRANT_BACKEND === 'civicrm'

/** Each text field, the most characters the CRM takes, and whether it is required. */
export const MICROGRANT_TEXT_FIELDS = {
	name: { max: 200, required: true, multiline: false },
	email: { max: 254, required: true, multiline: false },
	city: { max: 200, required: true, multiline: false },
	title: { max: 200, required: true, multiline: false },
	summary: { max: 5000, required: true, multiline: true },
	budget: { max: 5000, required: true, multiline: true },
	deliverables: { max: 5000, required: true, multiline: true },
	impact: { max: 5000, required: true, multiline: true },
	advance_reason: { max: 2000, required: false, multiline: true },
	volunteer_history: { max: 2000, required: false, multiline: true },
	grant_history: { max: 2000, required: false, multiline: true }
} as const

export type MicrograntTextField = keyof typeof MICROGRANT_TEXT_FIELDS

export const MAX_AMOUNT_EUR = 100_000
export const MAX_QUOTES = 5
// The CRM's own cap per file, in decimal megabytes.
export const MAX_QUOTE_BYTES = 5_000_000
// Below what five files at the CRM's cap would come to, so a whole application stays a
// request the site's server can take and forward.
export const MAX_QUOTES_TOTAL_BYTES = 10_000_000
export const QUOTE_ACCEPT = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'

export const SUBMISSION_ID_PATTERN = /^[A-Za-z0-9._:-]{8,64}$/
