<script lang="ts">
	import { onMount } from 'svelte'
	import type { NationalGroup } from '$lib/types'
	import NationalGroupItem from '$lib/components/NationalGroupItem.svelte'
	import { fetchNationalGroups } from '$lib/nationalGroups'

	interface Props {
		nationalGroups?: NationalGroup[]
	}

	let { nationalGroups = $bindable([]) }: Props = $props()

	onMount(async () => {
		if (nationalGroups.length === 0) {
			nationalGroups = (await fetchNationalGroups()) ?? []
		}
	})
</script>

<section data-pagefind-ignore>
	{#if nationalGroups.length === 0}
		<p>Loading national groups...</p>
	{:else}
		<ul class="national-groups">
			{#each nationalGroups as nationalGroup}
				<NationalGroupItem {nationalGroup} />
			{/each}
		</ul>
	{/if}
</section>

<style>
	.national-groups {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 0.5rem;
		list-style-type: none;
		padding: 0;
	}
</style>
