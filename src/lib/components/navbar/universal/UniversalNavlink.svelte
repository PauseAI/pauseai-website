<script lang="ts">
	import { page } from '$app/state'
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import { localizeHref } from '$lib/paraglide/runtime'
	import clsx from 'clsx'

	interface Props {
		href?: string
		c2a?: boolean
		/** A filled button: the menu's main call to action. */
		button?: boolean
		ariaLabel?: string
		inverted?: boolean
		first?: boolean
		narrow?: boolean
		active?: boolean
		external?: boolean
		children?: import('svelte').Snippet
	}

	let {
		href,
		c2a = false,
		button = false,
		ariaLabel,
		inverted = false,
		first = false,
		narrow = false,
		active = false,
		external = false,
		children
	}: Props = $props()

	let localizedHref = $derived(href && !external ? localizeHref(href) : href)

	let resolvedActive = $derived(active || localizeHref(page.url.pathname) == localizedHref)

	let classes = $derived(
		clsx('navlink', { first, c2a, button, inverted, narrow, active: resolvedActive })
	)
</script>

<span>
	{#if href}
		<LinkWithoutIcon href={localizedHref} class={classes} aria-label={ariaLabel}>
			{@render children?.()}
		</LinkWithoutIcon>
	{:else}
		<span class={classes} aria-label={ariaLabel}>
			{@render children?.()}
		</span>
	{/if}
</span>

<style>
	* :global(.navlink) {
		padding-left: 0.5rem;
		margin-left: 0.5rem;
		padding-right: 0.5rem;
		margin-right: -0.5rem;
		font-family: var(--font-heading);
		font-weight: 700;
		color: var(--text);
		text-decoration: none;
		font-size: 1.1rem;
		white-space: nowrap;
	}

	* :global(.navlink.first) {
		margin-left: -0.5rem;
	}

	* :global(.navlink.c2a) {
		color: var(--brand);
	}
	* :global(.navlink.c2a.inverted) {
		color: black;
	}

	* :global(.navlink:hover) {
		color: var(--brand);
		text-decoration: underline;
	}
	* :global(.navlink.active),
	* :global(.navlink:active) {
		color: var(--brand-subtle);
	}

	* :global(.navlink.inverted) {
		color: white;
	}

	* :global(.navlink.inverted:hover) {
		color: black;
		text-decoration: underline;
	}
	* :global(.navlink.inverted.active),
	* :global(.navlink.inverted:active) {
		color: black;
	}

	/* The menu's main call to action as a filled button: brand orange with
	   near-black text (white on this orange is about 2.3:1), or near-black with
	   white text on the orange hero band. */
	* :global(.navlink.button) {
		background: var(--brand);
		color: var(--grey-800);
		border-radius: 4px;
		padding: 0.3rem 0.9rem;
		margin-left: 1rem;
		margin-right: 0;
	}
	* :global(.navlink.button.inverted) {
		background: var(--grey-800);
		color: white;
	}
	* :global(.navlink.button:hover) {
		background: var(--brand-dark);
		color: var(--grey-800);
		text-decoration: none;
	}
	* :global(.navlink.button.inverted:hover) {
		background: black;
		color: white;
	}

	* :global(.navlink.narrow) {
		padding: 0;
	}
</style>
