// Fix for Netlify's Deno edge runtime (not standard Deno)
//
// Netlify's Deno 2.3.1 provides a partial window stub (window exists but window.location
// is undefined) for library compatibility. Standard Deno correctly has no window object.
// This partial stub breaks paraglide-js which assumes window.location exists if window exists.
//
// Deleting the stub makes Netlify's Deno behave like standard Deno/Node.js.
// See: notes/20251113-paraglide-edge-function-investigation.md
declare const Deno: unknown
if (
	typeof Deno !== 'undefined' &&
	typeof window !== 'undefined' &&
	typeof window.location === 'undefined'
) {
	delete (globalThis as { window?: Window }).window
}

import { type Handle, type HandleServerError } from '@sveltejs/kit'
import { env } from '$env/dynamic/public'
import { paraglideMiddleware } from '$lib/paraglide/server.js'
import { deLocalizeUrl } from '$lib/paraglide/runtime'
import { isEmbedPath } from '$lib/embed'
import {
	SENTRY_ENVIRONMENT,
	SENTRY_RELEASE,
	dropLocation,
	redactLinkCredentials
} from '$lib/sentry'

let Sentry: typeof import('@sentry/deno') | undefined

export const init = async () => {
	const dsn = env.PUBLIC_SENTRY_DSN
	const release = SENTRY_RELEASE
	const isDeno = typeof Deno !== 'undefined'

	if (dsn && isDeno) {
		try {
			Sentry = await import('@sentry/deno')
			Sentry.init({
				dsn,
				release,
				environment: SENTRY_ENVIRONMENT,
				tracesSampleRate: 0,
				enableLogs: true,
				beforeSend(event) {
					dropLocation(event)
					return event
				}
			})
		} catch (e) {
			console.error('[Sentry Server] Failed to initialize:', e)
		}
	}
}

// Embeds shouldn't put Google Tag Manager, and the analytics tags it loads, on another site's
// visitors, even after they accept cookies on pauseai.info. app.html's GTM loader sits between
// these comment markers; this removes it, so the cookie banner's Accept has nothing to load.
// If the markers are renamed this stops matching and embeds get GTM again: hooks.server.test.ts
// checks app.html against it.
const GTM_BLOCK = /<!-- Google Tag Manager -->[\s\S]*?<!-- End Google Tag Manager -->/g

// SvelteKit 2 parses a POST to `?/remote=<hash>/<name>` on any dynamic page as a remote `form`
// submission, even when <name> is one of our `prerender` remote functions, and it does so in
// quadratic time: a 700 KB body blocks the server for ~40 s (GHSA-3r8g-jcqq-3p5j, fixed only in
// kit 3.1.1). The site has no remote `form` functions, so nothing legitimate sends these.
// Remove this once on kit >= 3.1.1.
export function isRemoteFormPost(request: Request, url: URL) {
	return request.method !== 'GET' && request.method !== 'HEAD' && url.searchParams.has('/remote')
}

const handle: Handle = ({ event, resolve }) => {
	if (isRemoteFormPost(event.request, event.url)) {
		return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET' } })
	}
	return localizedHandle({ event, resolve })
}

const localizedHandle: Handle = ({ event, resolve }) =>
	paraglideMiddleware(event.request, ({ request: localizedRequest, locale }) => {
		event.request = localizedRequest
		// By path, not route id: an unknown /embed/ URL has no route but still renders in the iframe.
		const embed = isEmbedPath(deLocalizeUrl(event.url).pathname)
		return resolve(event, {
			transformPageChunk: ({ html }) => {
				const page = html.replace('%lang%', locale)
				return embed ? page.replace(GTM_BLOCK, '') : page
			}
		})
	})

export { handle }

export const handleError: HandleServerError = ({ error, event, status, message }) => {
	console.error(error)
	const isIgnored = status === 404
	if (Sentry && !isIgnored) {
		Sentry.captureException(error, {
			extra: {
				status,
				message,
				url: redactLinkCredentials(event.url?.href),
				method: event.request?.method
			}
		})
		event.platform?.context.waitUntil(Sentry.flush(2000))
	}
	return { message: 'An unexpected error occurred.' }
}
