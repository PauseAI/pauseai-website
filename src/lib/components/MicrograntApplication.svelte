<script lang="ts">
	import MicrograntForm from '$lib/components/MicrograntForm.svelte'
	import { micrograntsInCrm } from '$lib/microgrants'
</script>

{#if micrograntsInCrm}
	<MicrograntForm />
{:else}
	<!-- svelte-ignore a11y_missing_attribute -->
	<iframe
		class="airtable-embed"
		src="https://airtable.com/embed/appWPTGqZmUcs3NWu/pagZEn4i6lgq9wnwh/form?layout=responsive"
		frameborder="0"
		width="100%"
		height="533"
		style="background: transparent; border: 1px solid var(--grey-100);"
	></iframe>
{/if}
