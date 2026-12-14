<script lang="ts">
	import type { CountryOption } from '$lib/eventCountries'

	interface Props {
		options: CountryOption[]
		value: string
		onchange?: (value: string) => void
	}

	let { options, value = $bindable(), onchange }: Props = $props()
</script>

<label class="country-select">
	<span>Country</span>
	<select bind:value onchange={() => onchange?.(value)}>
		{#each options as option (option.value)}
			<option value={option.value}>{option.label}</option>
		{/each}
	</select>
</label>

<style>
	.country-select {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0.5rem 0 1rem;
	}

	span {
		font-family: var(--font-heading);
		font-size: 1.1rem;
	}

	select {
		font: inherit;
		padding: 0.25rem 0.5rem;
		border-radius: 6px;
	}
</style>
