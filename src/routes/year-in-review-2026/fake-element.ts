/** Stands in for a page element in tests that run the page's own scripts. `found`: what selectors find inside it. */
export class Fake {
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
		let stopped = false
		const all = {
			type,
			target: this,
			preventDefault() {},
			stopPropagation() {},
			stopImmediatePropagation: () => (stopped = true),
			...event
		}
		for (const listener of this.listeners[type] ?? []) if (!stopped) listener(all)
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
