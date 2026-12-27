<script lang="ts">
	import UniversalNavlink from '../universal/UniversalNavlink.svelte'

	interface Props {
		href: string | undefined
		c2a: boolean
		button?: boolean
		ariaLabel: string | undefined
		inverted: boolean
		first: boolean
		narrow: boolean
		active: boolean
		external: boolean
		children?: import('svelte').Snippet
	}

	let {
		href,
		c2a,
		button = false,
		ariaLabel,
		inverted,
		first,
		narrow,
		active,
		external,
		children
	}: Props = $props()
</script>

<UniversalNavlink {href} {c2a} {button} {ariaLabel} {inverted} {first} {narrow} {active} {external}>
	{@render children?.()}
</UniversalNavlink>
