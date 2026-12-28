/**
 * An original's resized files, smallest first ('/a.webp 320w, /b.webp 640w'), and the address and size of the largest.
 * An original too small for more than one size has no `srcset`.
 */
export type Photo = { src: string; srcset?: string; w: number; h: number }

const round = (n: number) => Math.round(n * 10) / 10

/**
 * On phones with about three pixels to a point, cards get a file 760 pixels wide (3 x 253). That is roughly two pixels to
 * a point: at the size of a card the difference can't be seen, and the files are half the weight.
 */
const DENSE_PHONE = '(min-resolution:2.5dppx)'
const CAPPED = '253px'

/** How wide each photo is drawn, by the element it sits in and its shape (width / height). */
const hero = () => '(max-width:760px) 250vw, 100vw'
const cardWidth = (shape: number) => Math.ceil(Math.max(370, 285 * shape))
const timelineCard = (shape: number) =>
	[
		`(max-width:760px) and ${DENSE_PHONE} ${CAPPED}`,
		`(max-width:760px) max(88vw, ${Math.ceil(198 * shape)}px)`,
		// Very wide photos are drawn so large that they need the full size.
		...(shape < 2 ? [`(min-resolution:1.5dppx) ${Math.min(480, cardWidth(shape))}px`] : []),
		`${cardWidth(shape)}px`
	].join(', ')
const mapStory = (shape: number) =>
	[
		`(max-width:640px) and ${DENSE_PHONE} ${CAPPED}`,
		// 760 pixels again, at two pixels to a point.
		'(max-width:430px) 380px',
		`(max-width:640px) ${round(Math.max(100, 56.25 * shape))}vw`,
		`(max-width:1000px) ${Math.ceil(Math.max(556, 313 * shape))}px`,
		`${Math.ceil(Math.max(356, 198 * shape))}px`
	].join(', ')
// Hovering enlarges these to about twice their size.
const wall = () => '(max-width:760px) 23vw, 240px'
const letterFace = () => '56px'
const pauseCon = () => '(max-width:760px) 170vw, 1240px'
const elsewhere = () => '100vw'

/**
 * The browser picks a file from these sizes. Photos are cropped to fill their boxes, so a wide photo in a tall box is
 * drawn wider than the box. A photo in none of these elements counts as the full width of the window.
 */
const SIZES: [marker: string, sizes: (shape: number) => string][] = [
	['class="hero', hero],
	['class="km-media', timelineCard],
	['class="ms-img', mapStory],
	['class="wall"', wall],
	['class="v3-sig"', letterFace],
	['class="bigpc"', pauseCon],
	['<section', elsewhere]
]

function placeAt(html: string, offset: number) {
	const before = html.slice(0, offset)
	const [nearest] = SIZES.map(([marker, sizes]) => ({
		at: before.lastIndexOf(marker),
		sizes
	})).sort((a, b) => b.at - a.at)
	return nearest.at < 0 ? elsewhere : nearest.sizes
}

/**
 * Points the page's photos at their resized files. `photos` is keyed by original, as './img/name.jpg'.
 *
 * `src` matters too, though browsers load from `srcset`: the page's scripts read it for the timeline's thumbnails
 * (so there it is the smallest file) and for the enlarged view of the photo wall (elsewhere it is the largest).
 */
export function usePhotoSizes(html: string, photos: Record<string, Photo>) {
	return html.replace(
		/<img\b[^>]*?\bsrc="(img\/[^"]+)"[^>]*>/g,
		(tag: string, path: string, offset: number) => {
			const photo = photos[`./${path}`]
			if (!photo) return tag
			const place = placeAt(html, offset)
			const srcset = photo.srcset ?? `${photo.src} ${photo.w}w`
			const files = srcset.split(', ').map((file) => file.split(' ')[0])
			const src = place === timelineCard ? files[0] : files[files.length - 1]
			const sizes = place(photo.w / photo.h)
			const lazy = place === hero || /\bloading=/.test(tag) ? '' : ' loading="lazy"'
			return tag.replace(`src="${path}"`, `src="${src}" srcset="${srcset}" sizes="${sizes}"${lazy}`)
		}
	)
}
