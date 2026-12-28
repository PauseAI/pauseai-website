import { runInNewContext } from 'node:vm'
import { describe, expect, it } from 'vitest'
import supplied from './index.html?raw'
import script from './photos-ahead.js?raw'

type Listener = (event: { target: unknown }) => void

class FakeElement {
	listeners: Record<string, Listener[]> = {}
	capturing = new Set<Listener>()
	addEventListener(type: string, listener: Listener, options?: unknown) {
		;(this.listeners[type] ??= []).push(listener)
		if (options === true) this.capturing.add(listener)
	}
	removeEventListener(type: string, listener: Listener) {
		this.listeners[type] = (this.listeners[type] ?? []).filter((l) => l !== listener)
	}
	/** `stopped`: only capturing listeners on the document see it. */
	fire(type: string, target: unknown = this, stopped = false) {
		for (const listener of [...(this.listeners[type] ?? [])])
			if (!stopped || this.capturing.has(listener)) listener({ target })
	}
}

class Photo extends FakeElement {
	loading = 'lazy'
	fetchPriority = 'auto'
	naturalWidth = 0
}

/** A country button ('.mchips'), or previous or next ('.mbrowse'). `value` is its group, or 1 or -1. */
class Button extends FakeElement {
	constructor(
		private value: string,
		private parent = '.mchips'
	) {
		super()
	}
	getAttribute() {
		return this.value
	}
	closest(selector: string) {
		return selector.includes(this.parent) ? this : null
	}
}

const GROUPS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']

function runPage({ saveData = false } = {}) {
	const photos = GROUPS.map(() => new Photo())
	const cardPhotos = [new Photo(), new Photo(), new Photo()]
	// Two timeline cards, the first a slider of two photos.
	const cards = [cardPhotos.slice(0, 2), cardPhotos.slice(2)].map((list) => ({
		querySelectorAll: () => list
	}))
	const stories = GROUPS.map((group, i) => ({
		getAttribute: () => group,
		querySelectorAll: () => [photos[i]]
	}))
	let open: string | undefined
	const buttons = GROUPS.map((group) => new Button(group))
	const document = Object.assign(new FakeElement(), {
		querySelector: (selector: string) =>
			selector === '#year'
				? {}
				: selector === '.mchips .on' && open
					? buttons[GROUPS.indexOf(open)]
					: null,
		querySelectorAll: (selector: string) =>
			selector === '#mapstories article'
				? stories
				: selector.startsWith('.mchips')
					? buttons
					: selector.startsWith('#year')
						? cards
						: []
	})
	let comeNear: (() => void) | undefined
	class IntersectionObserver {
		constructor(callback: (entries: object[], observer: IntersectionObserver) => void) {
			comeNear = () => callback([{ isIntersecting: true }], this)
		}
		observe() {}
		disconnect() {}
	}
	let whenIdle: (() => void) | undefined
	const requestIdleCallback = (callback: () => void) => {
		whenIdle = callback
	}
	const window = Object.assign(new FakeElement(), { IntersectionObserver, requestIdleCallback })
	runInNewContext(script, {
		window,
		document,
		IntersectionObserver,
		requestIdleCallback,
		Element: FakeElement,
		setTimeout: (callback: () => void) => callback(),
		navigator: { connection: { saveData } },
		matchMedia: () => ({ matches: false })
	})
	return {
		photos,
		load: () => window.fire('load'),
		beIdle: () => whenIdle?.(),
		reachTimeline: () => comeNear?.(),
		hover: (group: string) => document.fire('pointerover', buttons[GROUPS.indexOf(group)]),
		hoverStep: (step: 1 | -1) => document.fire('pointerover', new Button(String(step), '.mbrowse')),
		/** Opens a story, or closes it, as a click that the page stops from bubbling. */
		clickTo: (group?: string) => {
			open = group
			document.fire('click', undefined, true)
		},
		started: () => GROUPS.filter((_, i) => photos[i].loading === 'eager').join(''),
		startedCards: () => cardPhotos.map((photo) => photo.loading === 'eager')
	}
}

describe('photos ahead', () => {
	it('starts once the page has loaded and is idle, a few photos at a time, at low priority', () => {
		const page = runPage()
		page.beIdle()
		expect(page.started()).toBe('')
		page.load()
		expect(page.started()).toBe('')
		page.beIdle()
		expect(page.started()).toBe('ABC')
		expect(page.photos[0].fetchPriority).toBe('low')
		page.photos[1].fire('load')
		expect(page.started()).toBe('ABCD')
		page.photos[0].fire('error')
		expect(page.started()).toBe('ABCDE')
	})

	it('loads the photo of a story someone points at straight away, once', () => {
		const page = runPage()
		page.load()
		page.beIdle()
		page.hover('H')
		expect(page.started()).toBe('ABCH')
		expect(page.photos[7].fetchPriority).toBe('high')
		for (const i of [0, 1, 2, 7, 3, 4]) page.photos[i].fire('load')
		expect(page.started()).toBe('ABCDEFGH')
		expect(page.photos[7].fetchPriority).toBe('high')
	})

	it("loads the timeline's photos when it comes near, before stories still waiting", () => {
		const page = runPage()
		page.load()
		page.beIdle()
		expect(page.startedCards()).toEqual([false, false, false])
		page.reachTimeline()
		page.photos[0].fire('load')
		page.photos[1].fire('load')
		// The photo each card opens with comes before the rest of a slider.
		expect(page.startedCards()).toEqual([true, false, true])
		page.photos[2].fire('load')
		expect(page.startedCards()).toEqual([true, true, true])
		expect(page.started()).toBe('ABC')
	})

	it('loads the stories either side of the open one, round from the last to the first', () => {
		const page = runPage()
		page.clickTo('A')
		expect(page.started()).toBe('BH')
	})

	it('loads the story that stepping will open, from the last one opened even if it is closed', () => {
		const first = runPage()
		first.hoverStep(1)
		expect(first.started()).toBe('A')
		const page = runPage({ saveData: true })
		page.clickTo('D')
		page.clickTo(undefined)
		page.hoverStep(1)
		expect(page.started()).toBe('E')
	})

	it('loads only what someone points at when the browser asks to save data', () => {
		const page = runPage({ saveData: true })
		page.load()
		page.beIdle()
		page.reachTimeline()
		expect(page.started()).toBe('')
		expect(page.startedCards()).toEqual([false, false, false])
		page.hover('C')
		page.clickTo('C')
		expect(page.started()).toBe('C')
	})

	it('finds the stories, cards and buttons in the page', () => {
		// If a new version renames these, photos go back to loading only when a story or card is opened.
		for (const part of [
			'id="mapstories"',
			'<article data-c="',
			'class="kms tl"',
			'id="year"',
			'class="mapwrap"',
			'class="mbrowse"',
			"className='tlx'"
		])
			expect(supplied).toContain(part)
		expect(supplied).toMatch(/class="[^"]*\bmchips\b/)
	})
})
