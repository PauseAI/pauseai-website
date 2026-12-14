<!--
	The fixed line under the chapter email box (chapterBoxContact in chapterShare.ts):
	how to reach PauseAI about it or stop, with the privacy policy linked. Stored with
	the box's wording as plain text (contactText). Outside the box's button, as a link
	can't sit inside one; the button names it in aria-describedby through `id`.
-->
<script lang="ts">
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import type { BoxContact } from './chapterShare'

	let { contact, id }: { contact: BoxContact | undefined; id: string } = $props()
</script>

{#if contact}
	<p class="box-contact" {id}>
		{contact.before}<LinkWithoutIcon href="/privacy" target="_blank" rel="noopener noreferrer">
			{contact.policy}
		</LinkWithoutIcon>
	</p>
{/if}

<style>
	.box-contact {
		margin: 0.4rem 0 0;
		padding: 0 0.25rem;
		font-size: 0.85rem;
		opacity: 0.8;
	}
</style>
