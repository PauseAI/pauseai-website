<script lang="ts">
	import PostMeta from '$lib/components/PostMeta.svelte'
	import { meta } from './meta'
	import FloatingSignButton from './FloatingSignButton.svelte'
	import NotableSignatories from './NotableSignatories.svelte'
	import Signatory from './signatory.svelte'
	import StatementForm from './StatementForm.svelte'
	import type { PageData } from './$types'

	interface Props {
		data: PageData
	}

	let { data }: Props = $props()

	const { signatories, totalCount } = $derived(data)
	const { title, description, date } = meta

	// Variable to control how many signatories are shown
	const shortListN = 5
	let showAll = $state(false)
	let expandAllBios = $state(false)
	// Which groups of signatories the filter checkboxes show
	let showNotable = $state(true)
	let showEveryone = $state(true)

	// The sidebar sticks at the top when it fits the window. When it's taller, it sticks
	// once its bottom reaches the window's bottom, so the whole form can still be reached
	// by scrolling the page (an inner scroll box would clip the country dropdown).
	let windowHeight = $state(0)
	let sidebarHeight = $state(0)
	let sidebar = $state<HTMLElement>()
	const stickyGap = 16
	let sidebarTop = $derived(
		windowHeight ? Math.min(stickyGap, windowHeight - sidebarHeight - stickyGap) : stickyGap
	)
	// Reactive variable to determine the list of signatories to display
	let visibleSignatories = $derived(showAll ? signatories : signatories.slice(0, shortListN))
	// Function to toggle between limited and full list and bios
	function toggleShowAll() {
		showAll = !showAll
		expandAllBios = showAll
	}

	// Milestone goals for signatures
	const milestones = [2000, 2500, 3000, 4000, 5000, 10000, 15000, 20000, 25000, 30000]
	// Find the next milestone goal
	const nextGoal = milestones.find((goal) => totalCount < goal) ?? milestones[milestones.length - 1]
</script>

<svelte:window bind:innerHeight={windowHeight} />

<PostMeta {title} {description} {date} />

