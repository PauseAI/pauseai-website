export interface Photo {
	file: string
	alt: string
	caption: string
	/** Which part stays in view when the photo is cropped, as a CSS object-position. */
	position?: string
	/** Width / height, for a photo in a story or moment that can't be cropped to the usual 3 / 2. */
	shape?: string
}

interface LinkText {
	text: string
	url: string
}

interface Figure {
	value: string
	label: string
}

export interface Group {
	name: string
	isNew?: boolean
	links: LinkText[]
}

export interface Story {
	groups: Group[]
	title: string
	text: string[]
	photos: Photo[]
}

export interface Moment {
	when: string
	title: string
	text: string
	stat: Figure
	photos: Photo[]
	/** The small line for a moment without photos. */
	note?: string
	feature?: boolean
}

export interface YearInReview {
	title: string
	label: string
	hero: { title: string; intro: string; photo: Photo }
	numbers: { title: string; items: Figure[]; note: string }
	groups: {
		title: string
		intro: string
		prompt: string
		promptHow: string
		mapDescription: string
		legendOld: string
		legendNew: string
		stories: Story[]
	}
	hellos: {
		title: string
		items: { greeting: string; photo: Photo }[]
		question: string
		link: LinkText
	}
	moments: { title: string; items: Moment[]; last: { when: string; title: string } }
	news: {
		title: string
		hits: Figure
		stories: { place: string; title: string; text: string }[]
		outletsLabel: string
		outlets: { name: string; url?: string }[]
		note: string
	}
	teams: { title: string; intro: string; items: { name: string; text: string }[] }
	next: { title: string; items: string[] }
	closing: {
		title: string
		text: string
		question: string
		link: LinkText
		photo: Photo
		share: { question: string; text: string; button: string }
	}
}
