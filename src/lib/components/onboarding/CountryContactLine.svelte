<!--
	The contact line shown with the email boxes for a country whose rules ask for the
	sender's contact details and an unsubscribe note (Canada's CASL: contactLineFor in
	chapterShare.ts). The policy links to /privacy, which has PauseAI Global's postal
	address and privacy@pauseai.info. Stored as text with the chapter wording.
-->
<script lang="ts">
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import type { BoxContact } from './chapterShare'

	let { contact }: { contact: BoxContact } = $props()
</script>

<p class="helper country-contact">
	{contact.before}<LinkWithoutIcon href="/privacy" target="_blank">
		{contact.policy}
	</LinkWithoutIcon>
</p>

<style>
	.helper {
		margin: 0 0 0 0.5rem;
		font-size: 0.85rem;
		opacity: 0.75;
	}

	.helper :global(a) {
		color: inherit;
	}
</style>
