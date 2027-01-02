<script lang="ts">
	import type { VerifyMessages } from './messages'
	import TextWithLinks from './TextWithLinks.svelte'

	interface Props {
		reason: 'missing' | 'notFound'
		messages: VerifyMessages
	}

	let { reason, messages }: Props = $props()
</script>

{#if reason === 'missing'}
	<h1>{messages.missingHeading}</h1>
	<p>{messages.missingText}</p>
{:else}
	<h1>{messages.invalidHeading}</h1>
	<p>{messages.invalidText}</p>
{/if}
<p><TextWithLinks text={messages.tryAgain} hrefs={['mailto:info@pauseai.info']} /></p>
