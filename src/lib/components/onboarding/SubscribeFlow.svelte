<!--
	SubscribeFlow — the lightweight newsletter entry at /subscribe.

	A single-step signup (global newsletter) with the chapter-sharing question
	(chapterShare.ts) and an optional Substack opt-in. On success it offers to go
	further: rather than linking out to /join (which would create a second, duplicate record), it
	hands off to OnboardingFlow seeded at the intent step with the record already
	created here, so continuing updates that same record.
-->
<script lang="ts">
	import { onMount } from 'svelte'
	import { enhance } from '$app/forms'
	import { afterNavigate } from '$app/navigation'
	import type { SubmitFunction } from '@sveltejs/kit'
	import type { OnboardingModeApiResponse } from '$api/onboarding-mode/+server.js'
	import { toast } from 'svelte-french-toast'
	import Combobox from '$lib/components/Combobox.svelte'
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import Turnstile from '$lib/components/Turnstile.svelte'
	import ChapterShareQuestion from './ChapterShareQuestion.svelte'
	import ChapterListUnavailable from './ChapterListUnavailable.svelte'
	import CountryContactLine from './CountryContactLine.svelte'
	import CheckInbox from './CheckInbox.svelte'
	import SaveError from './SaveError.svelte'
	import OnboardingFlow from './OnboardingFlow.svelte'
	import {
		chapterName,
		chapterQuestion,
		watchChapterLookup,
		waitsForChapterList,
		contactLineFor,
		forgetChapterLookup,
		shownAnswer,
		chapterIsOwnEntity,
		type ChapterLookup
	} from './chapterShare'
	import { getMessages } from './i18n.svelte'
	import { failureMessage, saveSignupFromPost } from './signupResume'
	import { turnstileSiteKey } from '$lib/turnstile'
	import { CONSENT_VERSION, COUNTRIES, asksChapterQuestion, type ChapterAnswer } from './options'

	let {
		initialEmail = '',
		initialCountry = ''
	}: { initialEmail?: string; initialCountry?: string } = $props()

	type Phase = 'form' | 'thanks' | 'more'
	let phase = $state<Phase>('form')
	let submitting = $state(false)

	// Assume live until the server says otherwise, so an unanswered request keeps
	// the anti-spam check required rather than dropping it. See OnboardingFlow.
	let onboardingLive = $state(true)
	// The widget waits for the answer, so a preview doesn't flash Turnstile's
	// "could not load" error before it's removed again.
	let onboardingModeKnown = $state(false)
	// Retried while it fails, as on /join.
	let stopChapterLookup: (() => void) | undefined
	function lookUpChapters(fresh = false) {
		stopChapterLookup?.()
		if (fresh) forgetChapterLookup()
		chapterCountries = null
		chapterLookupFailed = false
		stopChapterLookup = watchChapterLookup((lookup) => {
			chapterCountries = lookup.countries
			chapterLookupFailed = lookup.failed
			chapterLookup = lookup
		})
	}
	onMount(() => {
		lookUpChapters()
		return () => stopChapterLookup?.()
	})
	onMount(async () => {
		try {
			const response = await fetch('/api/onboarding-mode')
			if (!response.ok) return
			const { live } = (await response.json()) as OnboardingModeApiResponse
			onboardingLive = live !== false
		} catch {
			// Best-effort; never break the form over it.
		} finally {
			// Also on failure: the check stays required, so the widget has to appear.
			onboardingModeKnown = true
		}
	})

	// One object so the reset below can't drift out of step with the fields.
	const blankFields = () => ({
		fullName: '',
		email: '',
		country: '',
		city: '',
		wantsSubstack: false,
		wantsUrgentAlerts: false
	})
	let fields = $state({ ...blankFields(), email: initialEmail, country: initialCountry })
	// The chapter email box's answer with the country it was given for, as on /join:
	// another country is another box.
	let chapterChoice = $state<{ country: string; answer: ChapterAnswer } | null>(null)
	let chapterCountries = $state<string[] | null>(null)
	let chapterLookupFailed = $state(false)
	let chapterLookup = $state<ChapterLookup | null>(null)
	let launchNoticeFor = $state<string | null>(null)
	const msgs = $derived(getMessages())
	// As on /join: the list couldn't be read and the chapter isn't one the form knows
	// without it, so the signup waits for the list (ChapterListUnavailable).
	const chapterUnavailable = $derived(
		!!fields.country &&
			COUNTRIES.includes(fields.country) &&
			waitsForChapterList(fields.country, chapterLookupFailed, chapterCountries)
	)
	const countryContact = $derived(contactLineFor(msgs, fields.country))
	const chapterQ = $derived(
		fields.country &&
			COUNTRIES.includes(fields.country) &&
			chapterCountries !== null &&
			!chapterUnavailable
			? chapterQuestion(
					msgs,
					'box',
					fields.country,
					chapterName(fields.country, chapterCountries),
					chapterLookupFailed,
					chapterIsOwnEntity(fields.country, chapterLookup)
				)
			: null
	)
	// Unticked is a No, so there is an answer as soon as the box is known.
	const chapterAnswer = $derived(
		shownAnswer(chapterQ, chapterChoice?.country === fields.country ? chapterChoice.answer : null)
	)
	let recordId = $state('')
	let recordToken = $state('')

	// Bot protection: the shared submit action verifies this token server-side and
	// 403s without it. Bumped after each submission because tokens are single-use.
	let turnstileToken = $state('')
	let turnstileNonce = $state(0)

	// Navigating to this page from itself — i.e. clicking "Subscribe" in the nav
	// while already here — would otherwise leave the finished flow on screen and
	// look like a dead link. Start over instead, cleared, so a second signup is a
	// deliberate act rather than one click away from duplicating the last one.
	// Only same-path navigations: arriving from elsewhere mounts this fresh, and
	// resetting there would wipe the ?subscribe-email hand-off.
	afterNavigate((nav) => {
		if (!nav.from || nav.from.url.pathname !== nav.to?.url.pathname) return
		phase = 'form'
		saveError = ''
		recordId = ''
		recordToken = ''
		fields = blankFields()
		chapterChoice = null
		launchNoticeFor = null
	})

	// A newsletter signup elsewhere (NewsletterSignup's handoffHref) hands off here via
	// ?subscribe-email=...; that email arrives after mount. Apply it once into an
	// empty field, then never again — so it neither clobbers typed input nor
	// snaps back when the visitor clears it to fix a typo.
	let prefillApplied = $state(false)
	$effect(() => {
		if (prefillApplied || !initialEmail) return
		if (!fields.email) fields.email = initialEmail
		prefillApplied = true
	})

	const canSubmit = $derived(
		!submitting &&
			!!fields.fullName.trim() &&
			!!fields.email.trim() &&
			!!fields.country.trim() &&
			!!fields.city.trim() &&
			// Waits for the chapter lookup wherever the box is asked.
			(!asksChapterQuestion(fields.country) || !!chapterAnswer) &&
			// No widget to wait for without a configured site key (e.g. local dev).
			// Required only when the submission writes, matching the server — otherwise
			// the widget's failure on a deploy preview would leave this disabled.
			(!turnstileSiteKey || turnstileToken !== '' || !onboardingLive)
	)

	const ERROR_MESSAGE = 'Something went wrong. Please try again.'
	let saveError = $state('')

	// Saves the created row for OnboardingFlow, so /join in this tab continues it.
	// Never resumes one itself: this form always posts intent None, which would
	// undo what someone chose on /join.
	const submit: SubmitFunction = ({ formData, cancel }) => {
		// Same guard as OnboardingFlow's submitWith.
		if (submitting) {
			cancel()
			return
		}
		// A create CiviCRM did not confirm is resent under the key and token its 502 handed back,
		// as this form's signup (resumed), so a create that landed after all is not made twice.
		if (recordId) {
			formData.set('record_id', recordId)
			if (recordToken) formData.set('record_token', recordToken)
			formData.set('resumed', '1')
		}
		submitting = true
		saveError = ''
		return ({ result }) => {
			submitting = false
			// The token is spent whatever the outcome; clear it so a retry waits for
			// the fresh widget instead of reposting it.
			turnstileToken = ''
			turnstileNonce += 1
			if (result.type === 'success' && result.data?.success) {
				if (typeof result.data.recordId === 'string') {
					recordId = result.data.recordId
					recordToken = typeof result.data.recordToken === 'string' ? result.data.recordToken : ''
					// Always a create, so the row held no answer before it.
					saveSignupFromPost(formData, recordId, recordToken, null)
				}
				phase = 'thanks'
			} else {
				saveError = result.type === 'failure' ? failureMessage(result.data, msgs) : ERROR_MESSAGE
				if (result.type === 'failure') {
					const kept: unknown = result.data?.recordId
					const keptToken: unknown = result.data?.recordToken
					if (result.status === 410) {
						recordId = ''
						recordToken = ''
					} else if (!recordId && typeof kept === 'string' && typeof keptToken === 'string') {
						recordId = kept
						recordToken = keptToken
					}
				}
				toast.error(saveError)
			}
		}
	}
