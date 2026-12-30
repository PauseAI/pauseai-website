import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('$app/environment', () => ({ browser: true }))

const { sendAnalyticsEvent } = await import('./analytics')

let choice: string | null
let win: Partial<Window>

beforeEach(() => {
	choice = 'accepted'
	vi.stubGlobal('localStorage', { getItem: () => choice })
	win = { googleTagManagerLoaded: true, gtag: vi.fn(), dataLayer: [] }
	vi.stubGlobal('window', win)
})

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('sendAnalyticsEvent', () => {
	it('sends the event straight to the Analytics property', () => {
		sendAnalyticsEvent('letter_copy', { concern: 'Existential risk' })
		expect(win.gtag).toHaveBeenCalledExactlyOnceWith('event', 'letter_copy', {
			concern: 'Existential risk',
			send_to: 'G-VRJ4J53FC8'
		})
	})

	it.each([null, 'declined'])('sends and stores nothing when the cookie choice is %s', (stored) => {
		choice = stored
		// Still loaded after Decline when the reload was put off to keep what the visitor typed.
		sendAnalyticsEvent('letter_copy', {})
		expect(win.gtag).not.toHaveBeenCalled()
		expect(win.dataLayer).toEqual([])
	})

	it('sends and stores nothing where Google Tag Manager has not loaded', () => {
		win.googleTagManagerLoaded = undefined
		sendAnalyticsEvent('letter_copy', {})
		expect(win.gtag).not.toHaveBeenCalled()
		expect(win.dataLayer).toEqual([])
	})
})
