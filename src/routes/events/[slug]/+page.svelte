<script lang="ts">
	import PastEventNote from '$lib/components/PastEventNote.svelte'
	import Post from '../../[slug]/Post.svelte'
	import type { PageData } from './$types'

	let { data }: { data: PageData } = $props()
</script>

<Post {data}>
	{#snippet intro()}
		{#if data.meta.eventDates && data.isPast}
			<PastEventNote date={data.meta.eventDates} location={data.meta.eventLocation} />
		{/if}
	{/snippet}
</Post>
