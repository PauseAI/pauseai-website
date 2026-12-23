import escapeHtml from 'escape-html'

const emphasise = (text: string) => escapeHtml(text).replace(/_([^_]+)_/g, '<em>$1</em>')

/** Turns content.ts's [text](url) links and _italics_ into HTML, and escapes everything else. */
export function rich(text: string): string {
	return text
		.split(/(\[[^\]]+\]\([^)\s]+\))/)
		.map((part) => {
			const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
			return link ? `<a href="${escapeHtml(link[2])}">${emphasise(link[1])}</a>` : emphasise(part)
		})
		.join('')
}
