<!--
	OnboardingFlow — multi-step join form.

	Flow documentation (step machine, validation, live/stub mode):
	docs/join-form-flow.md

	When changing steps, intents, hidden fields, or the submit contract,
	update that document so it stays in sync with the code.
-->
<script lang="ts">
	import { onMount } from 'svelte'
	import { enhance } from '$app/forms'
	import type { SubmitFunction } from '@sveltejs/kit'
	import type { OnboardingModeApiResponse } from '$api/onboarding-mode/+server.js'
	import { toast } from 'svelte-french-toast'
	import LinkWithoutIcon from '$lib/components/LinkWithoutIcon.svelte'
	import Socials from '$lib/components/Socials.svelte'
	import Combobox from '$lib/components/Combobox.svelte'
	import Turnstile from '$lib/components/Turnstile.svelte'
	import ActionCards from './ActionCards.svelte'
	import ChapterShareQuestion from './ChapterShareQuestion.svelte'
	import SaveError from './SaveError.svelte'
	import Stepper from './Stepper.svelte'
	import CheckInbox from './CheckInbox.svelte'
	import { getMessages } from './i18n.svelte'
	import {
		chapterName,
		chapterQuestion,
		chapterShareWording,
		effectiveAnswer,
		inTouch,
		keepInformedConfirmation,
		keepInformedSub,
		loadChapterCountries
	} from './chapterShare'
	import {
		afterRecordGone,
		chapterAnswerFor,
		forgetSignup,
		heldChapterAnswer,
		loadSignup as loadSavedSignup,
		posted,
		postedIntent,
		sameEmail,
		saveSignupFromPost,
		afterChapterAnswerMissing,
		forgetChapterAnswer,
		type SavedChapterAnswer,
		type SavedSignup
	} from './signupResume'
	import { turnstileSiteKey } from '$lib/turnstile'
	import { hasUniversities, isKnownUniversity, universityOptions } from '$lib/data/universities'
	import {
		COUNTRIES,
		COUNTRY_DIAL_CODES,
		DISCOVERY_SPECIFY_TRIGGERS,
		LANGUAGES,
		UK_POSTCODE_PATTERN,
		asksChapterQuestion,
		isValidUKPostcode,
		getDiscoveryOptions,
		getMotivations,
		getSkills,
		getWeeklyHours,
		getIntentOptions,
		type ChapterAnswer,
		type Intent,
		type IntentKey
	} from './options'

	const INTENT_VALUES: Record<IntentKey, Intent> = {
		'act-now': 'Act now',
		volunteer: 'Volunteer',
		lead: 'Lead'
	}

	const msgs = $derived(getMessages())
	const intentOptions = $derived(getIntentOptions(msgs))

	let {
		initialEmail = '',
		initialCountry = '',
		initialCity = '',
		initialFullName = '',
		initialLanguages = [] as string[],
		initialRecordId = '',
		initialRecordToken = '',
		startStep = 1,
		initialKeepInformed = false,
		initialChapterAnswer = null,
		initialSource = '',
		chapterSiteCountry = null,
		offerBrowse = true,
		onSignup,
		onRecordGone
	}: {
		initialEmail?: string
		initialCountry?: string
		initialCity?: string
		initialFullName?: string
		initialLanguages?: string[]
		// Per-embed attribution from /embed/onboarding-form?source=. Posted as a
		// hidden `source` on the create forms; the server sanitises it and writes
		// it to the `Source page` field. Ignored on updates (create-only field).
		initialSource?: string
		// The /subscribe flow creates the record up front and then hands off here
		// to let people go further. It seeds the created record id and starts at
		// the intent step, so this submission updates that record instead of
		// creating a duplicate, and pre-sets the newsletter opt-in they already made.
		initialRecordId?: string
		// The token the server issued with that id. A prop, like the id, so it never
		// reaches a URL.
		initialRecordToken?: string
		startStep?: 1 | 2
		initialKeepInformed?: boolean
		// The chapter-sharing answer given on the subscribe form, which the
		// continuation follows in its copy and never asks again. Null where it was
		// not asked (the United States).
		initialChapterAnswer?: ChapterAnswer | null
		// The chapter whose own site this embed was detected on (matched by the
		// iframe's referrer host, see /embed/onboarding-form/+page.svelte). Only
		// softens the chapter question's wording when it equals basics.country —
		// visiting PauseAI Germany's site and then picking France still asks the
		// regular question.
		chapterSiteCountry?: string | null
		// Whether step 1 offers to skip signing up and browse actions instead. The
		// embed turns it off: a visitor on the host's page came there to join.
		offerBrowse?: boolean
		// Called once per new signup, when the server confirms it created a record.
		// Not called for updates to an existing record (the volunteer step, or a
		// /subscribe continuation) nor for silently dropped spam submissions.
		onSignup?: () => void
		// Required with initialRecordId: called when the server refuses to update
		// that row (410), so the host returns to the form that collects consent,
		// since this one hides it and the next post must create a row. Gets the
		// refusal's message, for the host to show, since this form goes away.
		onRecordGone?: (message: string) => void
	} = $props()

	// Starts true so an unanswered request keeps the anti-spam check required.
	let onboardingLive = $state(true)
	// The widget waits for the answer: mounting it first makes a preview flash
	// Turnstile's "could not load" error before it's removed again.
	let onboardingModeKnown = $state(false)

	// Surface stub/live mode in the browser console when the form loads. The
	// pages embedding the form can be prerendered (e.g. /join), so the runtime
	// env isn't available at render time, ask the server instead.
	onMount(async () => {
		void loadChapterCountries().then((countries) => (chapterCountries = countries))
		try {
			const response = await fetch('/api/onboarding-mode')
			if (!response.ok) return
			const { live } = (await response.json()) as OnboardingModeApiResponse
			// Only an explicit false relaxes the check; a malformed response must not.
			onboardingLive = live !== false
			console.log(
				live
					? 'Onboarding form: LIVE mode. Submissions write to Airtable.'
					: '🧪 Onboarding form: STUB mode. Submissions are captured at /embed/onboarding-form/stub, no Airtable write or Substack subscription. Set ONBOARDING_LIVE=true to go live.'
			)
		} catch {
			// Mode logging is best-effort; never break the form over it.
		} finally {
			// Also on failure: the check stays required, so the widget has to appear.
			onboardingModeKnown = true
		}
	})

	let step: 1 | 2 | 3 | 4 = $state(startStep)
	let flowEl: HTMLDivElement | undefined = $state()

	// Scroll back to the top of the flow on step changes. The volunteer form
	// is long enough that the next screen would otherwise start mid-page.
	// Skipped when the top is already in view, so short steps don't jump.
	let previousStep: 1 | 2 | 3 | 4 = step
	$effect(() => {
		if (step !== previousStep) {
			previousStep = step
			if (flowEl && flowEl.getBoundingClientRect().top < 0) {
				flowEl.scrollIntoView({ behavior: 'smooth', block: 'start' })
			}
		}
	})
	let mode: 'contact' | 'browse' = $state('contact')
	let intent: IntentKey | null = $state(null)
	// Airtable record id from the step-2 submission; later submissions send it
	// back so the server updates the record instead of creating another. When the
	// /subscribe flow hands off, it's seeded with the record already created there.
	// Also kept in sessionStorage, for a remount: see signupResume.ts.
	let recordId = $state(initialRecordId)
	// Issued by the server with recordId and posted beside it as proof this tab
	// may update that row. Cleared wherever recordId is.
	let recordToken = initialRecordToken
	// The address an id picked up from sessionStorage was picked up for. That id
	// is only ever posted with it: after Back, another address gets a row of its
	// own instead of overwriting the earlier signup. An id created in this mount
	// isn't bound, so fixing a typo in the email after Back corrects that row.
	let pickedUpFor = $state<string | null>(null)
	// What the row holds for Intent, which the browse form must not lower.
	let rowIntent: Intent | null = null
	// From picking the id up out of sessionStorage until a post succeeds. The
	// server (resumed=1) then treats the post as this form's signup.
	let resumed = false
	// Set when a create's 502 handed back the key and token of a signup CiviCRM did not confirm,
	// which may still have landed: the next post resends it under them (resumed, so it stays
	// this form's signup) and counts as the create when it succeeds.
	let unconfirmedCreate = false
	// Never pre-checked on /join: marketing consent must be freely given, for
	// Volunteers/Leads too (operational volunteer comms ride legitimate interest).
	// It is the only chapter mail permission: the chapter answer below is not one.
	let keepInformed = $state(initialKeepInformed)
	// The chapter-sharing answer given on this form, with the country it was given
	// for: another country is another question, so it is asked again.
	let chapterChoice = $state<{ country: string; answer: ChapterAnswer } | null>(null)
	// The answer the row already holds from an earlier form (the /subscribe signup
	// a continuation follows, or a resumed row), with the country it was given for.
	// For that country the question is not asked again and nothing is posted, so it
	// stands; for another country it is asked again.
	let rowChapterAnswer = $state<SavedChapterAnswer | null>(
		initialChapterAnswer ? { answer: initialChapterAnswer, country: initialCountry } : null
	)
	// Set when the server finds no answer for the row's country, so a /subscribe
	// continuation, which otherwise never asks, shows the question.
	let reaskChapter = $state(false)
	// Countries with a chapter; null until loaded, and the question waits for it.
	let chapterCountries = $state<string[] | null>(null)
	let submitting = $state(false)
	let browseSignedUp = $state(false)
	let honeypot = $state('')
	let turnstileToken = $state('')

	// Bumped after each submission to remount the widget: Turnstile tokens are
	// single-use and expire after five minutes.
	let turnstileNonce = $state(0)

	// Without a configured site key (e.g. local development) there is no widget
	// to wait for, and the server decides whether to accept the submission.
	// Nor when the submission doesn't write, matching the server.
	const canSubmit = $derived(
		!submitting && (!turnstileSiteKey || turnstileToken !== '' || !onboardingLive)
	)

	// Step 1: basic info (shared with the browse-mode inline signup and the
	// volunteer form, which pre-fills from the same state)
	let basics = $state({
		fullName: initialFullName,
		email: initialEmail,
		country: initialCountry,
		city: initialCity,
		// UK only: the full postcode, collected on step 1 (and the browse signup)
		// for every "United Kingdom" signup and posted as `zip_code` — the same
		// field the US volunteer ZIP uses. Empty and unvalidated for every other
		// country.
		postcode: '',
		// Optional, for students. Only for a country with a list in
		// $lib/data/universities; holds the plain university name.
		university: '',
		newsletter: false
	})

	const universities = $derived(universityOptions(basics.country))

	// Drops a choice that no longer belongs to the selected country.
	$effect(() => {
		if (basics.university && !isKnownUniversity(basics.country, basics.university)) {
			basics.university = ''
		}
	})

	// Blocks the step-1 / browse submit when a UK signup has typed a postcode
	// that isn't a valid one. Optional field, so an empty value passes; the
	// `pattern` attribute on the input enforces the same format check natively
	// (browsers skip `pattern` on an empty, non-required value too).
	const ukPostcodeValid = $derived(
		basics.country !== 'United Kingdom' ||
			basics.postcode.trim() === '' ||
			isValidUKPostcode(basics.postcode)
	)

	// `pattern` attribute form of UK_POSTCODE_PATTERN: HTML anchors the match
	// itself, so strip the leading ^ and trailing $.
	const ukPostcodeInputPattern = UK_POSTCODE_PATTERN.source.replace(/^\^/, '').replace(/\$$/, '')

	// A newsletter signup elsewhere (e.g. the homepage box) can hand off here
	// via ?subscribe-email=...; that email arrives after mount. Apply it once into
	// an empty field, then never again — so it neither clobbers typed input nor
	// snaps back when the visitor clears it to fix a typo.
	let prefillApplied = $state(false)
	$effect(() => {
		if (prefillApplied || !initialEmail) return
		if (!basics.email) basics.email = initialEmail
		prefillApplied = true
	})

	const validLanguageStored = new Set(LANGUAGES.map((l) => l.stored))
	const filteredInitialLanguages = initialLanguages.filter((l) => validLanguageStored.has(l))
	const defaultLanguages =
		filteredInitialLanguages.length > 0 ? filteredInitialLanguages : ['English']

	// Volunteer form (path C)
	let volunteer = $state({
		discordUsername: '',
		phone: '',
		languages: defaultLanguages,
		languagesOther: '',
		discovery: '',
		discoverySpecify: '',
		motivations: [] as string[],
		motivationsOther: '',
		skills: [] as string[],
		skillsOther: '',
		hours: '',
		zipCode: ''
	})

	let agreements = $state({ volunteer: false, conduct: false })

	// Stripe payment link used when a volunteer opts in to becoming a paying
	// member on the volunteer step. Same link as /submitted uses.
	const STRIPE_PAYMENT_LINK = 'https://donate.stripe.com/6oU14n1RD0So1oGftCd7q01'

	// Volunteer step: optional opt-in to become a paying member. When checked,
	// the success handler opens Stripe in a new tab (prefilled with the email
	// and the Airtable record id as client_reference_id, mirroring the legacy
	// Tally form's query params) and advances to the confirmation step so the
	// user stays in the flow.
	let becomePayingMember = $state(false)

	// The /subscribe "do more" hand-off: we start at the intent step with a record
	// already created and its email opt-ins already chosen. In that mode the step
	// only asks how involved they want to be — the opt-in cards and a second
	// consent are hidden so it can't re-ask (or silently undo) what they already
	// picked on the subscribe form.
	const isContinuation = $derived(startStep === 2 && !!initialRecordId)

	// GDPR data-processing consent gating every record-creating submission
	// (step 2 + browse). Chapter sharing is its own question, below.
	// Stays false so it never pre-checks a visible consent box; the continuation
	// already consented on the subscribe form and is exempted at the submit gate.
	let gdprConsent = $state(false)

	// Phone: dial code prefilled from country of residence, editable in case
	// their phone is from elsewhere. Submitted combined via a hidden input.
	let dialCode = $state('')
	let dialCodeEdited = false

	$effect(() => {
		const code = COUNTRY_DIAL_CODES[basics.country]
		if (!dialCodeEdited && code) dialCode = code
	})

	const fullPhone = $derived.by(() => {
		const raw = volunteer.phone.trim()
		if (!raw) return ''
		// Already international, pass through as-is (minus separators).
		if (raw.startsWith('+')) return raw.replace(/[\s().-]/g, '')
		// National number: drop separators and the leading trunk 0.
		const digits = raw.replace(/\D/g, '').replace(/^0+/, '')
		if (!digits) return ''
		return `${dialCode.trim()}${digits}`
	})

	const volunteerFormComplete = $derived(
		volunteer.languages.length > 0 &&
			!!volunteer.hours &&
			agreements.volunteer &&
			agreements.conduct
	)

	const stepperLabels = $derived.by(() => {
		const labels =
			intent === 'volunteer'
				? [
						msgs.onboarding_step_about,
						msgs.onboarding_step_intent,
						msgs.onboarding_step_volunteer_form,
						msgs.onboarding_step_check_inbox
					]
				: intent === 'lead'
					? [
							msgs.onboarding_step_about,
							msgs.onboarding_step_intent,
							msgs.onboarding_step_next_steps
						]
					: [
							msgs.onboarding_step_about,
							msgs.onboarding_step_intent,
							msgs.onboarding_step_check_inbox
						]
		// The /subscribe continuation begins after the subscribe form, so it never
		// showed an "About you" step — drop it and start the stepper at Intent.
		return isContinuation ? labels.slice(1) : labels
	})

	const chapter = $derived(chapterName(basics.country, chapterCountries ?? []))

	// Step 1 and the browse form pick a saved row up only when they submit, but the
	// question is asked before then, so whether that row already has an answer for
	// this country has to be known first, to leave the question out.
	const pendingPickup = $derived.by(() => (!recordId ? savedFor(basics.email) : null))
	const rowAnswer = $derived(
		isContinuation
			? chapterAnswerFor(rowChapterAnswer, basics.country)
			: (heldChapterAnswer(rowChapterAnswer, pickedUpFor, basics.email, basics.country) ??
					chapterAnswerFor(pendingPickup?.chapterAnswer ?? null, basics.country))
	)
	// Asked once a country from the list is picked, as on /subscribe.
	const askChapter = $derived(
		(!isContinuation || reaskChapter) &&
			rowAnswer === null &&
			COUNTRIES.includes(basics.country) &&
			asksChapterQuestion(basics.country)
	)
	const chapterQ = $derived(
		askChapter && chapterCountries !== null
			? chapterQuestion(
					msgs,
					chapterSiteCountry === basics.country ? 'chapter-site' : 'join',
					basics.country,
					chapter
				)
			: null
	)
	// The chapter-site checkbox (chapterShare.ts, 'chapter-site') is asked on
	// step 1, so step 2 shows no Privacy Policy checkbox while it is.
	const isChapterSiteQuestion = $derived(!!chapterQ && chapterSiteCountry === basics.country)
	const answerForCountry = $derived(
		chapterChoice?.country === basics.country ? chapterChoice.answer : null
	)
	// What posts agree_gdpr. The chapter-site checkbox keeps its tick in
	// chapterChoice, not gdprConsent, so a tick there never shows the Privacy
	// Policy checkbox ticked after a switch to a country that asks it.
	const consentGiven = $derived(isChapterSiteQuestion ? answerForCountry === 'yes' : gdprConsent)
	const chapterAnswerMissing = $derived(askChapter && !answerForCountry)
	// Posted by step 2, which creates the row, from the answer given on step 1.
	const chapterWording = $derived(
		chapterQ && answerForCountry ? chapterShareWording(chapterQ, answerForCountry) : ''
	)
	// What the copy below the question follows.
	const shownAnswer = $derived(
		effectiveAnswer(basics.country, askChapter ? answerForCountry : rowAnswer)
	)
	const intentSub = (key: IntentKey, sub: string) =>
		key === 'volunteer' || key === 'lead' ? `${sub} ${inTouch(msgs, shownAnswer, chapter)}` : sub
	const showKeepInformedNudge = $derived(!isContinuation && shownAnswer === 'yes' && !keepInformed)

	// Lead path: if the country already has a chapter, offer regional/city
	// leadership instead of founding a national group. On a failed lookup it falls
	// back to the national copy.
	const countryHasChapter = $derived(chapter !== null)

	const leadRole = $derived(countryHasChapter ? 'Regional Group Lead' : 'National Group Lead')

	// Irina's Notion application form, which asks for more than an email did, to
	// filter out unserious requests.
	const LEAD_APPLICATION_URL =
		'https://pauseai-global.notion.site/943470de3ef7415e8d70948d0763cf35?pvs=105'

	const languageOptions = LANGUAGES.map((l) => ({ label: l.display, value: l.stored }))

	const showDiscoverySpecify = $derived(DISCOVERY_SPECIFY_TRIGGERS.includes(volunteer.discovery))

	function startBrowse() {
		mode = 'browse'
		intent = 'act-now'
		goToStep(3)
	}

	function toggleIn(list: string[], value: string) {
		const index = list.indexOf(value)
		if (index >= 0) list.splice(index, 1)
		else list.push(value)
	}

	const intentKey = (value: Intent): IntentKey | null =>
		(Object.keys(INTENT_VALUES) as IntentKey[]).find((key) => INTENT_VALUES[key] === value) ?? null

	function savedFor(email: string): SavedSignup | null {
		const saved = loadSavedSignup(email)
		// A stub-mode id (a preview before going live) names no Airtable row.
		if (!saved || (onboardingLive && saved.recordId.startsWith('stub-'))) return null
		return saved
	}

	function resume(email: string): SavedSignup | null {
		const saved = savedFor(email)
		if (!saved) return null
		recordId = saved.recordId
		recordToken = saved.recordToken
		pickedUpFor = email
		rowIntent = saved.intent
		resumed = true
		// The update rewrites Email subscription from the post, so the form must
		// start from what the row holds, not from the unticked default.
		keepInformed = saved.keepInformed
		rowChapterAnswer = saved.chapterAnswer
		return saved
	}

	// Another address starts a signup of its own: nothing kept for the previous
	// one carries over, the opt-in least of all.
	function startOverUnlessFor(email: string): boolean {
		if (!recordId || pickedUpFor === null || sameEmail(pickedUpFor, email)) return false
		dropRecord()
		keepInformed = initialKeepInformed
		return true
	}

	function dropRecord() {
		recordId = ''
		recordToken = ''
		pickedUpFor = null
		rowIntent = null
		resumed = false
		unconfirmedCreate = false
		rowChapterAnswer = null
	}

	function continueToIntent(event: SubmitEvent) {
		event.preventDefault()
		// Step 2 creates the row with the step-1 answer, and cannot ask for it.
		if (chapterAnswerMissing) return
		if (startOverUnlessFor(basics.email)) intent = null
		const saved = recordId ? null : resume(basics.email)
		// Intent is rewritten from the post too; preselect what the row holds.
		if (saved) intent = intentKey(saved.intent) ?? intent
		if (chapterAnswerMissing) return
		goToStep(2)
	}

	let saveError = $state('')

	// A step the person moves to leaves the last post's failure behind.
	function goToStep(next: typeof step) {
		saveError = ''
		step = next
	}

	function submitWith<T>(
		onStart: () => T,
		onSuccess: (data: Record<string, unknown> | undefined, startValue: T) => void
	): SubmitFunction {
		return ({ formData, cancel }) => {
			// The disabled button only lands on the next render; a second submit
			// before then would post without the id the first one is about to return.
			if (submitting) {
				cancel()
				return
			}
			const email = posted(formData, 'email')
			startOverUnlessFor(email)
			// The browse form collects its own email, so it can only resume here. It
			// always posts Act now, which must not lower a Volunteer or Lead row.
			if (posted(formData, 'mode') === 'browse') {
				if (!recordId) resume(email)
				if (rowIntent === INTENT_VALUES.volunteer || rowIntent === INTENT_VALUES.lead) {
					formData.set('intent', rowIntent)
				}
			}
			// The only place record_id is posted, so every form gets the checks above.
			if (recordId) formData.set('record_id', recordId)
			if (recordId && recordToken) formData.set('record_token', recordToken)
			if (resumed) formData.set('resumed', '1')
			submitting = true
			saveError = ''
			// Run the start callback synchronously, inside the user gesture,
			// so callers can do things that require a gesture (e.g. opening a
			// popup window before an async fetch resolves). The returned value
			// is passed to onSuccess so it can act on it (e.g. navigate the
			// already-opened popup to its final URL once the record id is known).
			const startValue = onStart()
			return ({ result }) => {
				submitting = false
				// Every result, including the unexpected branch: verification spends the
				// token whether or not the write succeeded, so a retry needs a fresh
				// widget or it reposts a spent one.
				turnstileToken = ''
				turnstileNonce += 1
				if (result.type === 'success') {
					// Remember the created record so later submissions in the
					// same flow update it rather than create a duplicate.
					if (typeof result.data?.recordId === 'string') {
						// A spam drop also reports success but carries no recordId, so
						// this only fires on a real create.
						const created = !recordId || unconfirmedCreate
						unconfirmedCreate = false
						if (created) onSignup?.()
						recordId = result.data.recordId
						// An update that didn't prove itself gets no token back; the one
						// this tab holds is still the one for this row.
						const token: unknown = result.data.recordToken
						if (typeof token === 'string') recordToken = token
						else if (created) recordToken = ''
						rowIntent = postedIntent(formData)
						resumed = false
						rowChapterAnswer = saveSignupFromPost(formData, recordId, recordToken, rowChapterAnswer)
					}
					onSuccess(result.data, startValue)
				} else if (result.type === 'failure') {
					// 410: the row behind recordId no longer exists, or the post carried
					// no valid continuation token for it. Any other failure, an outage
					// included, keeps the id, or the retry would duplicate.
					if (result.status === 400 && result.data?.chapterAnswerMissing === true) {
						rowChapterAnswer = null
						chapterChoice = null
						forgetChapterAnswer()
						reaskChapter = true
						const next = afterChapterAnswerMissing(mode, isContinuation)
						if (next !== 'stay') step = next === 'step-1' ? 1 : 2
					}
					saveError = String(result.data?.message || msgs.onboarding_error_generic)
					const kept: unknown = result.data?.recordId
					const keptToken: unknown = result.data?.recordToken
					if (
						result.status !== 410 &&
						!recordId &&
						typeof kept === 'string' &&
						typeof keptToken === 'string'
					) {
						recordId = kept
						recordToken = keptToken
						resumed = true
						unconfirmedCreate = true
					}
					if (result.status === 410) {
						forgetSignup()
						dropRecord()
						// The next post creates a row, so a re-shown question starts unanswered.
						chapterChoice = null
						const next = afterRecordGone(mode, isContinuation)
						if (next === 'step-1') step = 1
						else if (next === 'signup-form') onRecordGone?.(saveError)
					}
				} else {
					saveError = msgs.onboarding_error_unexpected
				}
				if (saveError) toast.error(saveError)
			}
		}
	}
