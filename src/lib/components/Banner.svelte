<script lang="ts">
	import X from '@lucide/svelte/icons/x'
	import { page } from '$app/state'
	import { fade } from 'svelte/transition'
	import { deLocalizeHref } from '$lib/paraglide/runtime'
	import { setItem } from '$lib/localStorage'
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import type { BannerRule } from '$lib/types'
	import { inDateRange } from '../../routes/inDateRange'
	import { onMount } from 'svelte'

	interface Props {
		contrast?: boolean
		href?: string | null
		id?: string | null
		type?: 'main' | 'campaign' | 'nearby_event'
		rules?: BannerRule[] | null
		/** Following a link in the banner hides it for good, as closing it does */
		hideOnceFollowed?: boolean
		children?: import('svelte').Snippet
	}

	let {
		children,
		contrast = false,
		href = null,
		id = null,
		type = 'main',
		rules = null,
		hideOnceFollowed = false
	}: Props = $props()

	// Skip rendering on the server when this banner's rule is outside its
	// date range (not yet started or already expired).
	// The inline blocking script still re-checks on the client to handle
	// dismissals and geo, but out-of-range banners never enter the SSR HTML.
	function ruleOutOfDateRange(): boolean {
		if (!id || !rules) return false
		const activeRules: BannerRule[] = rules
		const rule = activeRules.find((r) => r.id === id)
		if (!rule) return false
		return !inDateRange(new Date(), rule.dateRange[0], rule.dateRange[1])
	}

	let outOfDateRange = $derived(ruleOutOfDateRange())

	// Initialize dismissed state during SSR based on the current pathname
	const isCurrentPage = (href: string | null) =>
		href !== null && deLocalizeHref(page.url.pathname) === href
	// svelte-ignore state_referenced_locally
	let dismissed = $state(isCurrentPage(href))

	// Hide on navigation to the target/href page
	$effect(() => {
		if (isCurrentPage(href)) {
			dismissed = true
		}
	})

	let bannerEl: HTMLDivElement | undefined = $state()

	function pushGtmEvent(eventObj: Record<string, unknown>) {
		if (typeof window !== 'undefined') {
			window.dataLayer = window.dataLayer ?? []
			window.dataLayer.push(eventObj)
		}
	}

	function hideForGood() {
		dismissed = true
		if (id) {
			const prefix = type === 'campaign' ? 'campaign_banner' : 'banner'
			setItem(`${prefix}_${id}_hidden`, 'true')
		}
	}

	function close(ev: MouseEvent) {
		ev.stopPropagation()
		hideForGood()
		pushGtmEvent({
			event: 'banner_dismiss',
			banner_id: id,
			banner_type: type
		})
	}

	function handleBannerClick(event: MouseEvent) {
		const target = event.target as HTMLElement
		const link = target.closest('a')
		if (link) {
			pushGtmEvent({
				event: 'banner_click',
				banner_id: id,
				banner_type: type,
				link_url: link.href
			})
			if (hideOnceFollowed) hideForGood()
		}
	}

	let isCampaign = $derived(type === 'campaign')
	let dataIdAttr = $derived(isCampaign ? 'data-campaign-banner-id' : 'data-banner-id')

	onMount(() => {
		if (dismissed) return

		const observer = new IntersectionObserver(
			(entries) => {
				entries.forEach((entry) => {
					if (entry.isIntersecting) {
						pushGtmEvent({
							event: 'banner_show',
							banner_id: id,
							banner_type: type
						})
						observer.disconnect()
					}
				})
			},
			{ threshold: 0.1 }
		)

		if (bannerEl) observer.observe(bannerEl)

		return () => observer.disconnect()
	})
</script>

