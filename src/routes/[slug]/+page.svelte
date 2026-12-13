<script lang="ts">
	import Post from './Post.svelte'
	import type { PageData } from './$types'

	let { data }: { data: PageData } = $props()
</script>

<Post {data} />
