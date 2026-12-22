<script lang="ts">
	import type { MonthlyDonationResponse } from '$api/donate/monthly/+server.js'
	import Turnstile from '$lib/components/Turnstile.svelte'
	import {
		AMOUNT_MESSAGE,
		DEFAULT_MONTHLY_CENTS,
		formatEuros,
		isValidMonthlyCents,
		MONTHLY_PRESETS_CENTS,
		parseEuros
	} from '$lib/monthlyDonation'
	import { getLocale } from '$lib/paraglide/runtime'
	import { TURNSTILE_FIELD, turnstileSiteKey } from '$lib/turnstile'
	import { onDestroy, untrack } from 'svelte'

	interface Props {
		source: string
		/** The amount to start from, or null for the default. */
		initialCents: number | null
		/** Told each usable amount, so the parent can bring it back after a switch to one-off. */
		onamount?: (cents: number) => void
		/** While the payment page is opening. */
		submitting?: boolean
	}
	let { source, initialCents, onamount, submitting = $bindable(false) }: Props = $props()
	const startCents = untrack(() => initialCents) ?? DEFAULT_MONTHLY_CENTS
	const startsOnPreset = MONTHLY_PRESETS_CENTS.some((amount) => amount === startCents)

	const GENERIC_ERROR =
		"Sorry, we couldn't reach the payment page. You have not been charged. Please check your connection and try again."

	// Longer than the server takes to give up on the anti-spam check (5s) and then Stripe (10s).
	const REQUEST_TIMEOUT_MS = 20_000
	const REDIRECT_TIMEOUT_MS = 15_000

	/** The chosen button, or null while the donor types their own amount. */
	let preset = $state<number | null>(startsOnPreset ? startCents : null)
	let other = $state(startsOnPreset ? '' : formatEuros(startCents).replace(/[€,]/g, ''))
	let amountError = $state('')
	let errorMessage = $state('')
	let otherInput = $state<HTMLInputElement>()

	let turnstileToken = $state('')
	let turnstileFailed = $state(false)
	// Tokens are single-use: bumped after each attempt to remount the widget.
	let turnstileNonce = $state(0)
	const waitingForTurnstile = $derived(!submitting && !!turnstileSiteKey && turnstileToken === '')

	const cents = $derived(preset ?? parseEuros(other))
	const validCents = $derived(cents !== null && isValidMonthlyCents(cents) ? cents : null)

	$effect(() => {
		if (validCents !== null) onamount?.(validCents)
	})

	// A donor who leaves the page mustn't be sent to a monthly checkout after all.
	let left = false
	let request: AbortController | undefined
	let unlockTimer: ReturnType<typeof setTimeout> | undefined
	onDestroy(() => {
		left = true
		request?.abort()
		clearTimeout(unlockTimer)
	})

	function reset() {
		clearTimeout(unlockTimer)
		submitting = false
		turnstileToken = ''
		turnstileFailed = false
		turnstileNonce += 1
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault()
		if (submitting || waitingForTurnstile) return
		errorMessage = ''
		if (validCents === null) {
			amountError = AMOUNT_MESSAGE
			otherInput?.focus()
			return
		}
		submitting = true
		const body = new FormData()
		body.set('amount', String(validCents))
		body.set('source', source)
		body.set('locale', getLocale())
		body.set(TURNSTILE_FIELD, turnstileToken)
		const controller = new AbortController()
		request = controller
		const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
		try {
			const response = await fetch('/api/donate/monthly', {
				method: 'POST',
				body,
				signal: controller.signal
			})
			const answer = (await response.json()) as MonthlyDonationResponse
			if (left) return
			if ('url' in answer) {
				// Still submitting, so the button can't be pressed again while Stripe loads.
				window.location.assign(answer.url)
				// Still here after a while: the donor stopped the page loading, or it failed.
				unlockTimer = setTimeout(reset, REDIRECT_TIMEOUT_MS)
				return
			}
			errorMessage = answer.error || GENERIC_ERROR
		} catch {
			if (left) return
			errorMessage = GENERIC_ERROR
		} finally {
			clearTimeout(timeout)
		}
		reset()
	}

	// Going back from Stripe can restore this page as it was left, mid-submission.
	function onpageshow(event: PageTransitionEvent) {
		if (event.persisted) reset()
	}
