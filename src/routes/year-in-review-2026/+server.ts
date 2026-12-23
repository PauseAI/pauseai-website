import supplied from './index.html?raw'
import { preparePage } from './prepare'

export const prerender = true

// An endpoint rather than a +page, so the page stands alone, without the site's header, footer and styles.
// Exactly 'text/html', with no charset, or SvelteKit doesn't prerender it to an .html file.
export const GET = () =>
	new Response(preparePage(supplied), { headers: { 'Content-Type': 'text/html' } })
