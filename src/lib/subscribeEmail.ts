import { beforeNavigate } from '$app/navigation'

/**
 * The email that the link to this page carried for prefilling a signup form, or ''.
 * app.html moves it out of the address into `window.subscribeEmail` before anything else runs.
 *
 * Gives it only once, so that a later visit in the same tab starts with a blank form. Call it in
 * onMount: pages are prerendered.
 */
export function takeSubscribeEmail(): string {
	const email = window.subscribeEmail ?? ''
	delete window.subscribeEmail
	return email
}

/**
 * For the root layout: forgets an email that the page it arrived on had no form for, so that it
 * doesn't turn up in a form on a page visited later.
 */
export function forgetSubscribeEmailOnNavigate() {
	beforeNavigate(() => {
		takeSubscribeEmail()
	})
}