<div class="page">
	<h1>{title}</h1>

	<div class="layout">
		<div class="lead">
			<p class="intro">
				This statement summarizes what PauseAI volunteers and supporters are seeking via the PauseAI
				Campaign. Sign the statement to add your voice to our number and build our collective
				strength.
			</p>

			<div class="panel panel-top">
				<p class="label">The statement:</p>
				<blockquote class="statement">
					We call on the governments of the world to sign an international treaty implementing a
					pause on the training of the most powerful general AI systems, until we know how to build
					them safely and keep them under democratic control.
				</blockquote>
			</div>
		</div>

		<aside
			class="sign"
			bind:this={sidebar}
			bind:clientHeight={sidebarHeight}
			style:--sidebar-top="{sidebarTop}px"
		>
			<StatementForm>
				{#snippet counter()}
					<p class="counter">
						<strong>{totalCount.toLocaleString('en-US')} signatures.</strong> Help us reach {nextGoal.toLocaleString(
							'en-US'
						)}.
					</p>
				{/snippet}
			</StatementForm>
		</aside>

		<div class="panel panel-bottom">
			<h2 class="label">Signatories:</h2>
			<fieldset class="filters">
				<legend class="visually-hidden">Show</legend>
				<label>
					<input type="checkbox" bind:checked={showNotable} />
					Notable signatories
				</label>
				<label>
					<input type="checkbox" bind:checked={showEveryone} />
					All signatories
				</label>
			</fieldset>

			{#if showNotable}
				<NotableSignatories />
			{/if}

			{#if !showNotable && !showEveryone}
				<p class="empty">Tick a box to show signatories.</p>
			{/if}

			{#if showEveryone}
				<section
					class="everyone"
					class:after-notable={showNotable}
					aria-labelledby="everyone-heading"
					data-pagefind-ignore
				>
					<div class="signatories-header">
						<h3 id="everyone-heading">
							All signatories ({totalCount.toLocaleString('en-US')})
						</h3>
						<button
							class="expand-all"
							onclick={toggleShowAll}
							aria-label={showAll
								? 'Collapse all signatories and bios'
								: 'Expand all signatories and bios'}
						>
							{showAll ? 'Collapse All' : 'Expand All'}
						</button>
					</div>
					{#if visibleSignatories.length === 0}
						<p>No signatories found</p>
					{/if}
					<ul class="signatories">
						{#each visibleSignatories as { name, country, bio }}
							<Signatory {name} {country} {bio} {expandAllBios} />
						{/each}
					</ul>

					<!-- Button to toggle between limited and full list -->
					<button onclick={toggleShowAll}>
						{showAll ? 'Show Less' : 'Show All Signatories'}
					</button>
				</section>
			{/if}
		</div>
	</div>
	<FloatingSignButton target={sidebar} />
</div>

<style>
	/* Wide screens: the page breaks out of the 40rem column into two columns, with the
	   sign form in a sidebar that stays in view while scrolling the signatories. */
	.page {
		--sidebar-width: 20rem;
		--wide-width: min(100dvw - 2 * var(--page-gutter, 3rem), 72rem);
	}

	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-areas: 'lead' 'sign' 'list';
	}

	.lead {
		grid-area: lead;
	}

	.sign {
		grid-area: sign;
	}

	.panel-bottom {
		grid-area: list;
	}

	@media (min-width: 1100px) {
		.page {
			width: var(--wide-width);
			margin-inline: calc((100% - var(--wide-width)) / 2);
		}

		.layout {
			grid-template-columns: minmax(0, 1fr) var(--sidebar-width);
			grid-template-rows: auto 1fr;
			grid-template-areas: 'lead sign' 'list sign';
			column-gap: 3rem;
		}

		.sign {
			align-self: start;
			position: sticky;
			top: var(--sidebar-top, 1rem);
		}

		.sign :global(.card) {
			margin: 0;
			padding: 1.5rem;
			box-shadow: none;
		}

		/* The sidebar spans both rows and can stretch the first; the statement panel
		   fills it so it meets the signatories with no gap. */
		.lead {
			display: flex;
			flex-direction: column;
		}

		.panel-top {
			flex: 1;
		}

		/* One panel: the statement and the signatories under it. (Doubled classes to
		   outrank the base .panel rule, which comes later.) */
		.panel.panel-top {
			border-bottom: none;
			border-bottom-left-radius: 0;
			border-bottom-right-radius: 0;
			padding-bottom: 0;
		}

		.panel.panel-bottom {
			border-top: none;
			border-top-left-radius: 0;
			border-top-right-radius: 0;
		}
	}

	.intro {
		margin: 0 0 1.5rem;
		font-size: 1.2rem;
		line-height: 1.75;
		color: var(--text);
		font-weight: 200;
		text-align: left;
	}

	.panel {
		padding: 1.5rem;
		border: 1px solid var(--bg-subtle);
		border-radius: 16px;
	}

	.label {
		margin: 0 0 0.75rem;
		padding-bottom: 0.5rem;
		border-bottom: 1px solid var(--bg-subtle);
		font-family: var(--font-heading);
		font-size: 1.4rem;
		font-weight: normal;
		color: var(--text);
	}

	.statement {
		margin: 0 0 2rem;
		padding: 1rem 1.5rem;
		font-weight: 500;
		border-left: 4px solid var(--brand);
		border-radius: 0 24px 24px 0;
		background-color: var(--bg-subtle);
		font-size: 1.3rem;
		line-height: 1.5;
		color: var(--text);
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.5rem;
		margin: 0 0 1.5rem;
		padding: 0;
		border: none;
	}

	.filters label {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		cursor: pointer;
	}

	.empty {
		color: var(--text-subtle);
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.everyone.after-notable {
		margin-top: 2.5rem;
	}

	/* Rendered inside StatementForm's card, right under its heading. */
	.counter {
		margin: -0.75rem 0 1.25rem;
		font-size: 0.95rem;
		color: var(--text);
	}

	/* A bio with one long unbroken word (a URL) would otherwise widen the column for
	   every row, past the panel and under the sidebar. */
	.signatories {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1rem;
		padding: 0;
		overflow-wrap: anywhere;
	}

	/* Matches the onboarding form's secondary button. */
	button {
		margin-top: 1rem;
		padding: 0.5rem 1.5rem;
		background: none;
		color: var(--brand);
		border: 2px solid var(--brand);
		border-radius: 50px;
		font-family: var(--font-body);
		font-size: 1rem;
		font-weight: bold;
		cursor: pointer;
	}

	button:hover {
		background-color: var(--bg);
	}

	.signatories-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 1rem;
	}

	.signatories-header h3 {
		margin: 0;
		font-size: 1.3rem;
	}

	.expand-all {
		margin-top: 0;
		margin-left: 1rem;
	}

	@media (max-width: 1099px) {
		.sign {
			margin: 1.5rem 0;
		}

		.sign :global(.card) {
			margin: 0;
		}
	}
</style>
