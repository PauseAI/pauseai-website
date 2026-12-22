export const prerender = false

import { DEFAULT_DONATION_SOURCE, donationSource } from '$lib/donationSource'
import { AMOUNT_MESSAGE, isValidMonthlyCents } from '$lib/monthlyDonation'
import { isLocale, localizeHref } from '$lib/paraglide/runtime'
import { readLimitedBody } from '$lib/server/limitedBody'
import {
	createMonthlyCheckout,
	monthlyDonationConfig,
	monthlyManageUrl
} from '$lib/server/monthlyDonation'
import { platformWaitUntil } from '$lib/server/platformWaitUntil'
import { rateLimitKeyForAddress, takeRateLimit } from '$lib/server/rateLimit'
import { flushReports } from '$lib/server/sentry'
import { checkNotSpam } from '$lib/server/turnstile-verify'
import { json } from '@sveltejs/kit'
import { StatusCodes } from 'http-status-codes'
import type { RequestHandler } from './$types'

export type MonthlyDonationAvailability = {
	/** Whether new monthly donations are on offer. */
	available: boolean
	/** Where existing donors manage theirs, whether or not new ones are on offer. */
	manageUrl: string | null
}

export type MonthlyDonationResponse = { url: string } | { error: string }

// Checkouts one address can open. The counter is per edge instance, so it only slows a sender
// down: what keeps scripts out is the Turnstile check, and Stripe's own protection against card
// testing on the page where cards are entered.
const CHECKOUT_LIMIT = { attempts: 10, windowMs: 10 * 60 * 1000 }

// The form's few short fields, with room for a Turnstile token (2048 characters at most).
const MAX_BODY_BYTES = 8 * 1024

const SPAM_MESSAGE =
	"The anti-spam check didn't go through. You have not been charged. Please try again, or use another way to give on this page."

function senderKey(getClientAddress: () => string): string {
	try {
		return `donate:monthly:${rateLimitKeyForAddress(getClientAddress())}`
	} catch {
		// Requests without an address share a counter, which errs towards limiting.
		return 'donate:monthly:unknown'
	}
}

// /donate is prerendered, so its form asks here what to show.
export const GET: RequestHandler = ({ url, platform }) => {
	const body: MonthlyDonationAvailability = {
		available: monthlyDonationConfig(url.hostname, platform) !== null,
		manageUrl: monthlyManageUrl(url.hostname, platform)
	}
	return json(body, { headers: { 'cache-control': 'no-store' } })
}

export const POST: RequestHandler = async ({ request, url, getClientAddress, platform }) => {
	const refuse = (status: number, error: string, headers: Record<string, string> = {}) =>
		json({ error } satisfies MonthlyDonationResponse, {
			status,
			headers: { 'cache-control': 'no-store', ...headers }
		})

	const config = monthlyDonationConfig(url.hostname, platform)
	if (!config) {
		return refuse(
			StatusCodes.SERVICE_UNAVAILABLE,
			'Monthly donations by card are not available right now.'
		)
	}

	const bytes = await readLimitedBody(request, MAX_BODY_BYTES)
	if (!bytes) return refuse(StatusCodes.REQUEST_TOO_LONG, 'The donation form was too large.')
	const contentType = request.headers.get('content-type') ?? ''
	const data = await new Response(bytes, { headers: { 'content-type': contentType } })
		.formData()
		.catch(() => null)
	if (!data) return refuse(StatusCodes.BAD_REQUEST, 'Please send the donation form again.')
	const amount = data.get('amount')
	const cents = typeof amount === 'string' && /^\d+$/.test(amount) ? Number(amount) : NaN
	if (!isValidMonthlyCents(cents)) return refuse(StatusCodes.BAD_REQUEST, AMOUNT_MESSAGE)

	const spam = await checkNotSpam(data, url.hostname)
	if (spam.drop || spam.message) {
		platformWaitUntil(platform)?.(flushReports())
		return refuse(StatusCodes.FORBIDDEN, SPAM_MESSAGE)
	}

	const retryAfter = takeRateLimit(
		senderKey(getClientAddress),
		CHECKOUT_LIMIT.attempts,
		CHECKOUT_LIMIT.windowMs
	)
	if (retryAfter !== null) {
		return refuse(
			StatusCodes.TOO_MANY_REQUESTS,
			'Too many attempts. Please try again in a few minutes.',
			{ 'retry-after': String(retryAfter) }
		)
	}

	const source = donationSource(data.get('source'))
	const locale = data.get('locale')
	const donatePath = isLocale(locale) ? localizeHref('/donate', { locale }) : '/donate'
	const cancelUrl = new URL(donatePath, url.origin)
	// Going back reopens the form as it was sent, and keeps the source for another try.
	cancelUrl.searchParams.set('monthly', String(cents / 100))
	if (source !== DEFAULT_DONATION_SOURCE) cancelUrl.searchParams.set('source', source)
	const checkoutUrl = await createMonthlyCheckout(config, {
		cents,
		source,
		// In English for everyone, like the form's own text.
		successUrl: `${url.origin}/donate/thank-you`,
		cancelUrl: cancelUrl.href
	})
	if (!checkoutUrl) {
		platformWaitUntil(platform)?.(flushReports())
		return refuse(
			StatusCodes.SERVICE_UNAVAILABLE,
			"Sorry, we couldn't open the payment page. You have not been charged. Please try again in a moment, or use another way to give on this page."
		)
	}
	return json({ url: checkoutUrl } satisfies MonthlyDonationResponse, {
		headers: { 'cache-control': 'no-store' }
	})
}
