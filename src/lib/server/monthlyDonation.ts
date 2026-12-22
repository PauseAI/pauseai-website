import { dev } from '$app/environment'
import { env } from '$env/dynamic/private'
import { platformWaitUntil } from '$lib/server/platformWaitUntil'
import { flushReports, reportError } from '$lib/server/sentry'
import { isNonProductionDeploy } from '$lib/server/testHost'

const CHECKOUT_SESSIONS_URL = 'https://api.stripe.com/v1/checkout/sessions'
// Pinned so that changing the Stripe account's default version can't change what this sends or
// reads. https://docs.stripe.com/api/versioning
const STRIPE_VERSION = '2026-09-30.endive'
const STRIPE_TIMEOUT_MS = 10_000

export type MonthlyDonationConfig = { key: string; product: string }

const reported = new Set<string>()

/** Reports a problem once per server instance, as every view of /donate asks for the settings. */
function misconfigured(problem: string, platform: App.Platform | undefined): null {
	if (!reported.has(problem)) {
		reported.add(problem)
		console.error(`Monthly donations: ${problem}`)
		const sent = reportError(new Error(`Monthly donations: ${problem}`)).then(() => flushReports())
		platformWaitUntil(platform)?.(sent)
	}
	return null
}

const isHttpsUrl = (value: unknown): value is string =>
	typeof value === 'string' && value.startsWith('https://')

/** `dev` too, as a dev server can be opened on any address. */
const isTestSite = (hostname: string, platform: App.Platform | undefined) =>
	dev || isNonProductionDeploy(hostname, platform)

/**
 * Where donors manage or cancel a monthly donation, or null if that isn't set up. Separate from
 * whether new donations are on offer: turning those off leaves existing donors paying.
 */
export function monthlyManageUrl(
	hostname: string,
	platform: App.Platform | undefined
): string | null {
	const manageUrl = env.STRIPE_PORTAL_LOGIN_URL
	if (!manageUrl) return null
	if (!isHttpsUrl(manageUrl))
		return misconfigured('STRIPE_PORTAL_LOGIN_URL is not an https link', platform)
	// A test portal doesn't know the real site's donors, so they couldn't cancel there.
	if (manageUrl.includes('/p/login/test_') && !isTestSite(hostname, platform)) {
		return misconfigured('STRIPE_PORTAL_LOGIN_URL is a test link on the real site', platform)
	}
	return manageUrl
}

/**
 * The Stripe settings for new monthly donations, or null while they are off. The portal link is
 * needed too: nobody should be able to start a donation on a site that doesn't show how to stop it.
 *
 * The key's mode has to match the site. A test key on the real site would thank donors without
 * charging them, and a live key on a preview would charge people trying it out.
 */
export function monthlyDonationConfig(
	hostname: string,
	platform: App.Platform | undefined
): MonthlyDonationConfig | null {
	const key = env.STRIPE_DONATIONS_KEY
	const product = env.STRIPE_MONTHLY_DONATION_PRODUCT
	if (!key || !product || !monthlyManageUrl(hostname, platform)) return null
	const isLiveKey = /^[rs]k_live_/.test(key)
	if (isLiveKey === isTestSite(hostname, platform)) {
		return misconfigured('STRIPE_DONATIONS_KEY is for the wrong mode', platform)
	}
	return { key, product }
}

type StripeAnswer = {
	url?: unknown
	error?: { type?: unknown; code?: unknown; param?: unknown }
} | null

/**
 * Creates a Stripe Checkout Session that charges `cents` every month, and returns the address of
 * its payment page, or null if that failed. Nothing is charged until the donor pays there.
 * https://docs.stripe.com/api/checkout/sessions/create
 */
export async function createMonthlyCheckout(
	{ key, product }: MonthlyDonationConfig,
	{
		cents,
		source,
		successUrl,
		cancelUrl
	}: { cents: number; source: string; successUrl: string; cancelUrl: string }
): Promise<string | null> {
	try {
		const response = await fetch(CHECKOUT_SESSIONS_URL, {
			method: 'POST',
			headers: { Authorization: `Bearer ${key}`, 'Stripe-Version': STRIPE_VERSION },
			body: new URLSearchParams({
				mode: 'subscription',
				submit_type: 'donate',
				'line_items[0][quantity]': '1',
				'line_items[0][price_data][currency]': 'eur',
				'line_items[0][price_data][product]': product,
				'line_items[0][price_data][unit_amount]': String(cents),
				'line_items[0][price_data][recurring][interval]': 'month',
				// Charge the amount in euros the donor chose. Stripe would otherwise convert it to their own
				// currency with a 2-4% fee on top.
				// https://docs.stripe.com/payments/currencies/localize-prices/adaptive-pricing
				'adaptive_pricing[enabled]': 'false',
				client_reference_id: source,
				'subscription_data[metadata][source]': source,
				success_url: successUrl,
				cancel_url: cancelUrl
			}),
			signal: AbortSignal.timeout(STRIPE_TIMEOUT_MS)
		})
		const answer = (await response.json().catch(() => null)) as StripeAnswer
		if (response.ok && isHttpsUrl(answer?.url)) return answer.url

		// Not Stripe's message, which can quote part of the key.
		const { type, code, param } = answer?.error ?? {}
		const details = { status: response.status, type, code, param }
		console.error('Stripe did not create a monthly checkout:', details)
		await reportError(new Error('Stripe did not create a monthly checkout'), details)
	} catch (error) {
		console.error('Could not reach Stripe:', error)
		await reportError(error, { operation: 'createMonthlyCheckout' })
	}
	return null
}