</script>

<!-- The page-template h1 is suppressed (showTitle: false in subscribe.md) so the
     heading can track the phase: "Subscribe" for the signup, "Get involved" once
     they choose to do more (which reuses the /join flow). -->
<div class="subscribe-head">
	<h1>{phase === 'more' ? 'Get involved' : 'Subscribe'}</h1>
	{#if phase === 'form'}
		<p class="subscribe-intro">
			Sign up to PauseAI Global's newsletter and receive updates about how to support our movement,
			from getting involved in the current campaign to taking part in a local event.
		</p>
	{/if}
</div>

{#if phase === 'form'}
	<div class="subscribe-card">
		<SaveError message={saveError} />
		<form method="POST" action="/embed/onboarding-form?/submit" use:enhance={submit}>
			<!-- Fixed for the newsletter entry: signing up to PauseAI Global's newsletter,
			     named in the intro and the microcopy below, is this form's purpose, so
			     the act of signing up is both that opt-in and the privacy-policy consent.
			     The chapter's email has its own unticked box. subscribe_form=1 picks
			     this form's Signup source. -->
			<input type="hidden" name="subscribe_form" value="1" />
			<input type="hidden" name="mode" value="contact" />
			<input type="hidden" name="intent" value="None" />
			<input type="hidden" name="keep_informed" value="on" />
			<input type="hidden" name="agree_gdpr" value="on" />
			<input type="hidden" name="consent_version" value={CONSENT_VERSION} />
			<input type="hidden" name="consent_shown" value="1" />

			<!-- Honeypot: real people leave this empty. -->
			<div class="field honey" aria-hidden="true">
				<label for="sub-nickname">Nickname</label>
				<input type="text" id="sub-nickname" name="nickname" tabindex="-1" autocomplete="off" />
			</div>

			<div class="field">
				<label class="field-label" for="sub-name">Name *</label>
				<input
					type="text"
					id="sub-name"
					name="full_name"
					placeholder="Your name"
					autocomplete="name"
					required
					bind:value={fields.fullName}
				/>
			</div>

			<div class="field">
				<label class="field-label" for="sub-email">Email *</label>
				<input
					type="email"
					id="sub-email"
					name="email"
					placeholder="you@example.com"
					autocomplete="email"
					required
					bind:value={fields.email}
				/>
			</div>

			<div class="field">
				<label class="field-label" for="sub-country">Country *</label>
				<Combobox
					id="sub-country"
					name="country"
					options={COUNTRIES}
					required
					placeholder="Select your country"
					bind:value={fields.country}
				/>
			</div>

			<div class="field">
				<label class="field-label" for="sub-city">City *</label>
				<input
					type="text"
					id="sub-city"
					name="city"
					placeholder="Your city"
					autocomplete="address-level2"
					required
					bind:value={fields.city}
				/>
			</div>

			{#if chapterUnavailable}
				<ChapterListUnavailable {msgs} onRetry={() => lookUpChapters(true)} />
			{:else if chapterQ}
				<ChapterShareQuestion
					question={chapterQ}
					level={2}
					bind:answer={
						() => chapterAnswer,
						(answer: ChapterAnswer | null) =>
							(chapterChoice = answer ? { country: fields.country, answer } : null)
					}
					bind:launchNotice={
						() => launchNoticeFor === fields.country,
						(ticked: boolean) => (launchNoticeFor = ticked ? fields.country : null)
					}
				/>
			{/if}

			<label class="opt-in">
				<input type="checkbox" name="urgent_alerts" bind:checked={fields.wantsUrgentAlerts} />
				<span>
					<span class="opt-in-label">{msgs.onboarding_urgent_alerts_label}</span>
					<span class="opt-in-sub">{msgs.onboarding_urgent_alerts_sub}</span>
				</span>
			</label>

			<label class="opt-in">
				<input type="checkbox" name="newsletter" bind:checked={fields.wantsSubstack} />
				<span>
					<span class="opt-in-label">Also sign me up to PauseAI Global's Substack</span>
					<span class="opt-in-sub">Expert analysis on AI developments.</span>
				</span>
			</label>

			{#if countryContact}
				<!-- Canada's CASL: the sender's contact details and the unsubscribe note, with
				     the email boxes. -->
				<CountryContactLine contact={countryContact} />
			{/if}

			{#if onboardingLive && onboardingModeKnown}
				{#key turnstileNonce}
					<Turnstile bind:token={turnstileToken} />
				{/key}
			{/if}

			<div class="submit-group">
				<button class="primary" type="submit" disabled={!canSubmit}>
					{submitting ? 'Signing up…' : 'Sign up'}
				</button>
				<p class="submit-disclaimer">
					By signing up you agree to our
					<LinkWithoutIcon href="/privacy">Privacy Policy</LinkWithoutIcon>, and PauseAI Global will
					email you its newsletter.{countryContact ? '' : ' You can unsubscribe anytime.'}
				</p>
			</div>
		</form>
	</div>
{:else if phase === 'thanks'}
	<div class="subscribe-card thanks">
		<CheckInbox {msgs} leadIn="Thanks for signing up!" />
		{#if fields.wantsUrgentAlerts}
			<p>{msgs.onboarding_confirm_urgent_alerts}</p>
		{/if}
		<p>
			Are you interested in doing more? Whether you have five minutes or five hours a week, there's
			a place for you.
		</p>
		<button class="primary" type="button" onclick={() => (phase = 'more')}>Get involved</button>
	</div>
{:else}
	<OnboardingFlow
		startStep={2}
		initialRecordId={recordId}
		initialRecordToken={recordToken}
		initialFullName={fields.fullName}
		initialEmail={fields.email}
		initialCountry={fields.country}
		initialCity={fields.city}
		initialKeepInformed={true}
		initialChapterAnswer={asksChapterQuestion(fields.country) ? chapterAnswer : null}
		onRecordGone={(message: string) => {
			// Back to the signup, details kept, to create a row with fresh consent and
			// a chapter answer given again.
			saveError = message
			phase = 'form'
			chapterChoice = null
			launchNoticeFor = null
			recordId = ''
			recordToken = ''
		}}
	/>
{/if}

<style>
	/* Replaces the suppressed page-template hgroup; the global h1 rule supplies
	   the font/size, so only spacing lives here. */
	/* Mirrors the page template's hgroup rhythm (which subscribe.md suppresses via
	   showTitle), so the heading sits like every other page's: no space above, the
	   hgroup gap under the title, and the body text close to what follows. */
	.subscribe-head {
		margin: 0 0 1rem;
	}

	.subscribe-head h1 {
		margin: 0;
	}

	.subscribe-intro {
		margin: calc(0.83 * 3rem) 0 0;
		max-width: 40rem;
	}

	.subscribe-card {
		/* Inputs set width:100% with their own padding; the site's reset doesn't
		   cover form controls, so make width include padding or they overflow the
		   card on narrow screens. */
		box-sizing: border-box;
		background-color: var(--bg-subtle);
		border-radius: 32px;
		width: 100%;
		/* Matches OnboardingFlow's width: the "do more" step swaps this card for
		   that one in place, so a different width would jump mid-flow. */
		max-width: 800px;
		margin: 0 auto;
		padding: 2.25rem;
		box-shadow: 0 4px 20px rgba(var(--black-rgb), 0.1);
	}

	@media (max-width: 600px) {
		.subscribe-card {
			padding: 1.5rem;
			border-radius: 24px;
		}
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
		width: 100%;
		/* The global `form` rule caps at 30rem, which would leave the card's extra
		   width empty. */
		max-width: none;
	}

	.field {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.field-label {
		margin-left: 0.5rem;
		font-size: 0.9rem;
		font-weight: 500;
		opacity: 0.9;
	}

	.field input {
		box-sizing: border-box;
		border: 1px solid var(--brand-subtle);
		background-color: var(--bg);
		width: 100%;
		color: var(--text);
		font-family: var(--font-body);
		border-radius: 20px;
		padding: 0.8rem 1.2rem;
		font-size: 1rem;
	}

	.field input:focus {
		outline: 2px solid var(--brand);
		border-color: transparent;
	}

	/* Honeypot: visually hidden, still reachable for the rare bot that fills it. */
	.honey {
		position: absolute;
		left: -9999px;
		width: 1px;
		height: 1px;
		overflow: hidden;
	}

	.opt-in {
		display: flex;
		/* Override the global `form label { flex-direction: column }` so the
		   checkbox sits beside its label, not above it. */
		flex-direction: row;
		align-items: flex-start;
		gap: 0.6rem;
		cursor: pointer;
	}

	.opt-in input[type='checkbox'] {
		margin-top: 0.25rem;
		width: 1.1rem;
		height: 1.1rem;
		accent-color: var(--brand);
		flex-shrink: 0;
	}

	.opt-in-label {
		display: block;
		font-weight: 500;
	}

	.opt-in-sub {
		display: block;
		font-size: 0.9rem;
		opacity: 0.75;
	}

	.submit-group {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		margin-top: 0.5rem;
	}

	button.primary {
		background-color: var(--brand);
		color: var(--white);
		font-size: 1.1rem;
		font-weight: 700;
		font-family: var(--font-body);
		cursor: pointer;
		border: none;
		border-radius: 50px;
		align-self: center;
		width: fit-content;
		padding: 0.8rem 3rem;
		transition: opacity 0.2s;
	}

	button.primary:hover {
		opacity: 0.9;
	}

	button.primary:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.submit-disclaimer {
		text-align: center;
		opacity: 0.7;
		margin: 0.75rem 0 0;
		font-size: 0.85rem;
	}

	.thanks {
		text-align: center;
	}

	.thanks p {
		margin: 0 auto 1.5rem;
		max-width: 40ch;
	}
</style>
