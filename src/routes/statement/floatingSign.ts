/** Whether the sign form has scrolled up past the top of the window (not just off screen below). */
export function formIsAbove(entry: {
	isIntersecting: boolean
	boundingClientRect: { bottom: number }
}): boolean {
	return !entry.isIntersecting && entry.boundingClientRect.bottom <= 0
}

type FieldLike = {
	disabled: boolean
	tabIndex: number
	type?: string
	closest(selector: string): unknown
}

/**
 * Whether a person would type into this field: not hidden, disabled or taken out of
 * the tab order. Keeps focus off the form's off-screen honeypot, which drops any
 * signature that fills it in.
 */
export function isFillable(field: FieldLike): boolean {
	return (
		field.type !== 'hidden' &&
		!field.disabled &&
		field.tabIndex >= 0 &&
		!field.closest('[aria-hidden="true"]')
	)
}
