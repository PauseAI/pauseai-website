<script lang="ts">
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'

	let { source }: { source: string } = $props()

	const options = [
		{ euros: 22, label: 'Give €22 a month' },
		{ euros: 45, label: 'I pay for both ChatGPT and Claude: give €45 a month' },
		{ euros: 105, label: 'I pay for Claude Max or ChatGPT Pro: give €105 a month' },
		{ euros: 215, label: "I'm on the top Claude or ChatGPT plan: give €215 a month" }
	]
</script>

<ul>
	{#each options as { euros, label } (euros)}
		<li>
			<LinkWithoutIcon href="/donate?source={source}&monthly={euros}" class="match-button">
				{label}
			</LinkWithoutIcon>
		</li>
	{/each}
</ul>

<style>
	ul {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		max-width: 32rem;
		margin: 2rem 0 0;
		padding: 0;
	}

	/* Same look as the primary buttons on /links: black on the brand orange */
	ul :global(.match-button) {
		display: block;
		padding: 0.85rem 1rem;
		border: 2px solid var(--brand);
		border-radius: 10px;
		background-color: var(--brand);
		color: var(--black);
		text-align: center;
		text-decoration: none;
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: 1.15rem;
		line-height: 1.3;
		text-wrap: balance;
	}

	ul :global(.match-button:hover),
	ul :global(.match-button:focus-visible) {
		background-color: var(--bg);
		color: var(--text);
	}
</style>