</script>

<svelte:window {onpageshow} />

<form class="monthly" onsubmit={submit} novalidate>
	<!-- Fixed while submitting, so the amount on screen is the one Stripe is sent -->
	<fieldset disabled={submitting}>
		<legend class="visually-hidden">Monthly amount</legend>
		<div class="presets">
			{#each MONTHLY_PRESETS_CENTS as amount (amount)}
				<label class="preset">
					<input
						type="radio"
						name="preset"
						value={amount}
						bind:group={preset}
						onchange={() => {
							other = ''
							amountError = ''
						}}
					/>
					<span>{formatEuros(amount)}</span>
				</label>
			{/each}
		</div>
		<label class="other" class:chosen={preset === null}>
			<span>Other amount</span>
			<span class="euro" aria-hidden="true">€</span>
			<input
				type="text"
				inputmode="decimal"
				autocomplete="off"
				maxlength="12"
				aria-invalid={!!amountError}
				aria-describedby={amountError ? 'monthly-amount-error' : undefined}
				bind:this={otherInput}
				bind:value={other}
				oninput={() => {
					preset = null
					amountError = ''
				}}
			/>
		</label>
		{#if amountError}
			<p class="error" id="monthly-amount-error">{amountError}</p>
		{/if}
	</fieldset>

	{#key turnstileNonce}
		<Turnstile bind:token={turnstileToken} bind:failed={turnstileFailed} />
	{/key}

	<button type="submit" disabled={submitting || waitingForTurnstile}>
		{#if submitting}
			Opening payment page…
		{:else if validCents !== null}
			Give {formatEuros(validCents)} a month
		{:else}
			Give monthly
		{/if}
	</button>
	{#if turnstileFailed}
		<p class="note">
			If it still doesn't load, an ad blocker may be stopping it. You can also give by PayPal or
			bank transfer, below.
		</p>
	{:else if waitingForTurnstile}
		<p class="note">Waiting for the anti-spam check above.</p>
	{/if}

	<!-- Always in the page, as a live region only announces changes to one it already knows. -->
	<div role="alert">
		{#if errorMessage}
			<p class="error">{errorMessage}</p>
		{/if}
	</div>
</form>

<style>
	.monthly {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		width: 100%;
		max-width: 24rem;
		margin-bottom: 1rem;
	}

	fieldset {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.presets {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		gap: 0.75rem;
	}

	/* Both labels undo the column layout and margin that styles.css gives form labels */
	.preset {
		margin-bottom: 0;
		position: relative;
		cursor: pointer;
	}

	/* Covers the label, so it stays reachable by keyboard and screen reader */
	.preset input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	.preset span,
	.other,
	button {
		border: 2px solid var(--brand);
		border-radius: 10px;
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: 1.15rem;
	}

	.preset span {
		display: flex;
		justify-content: center;
		padding: 0.75rem 0.5rem;
		color: var(--text);
	}

	.preset input:checked + span {
		background-color: var(--brand);
		color: var(--black);
	}

	.other {
		display: flex;
		flex-direction: row;
		margin-bottom: 0;
		align-items: center;
		gap: 0.5rem;
		padding: 0 0.75rem;
		color: var(--text);
	}

	.other.chosen {
		background-color: var(--bg-subtle);
	}

	.euro {
		margin-left: auto;
	}

	.other input {
		width: 6rem;
		min-width: 0;
		padding: 0.75rem 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
	}

	.other input:focus {
		outline: none;
	}

	.preset input:focus-visible + span,
	.other:focus-within,
	button:focus-visible {
		outline: 3px solid var(--text);
		outline-offset: 2px;
	}

	button {
		padding: 0.75rem 0.5rem;
		background-color: var(--brand);
		color: var(--black);
		cursor: pointer;
	}

	button:hover:not(:disabled) {
		background-color: var(--bg);
		color: var(--text);
	}

	button:disabled {
		opacity: 0.6;
		cursor: default;
	}

	.error,
	.note {
		margin: 0;
		font-size: 0.95rem;
	}

	.error {
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--error-border);
		border-radius: 10px;
		background-color: var(--error-bg);
		color: var(--error-text);
	}
</style>
