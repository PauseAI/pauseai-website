<!--
	The chapter's consent (chapterShare.ts). A 'box' question is one unticked
	checkbox naming the chapter; unticked is a No. A 'none' question (no named
	chapter) shows nothing. Either way it posts `chapter_share` and the text shown
	as `chapter_share_wording`, unless the host posts them itself. A 'choice'
	question (version 2's yes/no, kept for its tests and any host still using it)
	has no default, and the host keeps its submit disabled until it is answered.
	Rules: docs/join-form-flow.md, "Email consents" and "Chapter sharing".
-->
<script lang="ts">
	import ChapterContactLine from './ChapterContactLine.svelte'
	import { chapterShareWording, shownAnswer, type ChapterQuestion } from './chapterShare'
	import type { ChapterAnswer } from './options'

	let {
		question,
		answer = $bindable(),
		launchNotice = $bindable(false),
		postAnswer = true,
		label = '',
		level = 3
	}: {
		question: ChapterQuestion
		answer: ChapterAnswer | null
		// The launch notice box, shown in the chapter box's place for a country with
		// no chapter yet (a 'none' question with a label).
		launchNotice?: boolean
		postAnswer?: boolean
		// Section heading above the box, where the form has section headings; it is
		// one level above the question's.
		label?: string
		// The question heading's level, to fit the host page's outline.
		level?: 2 | 3 | 4
	} = $props()

	const id = $props.id()
	const options = $derived([
		{ value: 'yes' as const, text: question.yes },
		{ value: 'no' as const, text: question.no }
	])
	let buttons: HTMLButtonElement[] = $state([])
	const posted = $derived(shownAnswer(question, answer))

	// Radio-group keyboard pattern: one tab stop, arrow keys move and select.
	function onKeydown(event: KeyboardEvent, index: number) {
		const steps: Record<string, number> = {
			ArrowRight: 1,
			ArrowDown: 1,
			ArrowLeft: -1,
			ArrowUp: -1
		}
		const step = steps[event.key]
		if (!step) return
		event.preventDefault()
		const next = (index + step + options.length) % options.length
		answer = options[next].value
		buttons[next]?.focus()
	}
</script>

{#if question.kind === 'box'}
	<!-- Keyed on the label so another chapter (another country) reveals itself too. -->
	{#key question.yes}
		<div class="reveal">
			{#if label}
				<svelte:element this={`h${level - 1}`} class="section-label">{label}</svelte:element>
			{/if}
			<button
				type="button"
				class="chapter-option chapter-box"
				class:selected={answer === 'yes'}
				role="checkbox"
				aria-checked={answer === 'yes'}
				aria-labelledby="{id}-label"
				aria-describedby={question.body ? `${id}-body` : undefined}
				onclick={() => (answer = answer === 'yes' ? 'no' : 'yes')}
			>
				<span class="checkbox-box" aria-hidden="true">{answer === 'yes' ? '✓' : ''}</span>
				<span class="box-text">
					<span class="box-label" id="{id}-label">{question.yes}</span>
					{#if question.body}
						<span class="box-body" id="{id}-body">{question.body}</span>
					{/if}
				</span>
			</button>
			{#if question.chapterContact}
				<ChapterContactLine line={question.chapterContact} />
			{/if}
		</div>
	{/key}
{:else if question.kind === 'none' && question.yes}
	{#key question.yes}
		<div class="reveal">
			<button
				type="button"
				class="chapter-option chapter-box"
				class:selected={launchNotice}
				role="checkbox"
				aria-checked={launchNotice}
				aria-labelledby="{id}-label"
				aria-describedby="{id}-body"
				onclick={() => (launchNotice = !launchNotice)}
			>
				<span class="checkbox-box" aria-hidden="true">{launchNotice ? '✓' : ''}</span>
				<span class="box-text">
					<span class="box-label" id="{id}-label">{question.yes}</span>
					<span class="box-body" id="{id}-body">{question.body}</span>
				</span>
			</button>
		</div>
	{/key}
	{#if launchNotice && postAnswer}
		<input type="hidden" name="chapter_launch_notice" value="on" />
	{/if}
{:else if question.kind === 'choice'}
	<!-- Keyed on the heading so a new variant (another country) reveals itself too.
	     Focus is never moved here: the question sits in the reading order where it
	     appears, after the fields the person has just filled in. -->
	{#key question.heading}
		<div class="reveal">
			{#if label}
				<svelte:element this={`h${level - 1}`} class="section-label">{label}</svelte:element>
			{/if}
			<div
				class="chapter-question"
				role="radiogroup"
				aria-required="true"
				aria-labelledby="{id}-heading"
				aria-describedby="{id}-body"
			>
				<svelte:element this={`h${level}`} id="{id}-heading" class="chapter-heading">
					{question.heading}
				</svelte:element>
				<p id="{id}-body">{question.body}</p>
				<div class="chapter-options">
					{#each options as option, index (option.value)}
						<button
							type="button"
							class="chapter-option"
							class:selected={answer === option.value}
							role="radio"
							aria-checked={answer === option.value}
							tabindex={answer === option.value || (!answer && index === 0) ? 0 : -1}
							bind:this={buttons[index]}
							onclick={() => (answer = option.value)}
							onkeydown={(event) => onKeydown(event, index)}
						>
							<span class="radio-box" aria-hidden="true"><span class="radio-dot"></span></span>
							<span>{option.text}</span>
						</button>
					{/each}
				</div>
			</div>
		</div>
	{/key}
{/if}
{#if posted && postAnswer}
	<input type="hidden" name="chapter_share" value={posted} />
	<input type="hidden" name="chapter_share_wording" value={chapterShareWording(question, posted)} />
{/if}

<style>
	.reveal {
		animation: reveal 0.25s ease-out;
	}

	@keyframes reveal {
		from {
			opacity: 0;
			transform: translateY(-0.4rem);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.reveal {
			animation: none;
		}
	}

	/* As OnboardingFlow's section labels. */
	.section-label {
		font-family: var(--font-body);
		font-weight: bold;
		font-size: 0.9rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		opacity: 0.7;
		margin: 0.75rem 0 0.5rem 0;
	}

	.chapter-question {
		border: 1px solid var(--brand-subtle);
		border-radius: 16px;
		padding: 1rem;
		background-color: var(--bg);
	}

	.chapter-heading {
		margin: 0 0 0.4rem;
		font-size: 1.05rem;
		line-height: 1.35;
	}

	p {
		margin: 0 0 0.75rem;
		font-size: 0.9rem;
		opacity: 0.85;
	}

	.chapter-options {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
	}

	@media (max-width: 600px) {
		.chapter-options {
			grid-template-columns: 1fr;
		}
	}

	.chapter-option {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.8rem 1rem;
		background-color: var(--bg);
		border: 2px solid var(--brand-subtle);
		border-radius: 16px;
		cursor: pointer;
		text-align: left;
		font-family: var(--font-body);
		font-weight: 700;
		font-size: 0.95rem;
		color: var(--text);
		transition: border-color 0.15s;
	}

	.chapter-option:hover {
		border-color: var(--brand);
	}

	.chapter-option.selected {
		border-color: var(--brand);
		outline: 2px solid var(--brand);
	}

	.chapter-box {
		width: 100%;
		align-items: flex-start;
		margin: 0.5rem 0 0.75rem;
	}

	.box-text {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}

	.box-body {
		font-weight: normal;
		font-size: 0.85rem;
		opacity: 0.8;
	}

	.checkbox-box {
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		width: 1.3rem;
		height: 1.3rem;
		border: 2px solid var(--brand-subtle);
		border-radius: 4px;
		background-color: var(--bg);
		color: var(--bg);
		font-size: 0.85rem;
		line-height: 1;
	}

	.selected .checkbox-box {
		border-color: var(--brand);
		background-color: var(--brand);
	}

	.radio-box {
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		justify-content: center;
		width: 1.3rem;
		height: 1.3rem;
		border: 2px solid var(--brand-subtle);
		border-radius: 50%;
		background-color: var(--bg);
	}

	.radio-dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
	}

	.selected .radio-box {
		border-color: var(--brand);
		background-color: var(--brand);
	}

	.selected .radio-dot {
		background-color: var(--bg);
	}
</style>
