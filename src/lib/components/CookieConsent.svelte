<script lang="ts">
	import Link from '$lib/components/Link.svelte'
	import {
		accept,
		clearGoogleCookies,
		cookieSettingsOpen,
		decline,
		storedChoice
	} from '$lib/cookieConsent'
	import * as m from '$lib/paraglide/messages.js'
	import { onMount, tick } from 'svelte'

	// Shown on a first visit (no stored choice) and from the footer's "Cookie settings".
	// Rendered only in the browser, as the stored choice lives in localStorage.
	let undecided = $state(false)
	let current = $state<'accepted' | 'declined' | null>(null)
	let banner: HTMLElement | undefined = $state()

	// Opened from the footer: move focus to the banner so keyboard and screen-reader users find it.
	$effect(() => {
		if ($cookieSettingsOpen) {
			current = storedChoice()
			void tick().then(() => banner?.querySelector('button')?.focus())
		}
	})

	onMount(() => {
		const choice = storedChoice()
		undecided = choice === null
		// Without consent, no Google cookie should be left over from an earlier visit.
		if (choice !== 'accepted') clearGoogleCookies()
	})

	function choose(choice: 'accepted' | 'declined') {
		undecided = false
		$cookieSettingsOpen = false
		if (choice === 'accepted') {
			accept()
		} else if (decline()) {
			// Google Tag Manager was running on this page: reload without it.
			location.reload()
		}
	}
</script>

{#if undecided || $cookieSettingsOpen}
	<section
		class="cookie-consent"
		aria-label={m.cookie_consent_label()}
		data-pagefind-ignore
		bind:this={banner}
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
