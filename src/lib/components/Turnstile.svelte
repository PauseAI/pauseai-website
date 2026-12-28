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

	/* Cloudflare draws a 1px border inside its own frame, which page CSS cannot restyle, so
	   the frame's edge is clipped away. 2px, not 1px: the frame snaps to whole pixels, and at
	   a fractional position a 1px clip leaves the bottom border. The frame is inline, so
	   without line-height 0 this box ends below it and the clip misses the bottom edge. */
	.widget {
		clip-path: inset(2px);
		line-height: 0;
	}

	.turnstile-error {
		margin: 0;
		font-size: 0.9rem;
		color: var(--text);
		opacity: 0.8;
		text-align: center;
	}
</style>
