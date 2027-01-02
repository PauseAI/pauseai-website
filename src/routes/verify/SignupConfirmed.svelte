<script lang="ts">
	import type { VerifyMessages } from './messages'
	import TextWithLinks from './TextWithLinks.svelte'

	interface Props {
		messages: VerifyMessages
	}

	let { messages }: Props = $props()

	let heading: HTMLHeadingElement

	// Swapped in after load, so focus the heading or screen readers don't announce it.
	$effect(() => heading.focus())
</script>

<h1 tabindex="-1" bind:this={heading}>{messages.confirmedHeading}</h1>
<p><TextWithLinks text={messages.confirmedText} hrefs={['/proposal']} /></p>

<style>
	h1:focus {
		outline: none;
	}
</style>
