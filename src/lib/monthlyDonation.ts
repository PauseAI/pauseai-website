// The rules for a monthly donation's amount, shared by the form and the server. The server
// checks every amount itself; the form uses them to answer sooner.

export const MONTHLY_PRESETS_CENTS = [500, 1000, 2200, 5000] as const
/** Selected when the page's link names no amount. */
export const DEFAULT_MONTHLY_CENTS = 2200

/** Below this, card fees take a large part of each payment. */
export const MIN_MONTHLY_CENTS = 200
/** Catches a slip such as a missing decimal point, which would otherwise repeat every month. */
export const MAX_MONTHLY_CENTS = 100_000

/** Cents as an amount in euros, e.g. "€35" or "€35.50". */
export function formatEuros(cents: number): string {
	return new Intl.NumberFormat('en-IE', {
		style: 'currency',
		currency: 'EUR',
		minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
		maximumFractionDigits: 2
	}).format(cents / 100)
}

export const AMOUNT_MESSAGE = `Please enter an amount between ${formatEuros(MIN_MONTHLY_CENTS)} and ${formatEuros(MAX_MONTHLY_CENTS)}, with at most two decimals.`

/**
 * A typed amount in cents, or null if it isn't clearly one. Takes a comma or a point before the
 * cents, and € on either side. A thousands separator is refused: "1,000" is a thousand to some readers and one to others.
 */
export function parseEuros(text: string): number | null {
	const number = text.trim().replace(/^€\s*|\s*€$/, '')
	const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(number)
	if (!match) return null
	return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

/** The `monthly` amount in a link to /donate, in euros, as cents. Null if missing or unusable. */
export function monthlyCentsFromLink(value: string | null): number | null {
	const cents = parseEuros(value ?? '')
	return cents !== null && isValidMonthlyCents(cents) ? cents : null
}

export function isValidMonthlyCents(cents: number): boolean {
	return Number.isInteger(cents) && cents >= MIN_MONTHLY_CENTS && cents <= MAX_MONTHLY_CENTS
}
