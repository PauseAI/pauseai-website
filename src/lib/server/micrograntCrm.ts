// The MicroGrant application form's applications: PauseaiGrant.apply, called as the other CRM
// calls are (crmIntake.ts). The contract is pauseai-civicrm's docs/intake-endpoint-plan.md,
// "MicroGrant application".
//
// Submitted values and files must never reach a log or a report.
import { dev } from '$app/environment'
import {
	afterResponse,
	callCrmUntil,
	failureDetails,
	reportCrmProblem
} from '$lib/server/crmIntake'
import { isNonProductionDeploy } from '$lib/server/testHost'

export type MicrograntQuote = { name: string; content: string }

export type MicrograntRequest = {
	/** Made once per form submission and sent again on every retry of it. */
	submission_id: string
	name: string
	email: string
	/** ISO 3166-1 alpha-2. */
	country: string
	city: string
	title: string
	/** Digits with at most two decimals, in `currency`. */
	amount: string
	/** ISO 4217, one of MICROGRANT_CURRENCIES: the currency the applicant will pay their costs in. */
	currency: string
	/** YYYY-MM-DD. */
	start_date: string
	/** YYYY-MM-DD. */
	end_date: string
	summary: string
	budget: string
	deliverables: string
	impact: string
	payment_type: 'advance' | 'reimbursement'
	advance_reason?: string
	volunteer_history?: string
	grant_history?: string
	agreed: true
	/** Base64 content. */
	quotes: MicrograntQuote[]
}

export type MicrograntResult =
	/** `reference` is the application number; absent when nothing was sent (a test server). */
	| { status: 'ok'; reference?: number }
	/** `field` names the first parameter the CRM refused, when it says. */
	| { status: 'refused'; reason: string; field?: string }
	| { status: 'failed' }

// The CRM's reasons and field names are codes; anything else is reported as unknown, so a
// report can never carry free text.
const asCode = (value: unknown) =>
	typeof value === 'string' && /^[a-z_]{1,64}$/.test(value) ? value : 'unknown'

const report = (outcome: string, details: Record<string, unknown>, level: 'error' | 'warning') =>
	reportCrmProblem(
		`MicroGrant application ${outcome}`,
		{ check: 'microgrant', outcome, ...details },
		{ fingerprint: ['microgrant', outcome], level }
	)

/**
 * Sends one application, retrying a transient failure (the CRM's `locked` among them) once if
 * `deadline` (a Date.now() time) allows. A retry carries the same submission id, so it never
 * makes a second application. With a platform, failures are reported after the response.
 * Without the CRM's settings, a dev server, deploy preview or branch deploy sends nothing and
 * answers `ok` without a reference. Never rejects.
 */
export async function sendMicrograntToCrm(
	request: MicrograntRequest,
	{ deadline, hostname, platform }: { deadline: number; hostname: string; platform?: App.Platform }
): Promise<MicrograntResult> {
	const finish = async (result: MicrograntResult, reporting: Promise<void>) => {
		await afterResponse(platform, reporting)
		return result
	}

	const { answer, attempt } = await callCrmUntil('PauseaiGrant/apply', request, {
		deadline,
		check: 'microgrant',
		retryRow: (row) => (row.status === 'error' && row.reason === 'locked' ? 'locked' : undefined)
	})
	if (!answer.ok) {
		if (answer.cause === 'not_configured' && (dev || isNonProductionDeploy(hostname, platform))) {
			console.warn('[microgrant] CRM_URL or CRM_KEY is not set: nothing sent')
			return { status: 'ok' }
		}
		return finish(
			{ status: 'failed' },
			report('error', { ...failureDetails(answer), attempt }, 'error')
		)
	}
	const { status, reason, field, reference } = answer.row
	if (status === 'ok' && typeof reference === 'number' && Number.isSafeInteger(reference)) {
		return { status: 'ok', reference }
	}
	if (status === 'refused') {
		const refused = {
			status: 'refused',
			reason: asCode(reason),
			...(field === undefined ? {} : { field: asCode(field) })
		} as const
		const details = refused.field === undefined ? {} : { field: refused.field }
		return finish(refused, report(`refused:${refused.reason}`, details, 'warning'))
	}
	const details =
		status === 'error'
			? { cause: 'crm_error', reason: asCode(reason), attempt }
			: { cause: 'http', httpStatus: 200, attempt }
	return finish({ status: 'failed' }, report('error', details, 'error'))
}
