import { runInNewContext } from 'node:vm'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import supplied from './index.html?raw'

// Runs the map's own script from the page on stand-ins for its elements, to check which story previous and next open.
const script = supplied
	.split('<script>')
	.map((part) => part.split('</script>')[0])
	.find((code) => code.includes("querySelector('.mapwrap')"))!

const GROUPS = ['A', 'B', 'C', 'D', 'E', 'F']

class Fake {
	listeners: Record<string, ((event: object) => void)[]> = {}
	classes = new Set<string>()
	attributes: Record<string, string> = {}
	dataset: Record<string, string> = {}
	style = { setProperty() {} }
	hidden = false
	textContent = ''
	constructor(private found: Record<string, Fake | Fake[] | null> = {}) {}
	classList = {
		add: (name: string) => this.classes.add(name),
		remove: (name: string) => this.classes.delete(name),
		toggle: (name: string, on: boolean) =>
			on ? this.classes.add(name) : this.classes.delete(name),
		contains: (name: string) => this.classes.has(name)
	}
	querySelector(selector: string) {
		const found = this.found[selector]
		return Array.isArray(found) ? found[0] : (found ?? null)
	}
	querySelectorAll(selector: string) {
		return [this.found[selector] ?? []].flat()
	}
	addEventListener(type: string, listener: (event: object) => void) {
		;(this.listeners[type] ??= []).push(listener)
	}
	fire(type: string, event: object = {}) {
		const all = { type, target: this, preventDefault() {}, stopPropagation() {}, ...event }
		for (const listener of this.listeners[type] ?? []) listener(all)
	}
	setAttribute(name: string, value: string) {
		this.attributes[name] = value
	}
	getAttribute(name: string) {
		return this.attributes[name] ?? null
	}
	getBoundingClientRect() {
		return { left: 0, top: 0, right: 1000, bottom: 470, width: 1000, height: 470 }
	}
	closest() {
		return null
	}
	appendChild() {}
	contains() {
		return false
	}
	scrollBy() {}
	insertBefore() {}
	scrollIntoView() {}
	focus() {}
	remove() {}
}

function runMap({ phone }: { phone: boolean }) {
	const pins = GROUPS.map((group) => {
		const title = new Fake()
		title.textContent = group
		return new Fake({ title })
	})
	const buttons = GROUPS.map((group) => Object.assign(new Fake(), { dataset: { c: group } }))
	const [previous, next] = ['-1', '1'].map((s) => Object.assign(new Fake(), { dataset: { s } }))
	const label = new Fake()
	const pop = new Fake({
		'.mpop-in': new Fake(),
		'.mpop-x': new Fake(),
		'.mpop-nav span': label
	})
	const svg = new Fake({ 'g.og,g.ng': pins })
	const wrap = new Fake({ '.gmap': svg, '.mpop': pop, '.mhint': new Fake(), '.mz': new Fake() })
	const document = Object.assign(
		new Fake({ '.mapwrap': wrap, '.mchips .d': buttons, '.mbrowse button': [previous, next] }),
		{
			createElement: () => new Fake(),
			createElementNS: () => new Fake(),
			documentElement: new Fake()
		}
	)
	const window = Object.assign(new Fake(), { matchMedia: () => ({ matches: phone }) })
	runInNewContext(script, { window, document, setTimeout, clearTimeout })
	const pin = (group: string) => pins[GROUPS.indexOf(group)]
	return {
		story: () => (pop.hidden ? 'closed' : label.textContent.split(' ')[0]),
		escape: () => {
			const preventDefault = vi.fn()
			document.fire('keydown', { key: 'Escape', preventDefault })
			return preventDefault.mock.calls.length > 0
		},
		next: () => next.fire('click', { detail: 1 }),
		previous: () => previous.fire('click', { detail: 1 }),
		pressButton: (group: string) => buttons[GROUPS.indexOf(group)].fire('click', { detail: 1 }),
		hover: (group: string) => pin(group).fire('pointerenter', { pointerType: 'mouse' }),
		leave: (group: string) => pin(group).fire('pointerleave', { pointerType: 'mouse' }),
		clickPin: (group: string, pointerType: 'mouse' | 'touch') => {
			wrap.fire('pointerdown', { pointerType, pointerId: 1, target: pin(group) })
			pin(group).fire('click', { detail: 1 })
		}
	}
}

describe('previous and next in the map', () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})
	afterEach(() => {
		vi.useRealTimers()
	})

	it('goes through every group in order and round, both ways', () => {
		const map = runMap({ phone: true })
		map.pressButton('A')
		const seen: string[] = []
		for (let i = 0; i < 6; i++) {
			map.next()
			seen.push(map.story())
		}
		for (let i = 0; i < 6; i++) {
			map.previous()
			seen.push(map.story())
		}
		expect(seen.join('')).toBe('BCDEFAFEDCBA')
	})

	it.each(['mouse', 'touch'] as const)(
		"on phones, isn't moved by the cursor passing over pins after opening one by %s",
		(pointerType) => {
			const map = runMap({ phone: true })
			map.clickPin('B', pointerType)
			map.leave('B')
			map.hover('E')
			vi.advanceTimersByTime(300)
			expect(map.story()).toBe('B')
			map.next()
			expect(map.story()).toBe('C')
		}
	)

	it("isn't moved by a hover that was about to open another story", () => {
		const map = runMap({ phone: false })
		map.pressButton('A')
		map.pressButton('A')
		map.hover('E')
		map.next()
		vi.advanceTimersByTime(300)
		expect(map.story()).toBe('B')
	})

	it('goes on from the last story chosen, not one that was only hovered', () => {
		const map = runMap({ phone: false })
		map.clickPin('B', 'mouse')
		map.leave('B')
		vi.advanceTimersByTime(300)
		map.hover('E')
		vi.advanceTimersByTime(100)
		expect(map.story()).toBe('E')
		map.leave('E')
		vi.advanceTimersByTime(300)
		expect(map.story()).toBe('closed')
		map.next()
		expect(map.story()).toBe('C')
	})

	it('takes Escape for itself only when it closes a story, so an open timeline card stays', () => {
		const map = runMap({ phone: true })
		expect(map.escape()).toBe(false)
		map.pressButton('A')
		expect(map.escape()).toBe(true)
		expect(map.story()).toBe('closed')
		expect(map.escape()).toBe(false)
	})
})
