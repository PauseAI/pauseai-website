<script lang="ts">
	import { browser } from '$app/environment'
	import { enhance } from '$app/forms'
	import Combobox from '$lib/components/Combobox.svelte'
	import Link from '$lib/components/Link.svelte'
	import { COUNTRIES } from '$lib/components/onboarding/options'
	import Turnstile from '$lib/components/Turnstile.svelte'
	import { getItem, setItem } from '$lib/localStorage'
	import {
		DEFAULT_MICROGRANT_CURRENCY,
		MAX_AMOUNT,
		MICROGRANT_CURRENCIES,
		MAX_QUOTE_BYTES,
		MAX_QUOTES,
		MAX_QUOTES_TOTAL_BYTES,
		MICROGRANT_TEXT_FIELDS as LIMITS,
		QUOTE_ACCEPT
	} from '$lib/microgrants'
	import type { MicrograntFieldErrors } from '$lib/server/micrograntForm'
	import { turnstileSiteKey } from '$lib/turnstile'
	import type { SubmitFunction } from '@sveltejs/kit'
	import { onMount, tick } from 'svelte'

	const STORAGE_KEY = 'micrograntApplication'
	const GENERIC_ERROR = 'Something went wrong. Please try again.'

	// Made in the browser, never in the prerendered page, which every visitor shares.
	const newSubmissionId = () => (browser ? crypto.randomUUID() : '')

	const emptyAnswers = () => ({
		submission_id: newSubmissionId(),
		name: '',
		email: '',
		country: '',
		city: '',
		title: '',
		amount: '',
		currency: DEFAULT_MICROGRANT_CURRENCY as string,
		start_date: '',
		end_date: '',
		summary: '',
		budget: '',
		deliverables: '',
		impact: '',
		payment_type: '',
		advance_reason: '',
		volunteered: false,
		volunteer_history: '',
		had_grant: false,
		grant_history: '',
		/** The chosen files' names. The files themselves are never stored in the browser. */
		quote_names: [] as string[],
		/** The CRM already holds this submission id with other details. */
		conflict: false
	})
	type Answers = ReturnType<typeof emptyAnswers>

	// The answers are kept in this browser until the application is sent, the submission id
	// with them, so sending again after a failure is a retry of the same application. Only
	// startNewApplication replaces the id.
	let answers = $state<Answers>(emptyAnswers())
	let restored = false
	onMount(() => {
		try {
			const saved: unknown = JSON.parse(getItem(STORAGE_KEY) ?? 'null')
			if (saved && typeof saved === 'object') answers = { ...answers, ...(saved as Answers) }
		} catch {
			// Start empty.
		}
		if (!answers.submission_id) answers.submission_id = newSubmissionId()
		if (!MICROGRANT_CURRENCIES.some(([code]) => code === answers.currency)) {
			answers.currency = DEFAULT_MICROGRANT_CURRENCY
		}
		if (!Array.isArray(answers.quote_names)) answers.quote_names = []
		restored = true
	})
	$effect(() => {
		const snapshot = JSON.stringify(answers)
		if (restored) setItem(STORAGE_KEY, snapshot)
	})

	let submitting = $state(false)
	let sent = $state<{ reference: string | null; email: string } | undefined>()
	let errorMessage = $state('')
	let fieldErrors = $state<MicrograntFieldErrors>({})
	let agreed = $state(false)
	let fileInput = $state<HTMLInputElement>()
	// A file input cannot be refilled from storage, so a restored draft whose files are named
	// but not chosen again in this page cannot be sent until they are.
	let filesChosenHere = $state(0)
	const filesToChooseAgain = $derived(
		filesChosenHere === 0 && answers.quote_names.length > 0 ? answers.quote_names : []
	)

	let turnstileToken = $state('')
	// Tokens are single-use: bumped after each post to remount the widget.
	let turnstileNonce = $state(0)
	const waitingForTurnstile = $derived(!submitting && !!turnstileSiteKey && turnstileToken === '')
	// Resending under the same id with these answers would be refused again: the applicant
	// either finds the confirmation or starts a new application.
	const canSubmit = $derived(!submitting && !waitingForTurnstile && !answers.conflict)

	let errorSummary = $state<HTMLElement>()
	let conflictNotice = $state<HTMLElement>()
	let thanks = $state<HTMLElement>()

	const megabytes = (bytes: number) => bytes / 1_000_000

	/** Checks the chosen files before uploading them; the server checks again by content. */
	function checkQuotes(): string | undefined {
		const files = [...(fileInput?.files ?? [])]
		if (files.length > MAX_QUOTES) return `Please attach at most ${MAX_QUOTES} files.`
		if (files.some((file) => file.size > MAX_QUOTE_BYTES)) {
			return `Each file can be at most ${megabytes(MAX_QUOTE_BYTES)} MB.`
		}
		if (files.reduce((sum, file) => sum + file.size, 0) > MAX_QUOTES_TOTAL_BYTES) {
			return `The files together can be at most ${megabytes(MAX_QUOTES_TOTAL_BYTES)} MB.`
		}
		return undefined
	}

	function onQuotesChange() {
		const files = [...(fileInput?.files ?? [])]
		filesChosenHere = files.length
		answers.quote_names = files.map((file) => file.name)
		fieldErrors = { ...fieldErrors, quotes: checkQuotes() }
	}

	function removeRestoredQuotes() {
		answers.quote_names = []
		fieldErrors = { ...fieldErrors, quotes: undefined }
	}

	const chooseAgainMessage = (names: string[]) =>
		`Please choose your files again before sending (${names.join(', ')}), or remove them.`

	/** The answers stay; only the id changes, so the next send is a new application. */
	function startNewApplication() {
		answers.submission_id = newSubmissionId()
		answers.conflict = false
		errorMessage = ''
	}

	async function focusFirstError() {
		await tick()
		const invalid = document.querySelector<HTMLElement>('#microgrant-form [aria-invalid="true"]')
		;(invalid ?? errorSummary)?.focus()
	}

	// Never calls SvelteKit's update(), which would reset the form: on a failure everything the
	// person entered stays in place.
	// The controls are disabled while a post runs, so what was sent is what is on screen.
	const submit: SubmitFunction = ({ cancel, formData }) => {
		if (submitting) {
			cancel()
			return
		}
		const quotesProblem =
			filesToChooseAgain.length > 0 ? chooseAgainMessage(filesToChooseAgain) : checkQuotes()
		if (quotesProblem) {
			cancel()
			errorMessage = 'Please check the highlighted fields.'
			fieldErrors = { quotes: quotesProblem }
			void focusFirstError()
			return
		}
		const email = formData.get('email')
		const sentTo = typeof email === 'string' ? email.trim() : ''
		submitting = true
		errorMessage = ''
		fieldErrors = {}
		return async ({ result }) => {
			submitting = false
			turnstileToken = ''
			turnstileNonce += 1
			if (result.type === 'success' && result.data?.success) {
				sent = { reference: (result.data.reference as string | null) ?? null, email: sentTo }
				answers = emptyAnswers()
				filesChosenHere = 0
				agreed = false
				await tick()
				thanks?.focus()
				return
			}
			if (result.type === 'failure' && result.data?.newSubmission) {
				answers.conflict = true
				await tick()
				conflictNotice?.focus()
				return
			}
			if (result.type === 'failure') {
				errorMessage = String(result.data?.message ?? GENERIC_ERROR)
				fieldErrors = (result.data?.fields as MicrograntFieldErrors | undefined) ?? {}
			} else {
				errorMessage = GENERIC_ERROR
			}
			void focusFirstError()
		}
	}

	const PLAN_QUESTIONS = [
		['summary', 'Summary'],
		['budget', 'Budget breakdown']
	] as const
	const OUTCOME_QUESTIONS = [
		['deliverables', 'Deliverables'],
		['impact', 'Expected impact']
	] as const
	const HISTORY_QUESTIONS = [
		[
			'volunteered',
			'volunteer_history',
			'I have volunteered for PauseAI in the past',
			'What did you do?'
		],
		[
			'had_grant',
			'grant_history',
			'I have received a microgrant in the past',
			'Which project, and how did it go?'
		]
	] as const

	const errorId = (field: keyof MicrograntFieldErrors) =>
		fieldErrors[field] ? `microgrant-${field}-error` : undefined
	const describedBy = (...ids: (string | undefined)[]) => ids.filter(Boolean).join(' ') || undefined
