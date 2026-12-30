import { storedChoice } from '$lib/cookieConsent'

const MEASUREMENT_ID = 'G-VRJ4J53FC8'

/**
 * Sends an event to Google Analytics, or does nothing unless the visitor has accepted cookies.
 * It needs no tag in Google Tag Manager, but does need `send_to`: without it the event is dropped.
 * Never pass anything a visitor typed.
 */
export function sendAnalyticsEvent(name: string, params: Record<string, string>) {
	// Tag Manager can still be on the page after Decline, so check the choice too.
	if (storedChoice() !== 'accepted' || !window.googleTagManagerLoaded) return
	window.gtag?.('event', name, { ...params, send_to: MEASUREMENT_ID })
}
