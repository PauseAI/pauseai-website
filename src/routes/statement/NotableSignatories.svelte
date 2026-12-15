<script lang="ts">
	import { notableSignatories, type NotableSignatory } from './notable'

	let { signatories = notableSignatories }: { signatories?: NotableSignatory[] } = $props()
	const headingId = $props.id()
</script>

{#if signatories.length > 0}
	<section class="notable" aria-labelledby={headingId}>
		<h3 id={headingId}>
			{signatories.length} notable {signatories.length === 1 ? 'signatory' : 'signatories'}
		</h3>
		<ul>
			{#each signatories as { name, country, distinction, affiliation }}
				<li>
					<p class="name">{name}</p>
					<p class="details">
						{[distinction, affiliation, country].filter(Boolean).join(' · ')}
					</p>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<style>
	h3 {
		margin: 0 0 0.75rem;
		font-size: 1.3rem;
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.75rem;
	}

	p {
		margin: 0;
	}

	.name {
		font-weight: bold;
		color: var(--text);
		line-height: 1.3;
	}

	.details {
		font-size: 0.85rem;
		line-height: 1.4;
		color: var(--text-subtle);
	}
</style>