</script>

<section class="card" aria-label="MicroGrant application">
	<!-- Always in the page, as a live region only announces changes to one it already knows. -->
	<div class="thanks" role="status" tabindex="-1" bind:this={thanks}>
		{#if sent}
			<p>
				Thank you. We have your application{#if sent.reference}, reference <strong>
						{sent.reference}
					</strong>{/if}, and sent a copy to {sent.email}. We will email you our decision. To
				correct or withdraw it, reply to that email.
			</p>
			<button type="button" class="secondary" onclick={() => (sent = undefined)}>
				Send another application
			</button>
		{/if}
	</div>

	{#if !sent}
		<form
			id="microgrant-form"
			method="POST"
			action="/microgrants/apply"
			enctype="multipart/form-data"
			use:enhance={submit}
		>
			<input type="hidden" name="submission_id" value={answers.submission_id} />
			<!-- Honeypot: real people leave this empty. -->
			<div class="field honey" aria-hidden="true">
				<label for="microgrant-nickname">Nickname</label>
				<input
					type="text"
					id="microgrant-nickname"
					name="nickname"
					tabindex="-1"
					autocomplete="off"
				/>
			</div>

			<fieldset class="controls" disabled={submitting}>
				<fieldset>
					<legend>About you</legend>
					<div class="field">
						<label class="field-label" for="microgrant-name">Full name *</label>
						<input
							type="text"
							id="microgrant-name"
							name="name"
							autocomplete="name"
							required
							maxlength={LIMITS.name.max}
							bind:value={answers.name}
							aria-invalid={!!fieldErrors.name}
							aria-describedby={errorId('name')}
						/>
						{#if fieldErrors.name}
							<p class="field-error" id="microgrant-name-error">{fieldErrors.name}</p>
						{/if}
					</div>
					<div class="field">
						<label class="field-label" for="microgrant-email">Email *</label>
						<input
							type="email"
							id="microgrant-email"
							name="email"
							autocomplete="email"
							required
							maxlength={LIMITS.email.max}
							bind:value={answers.email}
							aria-invalid={!!fieldErrors.email}
							aria-describedby={describedBy('microgrant-email-hint', errorId('email'))}
						/>
						<p class="hint" id="microgrant-email-hint">Use the one you joined PauseAI with.</p>
						{#if fieldErrors.email}
							<p class="field-error" id="microgrant-email-error">{fieldErrors.email}</p>
						{/if}
					</div>
					<div class="field">
						<label class="field-label" for="microgrant-country">Country *</label>
						<Combobox
							id="microgrant-country"
							name="country"
							options={COUNTRIES}
							required
							placeholder="Select your country"
							bind:value={answers.country}
							invalid={!!fieldErrors.country}
							describedBy={errorId('country')}
						/>
						{#if fieldErrors.country}
							<p class="field-error" id="microgrant-country-error">{fieldErrors.country}</p>
						{/if}
					</div>
					<div class="field">
						<label class="field-label" for="microgrant-city">City *</label>
						<input
							type="text"
							id="microgrant-city"
							name="city"
							autocomplete="address-level2"
							required
							maxlength={LIMITS.city.max}
							bind:value={answers.city}
							aria-invalid={!!fieldErrors.city}
							aria-describedby={errorId('city')}
						/>
						{#if fieldErrors.city}
							<p class="field-error" id="microgrant-city-error">{fieldErrors.city}</p>
						{/if}
					</div>
				</fieldset>

				<fieldset>
					<legend>Project</legend>
					<div class="field">
						<label class="field-label" for="microgrant-title">Title *</label>
						<input
							type="text"
							id="microgrant-title"
							name="title"
							required
							maxlength={LIMITS.title.max}
							bind:value={answers.title}
							aria-invalid={!!fieldErrors.title}
							aria-describedby={errorId('title')}
						/>
						{#if fieldErrors.title}
							<p class="field-error" id="microgrant-title-error">{fieldErrors.title}</p>
						{/if}
					</div>
					<div class="dates">
						<div class="field">
							<label class="field-label" for="microgrant-amount">Requested amount *</label>
							<input
								type="number"
								id="microgrant-amount"
								name="amount"
								inputmode="decimal"
								required
								min="0.01"
								max={MAX_AMOUNT}
								step="0.01"
								bind:value={answers.amount}
								aria-invalid={!!fieldErrors.amount}
								aria-describedby={errorId('amount')}
							/>
							{#if fieldErrors.amount}
								<p class="field-error" id="microgrant-amount-error">{fieldErrors.amount}</p>
							{/if}
						</div>
						<div class="field">
							<label class="field-label" for="microgrant-currency">Currency *</label>
							<select
								id="microgrant-currency"
								name="currency"
								required
								bind:value={answers.currency}
								aria-invalid={!!fieldErrors.currency}
								aria-describedby={describedBy('microgrant-currency-hint', errorId('currency'))}
							>
								{#each MICROGRANT_CURRENCIES as [code, name] (code)}
									<option value={code}>{code} ({name})</option>
								{/each}
							</select>
							<p class="hint" id="microgrant-currency-hint">
								The currency you'll pay your costs in
							</p>
							{#if fieldErrors.currency}
								<p class="field-error" id="microgrant-currency-error">{fieldErrors.currency}</p>
							{/if}
						</div>
					</div>
					<div class="dates">
						<div class="field">
							<label class="field-label" for="microgrant-start">Start *</label>
							<input
								type="date"
								id="microgrant-start"
								name="start_date"
								required
								min="2020-01-01"
								max="2100-12-31"
								bind:value={answers.start_date}
								aria-invalid={!!fieldErrors.start_date}
								aria-describedby={errorId('start_date')}
							/>
							{#if fieldErrors.start_date}
								<p class="field-error" id="microgrant-start_date-error">{fieldErrors.start_date}</p>
							{/if}
						</div>
						<div class="field">
							<label class="field-label" for="microgrant-end">Project end date *</label>
							<input
								type="date"
								id="microgrant-end"
								name="end_date"
								required
								min={answers.start_date || '2020-01-01'}
								max="2100-12-31"
								bind:value={answers.end_date}
								aria-invalid={!!fieldErrors.end_date}
								aria-describedby={describedBy('microgrant-end-hint', errorId('end_date'))}
							/>
							{#if fieldErrors.end_date}
								<p class="field-error" id="microgrant-end_date-error">{fieldErrors.end_date}</p>
							{/if}
						</div>
					</div>
					<p class="hint" id="microgrant-end-hint">
						On the end date we email you a short report form. The report and receipts are due within
						a month of it. If the project runs late, tell us and we move the date.
					</p>
					{#each PLAN_QUESTIONS as [field, label] (field)}
						<div class="field">
							<label class="field-label" for="microgrant-{field}">{label} *</label>
							<textarea
								id="microgrant-{field}"
								name={field}
								rows="4"
								required
								maxlength={LIMITS[field].max}
								bind:value={answers[field]}
								aria-invalid={!!fieldErrors[field]}
								aria-describedby={errorId(field)}></textarea>
							{#if fieldErrors[field]}
								<p class="field-error" id="microgrant-{field}-error">{fieldErrors[field]}</p>
							{/if}
						</div>
					{/each}
					<div class="field">
						<label class="field-label" for="microgrant-quotes">
							Price quotes <span class="optional">(PDF, JPEG or PNG)</span>
						</label>
						<input
							type="file"
							id="microgrant-quotes"
							name="quotes"
							multiple
							accept={QUOTE_ACCEPT}
							bind:this={fileInput}
							onchange={onQuotesChange}
							aria-invalid={!!fieldErrors.quotes}
							aria-describedby={describedBy('microgrant-quotes-hint', errorId('quotes'))}
						/>
						<p class="hint" id="microgrant-quotes-hint">
							A supplier's offer or a screenshot of a shop page. Up to {MAX_QUOTES} files, at most {megabytes(
								MAX_QUOTE_BYTES
							)} MB each and {megabytes(MAX_QUOTES_TOTAL_BYTES)} MB together.
						</p>
						{#if filesToChooseAgain.length > 0}
							<p class="hint">
								Choose these files again before sending: {filesToChooseAgain.join(', ')}.
								<button type="button" class="link" onclick={removeRestoredQuotes}>
									Remove them
								</button>
							</p>
						{/if}
						{#if fieldErrors.quotes}
							<p class="field-error" id="microgrant-quotes-error">{fieldErrors.quotes}</p>
						{/if}
					</div>
					{#each OUTCOME_QUESTIONS as [field, label] (field)}
						<div class="field">
							<label class="field-label" for="microgrant-{field}">{label} *</label>
							<textarea
								id="microgrant-{field}"
								name={field}
								rows="4"
								required
								maxlength={LIMITS[field].max}
								bind:value={answers[field]}
								aria-invalid={!!fieldErrors[field]}
								aria-describedby={errorId(field)}></textarea>
							{#if fieldErrors[field]}
								<p class="field-error" id="microgrant-{field}-error">{fieldErrors[field]}</p>
							{/if}
						</div>
					{/each}
				</fieldset>

				<fieldset aria-describedby={errorId('payment_type')}>
					<legend>Payment *</legend>
					<label class="choice">
						<input
							type="radio"
							name="payment_type"
							value="reimbursement"
							required
							bind:group={answers.payment_type}
						/>
						<span>
							Reimbursement: you pay the costs, we repay them after your report and receipts
						</span>
					</label>
					<label class="choice">
						<input
							type="radio"
							name="payment_type"
							value="advance"
							bind:group={answers.payment_type}
						/>
						<span>Advance: we pay before you spend (tell us why you need it upfront)</span>
					</label>
					{#if fieldErrors.payment_type}
						<p class="field-error" id="microgrant-payment_type-error">{fieldErrors.payment_type}</p>
					{/if}
					{#if answers.payment_type === 'advance'}
						<div class="field">
							<label class="field-label" for="microgrant-advance_reason">
								Why do you need the money upfront? *
							</label>
							<textarea
								id="microgrant-advance_reason"
								name="advance_reason"
								rows="3"
								required
								maxlength={LIMITS.advance_reason.max}
								bind:value={answers.advance_reason}
								aria-invalid={!!fieldErrors.advance_reason}
								aria-describedby={errorId('advance_reason')}></textarea>
							{#if fieldErrors.advance_reason}
								<p class="field-error" id="microgrant-advance_reason-error">
									{fieldErrors.advance_reason}
								</p>
							{/if}
						</div>
					{/if}
				</fieldset>

				<fieldset>
					<legend>Volunteering history with PauseAI</legend>
					{#each HISTORY_QUESTIONS as [box, field, label, question] (field)}
						<label class="choice">
							<input type="checkbox" name={box} bind:checked={answers[box]} />
							<span>{label}</span>
						</label>
						{#if answers[box]}
							<div class="field">
								<label class="field-label" for="microgrant-{field}">{question} *</label>
								<textarea
									id="microgrant-{field}"
									name={field}
									rows="3"
									required
									maxlength={LIMITS[field].max}
									bind:value={answers[field]}
									aria-invalid={!!fieldErrors[field]}
									aria-describedby={errorId(field)}></textarea>
								{#if fieldErrors[field]}
									<p class="field-error" id="microgrant-{field}-error">{fieldErrors[field]}</p>
								{/if}
							</div>
						{/if}
					{/each}
				</fieldset>

				<fieldset>
					<legend>Agreements</legend>
					<ul class="agreements">
						<li>
							This request covers resources and/or investment, not volunteer time (we have salaried
							employees and a <Link href="/volunteer-stipends" target="_blank">stipend system</Link> for
							this)
						</li>
						<li>I will provide receipts and a success review within one month of completion</li>
						<li>
							I've filled out the <Link href="/join" target="_blank">join form</Link> previously
						</li>
					</ul>
					<label class="choice">
						<input
							type="checkbox"
							name="agreed"
							required
							bind:checked={agreed}
							aria-invalid={!!fieldErrors.agreed}
							aria-describedby={errorId('agreed')}
						/>
						<span>I agree to the above statements *</span>
					</label>
					{#if fieldErrors.agreed}
						<p class="field-error" id="microgrant-agreed-error">{fieldErrors.agreed}</p>
					{/if}
				</fieldset>

				{#key turnstileNonce}
					<Turnstile bind:token={turnstileToken} />
				{/key}

				<!-- The field errors are repeated for screen readers, which can't see them highlighted. -->
				<div role="alert">
					{#if errorMessage}
						<p class="form-error" tabindex="-1" bind:this={errorSummary}>
							{errorMessage}
							{#each Object.entries(fieldErrors) as [field, fieldError] (field)}
								{#if fieldError}
									<span class="visually-hidden">{fieldError}</span>
								{/if}
							{/each}
						</p>
					{/if}
				</div>

				{#if answers.conflict}
					<div class="form-error" tabindex="-1" bind:this={conflictNotice}>
						<p>
							We may already have this application, sent earlier with different details. Please
							check your inbox for our confirmation with a reference: if it is there, there is
							nothing more to send. To send these answers as a new application instead, start a new
							one.
						</p>
						<button type="button" class="secondary" onclick={startNewApplication}>
							Start a new application
						</button>
					</div>
				{/if}

				<button
					type="submit"
					disabled={!canSubmit}
					aria-describedby={waitingForTurnstile ? 'microgrant-submit-hint' : undefined}
				>
					{submitting ? 'Sending…' : 'Submit application'}
				</button>
				<div role="status">
					{#if waitingForTurnstile}
						<p class="hint" id="microgrant-submit-hint">
							You can submit once the anti-spam check above has finished.
						</p>
					{/if}
				</div>
			</fieldset>
		</form>
	{/if}
</section>

<style>
	.card {
		box-sizing: border-box;
		margin: 2rem auto;
		padding: 2.25rem;
		width: 100%;
		max-width: 800px;
		background-color: var(--bg-subtle);
		border-radius: 32px;
		box-shadow: 0 4px 20px rgba(var(--black-rgb), 0.1);
	}

	@media (max-width: 600px) {
		.card {
			padding: 1.5rem;
			border-radius: 24px;
		}
	}

	/* Focused from code to carry on after the form goes, never reached by keyboard. */
	.thanks:focus {
		outline: none;
	}

	/* A reference stays on one line: a narrow screen would break it at a dash. */
	.thanks strong {
		white-space: nowrap;
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
		width: 100%;
		/* The global `form` rule caps at 30rem, which would leave the card's width empty. */
		max-width: none;
	}

	fieldset {
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
		margin: 0;
		padding: 0;
		border: none;
	}

	.controls {
		gap: 1.5rem;
		min-width: 0;
	}

	legend {
		margin-bottom: 1rem;
		padding: 0;
		font-family: var(--font-heading);
		font-size: 1.25rem;
		font-weight: bold;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.dates {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 1.1rem;
	}

	.field-label {
		/* Override the global `form label` flex column, which would put "(optional)" on its own line. */
		display: block;
		margin-left: 0.5rem;
		font-size: 0.9rem;
		font-weight: 500;
		opacity: 0.9;
	}

	.field input,
	.field select,
	.field textarea {
		box-sizing: border-box;
		width: 100%;
		padding: 0.8rem 1.2rem;
		color: var(--text);
		font-family: var(--font-body);
		font-size: 1rem;
		background-color: var(--bg);
		border: 1px solid var(--brand-subtle);
		border-radius: 20px;
	}

	.field textarea {
		resize: vertical;
	}

	.field input:focus,
	.field select:focus,
	.field textarea:focus {
		outline: 2px solid var(--brand);
		border-color: transparent;
	}

	.field > input[aria-invalid='true'],
	.field > select[aria-invalid='true'],
	.field > textarea[aria-invalid='true'] {
		border: 2px solid var(--lookup-error);
	}

	/* Honeypot: visually hidden, still reachable for the rare bot that fills it. */
	.honey {
		position: absolute;
		left: -9999px;
		width: 1px;
		height: 1px;
		overflow: hidden;
	}

	.choice {
		display: flex;
		/* Override the global `form label { flex-direction: column }`. */
		flex-direction: row;
		align-items: flex-start;
		gap: 0.6rem;
		margin-left: 0.5rem;
		cursor: pointer;
	}

	.choice input {
		flex-shrink: 0;
		width: 1.1rem;
		height: 1.1rem;
		margin-top: 0.2rem;
		accent-color: var(--brand);
	}

	.agreements {
		margin: 0;
		padding-left: 1.5rem;
	}

	.field-error,
	.form-error {
		margin: 0;
		color: var(--text);
		font-weight: 500;
	}

	.field-error {
		margin-left: 0.5rem;
		font-size: 0.9rem;
	}

	.field-error::before {
		content: '⚠ ';
	}

	.form-error {
		padding: 0.7rem 1rem;
		border-left: 4px solid var(--brand);
		background-color: var(--bg);
	}

	.hint {
		margin: 0 0 0 0.5rem;
		font-size: 0.9rem;
	}

	.optional {
		font-weight: 400;
	}

	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* Matches the statement form's primary button. */
	button {
		align-self: flex-start;
		padding: 0.8rem 3rem;
		color: white;
		font-family: var(--font-body);
		font-size: 1.1rem;
		font-weight: bold;
		background-color: var(--brand);
		border: none;
		border-radius: 50px;
		cursor: pointer;
		transition: opacity 0.2s;
	}

	.form-error p {
		margin: 0 0 0.75rem;
	}

	button.link {
		display: inline;
		padding: 0;
		color: var(--brand);
		font-size: inherit;
		font-weight: normal;
		text-decoration: underline;
		background: none;
		border-radius: 0;
	}

	button.secondary {
		padding: 0.6rem 2rem;
		font-size: 1rem;
		color: var(--brand);
		background-color: var(--bg);
		border: 1px solid var(--brand);
	}

	button:hover:not(:disabled) {
		opacity: 0.9;
	}

	button:disabled {
		cursor: not-allowed;
		opacity: 0.6;
	}
</style>
