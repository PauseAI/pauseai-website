<!--
	A page to share on social media: match what you pay for ChatGPT or Claude with a monthly
	donation. /donate/match?source=x-2026-12-22 tags the donations with that source instead of `match`.
-->
<script lang="ts">
	import { page } from '$app/state'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import { donationSource } from '$lib/donationSource'
	import { onMount } from 'svelte'
	import MatchButtons from './MatchButtons.svelte'
	import { meta } from './meta'

	const DEFAULT_SOURCE = 'match'

	// Read in the browser, as the prerendered page has no query.
	let source = $state(DEFAULT_SOURCE)
	onMount(() => {
		source = donationSource(page.url.searchParams.get('source'), DEFAULT_SOURCE)
	})
</script>

<PostMeta {...meta} />

<h1>{meta.title}</h1>
<p>
	Many of us pay OpenAI or Anthropic around €22 a month for ChatGPT or Claude. In 2027, match it
	with a monthly gift to PauseAI, and put the same amount you give to AI companies towards keeping
	AI safe and under democratic control.
</p>
<MatchButtons {source} />
