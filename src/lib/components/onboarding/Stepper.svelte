<script lang="ts">
	let { labels, current }: { labels: string[]; current: number } = $props()
</script>

<div class="bar">
	<ol class="stepper" class:many={labels.length > 3}>
		{#each labels as label, i (label)}
			<li class:active={i === current} class:done={i < current}>
				<span class="dot">{i < current ? '✓' : i + 1}</span>
				<span class="step-label">{label}</span>
			</li>
		{/each}
	</ol>
</div>

<style>
	.bar {
		--cq: 1vw;
		container-type: inline-size;
		margin-bottom: 1.5rem;
	}

	/* A browser without container queries keeps the narrow layout. The build drops a plain
	   fallback declaration, so the unit is switched here. */
	@supports (width: 1cqi) {
		.bar {
			--cq: 1cqi;
		}
	}

	/* The bar keeps its height when ticking Volunteer adds a fourth step: a second row would push
	   the boxes down under the pointer. In a narrow form the current label sits on its own line
	   under the circles, and everything in the row can shrink. */
	.stepper {
		--space: min(0.5rem, 2 * var(--cq));
		position: relative;
		display: flex;
		justify-content: center;
		gap: var(--space);
		list-style: none;
		padding: 0 0 1.75rem 0;
		margin: 0;
	}

	li {
		display: flex;
		align-items: center;
		gap: min(0.4rem, 2 * var(--cq));
		min-width: 0;
		opacity: 0.7;
	}

	li:not(:first-child)::before {
		content: '';
		width: 1.5rem;
		height: 2px;
		background-color: var(--brand-subtle);
		margin-right: var(--space);
	}

	li.active,
	li.done {
		opacity: 1;
	}

	.dot {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: min(1.6rem, 14 * var(--cq));
		height: min(1.6rem, 14 * var(--cq));
		border-radius: 50%;
		background-color: var(--bg-subtle);
		border: 2px solid var(--brand-subtle);
		font-size: 0.8rem;
		font-weight: bold;
		flex-shrink: 0;
	}

	li.active .dot {
		border-color: var(--brand);
		color: var(--brand);
	}

	li.done .dot {
		background-color: var(--brand);
		border-color: var(--brand);
		color: var(--bg);
	}

	.step-label {
		position: absolute;
		bottom: 0;
		left: 0;
		right: 0;
		font-size: min(0.85rem, 6 * var(--cq));
		text-align: center;
		white-space: nowrap;
	}

	/* Hidden from view only: a screen reader still reads every step's name. */
	li:not(.active) .step-label {
		clip-path: inset(50%);
	}

	/* Wide enough for three labels in every language, but not for four: with four, only the
	   current one shows. */
	@container (min-width: 33rem) {
		.stepper {
			padding-bottom: 0;
		}

		li.active .step-label,
		.stepper:not(.many) .step-label {
			position: static;
			clip-path: none;
		}
	}
</style>
