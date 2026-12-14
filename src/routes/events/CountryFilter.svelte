<script lang="ts">
	import CountrySelect from '$lib/components/CountrySelect.svelte'
	import Link from '$lib/components/Link.svelte'
	import {
		ALL,
		EVERYWHERE,
		countryName,
		countryOptions,
		countryQuery,
		initialCountry,
		type CountryOption
	} from '$lib/eventCountries'
	import { replaceState } from '$app/navigation'
	import { page } from '$app/state'

	interface Props {
		/** Each listed event's countries; the dropdown offers the countries that occur */
		eventCountries: string[][] | null
		/** The chosen option: ALL, ONLINE or a country code */
		selected: string
		/** "upcoming" or "past", for the message when the visitor's country has none */
		kind: 'upcoming' | 'past'
		/** The visitor's country, once /api/geo has answered (undefined: unknown or not yet) */
		visitor: string | undefined
		/** Whether /api/geo has answered (or failed) */
		visitorKnown: boolean
		/** Set once the first option has been chosen, so the list can wait for it */
		ready?: boolean
	}

	let {
		eventCountries,
		selected = $bindable(),
		kind,
		visitor,
		visitorKnown,
		ready = $bindable(false)
	}: Props = $props()

	let extraOption: CountryOption | undefined = $state()
	let options: CountryOption[] = $derived([
		...(eventCountries ? countryOptions(eventCountries) : []),
		...(extraOption ? [extraOption] : [])
	])
	let openToAll = $derived(
		eventCountries?.some((countries) => countries.includes(EVERYWHERE)) ?? false
	)
	let missingOpenToAll = $state(false)
	let missing: string | undefined = $state()
	let chosen = false

	// Pick the first option once the events and the visitor's country are known; never override the visitor's choice
	$effect(() => {
		if (chosen || !eventCountries || !visitorKnown) return
		chosen = true
		const initial = initialCountry(options, { query: countryQuery(), visitor, openToAll })
		extraOption = initial.extraOption
		missingOpenToAll = Boolean(initial.extraOption)
		selected = initial.selected
		// Only for a real country, and only when there is something else to show
		const known = initial.missing && countryName(initial.missing) !== initial.missing
		missing = known && options.length > 1 ? initial.missing : undefined
		ready = true
	})

	function choose(value: string) {
		missing = undefined
		const url = new URL(page.url)
		if (value === ALL) url.searchParams.delete('country')
		else url.searchParams.set('country', value)
		try {
			replaceState(url, {})
		} catch {
			// Before the router is ready the URL just stays as it is
		}
	}
</script>

{#if options.length > 1}
	<CountrySelect {options} bind:value={selected} onchange={choose} />
{/if}

{#if missing}
	<p class="missing">
		No {kind} events in {countryName(missing)} yet.
		{missingOpenToAll ? 'Here are the online events open to all.' : 'Here are all of them.'}
		Want to change that? <Link href="/national-groups">Start a group</Link>.
	</p>
{/if}

<style>
	.missing {
		font-weight: bold;
	}
</style>
