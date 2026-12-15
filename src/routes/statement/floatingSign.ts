/** Whether the sign form has scrolled up past the top of the window (not just off screen below). */
export function formIsAbove(entry: {
	isIntersecting: boolean
	boundingClientRect: { bottom: number }
}): boolean {
	return !entry.isIntersecting && entry.boundingClientRect.bottom <= 0
}
