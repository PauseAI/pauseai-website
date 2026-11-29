export const prerender = false

import { ABOUT_PEOPLE } from '$lib/data/aboutPeople'
import { generateCacheControlRecord } from '$lib/utils'
import { json } from '@sveltejs/kit'
import type { RequestHandler } from './$types'

export const GET: RequestHandler = ({ setHeaders }) => {
	setHeaders(generateCacheControlRecord({ public: true, maxAge: 60 * 60 }))
	return json(ABOUT_PEOPLE)
}
