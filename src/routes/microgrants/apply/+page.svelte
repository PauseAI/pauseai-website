<script lang="ts">
	import Link from '$lib/components/Link.svelte'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import type { ActionData } from './$types'

	// Reached only when the form on /microgrants posts before its JavaScript has run, or by
	// opening this URL directly. The form itself lives on /microgrants.
	let { form }: { form: ActionData } = $props()

	const title = 'Apply for a PauseAI MicroGrant'
</script>

<PostMeta {title} description="Apply for a PauseAI MicroGrant." />

<h1>{title}</h1>

{#if form?.success}
	<p>
		Thank you. We have your application{#if form.reference}, reference <span class="reference">
				{form.reference}
			</span>{/if}. We will email you our decision.
	</p>
{:else}
	{#if form?.message}
		<p role="alert">{form.message}</p>
	{/if}
	<p><Link href="/microgrants#apply">Go to the MicroGrants page to apply.</Link></p>
{/if}

<style>
	/* A reference stays on one line: a narrow screen would break it at a dash. */
	.reference {
		white-space: nowrap;
	}
</style>
