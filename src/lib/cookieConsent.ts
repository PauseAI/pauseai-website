import { getItem, setItem } from '$lib/localStorage'
import { writable } from 'svelte/store'

// The visitor's choice about Google's analytics cookies. app.html reads the same key before the
// page renders, and loads Google Tag Manager only when it says 'accepted'.
const CONSENT_KEY = 'cookie-consent'

export type CookieChoice = 'accepted' | 'declined'

/** Set by the footer's "Cookie settings" link to show the banner again. */
export const cookieSettingsOpen = writable(false)

export function storedChoice(): CookieChoice | null {
	const value = getItem(CONSENT_KEY)
	return value === 'accepted' || value === 'declined' ? value : null
}

const GOOGLE_COOKIE = /^(_ga|_ga_.+|_gac_.+|_gid|_gat.*|_gcl_.+|_dc_gtm_.+)$/

/**
 * Names of Google's cookies (`_ga`, `_ga_<id>`, `_gac_*`, `_gid`, `_gat*`, `_gcl_*`, `_dc_gtm_*`) in a
 * `document.cookie` string.
 */
export function googleCookieNames(cookies: string): string[] {
	return cookies
		.split(';')
		.map((pair) => pair.split('=')[0].trim())
		.filter((name) => GOOGLE_COOKIE.test(name))
}

/**
 * Deletes Google's analytics and ads cookies. GA sets them on the highest domain it can (`.pauseai.info`),
 * so each is deleted without a domain and on the hostname and every parent domain.
 */
export function clearGoogleCookies() {
	const names = googleCookieNames(document.cookie)
	if (!names.length) return
	const parts = location.hostname.split('.')
	const domains = ['', ...parts.slice(0, -1).map((_, i) => `; domain=${parts.slice(i).join('.')}`)]
	for (const name of names) {
		for (const domain of domains) {
			document.cookie = `${name}=; path=/; max-age=0${domain}`
		}
	}
}

const CONSENT_TYPES = ['ad_storage', 'analytics_storage', 'ad_user_data', 'ad_personalization']

/** Stores Accept and loads Google Tag Manager (absent on embed pages, so nothing loads there). */
export function accept() {
	setItem(CONSENT_KEY, 'accepted')
	window.loadGoogleTagManager?.()
}

/**
 * Stores Decline, denies consent to any tags already on the page and deletes their cookies.
 * Returns true if Google Tag Manager was running, so the page needs a reload to be rid of it.
 */
export function decline(): boolean {
	setItem(CONSENT_KEY, 'declined')
	const loaded = window.googleTagManagerLoaded === true
	if (loaded) {
		window.gtag?.('consent', 'update', Object.fromEntries(CONSENT_TYPES.map((t) => [t, 'denied'])))
	}
	clearGoogleCookies()
	return loaded
}

// Form controls whose value isn't something the visitor typed or picked.
const NOT_INPUT = new Set(['hidden', 'submit', 'button', 'reset', 'image'])

type FormControl = {
	type?: string
	value?: string
	defaultValue?: string
	checked?: boolean
	defaultChecked?: boolean
	options?: ArrayLike<{ selected: boolean; defaultSelected: boolean }>
}

/** Whether any form control under `root` differs from how the page loaded it: a reload would lose it. */
export function hasUnsavedInput(root: Pick<ParentNode, 'querySelectorAll'>): boolean {
	return Array.from(root.querySelectorAll('input, textarea, select')).some((el) => {
		const control = el as unknown as FormControl
		if (control.options) {
			return Array.from(control.options).some((o) => o.selected !== o.defaultSelected)
		}
		if (control.type && NOT_INPUT.has(control.type)) return false
		if (control.type === 'checkbox' || control.type === 'radio') {
			return control.checked !== control.defaultChecked
		}
		return control.value !== control.defaultValue
	})
}

/**
 * Set after Decline when Google Tag Manager is still on the page because reloading straight away
 * would lose what the visitor typed: the next navigation is then a full page load, without it.
 * The root layout reloads on back and forward; links get `data-sveltekit-reload`.
 */
let reloadPending = false

export function reloadOnNextNavigation() {
	reloadPending = true
	// SvelteKit follows links under an element with this attribute with a full page load.
	document.body.setAttribute('data-sveltekit-reload', '')
}

export function isReloadPending() {
	return reloadPending
}
