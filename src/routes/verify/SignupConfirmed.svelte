<script lang="ts">
	let heading: HTMLHeadingElement

	// Replaces the processing screen, so move focus here or it is lost.
	$effect(() => heading.focus())
</script>

<h1 tabindex="-1" bind:this={heading}>You're all set</h1>
<p>Your email is confirmed. The email you just opened has your next steps.</p>

<style>
	h1:focus {
		outline: none;
	}
</style>
