<script lang="ts">
	import Link from '$lib/components/Link.svelte'
	import {
		accept,
		clearGoogleCookies,
		cookieSettingsOpen,
		decline,
		hasUnsavedInput,
		reloadOnNextNavigation,
		storedChoice
	} from '$lib/cookieConsent'
	import * as m from '$lib/paraglide/messages.js'
	import { onMount, tick } from 'svelte'

	// Shown on a first visit (no stored choice) and from the footer's "Cookie settings".
	// Rendered only in the browser, as the stored choice lives in localStorage.
	let undecided = $state(false)
	let current = $state<'accepted' | 'declined' | null>(null)
	let banner: HTMLElement | undefined = $state()
	let bannerHeight = $state(0)
	// What had focus when Cookie settings opened (its footer button), to return focus to on close.
	let opener: HTMLElement | null = null

	// Opened from the footer: move focus to the banner so keyboard and screen-reader users find it.
	$effect(() => {
		if ($cookieSettingsOpen) {
			current = storedChoice()
			opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
			void tick().then(() => banner?.querySelector('button')?.focus())
		}
	})

	// The banner is fixed to the bottom: keep the end of the page (the footer) scrollable into view.
	$effect(() => {
		const shown = undecided || $cookieSettingsOpen
		document.body.style.paddingBottom = shown ? `${bannerHeight}px` : ''
		// For other fixed-to-the-bottom things to sit above it (e.g. /statement's Sign button).
		const root = document.documentElement.style
		root.setProperty('--cookie-banner-height', shown ? `${bannerHeight}px` : '0px')
		return () => {
			document.body.style.paddingBottom = ''
			root.removeProperty('--cookie-banner-height')
		}
	})

	onMount(() => {
		const choice = storedChoice()
		undecided = choice === null
		// Without consent, no Google cookie should be left over from an earlier visit.
		if (choice !== 'accepted') clearGoogleCookies()
	})

	function close() {
		const wasSettings = $cookieSettingsOpen
		$cookieSettingsOpen = false
		if (wasSettings) opener?.focus()
		opener = null
	}

	function choose(choice: 'accepted' | 'declined') {
		undecided = false
		close()
		if (choice === 'accepted') {
			accept()
		} else if (decline()) {
			// Google Tag Manager was running on this page: reload without it, unless that would lose what
			// the visitor typed into a form. Then the next navigation is a full load instead.
			if (hasUnsavedInput(document)) reloadOnNextNavigation()
			else location.reload()
		}
	}

	function onkeydown(event: KeyboardEvent) {
		// Cookie settings closes with Escape, keeping the stored choice. A first-visit banner doesn't:
		// it waits for a choice.
		if (event.key === 'Escape' && $cookieSettingsOpen) close()
	}
</script>

<svelte:window {onkeydown} />

{#if undecided || $cookieSettingsOpen}
	<section
		class="cookie-consent"
		aria-label={m.cookie_consent_label()}
		data-pagefind-ignore
		bind:this={banner}
		bind:clientHeight={bannerHeight}
	>
		<p>
			{m.cookie_consent_text()}
			<Link href="/privacy">{m.cookie_consent_privacy()}</Link>
		</p>
		<div class="buttons">
			<!-- aria-pressed marks the stored choice when opened from Cookie settings. -->
			<button
				type="button"
				aria-pressed={$cookieSettingsOpen ? current === 'declined' : undefined}
				onclick={() => choose('declined')}
			>
				{m.cookie_consent_decline()}
			</button>
			<button
				type="button"
				aria-pressed={$cookieSettingsOpen ? current === 'accepted' : undefined}
				onclick={() => choose('accepted')}
			>
				{m.cookie_consent_accept()}
			</button>
		</div>
	</section>
{/if}

<style>
	.cookie-consent {
		position: fixed;
		inset-inline: 0;
		bottom: 0;
		z-index: 100;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.5rem 1.5rem;
		padding: 1rem;
		background-color: var(--bg-subtle);
		color: var(--text);
		border-top: 3px solid var(--brand);
		font-size: 0.9rem;
	}

	p {
		margin: 0;
		max-width: 40rem;
	}

	.buttons {
		display: flex;
		gap: 0.75rem;
	}

	/* Accept and Decline look the same: neither is the easier choice. */
	button {
		min-width: 6.5rem;
		padding: 0.5rem 1rem;
		border: 2px solid var(--brand);
		border-radius: 10px;
		background-color: var(--brand);
		color: var(--bg);
		font: inherit;
		font-weight: bold;
		cursor: pointer;
	}

	button[aria-pressed='true'] {
		outline: 3px solid var(--text);
		outline-offset: 2px;
	}

	button:hover {
		background-color: var(--brand-subtle);
		border-color: var(--brand-subtle);
	}
</style>
