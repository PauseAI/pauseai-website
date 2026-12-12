<script lang="ts">
	import type { Component, ComponentType } from 'svelte'
	import type { NationalGroup, NationalGroupLink } from '$lib/types'
	import { typedEntries } from '$lib/utils'
	import { DEFAULT_CHAPTER_IMAGE, useDefaultChapterImage } from '$lib/chapterImage'
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import { CHAT_LINK_FIELDS, httpsLink } from '$lib/chapterChatLinks'

	// Custom icons
	import TikTok from '$lib/components/icons/tiktok.svelte'
	import Instagram from '$lib/components/icons/instagram.svelte'
	import Facebook from '$lib/components/icons/facebook.svelte'
	import Youtube from '$lib/components/icons/youtube.svelte'
	import Discord from '$lib/components/icons/discord.svelte'
	import Linkedin from '$lib/components/icons/linkedin.svelte'
	import X from '$lib/components/icons/x.svelte'
	import Bluesky from '$lib/components/icons/bluesky.svelte'
	import Substack from '$lib/components/icons/substack.svelte'
	import Whatsapp from '$lib/components/icons/whatsapp.svelte'
	import KakaoTalk from '$lib/components/icons/kakaotalk.svelte'

	// Lucide icons for missing ones
	import { Globe, Link, Calendar, Mail } from '@lucide/svelte'

	interface Props {
		nationalGroup: NationalGroup
	}

	let { nationalGroup }: Props = $props()

	const imageUrl = $derived(nationalGroup.image ?? DEFAULT_CHAPTER_IMAGE)

	const iconMap: Record<NationalGroupLink, Component | ComponentType> = {
		website: Globe,
		linktreeLink: Link,
		instagramLink: Instagram,
		tiktokLink: TikTok,
		xLink: X,
		blueskyLink: Bluesky,
		discordLink: Discord,
		whatsappLink: Whatsapp,
		facebookLink: Facebook,
		youtubeLink: Youtube,
		linkedinLink: Linkedin,
		lumaLink: Calendar,
		substackLink: Substack,
		kakaotalkKoLink: KakaoTalk,
		kakaotalkEnLink: KakaoTalk
	}

	// Chat groups can share a platform (one per language), so they show their language,
	// and name the platform in their accessible name
	const chatFields: Partial<Record<NationalGroupLink, { platform: string; label: string }>> =
		Object.fromEntries(CHAT_LINK_FIELDS.map(({ field, ...rest }) => [field, rest]))

	const linkEntries = typedEntries(iconMap)

	let isOpen = $state(false)

	function toggleOpen() {
		isOpen = !isOpen
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<li class="national-group" onclick={toggleOpen} class:is-open={isOpen}>
	<div class="header">
		<div class="icon" class:is-open={isOpen}>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				width="28"
				height="28"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="3"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<polyline points="6 9 12 15 18 9" />
			</svg>
		</div>
		<div class="image-name-wrapper">
			<img
				src={imageUrl}
				alt={nationalGroup.name}
				class="national-group-image"
				onerror={useDefaultChapterImage}
			/>
			<h3 class="name">{nationalGroup.name}</h3>
		</div>
	</div>

	{#if isOpen}
		<div class="details-wrapper">
			{#if linkEntries.some(([key]) => nationalGroup[key])}
				<div class="section">
					<div class="list-row">
						{#each linkEntries as [key, Icon]}
							{@const chat = chatFields[key]}
							<!-- Chat links get the same https check the chapter sync gives them -->
							{@const href = chat ? httpsLink(nationalGroup[key]) : nationalGroup[key]}
							{#if href}
								<LinkWithoutIcon
									{href}
									target="_blank"
									rel="noopener noreferrer"
									class="link-item icon-link"
									title={chat && `${chat.platform} ${chat.label} chat group`}
									aria-label={chat && `${chat.platform} ${chat.label} chat group`}
								>
									<Icon />
									{#if chat}
										<span class="chat-label">{chat.label}</span>
									{/if}
								</LinkWithoutIcon>
							{/if}
						{/each}
					</div>
				</div>
			{/if}

			{#if nationalGroup.email}
				<div class="section">
					<LinkWithoutIcon href="mailto:{nationalGroup.email}" class="section-title link">
						<Mail
							size={16}
							style="margin-right: 0.25rem; display: inline-block; vertical-align: middle;"
						/>
						Email
					</LinkWithoutIcon>
				</div>
			{/if}
		</div>
	{/if}
</li>

<style>
	.national-group {
		margin-bottom: 0;
		display: flex;
		flex-direction: column;
		background-color: var(--bg-2);
		border-radius: 8px;
		overflow: hidden;
		cursor: pointer;
		transition: background-color 0.2s;
	}

	.national-group:hover {
		background-color: var(--bg-3);
	}

	.header {
		display: flex;
		align-items: center;
		justify-content: flex-start;
		padding: 0.5rem;
		width: 100%;
		gap: 0.5rem;
	}

	.image-name-wrapper {
		display: flex;
		align-items: center;
		flex-grow: 1;
		gap: 0.5rem;
	}

	.icon {
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--text-1);
		transition: transform 0.2s ease;
		flex-shrink: 0;
		opacity: 0.7;
	}

	.icon.is-open {
		transform: rotate(180deg);
		opacity: 1;
	}

	.details-wrapper {
		padding: 0 0.5rem 0.5rem 0.5rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		cursor: default;
	}

	.national-group-image {
		width: 36px;
		height: 36px;
		object-fit: cover;
		border-radius: 50%;
	}

	.name {
		color: var(--text);
		font-family: var(--font-heading);
		font-size: 1.3rem;
		font-weight: bold;
		margin: 0;
		line-height: 1.1;
	}

	.section {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	:global(a.section-title) {
		color: var(--brand) !important;
		text-decoration: none;
	}

	:global(a.section-title:hover) {
		text-decoration: underline;
	}

	.list-row {
		display: flex;
		flex-direction: row;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: center;
	}

	:global(.link-item) {
		color: var(--brand) !important;
		text-decoration: none;
		display: flex;
		align-items: center;
	}

	:global(.link-item:hover) {
		opacity: 0.8;
	}

	:global(.icon-link) {
		padding: 0.25rem;
		border-radius: 4px;
		transition: background-color 0.2s;
	}

	.chat-label {
		margin-left: 0.25rem;
		font-size: 0.9rem;
	}

	:global(.icon-link:hover) {
		background-color: var(--bg-3);
	}

	/* Icon sizing and coloring */
	:global(.icon-link svg) {
		width: 20px;
		height: 20px;
	}

	/* Custom icons use fill */
	:global(.icon-link svg:not([class*='lucide'])) {
		fill: currentColor;
	}

	/* Lucide icons use stroke, fill is usually none by default */
	:global(.icon-link svg[class*='lucide']) {
		stroke: currentColor;
	}
</style>
