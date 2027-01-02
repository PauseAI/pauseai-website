<script lang="ts">
	import Link from '$lib/components/Link.svelte'

	interface Props {
		/** Each `[link]…[/link]` in it links to the next of `hrefs`. */
		text: string
		hrefs: string[]
	}

	let { text, hrefs }: Props = $props()

	// Odd entries are the link texts: split() keeps what the group matched.
	let parts = $derived(text.split(/\[link\](.*?)\[\/link\]/))
</script>

{#each parts as part, i (i)}{#if i % 2}<Link href={hrefs[(i - 1) / 2]}>
			{part}
		</Link>{:else}{part}{/if}{/each}
