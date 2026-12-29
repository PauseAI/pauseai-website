<script lang="ts">
	import { onMount } from 'svelte'
	import {
		loadTurnstile,
		TURNSTILE_FIELD,
		turnstileSiteKey,
		type TurnstileApi
	} from '$lib/turnstile'

	// Tokens are single-use and expire after five minutes, so the parent remounts
	// this component (via a {#key} block) after every submission.
	let {
		token = $bindable(''),
		failed = $bindable(false)
	}: { token: string; /** Whether the widget could not load or run. */ failed?: boolean } = $props()

	let container = $state<HTMLDivElement | undefined>(undefined)

	let api: TurnstileApi | undefined
	let widgetId: string | undefined

	onMount(() => {
		const target = container
		if (!turnstileSiteKey || !target) return

		let cancelled = false

		loadTurnstile()
			.then((turnstile) => {
				if (cancelled) return
				api = turnstile
				widgetId = turnstile.render(target, {
					sitekey: turnstileSiteKey,
					theme: 'auto',
					callback: (newToken: string) => {
						token = newToken
						failed = false
					},
					'error-callback': () => {
						token = ''
						failed = true
					},
					'expired-callback': () => {
						token = ''
					}
				})
			})
			.catch((error: unknown) => {
				console.error('Turnstile failed to load:', error)
				failed = true
			})

		return () => {
			cancelled = true
			if (api && widgetId) api.remove(widgetId)
		}
	})
</script>

{#if turnstileSiteKey}
	<div class="turnstile">
		<div class="widget" bind:this={container}></div>
		<div role="alert">
			{#if failed}
				<p class="turnstile-error">
					The anti-spam check could not load. Please refresh the page and try again.
				</p>
			{/if}
		</div>
	</div>
{/if}
<input type="hidden" name={TURNSTILE_FIELD} value={token} />

<style>
	.turnstile {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
		/* Reserve the widget's height so the form does not jump as it loads. */
		min-height: 65px;
	}

	/* Cloudflare draws a 1px border inside its own frame, out of reach of page CSS, so this
	   box is smaller than the frame and cuts its edge off. Not clip-path: it would also cut
	   off the full-page feedback dialog Cloudflare appends to this element, and Firefox
	   antialiases its edge, so the border shows faintly. overflow: hidden is only the
	   fallback where clip is unsupported (Safari before 16): focus entering the frame can
	   scroll a hidden box and bring the border back. line-height 0 because the frame is
	   inline: otherwise this box ends below it and the bottom border stays. */
	.widget {
		overflow: hidden;
		overflow: clip;
		line-height: 0;
	}

	/* 2px, not 1px: the frame snaps to whole pixels, and at a fractional position 1px leaves
	   one edge of the border. :first-child, so the feedback dialog keeps its place. */
	.widget > :global(:first-child) {
		margin: -2px;
	}

	.turnstile-error {
		margin: 0;
		font-size: 0.9rem;
		color: var(--text);
		opacity: 0.8;
		text-align: center;
	}
</style>
