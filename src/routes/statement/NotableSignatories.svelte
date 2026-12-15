<script lang="ts">
	import { notableSignatories, type NotableSignatory } from './notable'

	let { signatories = notableSignatories }: { signatories?: NotableSignatory[] } = $props()
	const headingId = $props.id()
</script>

{#if signatories.length > 0}
	<section class="notable" aria-labelledby={headingId} data-pagefind-ignore>
		<h2 id={headingId}>Notable signatories</h2>
		<ul>
			{#each signatories as { name, country, distinction, affiliation }}
				<li>
					<h3 class="name toc-exclude">{name}</h3>
					<p class="distinction">{distinction}</p>
					{#if affiliation}
						<p class="affiliation">{affiliation}</p>
					{/if}
					<p class="country">{country}</p>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	.notable {
		margin: 2rem 0;
	}

	h2 {
		margin-bottom: 1rem;
	}

	ul {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
		gap: 1rem;
	}

	li {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
		padding: 1rem 1.25rem;
		border-left: 4px solid var(--brand);
		border-radius: 0 16px 16px 0;
		background-color: var(--bg-subtle);
	}

	p,
	h3 {
		margin: 0;
	}

	.name {
		font-weight: normal;
		font-family: var(--font-heading);
		font-size: 1.25rem;
		color: var(--text);
		line-height: 1.2;
	}

	.distinction {
		font-weight: bold;
		color: var(--text);
		font-size: 0.95rem;
	}

	.affiliation {
		font-size: 0.9rem;
		color: var(--text);
		line-height: 1.4;
	}

	.country {
		margin-top: auto;
		font-size: 0.85rem;
		color: var(--text-subtle);
	}
</style>
