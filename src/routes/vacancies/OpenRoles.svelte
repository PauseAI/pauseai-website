<script lang="ts">
	import Link from '$lib/components/Link.svelte'
	import { WORKABLE_PAGE_URL } from '$lib/workable'
	import type { OpenRolesState } from './openRoles'

	let { roles }: { roles: OpenRolesState } = $props()

	const listed = $derived(typeof roles === 'string' ? [] : roles)
</script>

<section data-pagefind-ignore>
	<h2>Open roles</h2>

	<p aria-live="polite">
		{#if roles === 'loading'}
			Loading open roles…
		{:else if roles === 'failed'}
			We couldn't load our open roles just now. You can
			<Link href={WORKABLE_PAGE_URL}>see them on Workable</Link>.
		{:else if listed.length === 0}
			We have no open roles at the moment.
		{:else}
			Read more about each role and apply on Workable, our hiring site.
		{/if}
	</p>
	<noscript>
		<p>
			This list needs JavaScript. You can also
			<Link href={WORKABLE_PAGE_URL}>see our open roles on Workable</Link>.
		</p>
	</noscript>

	{#if listed.length > 0}
		<!-- Safari drops the list role from a list without markers unless it is set -->
		<ul role="list">
			{#each listed as role (role.url)}
				<li>
					<Link href={role.url}>{role.title}</Link>
					{#if role.location || role.department}
						<span class="meta">
							{[role.location, role.department].filter(Boolean).join(' · ')}
						</span>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	h2 {
		margin-bottom: 1rem;
	}

	ul {
		list-style: none;
		margin: 1rem 0 0;
		padding: 0;
	}

	li {
		padding: 0.75rem 0;
		border-bottom: 1px solid color-mix(in srgb, var(--text-subtle) 20%, transparent);
		overflow-wrap: anywhere;
	}

	li :global(a) {
		font-weight: bold;
	}

	.meta {
		display: block;
		color: var(--text-subtle);
		font-size: 0.9em;
	}
</style>
