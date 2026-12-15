import type { Signatory } from '$lib/types'

const time = ({ date }: Signatory) => {
	const value = new Date(date).getTime()
	return Number.isNaN(value) ? -Infinity : value
}

/**
 * Newest signature first, so the first rows are the latest signers. Rows signed at the same
 * time keep their order, and rows without a readable date go last.
 */
export const newestFirst = (signatories: readonly Signatory[]): Signatory[] =>
	[...signatories].sort((a, b) => time(b) - time(a))
