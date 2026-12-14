<!--
	The fixed line under the chapter email box (chapterBoxContact in chapterShare.ts):
	how to reach PauseAI about it or stop, with the privacy policy linked. It is stored
	with the box's wording as plain text, so it renders that text, linking its last
	part, the policy's name. Outside the box's button: a link can't sit inside one.
-->
<script lang="ts">
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'

	let { contact }: { contact: string } = $props()

	const SEPARATOR = ' · '
	const cut = $derived(contact.lastIndexOf(SEPARATOR))
</script>

{#if contact}
	<p class="box-contact">
		{#if cut >= 0}
			{contact.slice(0, cut)}{SEPARATOR}<LinkWithoutIcon
				href="https://pauseai.info/privacy"
				target="_blank"
				rel="noopener noreferrer"
			>
				{contact.slice(cut + SEPARATOR.length)}
			</LinkWithoutIcon>
		{:else}
			{contact}
		{/if}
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
