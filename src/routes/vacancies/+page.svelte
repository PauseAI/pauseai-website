<script lang="ts">
	import { onMount } from 'svelte'
	import Post from '../[slug]/Post.svelte'
	import type { PageData } from './$types'
	import OpenRoles from './OpenRoles.svelte'
	import { fetchOpenRoles, type OpenRolesState } from './openRoles'

	let { data }: { data: PageData } = $props()

	// Read in the browser: the page is prerendered, so a list built into it would go stale between deploys
	let roles = $state<OpenRolesState>('loading')

	onMount(async () => {
		roles = await fetchOpenRoles()
	})
</script>

<Post {data}>
	{#snippet intro()}
		<OpenRoles {roles} />
	{/snippet}
</Post>
