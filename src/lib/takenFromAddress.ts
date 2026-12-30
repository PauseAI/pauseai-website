/**
 * The personal details and codes that the link to this page carried, by parameter name, if app.html
 * lists this page as reading them. It moves them out of the address into `window.takenFromAddress` before anything else runs, and keeps
 * a copy in sessionStorage in case of a reload.
 *
 * Gives them only once, so that a later visit in the same tab starts without them. Call it in the
 * browser, once the page has mounted: pages are prerendered.
 */
export function takeFromAddress(): URLSearchParams {
	const taken = new URLSearchParams(window.takenFromAddress)
	delete window.takenFromAddress
	try {
		sessionStorage.removeItem('taken-from-address')
	} catch {
		// Storage blocked: there is no copy.
	}
	return taken
}
