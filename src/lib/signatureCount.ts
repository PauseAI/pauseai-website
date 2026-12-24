/**
 * The hundred to put after "more than": the highest one strictly below the count, so 4,588
 * gives 4,500 and exactly 4,500 gives 4,400. Undefined when there is none to give: no count,
 * or 100 or fewer (/api/signatories answers 0 when it can't read the list).
 */
export function hundredBelow(count: number | undefined): number | undefined {
	if (!count || count <= 100) return undefined
	return Math.floor((count - 1) / 100) * 100
}
