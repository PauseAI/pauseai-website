// The action behind the MicroGrant application form on /microgrants, on its own route because
// that page is prerendered (as /statement posts to /statement/sign).
import { error, fail } from '@sveltejs/kit'
import { micrograntsInCrm, MAX_QUOTES_TOTAL_BYTES } from '$lib/microgrants'
import { CRM_REQUEST_DEADLINE_MS } from '$lib/server/crmIntake'
import { sendMicrograntToCrm } from '$lib/server/micrograntCrm'
import {
	readMicrograntForm,
	type MicrograntField,
	type MicrograntFieldErrors
} from '$lib/server/micrograntForm'
import { readLimitedBody } from '$lib/server/statement'
import { checkNotSpam } from '$lib/server/turnstile-verify'
import type { Actions, PageServerLoad } from './$types'

export const prerender = false

// The files plus the longest text answers, multipart framing and a Turnstile token.
const MAX_BODY_BYTES = MAX_QUOTES_TOTAL_BYTES + 256 * 1024

const CONTACT = 'contact@pauseai.info'
const RELOAD = 'Something went wrong. Please reload the page and try again.'

const FORM_FIELDS: ReadonlySet<string> = new Set<MicrograntField>([
	'name',
	'email',
	'country',
	'city',
	'title',
	'amount',
	'currency',
	'start_date',
	'end_date',
	'summary',
	'budget',
	'deliverables',
	'impact',
	'payment_type',
	'advance_reason',
	'volunteer_history',
	'grant_history',
	'agreed',
	'quotes'
])

export const load: PageServerLoad = () => {
	if (!micrograntsInCrm) error(404, 'Not found')
}

export const actions: Actions = {
	default: async ({ request, url, platform }) => {
		if (!micrograntsInCrm) error(404, 'Not found')
		const deadline = Date.now() + CRM_REQUEST_DEADLINE_MS

		// None of these failures echo what was posted: the form keeps its own state.
		const bytes = await readLimitedBody(request, MAX_BODY_BYTES)
		if (!bytes) {
			return fail(413, {
				message: `That was too large to send. The files together can be at most ${MAX_QUOTES_TOTAL_BYTES / 1_000_000} MB.`
			})
		}
		let data: FormData
		try {
			data = await new Response(new Blob([bytes as BlobPart]), {
				headers: { 'content-type': request.headers.get('content-type') ?? '' }
			}).formData()
		} catch {
			return fail(400, { message: RELOAD })
		}

		const spam = await checkNotSpam(data, url.hostname)
		if (spam.drop) return { success: true, reference: null }
		if (spam.message) return fail(403, { message: spam.message })

		const form = await readMicrograntForm(data)
		if (!form.ok) {
			const named = Object.keys(form.fields).length > 0
			return fail(400, {
				message: named ? 'Please check the highlighted fields.' : RELOAD,
				fields: form.fields
			})
		}

		const result = await sendMicrograntToCrm(form.request, {
			deadline,
			hostname: url.hostname,
			platform
		})
		if (result.status === 'ok') return { success: true, reference: result.reference ?? null }
		if (result.status === 'failed') {
			return fail(503, {
				message: `Sorry, we couldn't send your application. Your answers are still here: please try again in a few minutes, or email ${CONTACT} if it keeps failing.`
			})
		}
		if (result.field === 'submission_id') {
			// The CRM already holds an application from this submission with other details.
			return fail(409, {
				message: `We may already have this application with different details. Please check your inbox for our confirmation before sending it again; if you send it now, it will be a new application.`,
				newSubmission: true
			})
		}
		if (result.reason === 'file_rejected') {
			const fields: MicrograntFieldErrors = {
				quotes: 'We could not accept one of the files. Please attach PDF, JPEG or PNG files.'
			}
			return fail(400, { message: 'Please check the highlighted fields.', fields })
		}
		if (result.field && FORM_FIELDS.has(result.field)) {
			const fields: MicrograntFieldErrors = {
				[result.field as MicrograntField]: 'Please check this answer.'
			}
			return fail(400, { message: 'Please check the highlighted fields.', fields })
		}
		return fail(400, {
			message: `We couldn't accept your application as entered. Please check your answers, or email ${CONTACT}.`
		})
	}
}
