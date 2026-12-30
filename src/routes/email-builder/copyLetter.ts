import * as clipboard from 'clipboard-polyfill'
import { sendAnalyticsEvent } from '$lib/analytics'

/**
 * Copies the letter as rich text and counts the copy in Analytics once it has worked.
 * Returns the placeholders still in the letter, such as `__NAME__`. They can hold what the visitor
 * typed, so Analytics is only told whether there were any.
 */
export async function copyLetter(
	letter: HTMLElement,
	chosen: { concern: string; action: string }
): Promise<string[]> {
	const placeholders = [...new Set(letter.textContent?.match(/__[A-Z\s]+__/g))]

	await clipboard.write([
		new clipboard.ClipboardItem({
			'text/html': new Blob([letter.outerHTML], { type: 'text/html' })
		})
	])

	sendAnalyticsEvent('letter_copy', {
		concern: chosen.concern,
		action: chosen.action,
		placeholders_left: placeholders.length > 0 ? 'yes' : 'no'
	})
	return placeholders
}
