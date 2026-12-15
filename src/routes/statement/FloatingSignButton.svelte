<script lang="ts">
	import { formIsAbove, isFillable } from './floatingSign'

	/** The sign form's container; the button shows once it has scrolled up out of view. */
	let { target }: { target: HTMLElement | undefined } = $props()

	let above = $state(false)

	$effect(() => {
		if (!target) return
		const observer = new IntersectionObserver((entries) => {
			// Entries come oldest first; a fast scroll can deliver several at once.
			const latest = entries[entries.length - 1]
			// After signing, the form is replaced by a thank-you, so there's nothing to jump to.
			above = formIsAbove(latest) && !!target?.querySelector('form')
		})
		observer.observe(target)
		return () => observer.disconnect()
	})

	function jump() {
		if (!target) return
		const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
		target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' })
		const fields = target.querySelectorAll<HTMLInputElement>('input, select, textarea')
		Array.from(fields).find(isFillable)?.focus({ preventScroll: true })
	}
</script>

{#if above}
	<!-- Room at the end of the page, so the button never covers the last content. -->
	<div class="spacer" aria-hidden="true"></div>
	<button type="button" class="floating-sign" onclick={jump}>Sign the statement</button>
{/if}

<style>
	.spacer {
		height: 5rem;
	}

	.floating-sign {
		position: fixed;
		/* Bottom left, clear of the contents button at the bottom right. */
		left: 1rem;
		bottom: calc(var(--cookie-banner-height, 0px) + 1rem + env(safe-area-inset-bottom, 0px));
		z-index: 8; /* under the contents popup and its backdrop */
		padding: 0.75rem 1.75rem;
		background-color: var(--brand);
		color: white;
		border: none;
		border-radius: 50px;
		font-family: var(--font-body);
		font-size: 1rem;
		font-weight: bold;
		white-space: nowrap;
		box-shadow: 0 4px 16px rgba(var(--black-rgb), 0.25);
		cursor: pointer;
	}

	.floating-sign:focus-visible {
		outline: 3px solid var(--text);
		outline-offset: 3px;
	}

	/* Wide screens keep the form in view in the sidebar. */
	@media (min-width: 1100px) {
		.spacer,
		.floating-sign {
			display: none;
		}
	}
</style>