</script>

{#snippet honeypotField(id: string)}
	<div class="field honey">
		<label for={id}>Nickname</label>
		<input
			type="text"
			{id}
			name="nickname"
			tabindex="-1"
			autocomplete="off"
			bind:value={honeypot}
		/>
	</div>
{/snippet}

{#snippet countrySelect(id: string)}
	<Combobox
		{id}
		name="country"
		options={COUNTRIES}
		required
		placeholder={msgs.onboarding_placeholder_country}
		bind:value={basics.country}
	/>
{/snippet}

{#snippet universityField(id: string)}
	<div class="field">
		<label class="field-label" for={id}>{msgs.onboarding_field_university}</label>
		<Combobox
			{id}
			name="university"
			options={universities}
			placeholder={msgs.onboarding_placeholder_university}
			bind:value={basics.university}
		/>
		<p class="helper">{msgs.onboarding_helper_university}</p>
	</div>
{/snippet}

{#snippet hiddenBasics()}
	<input type="hidden" name="full_name" value={basics.fullName} />
	<input type="hidden" name="email" value={basics.email} />
	<input type="hidden" name="country" value={basics.country} />
	<input type="hidden" name="city" value={basics.city} />
	<!-- UK postcode rides the same `zip_code` field as the US volunteer ZIP. Only
	     posted for a UK signup; the server ignores it for any other country. -->
	{#if basics.country === 'United Kingdom' && basics.postcode.trim()}
		<input type="hidden" name="zip_code" value={basics.postcode.trim()} />
	{/if}
	{#if basics.university}
		<input type="hidden" name="university" value={basics.university} />
	{/if}
	{#if basics.newsletter}
		<input type="hidden" name="newsletter" value="on" />
	{/if}
	<!-- Per-embed attribution. The server writes it to `Source page` on a create
	     and ignores it on an update, so it is safe on every form that renders this. -->
	{#if initialSource}
		<input type="hidden" name="source" value={initialSource} />
	{/if}
{/snippet}

{#snippet selectCards(
	name: string,
	options: { value: string; label: string }[],
	selectedList: string[]
)}
	<div class="select-card-grid">
		{#each options as option (option.value)}
			<button
				type="button"
				class="select-card"
				class:selected={selectedList.includes(option.value)}
				role="checkbox"
				aria-checked={selectedList.includes(option.value)}
				onclick={() => toggleIn(selectedList, option.value)}
			>
				<span class="checkbox-box" aria-hidden="true">
					{selectedList.includes(option.value) ? '✓' : ''}
				</span>
				{option.label}
			</button>
		{/each}
	</div>
	{#each selectedList as selectedValue (selectedValue)}
		<input type="hidden" {name} value={selectedValue} />
	{/each}
{/snippet}

{#snippet checkboxConfirmations()}
	<!-- Not on the /subscribe continuation: those opt-ins were made and confirmed
	     on the subscribe form. -->
	{#if !isContinuation && (keepInformed || basics.newsletter)}
		<ul class="signup-confirmations">
			{#if keepInformed}
				<li>
					<span class="confirm-tick" aria-hidden="true">✓</span>
					{keepInformedConfirmation(msgs, shownAnswer, chapter)}
				</li>
			{/if}
			{#if basics.newsletter}
				<li>
					<span class="confirm-tick" aria-hidden="true">✓</span>
					{msgs.onboarding_confirm_newsletter}
				</li>
			{/if}
		</ul>
	{/if}
{/snippet}

{#snippet chapterQuestionField(postAnswer: boolean, level: 3 | 4, label = '')}
	{#if chapterQ}
		<ChapterShareQuestion
			question={chapterQ}
			{postAnswer}
			{label}
			{level}
			bind:answer={
				() => answerForCountry,
				(answer: ChapterAnswer | null) =>
					(chapterChoice = answer ? { country: basics.country, answer } : null)
			}
		/>
	{/if}
{/snippet}

<!-- Replaces chapterQuestionField and gdprConsentField on a chapter's own site.
     Unchecked leaves chapterChoice unset, so chapterAnswerMissing blocks
     Continue/Submit. -->
{#snippet chapterSiteConsentField()}
	{#if chapterQ}
		<label class="agreement">
			<input
				type="checkbox"
				name="agree_gdpr"
				required
				aria-describedby="chapter-site-body"
				checked={answerForCountry === 'yes'}
				onchange={(event) => {
					chapterChoice = event.currentTarget.checked
						? { country: basics.country, answer: 'yes' }
						: null
				}}
			/>
			<span class="checkbox-box" aria-hidden="true"></span>
			<span>{chapterQ.yes}</span>
		</label>
		<p class="helper" id="chapter-site-body">{chapterQ.body}</p>
		<!-- What the browse form posts, as ChapterShareQuestion does for the regular
		     question; on step 1 the form never submits and step 2 mirrors them. -->
		{#if answerForCountry}
			<input type="hidden" name="chapter_share" value={answerForCountry} />
			<input type="hidden" name="chapter_share_wording" value={chapterWording} />
		{/if}
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		<p class="helper">{@html msgs.onboarding_chapter_site_alternative(chapter ?? '')}</p>
	{/if}
{/snippet}

{#snippet gdprConsentField()}
	<label class="agreement">
		<input type="checkbox" name="agree_gdpr" required bind:checked={gdprConsent} />
		<span class="checkbox-box" aria-hidden="true"></span>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		<span>{@html msgs.onboarding_gdpr_consent}</span>
	</label>
{/snippet}

{#snippet nextStepBlock()}
	<div class="next-step">
		<h3>{msgs.onboarding_next_step_title}</h3>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		<p>{@html msgs.onboarding_next_step_p1}</p>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		<p>{@html msgs.onboarding_next_step_p2}</p>
	</div>
{/snippet}

{#snippet confirmationFooter()}
	<div class="confirmation-footer">
		<p class="section-label">{msgs.onboarding_footer_join_conversation}</p>
		<LinkWithoutIcon class="discord-button" href="https://discord.gg/2XXWXvErfA" target="_blank">
			{msgs.onboarding_footer_discord_btn}
		</LinkWithoutIcon>
		<p class="section-label">{msgs.onboarding_footer_follow_us}</p>
		<Socials />
	</div>
{/snippet}

<div class="onboarding-flow" bind:this={flowEl}>
	{#if mode === 'browse' && !browseSignedUp}
		<div class="browse-banner">
			{msgs.onboarding_browse_banner}
		</div>
	{/if}

	{#if mode === 'contact'}
		<Stepper labels={stepperLabels} current={isContinuation ? step - 2 : step - 1} />
	{/if}

	<div class="form-card">
		<SaveError message={saveError} />
		{#if step === 1}
			<!-- Step 1: basic info -->
			<form onsubmit={continueToIntent}>
				<div class="field">
					<label class="field-label" for="ob-name">{msgs.onboarding_field_full_name}</label>
					<input
						type="text"
						id="ob-name"
						required
						placeholder={msgs.onboarding_placeholder_full_name}
						autocomplete="name"
						bind:value={basics.fullName}
					/>
				</div>
				{@render honeypotField('ob-nickname')}
				<div class="field">
					<label class="field-label" for="ob-email">{msgs.onboarding_field_email}</label>
					<input
						type="email"
						id="ob-email"
						required
						placeholder={msgs.onboarding_placeholder_email}
						autocomplete="email"
						bind:value={basics.email}
					/>
					<!-- <p class="helper">
						We may contact you about critical mobilizations, see our
						<Link href="/privacy">privacy policy</Link>.
					</p> -->
				</div>
				<div class="field">
					<label class="field-label" for="ob-country">{msgs.onboarding_field_country}</label>
					{@render countrySelect('ob-country')}
				</div>
				{#if basics.country === 'United States'}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p class="helper us-note">{@html msgs.onboarding_us_note}</p>
				{:else}
					<div class="field">
						<label class="field-label" for="ob-city">{msgs.onboarding_field_city}</label>
						<input
							type="text"
							id="ob-city"
							required
							placeholder={msgs.onboarding_placeholder_city}
							autocomplete="address-level2"
							bind:value={basics.city}
						/>
					</div>
					{#if basics.country === 'United Kingdom'}
						<div class="field">
							<label class="field-label" for="ob-postcode">
								{msgs.onboarding_field_uk_postcode}
							</label>
							<input
								type="text"
								id="ob-postcode"
								pattern={ukPostcodeInputPattern}
								placeholder={msgs.onboarding_placeholder_uk_postcode}
								autocomplete="postal-code"
								autocapitalize="characters"
								bind:value={basics.postcode}
							/>
							<p class="helper">{msgs.onboarding_helper_uk_postcode}</p>
						</div>
					{/if}
					{#if hasUniversities(basics.country)}
						{@render universityField('ob-university')}
					{/if}
					<!-- Asked on step 1, after its fields, so step 2 stays short; step 2 posts
					     the answer and its wording with the create. -->
					{#if isChapterSiteQuestion}
						{@render chapterSiteConsentField()}
					{:else}
						{@render chapterQuestionField(false, 3, msgs.onboarding_chapter_section_label)}
					{/if}
					<!-- Step 1 gates on native validation (pattern, optional), like the
					     name/email/city fields above it, so the browser can explain an
					     invalid postcode on submit. The chapter question has no native
					     control, so Continue waits for its answer instead. -->
					<button
						type="submit"
						class="primary"
						disabled={chapterAnswerMissing}
						aria-describedby={chapterAnswerMissing ? 'ob-chapter-pending' : undefined}
					>
						{msgs.onboarding_btn_continue}
					</button>
					{#if chapterAnswerMissing}
						<p class="helper centered" id="ob-chapter-pending">
							{!chapterQ
								? msgs.onboarding_chapter_loading
								: isChapterSiteQuestion
									? msgs.onboarding_chapter_site_consent_needed
									: msgs.onboarding_chapter_answer_needed}
						</p>
					{/if}
				{/if}
				{#if offerBrowse}
					<div class="browse-option">
						<button type="button" class="secondary" onclick={startBrowse}>
							{msgs.onboarding_btn_browse}
						</button>
						<p class="helper centered">
							{msgs.onboarding_browse_helper}
						</p>
					</div>
				{/if}
			</form>
		{:else if step === 2}
			<!-- Step 2: intent -->
			<form
				method="POST"
				action="/embed/onboarding-form?/submit"
				use:enhance={submitWith(
					() => {},
					() => (step = 3)
				)}
			>
				{@render hiddenBasics()}
				{@render honeypotField('ob-nickname-2')}
				<input type="hidden" name="mode" value="contact" />
				<input type="hidden" name="intent" value={intent ? INTENT_VALUES[intent] : 'None'} />
				<!-- The server writes Email subscription from this post every time, so a
				     post without this input clears the flag. Both forms that can update
				     the record have to carry it. -->
				{#if keepInformed}
					<input type="hidden" name="keep_informed" value="on" />
				{/if}
				<h2>{msgs.onboarding_step2_heading}</h2>
				{#if !isContinuation}
					<!-- The answer given on step 1, posted only while the question is
					     asked there; a post without one leaves the row's answer alone. -->
					{#if chapterQ && answerForCountry}
						<input type="hidden" name="chapter_share" value={answerForCountry} />
						<input type="hidden" name="chapter_share_wording" value={chapterWording} />
					{/if}
					<!-- Step 1's chapterSiteConsentField checkbox lives in a form that
					     never actually submits (continueToIntent prevents it); mirror its
					     answer here, in the form that does. -->
					{#if isChapterSiteQuestion && consentGiven}
						<input type="hidden" name="agree_gdpr" value="on" />
					{/if}
					<p class="section-label" id="optins-heading">{msgs.onboarding_optins_heading}</p>
					<div class="intent-grid" role="group" aria-labelledby="optins-heading">
						<button
							type="button"
							class="intent-option"
							class:selected={keepInformed}
							role="checkbox"
							aria-checked={keepInformed}
							aria-describedby="critical-alert-notice"
							onclick={() => (keepInformed = !keepInformed)}
						>
							<span class="intent-icon">
								<span class="checkbox-box" aria-hidden="true">
									{keepInformed ? '✓' : ''}
								</span>
								🔔
							</span>
							<span class="intent-label">{msgs.onboarding_intent_keep_informed_label}</span>
							<span class="intent-sub">
								{keepInformedSub(msgs, shownAnswer, chapter)}
							</span>
						</button>
						<button
							type="button"
							class="intent-option"
							class:selected={basics.newsletter}
							role="checkbox"
							aria-checked={basics.newsletter}
							aria-describedby="critical-alert-notice"
							onclick={() => (basics.newsletter = !basics.newsletter)}
						>
							<span class="intent-icon">
								<span class="checkbox-box" aria-hidden="true">
									{basics.newsletter ? '✓' : ''}
								</span>
								📰
							</span>
							<span class="intent-label">{msgs.onboarding_intent_newsletter_label}</span>
							<span class="intent-sub">
								{msgs.onboarding_intent_newsletter_sub}
							</span>
						</button>
					</div>
					<p class="helper" id="critical-alert-notice">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -->
						{@html msgs.onboarding_email_critical_notice}
					</p>
					<p class="section-label">{msgs.onboarding_intent_more_optional}</p>
				{/if}
				<div
					class="intent-stack"
					role="radiogroup"
					aria-label={msgs.onboarding_intent_more_optional}
				>
					{#each intentOptions as option (option.key)}
						<button
							type="button"
							class="intent-option"
							class:selected={intent === option.key}
							role="radio"
							aria-checked={intent === option.key}
							onclick={() => (intent = intent === option.key ? null : option.key)}
						>
							<span class="intent-icon">
								<span class="radio-box" aria-hidden="true">
									<span class="radio-dot"></span>
								</span>
								{option.icon}
							</span>
							<span class="intent-label">{option.label}</span>
							<span class="intent-sub">{intentSub(option.key, option.sub)}</span>
						</button>
					{/each}
				</div>
				{#if showKeepInformedNudge}
					<p class="nudge">{msgs.onboarding_chapter_nudge(chapter)}</p>
				{/if}
				{#if isContinuation}
					<!-- Only after the server found no answer for the row's country. -->
					{@render chapterQuestionField(true, 3, msgs.onboarding_chapter_section_label)}
				{:else if !isChapterSiteQuestion}
					<!-- The chapter-site checkbox on step 1 takes its place. -->
					{@render gdprConsentField()}
				{/if}
				{#if onboardingLive && onboardingModeKnown}
					{#key turnstileNonce}
						<Turnstile bind:token={turnstileToken} />
					{/key}
				{/if}
				<button
					type="submit"
					class="primary"
					disabled={(isContinuation ? !intent : !consentGiven) ||
						chapterAnswerMissing ||
						!canSubmit}
				>
					{submitting
						? msgs.onboarding_btn_submitting
						: isContinuation || intent === 'volunteer' || intent === 'lead'
							? msgs.onboarding_btn_continue
							: msgs.onboarding_btn_submit}
				</button>
				{#if !isContinuation}
					<button type="button" class="back" onclick={() => goToStep(1)}>
						{msgs.onboarding_btn_back}
					</button>
				{/if}
			</form>
		{:else if step === 3 && !intent}
			<!-- Path A: confirmation -->
			<div class="confirmation">
				<CheckInbox {msgs} />
				{@render checkboxConfirmations()}
				{@render nextStepBlock()}
				{@render confirmationFooter()}
			</div>
		{:else if step === 3 && intent === 'act-now'}
			<!-- Path B: act now (contact confirmation or browse landing) -->
			{#if mode === 'contact'}
				<div class="confirmation">
					<CheckInbox {msgs} />
					<p>{msgs.onboarding_confirm_b_sub}</p>
					{@render checkboxConfirmations()}
				</div>
			{:else}
				<div class="browse-header">
					<h2>{msgs.onboarding_browse_header_title}</h2>
					<p>
						{msgs.onboarding_browse_header_sub}
					</p>
				</div>
				{#if browseSignedUp}
					<div class="inline-confirmation">
						<CheckInbox {msgs} />
						<p>{keepInformedConfirmation(msgs, shownAnswer, chapter)}</p>
					</div>
				{:else}
					<div class="keep-informed">
						<h3>{msgs.onboarding_browse_keep_informed_title}</h3>
						<p>{keepInformedSub(msgs, shownAnswer, chapter)}</p>
						<form
							method="POST"
							action="/embed/onboarding-form?/submit"
							use:enhance={submitWith(
								() => {},
								() => (browseSignedUp = true)
							)}
						>
							{@render honeypotField('ob-nickname-3')}
							<input type="hidden" name="mode" value="browse" />
							<input type="hidden" name="intent" value="Act now" />
							<input type="hidden" name="keep_informed" value="on" />
							{#if initialSource}
								<input type="hidden" name="source" value={initialSource} />
							{/if}
							<div class="field">
								<label class="field-label" for="loop-name">{msgs.onboarding_field_full_name}</label>
								<input
									type="text"
									id="loop-name"
									name="full_name"
									required
									placeholder={msgs.onboarding_placeholder_full_name}
									autocomplete="name"
									bind:value={basics.fullName}
								/>
							</div>
							<div class="field">
								<label class="field-label" for="loop-email">{msgs.onboarding_field_email}</label>
								<input
									type="email"
									id="loop-email"
									name="email"
									required
									placeholder={msgs.onboarding_placeholder_email}
									autocomplete="email"
									bind:value={basics.email}
								/>
								<!-- <p class="helper">
									We may contact you about critical mobilizations, see our
									<Link href="/privacy">privacy policy</Link>.
								</p> -->
							</div>
							<div class="field">
								<label class="field-label" for="loop-country">
									{msgs.onboarding_field_country}
								</label>
								{@render countrySelect('loop-country')}
							</div>
							{#if basics.country === 'United States'}
								<!-- eslint-disable-next-line svelte/no-at-html-tags -->
								<p class="helper us-note">{@html msgs.onboarding_us_note}</p>
							{:else}
								<div class="field">
									<label class="field-label" for="loop-city">{msgs.onboarding_field_city}</label>
									<input
										type="text"
										id="loop-city"
										name="city"
										required
										placeholder={msgs.onboarding_placeholder_city}
										autocomplete="address-level2"
										bind:value={basics.city}
									/>
								</div>
								{#if basics.country === 'United Kingdom'}
									<div class="field">
										<label class="field-label" for="loop-postcode">
											{msgs.onboarding_field_uk_postcode}
										</label>
										<input
											type="text"
											id="loop-postcode"
											name="zip_code"
											pattern={ukPostcodeInputPattern}
											placeholder={msgs.onboarding_placeholder_uk_postcode}
											autocomplete="postal-code"
											autocapitalize="characters"
											bind:value={basics.postcode}
										/>
										<p class="helper">{msgs.onboarding_helper_uk_postcode}</p>
									</div>
								{/if}
								{#if hasUniversities(basics.country)}
									{@render universityField('loop-university')}
								{/if}
								{#if isChapterSiteQuestion}
									{@render chapterSiteConsentField()}
								{:else}
									{@render chapterQuestionField(true, 4)}
									{@render gdprConsentField()}
								{/if}
								{#if onboardingLive && onboardingModeKnown}
									{#key turnstileNonce}
										<Turnstile bind:token={turnstileToken} />
									{/key}
								{/if}
								<button
									type="submit"
									class="primary"
									disabled={!consentGiven || chapterAnswerMissing || !ukPostcodeValid || !canSubmit}
								>
									{submitting ? msgs.onboarding_btn_signing_up : msgs.onboarding_btn_sign_me_up}
								</button>
							{/if}
						</form>
					</div>
				{/if}
				<p class="section-label">{msgs.onboarding_section_ways_to_help}</p>
			{/if}
			<ActionCards country={basics.country} />
			{@render confirmationFooter()}
		{:else if step === 3 && intent === 'volunteer'}
			<!-- Path C: native volunteer form -->
			<h2>{msgs.onboarding_volunteer_title}</h2>
			<p class="path-intro">{msgs.onboarding_volunteer_intro}</p>
			{@render checkboxConfirmations()}
			<form
				method="POST"
				action="/embed/onboarding-form?/submit"
				use:enhance={submitWith(
					() => (becomePayingMember ? window.open('', '_blank') : null),
					(_, popup) => {
						if (becomePayingMember && popup) {
							const params = new URLSearchParams({
								prefilled_email: basics.email,
								client_reference_id: recordId
							})
							popup.location.href = `${STRIPE_PAYMENT_LINK}?${params.toString()}`
						}
						step = 4
					}
				)}
			>
				{@render honeypotField('ob-nickname-4')}
				<input type="hidden" name="mode" value="contact" />
				<input type="hidden" name="intent" value="Volunteer" />
				<input type="hidden" name="volunteer_details" value="on" />
				<!-- The server writes Email subscription from this post every time, so a
				     post without this input clears the flag. Both forms that can update
				     the record have to carry it. -->
				{#if keepInformed}
					<input type="hidden" name="keep_informed" value="on" />
				{/if}
				{@render hiddenBasics()}
				{#if basics.country === 'United States'}
					<div class="field">
						<label class="field-label" for="vol-zip">{msgs.onboarding_field_zip}</label>
						<input
							type="text"
							id="vol-zip"
							name="zip_code"
							inputmode="numeric"
							maxlength="5"
							placeholder={msgs.onboarding_placeholder_zip}
							bind:value={volunteer.zipCode}
						/>
						<p class="helper">{msgs.onboarding_helper_zip}</p>
					</div>
				{/if}
				<div class="field">
					<label class="field-label" for="vol-discord">{msgs.onboarding_field_discord}</label>
					<input
						type="text"
						id="vol-discord"
						name="discord_username"
						bind:value={volunteer.discordUsername}
					/>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p class="helper">{@html msgs.onboarding_helper_discord}</p>
				</div>
				<div class="field">
					<label class="field-label" for="vol-phone">{msgs.onboarding_field_phone}</label>
					<div class="phone-row">
						<input
							type="text"
							class="dial-code"
							aria-label="International dialing code"
							placeholder={msgs.onboarding_placeholder_dial_code}
							bind:value={dialCode}
							oninput={() => (dialCodeEdited = true)}
						/>
						<input
							type="tel"
							id="vol-phone"
							class="phone-number"
							placeholder={msgs.onboarding_placeholder_phone}
							bind:value={volunteer.phone}
						/>
					</div>
					<input type="hidden" name="phone" value={fullPhone} />
				</div>
				<div class="field">
					<label class="field-label" for="vol-languages">{msgs.onboarding_field_languages}</label>
					<Combobox
						id="vol-languages"
						name="languages"
						options={languageOptions}
						multiple
						required
						placeholder={msgs.onboarding_placeholder_languages}
						bind:value={volunteer.languages}
					/>
					{#if volunteer.languages.includes('Other')}
						<input
							type="text"
							name="languages_other"
							placeholder={msgs.onboarding_placeholder_specify}
							aria-label={msgs.onboarding_placeholder_specify}
							bind:value={volunteer.languagesOther}
						/>
					{/if}
				</div>
				<div class="field">
					<label class="field-label" for="vol-discovery">{msgs.onboarding_field_discovery}</label>
					<select id="vol-discovery" name="discovery" bind:value={volunteer.discovery}>
						<option value="">{msgs.onboarding_placeholder_discovery}</option>
						{#each getDiscoveryOptions(msgs) as option (option.value)}
							<option value={option.value}>{option.label}</option>
						{/each}
					</select>
					{#if showDiscoverySpecify}
						<input
							type="text"
							name="discovery_specify"
							placeholder={msgs.onboarding_placeholder_specify}
							aria-label="How you found out about PauseAI, please specify"
							bind:value={volunteer.discoverySpecify}
						/>
					{/if}
				</div>
				<div class="field">
					<span class="field-label" id="vol-motivations-label">
						{msgs.onboarding_field_motivations}
					</span>
					<div role="group" aria-labelledby="vol-motivations-label">
						{@render selectCards('motivations', getMotivations(msgs), volunteer.motivations)}
					</div>
					{#if volunteer.motivations.includes('Other')}
						<input
							type="text"
							name="motivations_other"
							placeholder={msgs.onboarding_placeholder_specify}
							aria-label="Other motivation, please specify"
							bind:value={volunteer.motivationsOther}
						/>
					{/if}
				</div>
				<div class="field">
					<span class="field-label" id="vol-skills-label">{msgs.onboarding_field_skills}</span>
					<div role="group" aria-labelledby="vol-skills-label">
						{@render selectCards('skills', getSkills(msgs), volunteer.skills)}
					</div>
					{#if volunteer.skills.includes('Other')}
						<input
							type="text"
							name="skills_other"
							placeholder={msgs.onboarding_placeholder_specify}
							aria-label="Other skills, please specify"
							bind:value={volunteer.skillsOther}
						/>
					{/if}
				</div>
				<div class="field">
					<span class="field-label" id="vol-hours-label">{msgs.onboarding_field_hours}</span>
					<div class="select-card-grid" role="radiogroup" aria-labelledby="vol-hours-label">
						{#each getWeeklyHours(msgs) as option (option.value)}
							<button
								type="button"
								class="select-card"
								class:selected={volunteer.hours === option.value}
								role="radio"
								aria-checked={volunteer.hours === option.value}
								onclick={() => (volunteer.hours = option.value)}
							>
								<span class="radio-box" aria-hidden="true">
									<span class="radio-dot"></span>
								</span>
								{option.label}
							</button>
						{/each}
					</div>
					<input type="hidden" name="hours" value={volunteer.hours} />
				</div>
				<div class="paying-member-info">
					<span class="field-label">{msgs.onboarding_paying_member_heading}</span>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p>{@html msgs.onboarding_paying_member_description}</p>
					<label class="agreement">
						<input type="checkbox" name="become_paying_member" bind:checked={becomePayingMember} />
						<span class="checkbox-box" aria-hidden="true"></span>
						<span class="agreement-text">
							<!-- eslint-disable-next-line svelte/no-at-html-tags -->
							<span>{@html msgs.onboarding_become_paying_member}</span>
							<!-- eslint-disable-next-line svelte/no-at-html-tags -->
							<span class="agreement-sub">{@html msgs.onboarding_paying_member_donate_notice}</span>
						</span>
					</label>
				</div>
				<label class="agreement">
					<input
						type="checkbox"
						name="agree_volunteer"
						required
						bind:checked={agreements.volunteer}
					/>
					<span class="checkbox-box" aria-hidden="true"></span>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<span>{@html msgs.onboarding_agree_volunteer}</span>
				</label>
				<label class="agreement">
					<input type="checkbox" name="agree_conduct" required bind:checked={agreements.conduct} />
					<span class="checkbox-box" aria-hidden="true"></span>
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<span>{@html msgs.onboarding_agree_conduct}</span>
				</label>
				{#if onboardingLive && onboardingModeKnown}
					{#key turnstileNonce}
						<Turnstile bind:token={turnstileToken} />
					{/key}
				{/if}
				<div class="submit-group">
					<button type="submit" class="primary" disabled={!volunteerFormComplete || !canSubmit}>
						{submitting ? msgs.onboarding_btn_submitting : msgs.onboarding_btn_submit}
					</button>
					{#if becomePayingMember}
						<p class="submit-disclaimer">{msgs.onboarding_become_paying_member_disclaimer}</p>
					{/if}
				</div>
				<button type="button" class="back" onclick={() => goToStep(2)}>
					{msgs.onboarding_btn_back}
				</button>
			</form>
		{:else if step === 3 && intent === 'lead'}
			<!-- Path D: lead -->
			<div class="lead-check-inbox">
				<CheckInbox {msgs} />
			</div>
			<h2>{msgs.onboarding_lead_title(leadRole)}</h2>
			<p class="role-meta"><em>{msgs.onboarding_lead_meta}</em></p>
			{@render checkboxConfirmations()}
			<div class="role-description">
				<p>{msgs.onboarding_lead_intro}</p>
				{#if countryHasChapter}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p>{@html msgs.onboarding_lead_has_chapter(basics.country)}</p>
				{:else}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p>{@html msgs.onboarding_lead_check_chapter}</p>
				{/if}
				<h3>{msgs.onboarding_lead_what_you_do_title}</h3>
				<ul>
					<li>{msgs.onboarding_lead_do_1}</li>
					<li>{msgs.onboarding_lead_do_2}</li>
					<li>{msgs.onboarding_lead_do_3}</li>
					<li>{msgs.onboarding_lead_do_4}</li>
				</ul>
				<h3>{msgs.onboarding_lead_looking_for_title}</h3>
				<ul>
					<li>{msgs.onboarding_lead_looking_1}</li>
					<li>{msgs.onboarding_lead_looking_2}</li>
					<li>{msgs.onboarding_lead_looking_3}</li>
					<li>{msgs.onboarding_lead_looking_4}</li>
					<li>{msgs.onboarding_lead_looking_5}</li>
					<li>{msgs.onboarding_lead_looking_6}</li>
				</ul>
				<h3>{msgs.onboarding_lead_nice_to_have_title}</h3>
				<ul>
					<li>{msgs.onboarding_lead_nice_1}</li>
					<li>{msgs.onboarding_lead_nice_2}</li>
					<li>{msgs.onboarding_lead_nice_3}</li>
				</ul>
				<p>{msgs.onboarding_lead_imperfect}</p>
				<h3>{msgs.onboarding_lead_support_title}</h3>
				<p>{msgs.onboarding_lead_support}</p>
				<h3>{msgs.onboarding_lead_next_steps_title}</h3>
				<!-- eslint-disable-next-line svelte/no-at-html-tags -->
				<p>{@html msgs.onboarding_lead_next_steps}</p>
			</div>
			<LinkWithoutIcon class="apply-button" href={LEAD_APPLICATION_URL} target="_blank">
				{msgs.onboarding_lead_apply_btn}
			</LinkWithoutIcon>
			{@render confirmationFooter()}
		{:else if step === 4 && intent === 'volunteer'}
			<!-- Path C: confirmation -->
			<div class="confirmation">
				<CheckInbox {msgs} />
				<p>
					<strong>{msgs.onboarding_confirm_volunteer_title}</strong>
					{msgs.onboarding_confirm_volunteer_sub}
				</p>
				{@render checkboxConfirmations()}
				{@render nextStepBlock()}
				{@render confirmationFooter()}
			</div>
		{/if}
	</div>
</div>

<style>
	.onboarding-flow {
		max-width: 800px;
		margin: 0 auto;
		padding: 0.5rem 0 2rem 0;
		color: var(--text);
	}

	h2 {
		font-family: var(--font-heading);
		margin: 0;
	}

	.browse-banner {
		background-color: var(--bg-subtle);
		border: 2px solid var(--brand);
		border-radius: 12px;
		padding: 0.75rem 1.25rem;
		margin-bottom: 1.5rem;
		font-weight: 500;
	}

	.helper.us-note {
		border: 2px solid var(--brand);
		border-radius: 12px;
		margin: 0;
		padding: 0.75rem 1.25rem;
		font-size: 1rem;
		opacity: 1;
	}

	.form-card {
		background-color: var(--bg-subtle);
		padding: 2rem;
		border-radius: 32px;
		box-shadow: 0 4px 20px rgba(var(--black-rgb), 0.1);
		width: 100%;
		box-sizing: border-box;
	}

	form {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.75rem;
		width: 100%;
		max-width: none;
	}

	.field {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.35rem;
		border: none;
		padding: 0;
		margin: 0;
	}

	.field-label {
		margin-left: 0.5rem;
		font-size: 0.9rem;
		font-weight: 500;
		opacity: 0.9;
	}

	input[type='text'],
	input[type='email'],
	input[type='tel'],
	select {
		width: 100%;
		padding: 0.8rem 1.2rem;
		border: 1px solid var(--brand-subtle);
		border-radius: 20px;
		background-color: var(--bg);
		color: var(--text);
		font-family: var(--font-body);
		font-size: 1rem;
		box-sizing: border-box;
	}

	input:focus,
	select:focus {
		outline: 2px solid var(--brand);
		border-color: transparent;
	}

	select {
		appearance: none;
		background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
		background-repeat: no-repeat;
		background-position: right 1rem center;
		background-size: 1em;
	}

	.helper {
		margin: 0 0 0 0.5rem;
		font-size: 0.85rem;
		opacity: 0.75;
	}

	.helper.centered {
		margin: 0.25rem 0 0 0;
		text-align: center;
	}

	button.primary {
		background-color: var(--brand);
		color: white;
		border: none;
		padding: 0.8rem 3rem;
		border-radius: 50px;
		font-weight: bold;
		font-size: 1.1rem;
		font-family: var(--font-body);
		cursor: pointer;
		transition: opacity 0.2s;
		width: fit-content;
		align-self: center;
		margin-top: 0.5rem;
	}

	button.primary:hover:not(:disabled) {
		opacity: 0.9;
	}

	button.primary:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.browse-option {
		display: flex;
		flex-direction: column;
		align-items: center;
		margin-top: 0.5rem;
	}

	button.secondary {
		background: none;
		border: 2px solid var(--brand);
		color: var(--brand);
		padding: 0.6rem 2rem;
		border-radius: 50px;
		font-weight: bold;
		font-size: 1rem;
		font-family: var(--font-body);
		cursor: pointer;
	}

	button.secondary:hover {
		background-color: var(--bg);
	}

	button.back {
		background: none;
		border: none;
		color: var(--text);
		opacity: 0.7;
		font-family: var(--font-body);
		font-size: 0.95rem;
		cursor: pointer;
		align-self: center;
	}

	button.back:hover {
		opacity: 1;
		text-decoration: underline;
	}

	.submit-group {
		display: flex;
		flex-direction: column;
		align-items: stretch;
	}

	.submit-disclaimer {
		margin: 0.5rem 0 0;
		text-align: center;
		font-size: 0.85rem;
		opacity: 0.7;
	}

	.intent-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 1rem;
	}

	.intent-stack {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.intent-option {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
		padding: 1.25rem;
		background-color: var(--bg);
		border: 2px solid var(--brand-subtle);
		border-radius: 16px;
		cursor: pointer;
		text-align: left;
		font-family: var(--font-body);
		color: var(--text);
		transition: border-color 0.15s;
	}

	.intent-option:hover {
		border-color: var(--brand);
	}

	.intent-option.selected {
		border-color: var(--brand);
		outline: 2px solid var(--brand);
	}

	.intent-icon {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		font-size: 1.5rem;
	}

	.checkbox-box {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.3rem;
		height: 1.3rem;
		border: 2px solid var(--brand-subtle);
		border-radius: 6px;
		background-color: var(--bg);
		color: var(--bg);
		font-size: 0.95rem;
		font-weight: 700;
		line-height: 1;
	}

	/* Radio variant: circular, with a filled inner dot for the selected
	   option. Used for single-choice groups (e.g. "Want to do more?").
	   The dot is a centered element rather than a glyph so it stays
	   perfectly centered across fonts. */
	.radio-box {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 1.3rem;
		height: 1.3rem;
		border: 2px solid var(--brand-subtle);
		border-radius: 50%;
		background-color: var(--bg);
		line-height: 1;
	}

	.radio-dot {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background-color: transparent;
		transition: background-color 0.15s;
	}

	.intent-option.selected .radio-box,
	.select-card.selected .radio-box {
		border-color: var(--brand);
		background-color: var(--brand);
	}

	.intent-option.selected .radio-dot,
	.select-card.selected .radio-dot {
		background-color: var(--bg);
	}

	.intent-option.selected .checkbox-box,
	.select-card.selected .checkbox-box {
		border-color: var(--brand);
		background-color: var(--brand);
	}

	.select-card-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.5rem;
	}

	.select-card {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 0.75rem;
		background-color: var(--bg);
		border: 2px solid var(--brand-subtle);
		border-radius: 12px;
		cursor: pointer;
		text-align: left;
		font-family: var(--font-body);
		font-size: 0.9rem;
		color: var(--text);
		transition: border-color 0.15s;
	}

	.select-card:hover {
		border-color: var(--brand);
	}

	.select-card.selected {
		border-color: var(--brand);
	}

	.select-card .checkbox-box {
		flex-shrink: 0;
		width: 1.1rem;
		height: 1.1rem;
		font-size: 0.8rem;
	}

	.phone-row {
		display: flex;
		gap: 0.5rem;
	}

	.phone-row .dial-code {
		width: 5.5rem;
		flex-shrink: 0;
		text-align: center;
	}

	.phone-row .phone-number {
		flex: 1;
	}

	.agreement {
		position: relative;
		display: flex;
		/* global styles.css sets form label to flex-direction: column */
		flex-direction: row;
		align-items: center;
		gap: 0.6rem;
		cursor: pointer;
		font-size: 0.95rem;
	}

	.agreement-text {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}

	.agreement-sub {
		font-size: 0.8rem;
		opacity: 0.75;
		line-height: 1.4;
	}

	.paying-member-info .agreement {
		margin-top: 0.75rem;
	}

	.agreement input {
		position: absolute;
		width: 1px;
		height: 1px;
		opacity: 0;
		pointer-events: none;
	}

	.agreement .checkbox-box {
		flex-shrink: 0;
		width: 1.1rem;
		height: 1.1rem;
		font-size: 0.8rem;
	}

	.agreement input:checked + .checkbox-box {
		border-color: var(--brand);
		background-color: var(--brand);
	}

	.agreement input:checked + .checkbox-box::after {
		content: '✓';
	}

	.agreement input:focus-visible + .checkbox-box {
		outline: 2px solid var(--brand);
		outline-offset: 1px;
	}

	.intent-label {
		font-weight: bold;
		font-size: 1.05rem;
	}

	.intent-sub {
		font-size: 0.9rem;
		opacity: 0.8;
	}

	.path-intro {
		opacity: 0.85;
	}

	.paying-member-info {
		margin: 0.5rem 0 0;
		padding: 1rem 1.25rem;
		background-color: var(--bg-subtle);
		border: 1px solid var(--brand-subtle);
		border-radius: 12px;
	}

	.paying-member-info .field-label {
		display: block;
		margin: 0 0 0.5rem;
	}

	.paying-member-info p {
		margin: 0;
		font-size: 0.9rem;
		line-height: 1.5;
		opacity: 0.9;
	}

	.confirmation {
		text-align: center;
	}

	.confirmation p {
		max-width: 32rem;
		margin-left: auto;
		margin-right: auto;
	}

	.lead-check-inbox {
		margin-bottom: 2rem;
	}

	.confirmation-footer {
		margin-top: 2rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.5rem;
	}

	.section-label {
		font-weight: bold;
		font-size: 0.9rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		opacity: 0.7;
		margin: 0.75rem 0 0.5rem 0;
	}

	.confirmation-footer :global(.discord-button) {
		display: inline-block;
		background-color: var(--discord-blue);
		color: white;
		font-weight: bold;
		padding: 0.8rem 2rem;
		border-radius: 50px;
		text-decoration: none;
	}

	.confirmation-footer :global(.discord-button):hover {
		opacity: 0.9;
	}

	.form-card :global(.apply-button) {
		display: block;
		width: fit-content;
		margin: 1.5rem auto;
		background-color: var(--brand);
		color: white;
		font-weight: bold;
		padding: 0.8rem 2rem;
		border-radius: 50px;
		text-decoration: none;
	}

	.form-card :global(.apply-button):hover {
		opacity: 0.9;
	}

	.browse-header h2 {
		margin-bottom: 0.25rem;
	}

	.keep-informed {
		border: 2px solid var(--brand);
		border-radius: 16px;
		padding: 1.25rem;
		margin: 1rem 0 1.5rem 0;
		background-color: var(--bg);
	}

	.keep-informed h3 {
		margin-top: 0;
		font-family: var(--font-heading);
	}

	.signup-confirmations {
		margin: 1rem auto;
		padding: 0;
		max-width: 480px;
		list-style: none;
		text-align: left;
	}

	.signup-confirmations li {
		display: flex;
		align-items: baseline;
		gap: 0.6rem;
		padding: 0.4rem 0;
	}

	.confirm-tick {
		flex-shrink: 0;
		color: var(--brand);
		font-weight: 700;
	}

	.nudge {
		margin: 0;
		padding: 0.75rem 1rem;
		border-radius: 12px;
		background-color: var(--bg);
		border-left: 4px solid var(--brand);
		font-size: 0.95rem;
	}

	.inline-confirmation {
		border: 2px solid var(--brand);
		border-radius: 16px;
		padding: 1.5rem 1.25rem;
		margin: 1rem 0 1.5rem 0;
		background-color: var(--bg);
		text-align: center;
	}

	.inline-confirmation p {
		max-width: 32rem;
		margin: 0 auto;
	}

	.role-meta {
		margin-top: 0.5rem;
	}

	.role-description h3 {
		font-size: 1.1rem;
		margin-bottom: 0.25rem;
	}

	/* global reset strips list-style; restore bullets for content lists */
	.role-description ul {
		list-style: disc;
		padding-left: 1.5rem;
		margin: 0.5rem 0 1rem;
	}

	.role-description li {
		margin: 0.25rem 0;
	}

	.next-step {
		border: 2px solid var(--brand);
		border-radius: 16px;
		padding: 1rem 1.25rem;
		margin: 1.5rem auto;
		max-width: 32rem;
		text-align: left;
		background-color: var(--bg);
	}

	.next-step h3 {
		margin: 0 0 0.25rem 0;
		font-family: var(--font-heading);
		font-size: 1.1rem;
	}

	.next-step p {
		margin: 0 0 0.5rem 0;
		font-size: 0.95rem;
	}

	.next-step p:last-child {
		margin-bottom: 0;
	}

	.honey {
		display: none;
		opacity: 0;
		position: absolute;
		left: -9999px;
		height: 0;
		width: 0;
		overflow: hidden;
		z-index: -1;
	}

	@media (max-width: 600px) {
		.form-card {
			padding: 1.5rem;
		}

		.intent-grid,
		.select-card-grid {
			grid-template-columns: 1fr;
		}
	}
</style>
