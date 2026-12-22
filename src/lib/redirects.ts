import { redirectAsError } from '$lib/utils'

/** Permanent redirects (301) */
const REDIRECTS: Record<string, string> = {
	'/2025-feb': '/2025-february',
	'/collages/manual_bootstrap.jpg': '/api/images/collages/manual_bootstrap.jpg',
	'/selfie': '/sayno',
	'/people': '/about',
	'/about-us': '/about',
	'/act': '/action',
	'/actions': '/action',
	'/local': '/communities',
	'/local-communities': '/communities',
	'/local-chapters': '/communities',
	'/local-groups': '/communities',
	'/groups': '/communities',
	'/map': '/communities',
	'/national': 'national-groups',
	'/national-communities': '/national-groups',
	'/national-chapters': '/national-groups',
	'/email': '/email-builder',
	'/dangers': '/risks',
	'/polls': '/polls-and-surveys',
	'/surveys': '/polls-and-surveys',
	'/volunteer-vacancies': '/join#volunteer-vacancies',
	'/contact': '/contact-us',
	'/summits': '/summit',
	'/privacy-policy': '/privacy',
	// PauseAI Australia moved to its own site
	'/australia': 'https://pauseai.org.au/',
	'/australia-detail': 'https://pauseai.org.au/detail/',
	'/australia-progress': 'https://pauseai.org.au/progress/',
	'/australia-wins': 'https://pauseai.org.au/progress/',
	'/australia-story': 'https://pauseai.org.au/',
	// UK MP email tool moved to PauseAI UK's own site
	'/uk-email-mp': 'https://pauseai.uk/campaigns/',
	'/embed/uk-email-mp': 'https://pauseai.uk/campaigns/',
	// Dear Sir Demis letter moved to PauseAI UK's own site
	'/dear-sir-demis-2025': 'https://pauseai.uk/campaigns/dear-sir-demis-2025'
}

const OUR_XRISK_INTROS_YOUTUBE_PLAYLIST =
	'https://www.youtube.com/watch?v=xBqU1QxCao8&list=PLI46NoubGtIJa0JVCBR-9CayxCOmU0EJt&index=1'
/** Temporary redirects (302) - for time-limited campaigns, A/B tests, etc. */
const TEMPORARY_REDIRECTS: Record<string, string> = {
	'/see-why': OUR_XRISK_INTROS_YOUTUBE_PLAYLIST,
	'/cy': OUR_XRISK_INTROS_YOUTUBE_PLAYLIST,
	// The public volunteer stipend programme ended in December 2026. Temporary until the website refresh decides
	// where these paths should go for good.
	'/stipends': '/microgrants',
	'/volunteer-stipends': '/microgrants',
	// Pages about past events moved to /events/<name>; temporary until the website refresh settles their URLs
	'/2023-august-nl': '/events/2023-august-nl',
	'/2023-july-london-18th': '/events/2023-july-london-18th',
	'/2023-july-london-13th': '/events/2023-july-london-13th',
	'/2023-june-london': '/events/2023-june-london',
	'/2023-june-london-office-for-ai': '/events/2023-june-london-office-for-ai',
	'/2023-june-melbourne': '/events/2023-june-melbourne',
	'/2023-may-deepmind-london': '/events/2023-may-deepmind-london',
	'/2023-november-uk': '/events/2023-november-uk',
	'/2023-oct': '/events/2023-oct',
	'/2024-may': '/events/2024-may',
	'/2024-november': '/events/2024-november',
	'/2025-february': '/events/2025-february',
	'/amsterdam-protest-2025-december': '/events/amsterdam-protest-2025-december',
	'/brussels-ep-protest-2026': '/events/brussels-ep-protest-2026',
	'/brussels-microsoft-protest': '/events/brussels-microsoft-protest',
	'/deepmind-protest-2025': '/events/deepmind-protest-2025',
	'/pauseconlondon26': '/events/pausecon-london-2026',
	'/india-summit-2026': '/events/india-summit-2026',
	'/if-anyone-builds-it-campaign': '/events/if-anyone-builds-it-campaign',
	// Press releases and statements moved to /news/<name>; temporary until the website refresh settles their URLs
	'/ai-is-not-just-coming-for-your-job': '/news/ai-is-not-just-coming-for-your-job',
	'/protest-london-feb-2026': '/news/protest-london-feb-2026',
	'/statement-sam-altman-attack-2026': '/news/statement-sam-altman-attack-2026',
	'/uk-technology-secretary': '/news/uk-technology-secretary',
	// US action now goes through People for a Pause, via /us-take-action; these pages' sources are in docs/archived-posts/
	'/openai-protest': '/us-take-action',
	'/nyc-un-vigil': '/us-take-action',
	'/2023-july-nyc': '/us-take-action',
	'/2024-february': '/us-take-action',
	'/stop-the-ai-race-march': '/us-take-action',
	'/nyc-action': '/us-take-action',
	'/unprotest': '/us-take-action',
	'/pghflyer': '/us-take-action'
}

/**
 * Permanent redirects (301) for a whole section: the path itself and everything under it, keeping the rest of the
 * path and the query string, so old links and printed QR codes keep working.
 */
const SECTION_REDIRECTS: Record<string, string> = {
	// "Collateral" was hard to spell
	'/tools/collateral': '/tools/materials',
	// Links shared with a ?source= must keep it
	'/match': '/donate/match'
}

/**
 * `search` is read only when a section redirect matches: prerendered pages may not read the query string, and those
 * old paths are never prerendered.
 */
export function handleRedirects(path: string, search: () => string = () => '') {
	// Old links may end in a slash (e.g. /australia/); without a page there, nothing else strips it
	const page = path.length > 1 ? path.replace(/\/$/, '') : path
	const permanent = REDIRECTS[page]
	if (permanent) throw redirectAsError(301, permanent)

	for (const [from, to] of Object.entries(SECTION_REDIRECTS)) {
		if (path === from || path.startsWith(`${from}/`))
			throw redirectAsError(301, `${to}${path.slice(from.length)}${search()}`)
	}

	const temporary = TEMPORARY_REDIRECTS[page]
	if (temporary) throw redirectAsError(302, temporary)
}
