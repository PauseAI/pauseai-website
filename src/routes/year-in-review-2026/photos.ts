const HERO = '(max-width:760px) 250vw, 100vw'
const TIMELINE = '(max-width:760px) 480px, 720px'

/**
 * How wide each photo is drawn, by the element it sits in: the browser picks a file from this. Photos are cropped to
 * fill their boxes, so a tall box needs a wider photo than the box itself. A photo anywhere else counts as full width.
 */
const SIZES: [marker: string, sizes: string][] = [
	['class="hero', HERO],
	['class="km-media', TIMELINE],
	['class="ms-img', '(max-width:640px) 110vw, 380px'],
	// Hovering enlarges these to about twice their size.
	['class="wall"', '(max-width:760px) 20vw, 240px'],
	['class="bigpc"', '(max-width:760px) 170vw, 1240px'],
	['<section', '100vw']
]

function sizesAt(html: string, offset: number) {
	const before = html.slice(0, offset)
	const [nearest] = SIZES.map(([marker, sizes]) => ({
		at: before.lastIndexOf(marker),
		sizes
	})).sort((a, b) => b.at - a.at)
	return nearest.at < 0 ? '100vw' : nearest.sizes
}

/**
 * Points the page's photos at the resized files. `srcsets` maps each original, as './img/name.jpg', to its files,
 * smallest first ('/a.webp 320w, /b.webp 640w').
 *
 * `src` matters too, though browsers load from `srcset`: the page's scripts read it for the timeline's thumbnails
 * (so there it is the smallest file) and for the enlarged view of the photo wall (elsewhere it is the largest).
 */
export function usePhotoSizes(html: string, srcsets: Record<string, string>) {
	return html.replace(
		/<img\b[^>]*?\bsrc="(img\/[^"]+)"[^>]*>/g,
		(tag: string, path: string, offset: number) => {
			const srcset = srcsets[`./${path}`]
			if (!srcset) return tag
			const sizes = sizesAt(html, offset)
			const files = srcset.split(', ').map((file) => file.split(' ')[0])
			const src = sizes === TIMELINE ? files[0] : files[files.length - 1]
			const lazy = sizes === HERO || /\bloading=/.test(tag) ? '' : ' loading="lazy"'
			return tag.replace(`src="${path}"`, `src="${src}" srcset="${srcset}" sizes="${sizes}"${lazy}`)
		}
	)
}
