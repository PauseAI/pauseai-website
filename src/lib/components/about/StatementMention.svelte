<script lang="ts">
	import Link from '$lib/components/Link.svelte'
	import { hundredBelow } from '$lib/signatureCount'
	import { notableSignatories } from '../../../routes/statement/notable'

	/** `signatureCount` is undefined when the count couldn't be read. */
	let { signatureCount }: { signatureCount?: number } = $props()

	const moreThan = $derived(hundredBelow(signatureCount))
	const notable = new Intl.ListFormat('en-GB').format(
		notableSignatories.map(({ name, distinction }) => `${name} (${distinction})`)
	)
</script>

<p>
	{moreThan ? `More than ${moreThan.toLocaleString('en-US')} people` : 'People around the world'}
	have signed the <Link href="/statement">PauseAI Statement</Link>, which calls for an international
	treaty to pause the training of the most powerful general AI systems. Notable signatories include
	{notable}.
</p>