<svelte:head>
	{#if id}
		{@const selector = isCampaign
			? `html[data-active-campaign-banner="${id}"] [data-campaign-banner-id="${id}"]`
			: `html[data-active-banner="${id}"] [data-banner-id="${id}"]`}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		{@html `<${'style'}>${selector}{display:flex!important}</${'style'}>`}
	{/if}
</svelte:head>

{#if !dismissed && !outOfDateRange}
	<div
		class="banner"
		class:contrast
		class:campaign={isCampaign}
		{...{ [dataIdAttr]: id }}
		data-pagefind-ignore
		transition:fade={{ duration: 200 }}
		bind:this={bannerEl}
		onclick={handleBannerClick}
	>
		{#if isCampaign}
			<div class="accent-line"></div>
		{/if}

		<span class="content">
			{#if isCampaign && href}
				<LinkWithoutIcon {href} class="campaign-link" onclick={close}>
					<span class="campaign-text">
						{@render children?.()}
					</span>
					<span class="campaign-cta">Take action →</span>
				</LinkWithoutIcon>
			{:else}
				{@render children?.()}
			{/if}
		</span>

		<button class="close banner-close-btn" class:campaign-close={isCampaign} onclick={close}>
			<X size={isCampaign ? '1em' : '1.2em'} />
			<span class="sr-only">Close</span>
		</button>
	</div>
{/if}

<style>
	.banner {
		position: relative;
		display: flex;
		justify-content: center;
		width: 100%;
		background-color: var(--brand);
		/* The orange is much the same in both themes, so its text is too */
		color: black;
		--link-hover: hsl(32, 20%, 30%);
		padding: 0.5em;
		box-sizing: border-box;
	}

	.banner.campaign {
		flex-direction: column;
		color: var(--text);
		--link-hover: var(--brand-subtle);
		padding: 0;
		background: linear-gradient(135deg, var(--banner-dark-1) 0%, var(--banner-dark-2) 100%);
		overflow: hidden;
	}

	.accent-line {
		height: 3px;
		background: linear-gradient(
			90deg,
			var(--brand) 0%,
			var(--accent-orange) 50%,
			var(--brand) 100%
		);
	}

	.banner.contrast {
		color: white;
		--link-hover: var(--brand-subtle);
		background-color: black;
	}

	.banner.contrast .close:hover {
		color: var(--brand);
	}

	.banner.contrast .content::selection {
		color: black;
		background-color: var(--brand);
	}

	.banner :global(a) {
		color: unset;
	}

	.banner :global(a:hover),
	.close:hover {
		color: var(--link-hover);
	}

	.content {
		text-align: center;
		margin-inline: 3rem;
	}

	.banner.campaign .content {
		padding: 0.7em 3rem;
		margin-inline: 0;
	}

	@media (max-width: 40rem) {
		.content {
			margin-left: 1rem;
		}
		.banner.campaign .content {
			padding: 0.6em 2.5rem 0.6em 1rem;
			margin-left: 0;
		}
	}

	.content::selection {
		color: var(--text);
		background-color: var(--bg-subtle);
	}

	.close {
		position: absolute;
		top: 50%;
		right: 0.75em;
		transform: translateY(-50%);
		display: flex;
		align-items: center;
		background: transparent;
		border: none;
		cursor: pointer;
		padding: 0.75em;
		color: inherit;
		border-radius: 50%;
	}

	.close.campaign-close {
		right: 0.5em;
		/* Fixed, not theme-aware: the campaign banner's own background is
		   always dark regardless of site theme, so the close button needs
		   consistent contrast rather than a token that follows site theme. */
		color: var(--grey-150);
		font-size: 0.9rem;
	}

	.close:hover {
		opacity: 0.8;
		background-color: rgba(var(--black-rgb), 0.1);
	}

	.close.campaign-close:hover {
		color: white;
		background-color: rgba(var(--white-rgb), 0.1);
		opacity: 1;
	}

	.close:focus {
		outline: 2px solid currentColor;
	}

	/* Campaign specific styles */
	.banner.campaign :global(.campaign-link) {
		display: inline-flex;
		align-items: center;
		gap: 0.8em;
		text-decoration: none;
		color: white;
		font-family: var(--font-body);
		font-weight: 500;
		font-size: 1rem;
		flex-wrap: wrap;
		justify-content: center;
	}

	:global(.campaign-link:hover) .campaign-cta {
		background: var(--brand);
		color: black;
	}

	.campaign-text {
		line-height: 1.4;
	}

	.campaign-text :global(strong) {
		color: var(--brand);
	}

	.campaign-cta {
		display: inline-block;
		padding: 0.25em 0.8em;
		border: 1.5px solid var(--brand);
		border-radius: 4px;
		color: var(--brand);
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: 0.9em;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		white-space: nowrap;
		transition:
			background 0.2s,
			color 0.2s;
	}

	/* Accessibility hidden text */
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
</style>
