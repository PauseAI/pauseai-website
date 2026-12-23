// Added to the page as it is, so plain JavaScript that needs no build step.

/** @type {NodeListOf<HTMLElement>} */
const storyList = document.querySelectorAll('.story')
const stories = [...storyList]
/** @type {NodeListOf<HTMLElement>} */
const stepButtons = document.querySelectorAll('[data-step]')
for (const button of stepButtons) {
	button.addEventListener('click', () => {
		const current = stories.findIndex((story) => story.contains(button))
		const next = (current + Number(button.dataset.step) + stories.length) % stories.length
		// Closed first: a popover opened from inside another one would stack on top of it.
		stories[current].hidePopover()
		stories[next].showPopover()
		stories[next].scrollTop = 0
	})
}

// See the matching @supports rule in page.css
if (!('popover' in HTMLElement.prototype)) {
	for (const button of document.querySelectorAll('[popovertarget]')) {
		button.addEventListener('click', () => {
			document.getElementById(button.getAttribute('popovertarget') ?? '')?.scrollIntoView()
		})
	}
}

const share = document.querySelector('[data-share]')
const result = document.querySelector('[data-share-result]')
async function shareLink() {
	const url = location.href.split('#')[0]
	if (navigator.share) {
		// Rejects when the visitor closes the share sheet, which needs no message.
		await navigator.share({ title: document.title, url }).catch(() => {})
		return
	}
	if (!result) return
	try {
		await navigator.clipboard.writeText(url)
		result.textContent = 'Link copied'
	} catch {
		result.textContent = url
	}
}

share?.addEventListener('click', () => void shareLink())
