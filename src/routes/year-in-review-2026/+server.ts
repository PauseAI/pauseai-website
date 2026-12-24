import supplied from './index.html?raw'
import type { Photo } from './photos'
import { preparePage } from './prepare'

// Made from the originals in img/ at build time, by vite-imagetools. WebP with no fallback: every browser that
// supports the light-dark() colours the page is drawn with also supports it. Metadata such as location is dropped.
// 760 is what the map and timeline cards need on screens with two pixels to a point.
const photos = import.meta.glob<Photo>('./img/**/*.{jpg,jpeg,png,webp}', {
	eager: true,
	import: 'default',
	query: { w: '320;480;640;760;960;1280;1600;2000', format: 'webp', quality: '75', as: 'img' }
})

export const prerender = true

// An endpoint rather than a +page, so the page stands alone, without the site's header, footer and styles.
// Exactly 'text/html', with no charset, or SvelteKit doesn't prerender it to an .html file.
export const GET = () =>
	new Response(preparePage(supplied, photos), { headers: { 'Content-Type': 'text/html' } })
