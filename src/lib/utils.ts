import Headers, { CacheControl, type CacheControlInit } from '@remix-run/headers'
import { error as svelteKitError, redirect } from '@sveltejs/kit'

type DateStyle = Intl.DateTimeFormatOptions['dateStyle']

export function formatDate(date: string, dateStyle: DateStyle = 'medium', locales = 'en') {
	const formatter = new Intl.DateTimeFormat(locales, { dateStyle })
	return formatter.format(new Date(date))
}

/**
 * Runs a read with a signal that aborts after `ms`. AbortSignal.timeout is missing in browsers the
 * site still gets (Safari before 16).
 */
export async function withAbortAfter<T>(
	ms: number,
	run: (signal: AbortSignal) => Promise<T>
): Promise<T> {
	const controller = new AbortController()
	const timer = setTimeout(() => controller.abort(), ms)
	try {
		return await run(controller.signal)
	} finally {
		clearTimeout(timer)
	}
}

export function typedEntries<T extends Parameters<typeof Object.entries>[0]>(obj: T) {
	return Object.entries(obj) as [Extract<keyof T, string>, T[keyof T]][]
}

export function generateCacheControlRecord(options: CacheControlInit): Record<string, string> {
	const headers = new Headers({ cacheControl: new CacheControl(options) })
	return headersToRecord(headers)
}

export function headersToRecord(headers: Headers): Record<string, string> {
	return Object.fromEntries(headers.entries())
}

export function asError(...params: Parameters<typeof svelteKitError>): Error {
	return svelteKitError(...params)
}

export function redirectAsError(...params: Parameters<typeof redirect>): Error {
	return redirect(...params)
}
