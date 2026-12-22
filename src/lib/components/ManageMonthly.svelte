<script lang="ts">
	import Link from '$lib/components/Link.svelte'

	/** The Stripe customer portal's login page, which emails the donor a link to sign in. */
	let { href }: { href: string } = $props()
</script>

<p class="manage">
	<Link {href}>Manage or cancel a monthly card donation</Link>
</p>

<style>
	.manage {
		margin: 0;
		font-size: 0.95rem;
	}
</style>
