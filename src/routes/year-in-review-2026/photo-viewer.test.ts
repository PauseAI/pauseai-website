import { runInNewContext } from 'node:vm'
import { describe, expect, it, vi } from 'vitest'
import { Fake } from './fake-element'
import supplied from './index.html?raw'

// Runs the photo wall's own script from the page on stand-ins for its elements.
const script = supplied
	.split('<script>')
	.map((part) => part.split('</script>')[0])
	.find((code) => code.includes("querySelector('.wall')") && code.includes('wlb'))!

const PHOTOS = ['A', 'B', 'C', 'D', 'E']

class Photo extends Fake {
	src = ''
	alt = ''
	naturalWidth = 560
	naturalHeight = 560
	currentSrc = ''
	style = { setProperty() {}, background: '', transform: '' }
	removeAttribute() {
		this.src = ''
	}
}

/** `shown`: how many of the photos the wall shows, as it shows fewer in narrow windows. */
function runWall({ shown = PHOTOS.length, scale = 1, saveData = false } = {}) {
	const focused: Fake[] = []
	const scrolled: Fake[] = []
	const focusable = <T extends Fake>(element: T) =>
		Object.assign(element, { focus: () => focused.push(element) })
	const figures = PHOTOS.map((name, i) => {
		const photo = Object.assign(new Photo(), { src: `/${name}.webp`, alt: `Alt ${name}` })
		const figure = focusable(
			Object.assign(new Fake({ img: photo }), { offsetWidth: i < shown ? 90 : 0 })
		)
		figure.setAttribute('data-title', `Caption ${name}`)
		Object.assign(figure, { scrollIntoView: () => scrolled.push(figure) })
		return figure
	})
	const [closeButton, previous, next] = [new Fake(), new Fake(), new Fake()].map(focusable)
	const image = new Photo()
	const caption = new Fake()
	const count = new Fake()
	const nav = new Fake()
	const viewer = new Fake({
		img: image,
		p: caption,
		'.wlb-x': closeButton,
		'.wlb-prev': previous,
		'.wlb-next': next,
		'.wlb-nav': nav,
		'.wlb-nav span': count
	})
	const root = Object.assign(new Fake(), { clientWidth: 390 })
	const document = Object.assign(new Fake({ '.wall': new Fake({ figure: figures }) }), {
		createElement: () => viewer,
		body: new Fake(),
		documentElement: root,
		activeElement: null as Fake | null
	})
	const loadedAhead: string[] = []
	class Image {
		set src(value: string) {
			loadedAhead.push(value)
		}
	}
	const window = Object.assign(new Fake(), {
		// A computer with a mouse.
		matchMedia: (query: string) => ({ matches: query.includes('hover:hover') }),
		innerWidth: 390,
		visualViewport: Object.assign(new Fake(), { scale })
	})
	const navigator = { connection: { saveData } }
	let now = 0
	runInNewContext(script, { window, document, navigator, Image, performance: { now: () => now } })
	/** A click on something in the viewer, which goes on to the viewer itself unless stopped. */
	const click = (...path: Fake[]) => {
		let stopped = false
		for (const element of [...path, viewer])
			if (!stopped) element.fire('click', { detail: 1, stopPropagation: () => (stopped = true) })
	}
	/** A finger or mouse going from x to x + dx, y to y + dy, then the click that browsers may still send. */
	const drag = (
		dx: number,
		dy: number,
		{ x = 200, pointerType = 'touch', ms = 300, thenClick = true } = {}
	) => {
		const at = (part: number, timeStamp: number) => ({
			pointerId: 1,
			isPrimary: true,
			pointerType,
			clientX: x + dx * part,
			clientY: 300 + dy * part,
			timeStamp
		})
		viewer.fire('pointerdown', at(0, 0))
		for (const part of [0.25, 0.5, 0.75, 1]) viewer.fire('pointermove', at(part, ms * part))
		viewer.fire('pointerup', at(1, ms))
		if (thenClick) viewer.fire('click', { detail: 1 })
	}
	return {
		/** `wait`: milliseconds until whatever comes next. */
		open: (name: string, wait = 1000) => {
			figures[PHOTOS.indexOf(name)].fire('click', { detail: 1 })
			now += wait
		},
		scrolledTo: () =>
			scrolled
				.map((figure) => PHOTOS[figures.indexOf(figure as (typeof figures)[number])])
				.join(''),
		next: () => click(next, nav),
		previous: () => click(previous, nav),
		besideArrows: () => click(nav),
		pressClose: () => click(closeButton),
		turnPhone: () => {
			root.clientWidth = 844
			window.fire('resize')
		},
		narrowTo: (left: number) => {
			figures.forEach((figure, i) => (figure.offsetWidth = i < left ? 90 : 0))
			window.fire('resize')
		},
		key: (key: string) => {
			const event = { key, preventDefault: vi.fn(), stopPropagation: vi.fn() }
			document.fire('keydown', event)
			return event.stopPropagation.mock.calls.length > 0
		},
		drag,
		tap: () => drag(0, 0),
		/** The photo, alt text and caption shown, as one letter if they agree. */
		photo: () => {
			if (viewer.hidden) return 'closed'
			const names = [image.src[1], image.alt.slice(-1), caption.textContent.slice(-1)]
			return new Set(names).size === 1 ? names[0] : `mixed ${names.join()}`
		},
		count: () => count.textContent,
		loadedAhead,
		focused: () => figures.indexOf(focused.at(-1) as (typeof figures)[number])
	}
}

