export const prerender = false

import { AMOUNT_MESSAGE, isValidMonthlyCents } from '$lib/monthlyDonation'
import { isLocale, localizeHref } from '$lib/paraglide/runtime'
import { createMonthlyCheckout, monthlyDonationConfig } from '$lib/server/monthlyDonation'
import { rateLimitKeyForAddress, takeRateLimit } from '$lib/server/rateLimit'
import { checkNotSpam } from '$lib/server/turnstile-verify'
import { json } from '@sveltejs/kit'
import { StatusCodes } from 'http-status-codes'
import type { RequestHandler } from './$types'

export type MonthlyDonationAvailability =
	{ available: true; manageUrl: string } | { available: false }

export type MonthlyDonationResponse = { url: string } | { error: string }

// Checkouts one address can open. The counter is per edge instance, so it only slows a sender
// down: what keeps scripts out is the Turnstile check, and Stripe's own protection against card
// testing on the page where cards are entered.
const CHECKOUT_LIMIT = { attempts: 10, windowMs: 10 * 60 * 1000 }

function senderKey(getClientAddress: () => string): string {
	try {
		return `donate:monthly:${rateLimitKeyForAddress(getClientAddress())}`
	} catch {
		// Requests without an address share a counter, which errs towards limiting.
		return 'donate:monthly:unknown'
	}
}

// /donate is prerendered, so its form asks here whether to offer monthly donations.
export const GET: RequestHandler = ({ url, platform }) => {
	const config = monthlyDonationConfig(url.hostname, platform)
	const body: MonthlyDonationAvailability = config
		? { available: true, manageUrl: config.manageUrl }
		: { available: false }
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

	const data = await request.formData()
	const amount = data.get('amount')
	const cents = typeof amount === 'string' && /^\d+$/.test(amount) ? Number(amount) : NaN
	if (!isValidMonthlyCents(cents)) return refuse(StatusCodes.BAD_REQUEST, AMOUNT_MESSAGE)

	const spam = await checkNotSpam(data, url.hostname)
	if (spam.drop) return refuse(StatusCodes.FORBIDDEN, 'The anti-spam check failed.')
	if (spam.message) return refuse(StatusCodes.FORBIDDEN, spam.message)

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

	const locale = data.get('locale')
	const donatePath = isLocale(locale) ? localizeHref('/donate', { locale }) : '/donate'
	const checkoutUrl = await createMonthlyCheckout(config, {
		cents,
		// In English for everyone, like the form's own text.
		successUrl: `${url.origin}/donate/thank-you`,
		cancelUrl: `${url.origin}${donatePath}`
	})
	if (!checkoutUrl) {
		return refuse(
			StatusCodes.SERVICE_UNAVAILABLE,
			"Sorry, we couldn't open the payment page. You have not been charged. Please try again in a moment, or use another way to give on this page."
		)
	}
	return json({ url: checkoutUrl } satisfies MonthlyDonationResponse, {
		headers: { 'cache-control': 'no-store' }
	})
}
