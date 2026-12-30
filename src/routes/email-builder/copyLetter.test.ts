import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const write = vi.fn<(items: { data: Record<string, Blob> }[]) => Promise<void>>()

vi.mock('$app/environment', () => ({ browser: true }))
vi.mock('clipboard-polyfill', () => ({
	write,
	ClipboardItem: class {
		constructor(public data: Record<string, Blob>) {}
	}
}))

const { copyLetter } = await import('./copyLetter')

const chosen = { concern: 'Cybersecurity risk', action: 'Organize a debate' }

function letter(text: string) {
	return { textContent: text, outerHTML: `<div>${text}</div>` } as HTMLElement
}

let consent: string | null
let gtag: ReturnType<typeof vi.fn<(...args: unknown[]) => void>>

beforeEach(() => {
	consent = 'accepted'
	gtag = vi.fn()
	write.mockReset().mockResolvedValue()
	vi.stubGlobal('localStorage', { getItem: () => consent })
	vi.stubGlobal('window', { googleTagManagerLoaded: true, gtag })
})

afterEach(() => {
	vi.unstubAllGlobals()
})

describe('copyLetter', () => {
	it('copies the letter and returns the placeholders left in it, each once', async () => {
		const left = await copyLetter(letter('Dear __NAME__, __YOUR NAME__ __NAME__'), chosen)
		expect(left).toEqual(['__NAME__', '__YOUR NAME__'])
		expect(await write.mock.calls[0][0][0].data['text/html'].text()).toBe(
			'<div>Dear __NAME__, __YOUR NAME__ __NAME__</div>'
		)
	})

	it('sends one event, only once the copy has worked', async () => {
		let finish = () => {}
		write.mockReturnValue(new Promise((resolve) => (finish = resolve)))
		const copying = copyLetter(letter('Dear __NAME__'), chosen)
		expect(gtag).not.toHaveBeenCalled()
		finish()
		await copying
		expect(gtag).toHaveBeenCalledExactlyOnceWith(
			'event',
			'letter_copy',
			expect.objectContaining({ ...chosen, placeholders_left: 'yes' })
		)
	})

	it('sends nothing when copying fails, and passes the error on', async () => {
		write.mockRejectedValue(new Error('denied'))
		await expect(copyLetter(letter('Dear __NAME__'), chosen)).rejects.toThrow('denied')
		expect(gtag).not.toHaveBeenCalled()
	})

	it.each([null, 'declined'])('copies but sends nothing when consent is %s', async (stored) => {
		consent = stored
		await copyLetter(letter('Dear Sam'), chosen)
		expect(write).toHaveBeenCalledOnce()
		expect(gtag).not.toHaveBeenCalled()
	})

	it("sends none of the letter's text", async () => {
		await copyLetter(letter('Dear Sam Example, __MY SECRET__ from Alex'), chosen)
		await copyLetter(letter('Dear Sam Example, from Alex'), chosen)
		expect(gtag.mock.calls.map((call) => call[2])).toEqual(
			['yes', 'no'].map((placeholders_left) => ({
				...chosen,
				placeholders_left,
				send_to: 'G-VRJ4J53FC8'
			}))
		)
	})
})
