<script lang="ts">
	import { YEAR_IN_REVIEW_PATH } from '$lib/standalonePages'
	import type { WORLD } from './map'
	import { pins } from './map'
	import type { Group } from './types'

	interface Props {
		area: typeof WORLD
		groups: { group: Group; storyId: string }[]
		/** The world map leaves naming Europe's groups to the map of Europe. */
		showsEurope?: boolean
	}

	let { area, groups, showsEurope = false }: Props = $props()

	const left = (x: number) => `${((x - area.x) / area.width) * 100}%`
	const top = (y: number) => `${((y - area.y) / area.height) * 100}%`
</script>

<div class="map" style:aspect-ratio={`${area.width} / ${area.height}`}>
	<img src={`${YEAR_IN_REVIEW_PATH}/img/${area.file}`} alt="" />
	{#each groups as { group, storyId } (group.name)}
		{@const pin = pins[group.name]}
		{#if Boolean(pin.europe) === showsEurope}
			<!-- Not a tab stop: the list under the map opens the same stories -->
			<button
				type="button"
				tabindex="-1"
				class="pin"
				class:is-new={group.isNew}
				class:label-left={pin.labelLeft}
				popovertarget={storyId}
				style:left={left(pin.x)}
				style:top={top(pin.y)}
			>
				<span class="pin-name">{pin.label ?? group.name}</span>
			</button>
		{:else if pin.europe}
			<span
				class="pin pin-small"
				class:is-new={group.isNew}
				style:left={left(pin.x)}
				style:top={top(pin.y)}
			></span>
		{/if}
	{/each}
</div>
