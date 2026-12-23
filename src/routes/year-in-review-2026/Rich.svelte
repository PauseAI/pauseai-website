<script lang="ts">
	import { rich } from './rich'

	let { text }: { text: string } = $props()
</script>

<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own text, escaped by rich() -->
{@html rich(text)}
