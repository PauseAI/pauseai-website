import { runInNewContext } from 'node:vm'
import { expect, it, vi } from 'vitest'
import { Fake } from './fake-element'
import supplied from './index.html?raw'

const script = supplied
	.split('<script>')
	.map((part) => part.split('</script>')[0])
	.find((code) => code.includes("querySelector('.pres-more')"))!

it("keeps the letter's button in place when it closes", () => {
	// The button is under the text, 600 pixels further down, while the letter is open.
	const letter: Fake & { open?: boolean } = new Fake({
		summary: Object.assign(new Fake(), {
			getBoundingClientRect: () => ({ top: letter.open ? 700 : 100 })
		})
	})
	const scrollBy = vi.fn()
	runInNewContext(script, { document: new Fake({ '.pres-more': letter }), window: { scrollBy } })
	const button = letter.querySelector('summary') as Fake
	const preventDefault = vi.fn()

	letter.open = false
	button.fire('click', { preventDefault })
	expect(preventDefault).not.toHaveBeenCalled()

	letter.open = true
	button.fire('click', { preventDefault })
	expect(preventDefault).toHaveBeenCalled()
	expect(letter.open).toBe(false)
	expect(scrollBy).toHaveBeenCalledWith(0, -600)
})