describe('enlarged photos', () => {
	it('enlarges a photo on a click, with a mouse too', () => {
		const wall = runWall()
		wall.open('B')
		expect(wall.photo()).toBe('B')
	})

	it('stays open on the second click of a double click', () => {
		const wall = runWall()
		wall.open('B', 200)
		wall.tap()
		expect(wall.photo()).toBe('B')
	})

	it('stays open after a drag with a mouse', () => {
		const wall = runWall()
		wall.open('B')
		wall.drag(-80, 5, { pointerType: 'mouse' })
		expect(wall.photo()).toBe('B')
		wall.drag(2, 1, { pointerType: 'mouse' })
		expect(wall.photo()).toBe('closed')
	})

	it('stays open on a tap while pinched in, but Close still works', () => {
		const wall = runWall({ scale: 2 })
		wall.open('B')
		wall.tap()
		expect(wall.photo()).toBe('B')
		wall.pressClose()
		expect(wall.photo()).toBe('closed')
	})

	it('scrolls the wall on closing only if the photo has changed', () => {
		const wall = runWall()
		wall.open('B')
		wall.key('Escape')
		expect(wall.scrolledTo()).toBe('')
		wall.open('B')
		wall.next()
		wall.key('Escape')
		expect(wall.scrolledTo()).toBe('C')
	})

	it('scrolls the wall back into view on closing after the phone was turned', () => {
		const wall = runWall()
		wall.open('B')
		wall.turnPhone()
		wall.key('Escape')
		expect(wall.scrolledTo()).toBe('B')
	})

	it('goes through the photos in order and round, both ways', () => {
		const wall = runWall()
		wall.open('D')
		const seen = [wall.photo()]
		for (let i = 0; i < 5; i++) {
			wall.next()
			seen.push(wall.photo())
		}
		for (let i = 0; i < 5; i++) {
			wall.previous()
			seen.push(wall.photo())
		}
		expect(seen.join('')).toBe('DEABCDCBAED')
	})

	it('leaves out photos the wall is not showing', () => {
		const wall = runWall({ shown: 3 })
		wall.open('C')
		expect(wall.count()).toBe('3 of 3')
		wall.next()
		expect(wall.photo()).toBe('A')
		wall.previous()
		expect(wall.photo()).toBe('C')
	})

	it('loads only the photos either side ahead', () => {
		const wall = runWall()
		wall.open('A')
		expect(wall.loadedAhead).toEqual(['/B.webp', '/E.webp'])
	})

	it('loads nothing ahead when the browser asks to save data', () => {
		const wall = runWall({ saveData: true })
		wall.open('A')
		expect(wall.loadedAhead).toEqual([])
	})

	it('closes on the first press of Close after a swipe', () => {
		const wall = runWall()
		wall.open('B')
		wall.drag(-120, 0, { thenClick: false })
		wall.pressClose()
		expect(wall.photo()).toBe('closed')
	})

	it('stays open on a tap just beside the arrows', () => {
		const wall = runWall()
		wall.open('B')
		wall.besideArrows()
		expect(wall.photo()).toBe('B')
	})

	it('copes with the wall showing fewer photos, as when a tablet is turned', () => {
		const wall = runWall()
		wall.open('B')
		wall.narrowTo(3)
		expect(wall.count()).toBe('2 of 3')
		wall.key('Escape')
		wall.narrowTo(5)
		wall.open('E')
		wall.narrowTo(3)
		wall.key('Escape')
		expect(wall.focused()).toBe(2)
	})

	it('takes the arrow keys and Escape only while a photo is enlarged', () => {
		const wall = runWall()
		expect(wall.key('ArrowRight')).toBe(false)
		wall.open('B')
		expect(wall.key('ArrowRight')).toBe(true)
		expect(wall.photo()).toBe('C')
		expect(wall.key('ArrowLeft')).toBe(true)
		expect(wall.photo()).toBe('B')
		expect(wall.key('Escape')).toBe(true)
		expect(wall.photo()).toBe('closed')
		expect(wall.key('Escape')).toBe(false)
	})

	it('gives focus back to the photo last shown', () => {
		const wall = runWall()
		wall.open('A')
		wall.next()
		wall.next()
		wall.key('Escape')
		expect(wall.focused()).toBe(2)
	})

	it('steps on a sideways swipe, which does not also close the photo', () => {
		const wall = runWall()
		wall.open('B')
		wall.drag(-120, 10)
		expect(wall.photo()).toBe('C')
		wall.drag(120, -10)
		expect(wall.photo()).toBe('B')
		wall.drag(-30, 0, { ms: 50 })
		expect(wall.photo()).toBe('C')
		wall.tap()
		expect(wall.photo()).toBe('closed')
	})

	it.each([
		['a mostly vertical move', [-60, 100, {}], {}],
		['a short slow move', [-30, 0, {}], {}],
		['a swipe from the left edge', [150, 0, { x: 5 }], {}],
		['a swipe from the right edge', [-150, 0, { x: 385 }], {}],
		['a mouse drag', [-150, 0, { pointerType: 'mouse' }], {}],
		['a move while pinched in', [-150, 0, {}], { scale: 2 }]
	] as const)('does not step on %s', (_, [dx, dy, options], page) => {
		const wall = runWall(page)
		wall.open('B')
		wall.drag(dx, dy, options)
		expect(wall.photo()).toBe('B')
	})
})
