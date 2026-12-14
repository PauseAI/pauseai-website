<script lang="ts">
	import Link from '$lib/components/Link.svelte'

	let heading: HTMLHeadingElement

	// Swapped in after load, so focus the heading or screen readers don't announce it.
	$effect(() => heading.focus())
</script>

<h1 tabindex="-1" bind:this={heading}>You're signed up</h1>
<p>
	Your email is confirmed. You can go back to our welcome email, or read <Link href="/proposal">
		what we're calling for
	</Link>.
</p>

<style>
	h1:focus {
		outline: none;
	}
</style>
