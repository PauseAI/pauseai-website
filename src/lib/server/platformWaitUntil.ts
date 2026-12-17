/** Keeps work alive past the response: Netlify's `platform.context.waitUntil`. */
type WaitUntil = (promise: Promise<unknown>) => void

/** The platform's waitUntil, or undefined without one (the Node dev server). */
export function platformWaitUntil(platform: App.Platform | undefined): WaitUntil | undefined {
	return platform && ((promise) => platform.context.waitUntil(promise))
}
