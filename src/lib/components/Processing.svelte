<script lang="ts">
	interface Props {
		errorMessage?: string | undefined
		heading?: string
		errorHeading?: string
	}

	let {
		errorMessage = undefined,
		heading = 'Processing your request...',
		errorHeading = 'Error'
	}: Props = $props()
</script>

{#if errorMessage}
	<h1>{errorHeading}</h1>
	<p class="error">{errorMessage}</p>
{:else}
	<h1>{heading}</h1>
{/if}
