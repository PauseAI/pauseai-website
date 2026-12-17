import type { Picture } from 'vite-imagetools'

export type { Picture }

/**
 * Like `Picture`, but with optional intrinsic dimensions so callers that
 * don't know the image size (e.g. NetlifyImage) don't have to fabricate
 * width/height values.
 */
export type LoosePicture = Omit<Picture, 'img'> & {
	img: Partial<Picture['img']> & Pick<Picture['img'], 'src'>
}

export type Categories = 'sveltekit' | 'svelte' | 'AI Safety' | 'Transparency' | 'Government'

export type LinkType = 'internal' | 'external' | 'mail'

/**
 * A banner selection rule. `dateRange` is `[startsOn, endsOn]` in `YYYY-MM-DD`
 * format; either bound may be `null` for unbounded. `countries` is `null` for
 * a global banner, or a list of ISO country codes for geo-targeted banners.
 */
export type BannerRule = {
	id: string
	dateRange: [string | null, string | null]
	countries?: string[] | null
}

type StrictFrontmatterMeta = {
	title: string
	/** Overrides title in the page <title> / social meta tags when the on-page H1 should differ */
	metaTitle?: string
	/** Meta description for SEO */
	description: string
	author?: string
	/** Date in YYYY-MM-DD format */
	date?: string
	categories?: Categories[]
	image?: string
	showImage?: boolean
	/** If false, the page-template h1 is not rendered (the page supplies its own heading) */
	showTitle?: boolean
	/** If true, this post will appear in the Latest News section on the homepage */
	news?: boolean
	/** Event pages (src/posts/events/): first day of the event, YYYY-MM-DD, for sorting */
	eventStart?: string
	/** Event pages: when it happened, as readers see it, e.g. "19–22 May 2023" */
	eventDates?: string
	/** Event pages: where it happened, e.g. "Brussels" */
	eventLocation?: string
	/**
	 * Event pages: the countries it took place in, as ISO codes, for the /events/past country filter. US events are
	 * listed through People for a Pause, so international pages leave out their US cities.
	 */
	eventCountries?: string[]
	/** Event pages: the Luma events (their slug or URL) this page covers, so /events lists them once */
	lumaEvents?: string[]
	/**
	 * List of all image URLs referenced in the markdown body, injected by the
	 * `remark-collect-images` plugin. Not authored in frontmatter.
	 */
	_images?: string[]
}

/** Descriptive frontmatter where everything is optional (for markdown parsing) */
export type DescriptiveFrontmatterMeta = Partial<StrictFrontmatterMeta>

export type StrictPost<T = StrictFrontmatterMeta> = T & {
	/** Path in URL from root */
	slug: string
}

export type DescriptivePost = StrictPost<DescriptiveFrontmatterMeta>

export type NewsItem = {
	title: string
	subtitle: string
	date: string
	image?: string
	/**
	 * Resolved enhanced-image Picture object for internal news items whose `image`
	 * points at a static asset. Resolved server-side by /api/news so the client
	 * bundle doesn't need the import.meta.glob resolver.
	 */
	picture?: Picture | null
	outlet?: string
	/** URL to the article (internal path or external URL) */
	href: string
	source: 'internal' | 'substack' | 'press'
}

export type Signatory = {
	name: string
	private: boolean
	bio?: string
	country: string
	date: string
}

export type AirtableSignatory = {
	name: string
	email?: string
	private: boolean
	bio?: string
	country: string
	date: string
	email_verified?: boolean
	duplicate?: boolean
}

export type Person = {
	name: string
	/** URL to image file */
	image?: string
	title?: string
}

export type AboutApiResponse = Record<string, Person[]>

export type NationalGroup = {
	name: string
	email?: string
	description?: string
	image?: string
	id: string
	public: boolean
	// CiviCRM's "Own legal entity", once the chapter directory serves it.
	ownLegalEntity?: boolean
	/** ISO 3166-1 alpha-2 codes of the countries the chapter covers: usually one, at times none */
	countryCodes: string[]
	/** The chapter's point on the /communities map; both absent until the CRM has looked it up */
	lat?: number
	lon?: number
	/** The country's own name (Deutschland), when it has a single one that differs from the English */
	countryLocal?: string
	/** The chapter's Luma calendar (cal-…), which the site reads its events from */
	lumaCalendarId?: string
} & Record<NationalGroupLink, string | undefined>

export type NationalGroupLink =
	| 'xLink'
	| 'blueskyLink'
	| 'discordLink'
	| 'whatsappLink'
	| 'website'
	| 'linktreeLink'
	| 'instagramLink'
	| 'tiktokLink'
	| 'facebookLink'
	| 'youtubeLink'
	| 'linkedinLink'
	| 'lumaLink'
	| 'substackLink'
	| 'kakaotalkKoLink'
	| 'kakaotalkEnLink'

export type CarouselQuote = {
	text: string
	author: string
	title: string
	image: Picture
	href?: string
}
