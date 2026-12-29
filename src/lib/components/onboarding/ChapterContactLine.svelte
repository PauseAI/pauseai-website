<!--
	The line under a chapter's box where its country's rules ask for the chapter's own
	contact details (chapterContactFor in chapterShare.ts: PauseAI Canada, CASL): its
	contact page and privacy policy, linked. Stored as text with the box's wording.
-->
<script lang="ts">
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import type { ChapterContact } from './chapterShare'

	let { line }: { line: ChapterContact } = $props()
</script>

<p class="helper chapter-contact">
	{line.before}<LinkWithoutIcon href={line.contactUrl} target="_blank">
		{line.contact}
	</LinkWithoutIcon>{line.between}<LinkWithoutIcon href={line.privacyUrl} target="_blank">
		{line.privacy}
	</LinkWithoutIcon>{line.after}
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
