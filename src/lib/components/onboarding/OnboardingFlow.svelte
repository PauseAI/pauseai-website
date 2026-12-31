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
	import ChapterListUnavailable from './ChapterListUnavailable.svelte'
	import CountryContactLine from './CountryContactLine.svelte'
	import ChapterContactLine from './ChapterContactLine.svelte'
	import SaveError from './SaveError.svelte'
	import Stepper from './Stepper.svelte'
	import CheckInbox from './CheckInbox.svelte'
	import { getMessages } from './i18n.svelte'
	import {
		chapterFor,
		chapterQuestion,
		chapterShareWording,
		inTouch,
		intentWording,
		onHostSite,
		waitsForChapterList,
		contactLineFor,
		forgetChapterLookup,
		privacyFooter,
		watchChapterLookup,
		followUp,
		leadOffer,
		type ChapterLookup,
		shownAnswer as answerShownFor
	} from './chapterShare'
	import {
		afterRecordGone,
		resumeChoices,
		chapterAnswerFor,
		forgetSignup,
		heldChapterAnswer,
		loadSignup as loadSavedSignup,
		posted,
		sameEmail,
		saveSignupFromPost,
		intentWordingAfter,
		resumedIntentKey,
		nextIntentBoxes,
		type IntentBoxes,
		droppedIntent,
		afterChapterAnswerMissing,
		failureMessage,
		confirmsChapterEmail,
		loadSignupFor,
		forgetChapterAnswer,
		type SavedChapterAnswer,
		type SavedSignup
	} from './signupResume'
	import { chapterIcon, countryFlag, loadFlagFont } from './countryFlag'
	import { turnstileSiteKey } from '$lib/turnstile'
	import { hasUniversities, isKnownUniversity, universityOptions } from '$lib/data/universities'
	import {
		COUNTRIES,
		COUNTRY_DIAL_CODES,
		DISCOVERY_SPECIFY_TRIGGERS,
		LANGUAGES,
		UK_POSTCODE_PATTERN,
		CONSENT_VERSION,
		asksChapterQuestion,
		isValidUKPostcode,
		getDiscoveryOptions,
		getMotivations,
		getSkills,
		getWeeklyHours,
		getIntentOptions,
		INTENT_VALUES,
		isConsentVersion,
		type ChapterAnswer,
		type IntentKey
	} from './options'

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
		offerBrowse = true,
		hostCountry = '',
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
		// Whether step 1 offers to skip signing up and browse actions instead. The
		// embed turns it off: a visitor on the host's page came there to join.
		offerBrowse?: boolean
		// On a chapter's own site, the /embed form's ?country=: the host chapter's
		// country. Where the visitor picks it, that chapter isn't called "a separate
		// organisation", as they are on its site already (Harry, 17 Dec). Empty off
		// the embed, or where the host doesn't say.
		hostCountry?: string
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
	// Retried while it fails, so a passing outage or a slow answer doesn't leave the
	// form without the chapter list for the whole visit.
	let stopChapterLookup: (() => void) | undefined
	function lookUpChapters(fresh = false) {
		stopChapterLookup?.()
		if (fresh) forgetChapterLookup()
		// Loading again: no box and no answer until the list arrives.
		chapterLookup = null
		stopChapterLookup = watchChapterLookup((lookup) => (chapterLookup = lookup))
	}
	onMount(() => {
		loadFlagFont()
		lookUpChapters()
		return () => stopChapterLookup?.()
	})
	onMount(async () => {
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
	// Step 2's Volunteer and Lead boxes, independent of each other. The row holds one
	// Intent, so Lead wins when both are ticked: its application covers volunteering.
	let volunteerTicked = $state(false)
	let leadTicked = $state(false)
	const intentBoxes: IntentBoxes = $derived({ volunteer: volunteerTicked, lead: leadTicked })
	function syncIntent() {
		intent = leadTicked ? 'lead' : volunteerTicked ? 'volunteer' : null
	}
	function setBoxes(boxes: IntentBoxes) {
		volunteerTicked = boxes.volunteer
		leadTicked = boxes.lead
		syncIntent()
	}
	function setIntent(next: IntentKey | null) {
		intent = next
		volunteerTicked = next === 'volunteer'
		leadTicked = next === 'lead'
	}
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
	// From picking the id up out of sessionStorage until a post succeeds. The
	// server (resumed=1) then treats the post as this form's signup.
	let resumed = false
	// Set when a create's 502 handed back the key and token of a signup CiviCRM did not confirm,
	// which may still have landed: the next post resends it under them (resumed, so it stays
	// this form's signup) and counts as the create when it succeeds.
	let unconfirmedCreate = $state(false)
	// The row this tab last posted under a version 3 wording.
	let postedV3: string | null = null
	// Never pre-checked on /join: marketing consent must be freely given, for
	// Volunteers/Leads too (operational volunteer comms ride legitimate interest).
	// It is the only chapter mail permission: the chapter answer below is not one.
	let keepInformed = $state(initialKeepInformed)
	// PauseAI Global's urgent alerts: its own unticked box (Harry, 15 Dec, after counsel),
	// on step 2 and the browse card, never pre-ticked or carried over.
	let urgentAlerts = $state(false)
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
	// The chapter list; null until loaded, and the question waits for it.
	let chapterLookup = $state.raw<ChapterLookup | null>(null)
	// The launch notice box (a country with no chapter yet), with the country it was
	// ticked for: another country starts unticked.
	let launchNoticeFor = $state<string | null>(null)
	let submitting = $state(false)
	// What the browse card's post sent, once it succeeds. The confirmation reads this, as the
	// card stays editable while it submits.
	let browseSent = $state.raw<{ urgentAlerts: boolean; chapter: string | null } | null>(null)
	// A Volunteer or Lead request that was not carried over, from a signup picked up again
	// (droppedIntent) or from another country: step 2 says so above its boxes.
	let dropped = $state<IntentKey | null>(null)
	// Keep the pickup through Back from the volunteer step, even after a successful update.
	let pickedUp = $state.raw<SavedSignup | null>(null)
	// The picked-up request was put on step 2 while the chapter list was unknown, so it is
	// judged again once the list is known.
	let pickupUnjudged = false
	// The country step 2's Volunteer and Lead boxes were last shown for. Their lines name who
	// gets the person's details there, so another country starts unticked.
	let boxesFor: string | null = null
	// Which of the two the person has ticked or unticked since the pick-up, in any country and
	// through later posts.
	let intentTouched: IntentBoxes = { volunteer: false, lead: false }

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

	// A link can carry the visitor's email (takeFromAddress); it arrives after
	// mount. Apply it once into an empty field, then never again — so it neither
	// clobbers typed input nor snaps back when the visitor clears it to fix a typo.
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

	// Before the list arrives, the chapters the form knows without it are named, so
	// the UK and France never see the hedged lines first.
	const countryChapter = $derived(chapterFor(basics.country, chapterLookup))
	const chapter = $derived(countryChapter?.name ?? null)
	const separate = $derived(countryChapter?.separate ?? false)
	const onChapterSite = $derived(onHostSite(hostCountry, basics.country, chapterLookup))
	const launchNotice = $derived(launchNoticeFor === basics.country)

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
	// Unlike the direct /subscribe continuation, a pickup keeps Back, the
	// privacy notice and /join's recovery after a 410.
	const resumedChoices = $derived(
		mode === 'contact' && pickedUp && pickedUpFor && sameEmail(pickedUpFor, basics.email)
			? resumeChoices(pickedUp, basics.country, intent)
			: null
	)
	const showEmailChoices = $derived(!isContinuation && !resumedChoices)
	const emailSubscription = $derived(resumedChoices?.keepInformed ?? keepInformed)
	const finishWithoutPost = $derived(resumedChoices?.finishWithoutPost)
	const askChapter = $derived(
		(showEmailChoices || (isContinuation && reaskChapter && rowAnswer === null)) &&
			COUNTRIES.includes(basics.country) &&
			asksChapterQuestion(basics.country)
	)
	// The chapter's email box (docs/join-form-flow.md, "Email consents"), on step 2
	// and the browse form. Where the country has no named chapter it shows nothing
	// and posts a No with a note saying so.
	// The list couldn't be read and the country's chapter isn't one the form knows
	// without it: no box, no answer and no Volunteer or Lead line, and the signup waits
	// for the list (ChapterListUnavailable; Harry, 17 Dec).
	// The contact line with the email boxes where the country's rules ask for one (Canada).
	const countryContact = $derived(contactLineFor(msgs, basics.country))
	const chapterUnavailable = $derived(
		askChapter && waitsForChapterList(basics.country, chapterLookup)
	)
	const chapterQ = $derived(
		askChapter && chapterLookup && !chapterUnavailable
			? chapterQuestion(
					msgs,
					'box',
					basics.country,
					chapter,
					chapterLookup.failed,
					separate,
					onChapterSite
				)
			: null
	)
	// Unticked is a No, so once the box is known there is always an answer; only the
	// chapter lookup can hold the submit back.
	const answerForCountry = $derived(
		answerShownFor(
			chapterQ,
			chapterChoice?.country === basics.country ? chapterChoice.answer : null
		)
	)
	const chapterAnswerMissing = $derived(askChapter && !answerForCountry)
	const chapterWording = $derived(
		chapterQ && answerForCountry ? chapterShareWording(chapterQ, answerForCountry) : ''
	)
	// Whether the person ticked the chapter's email box on this form, for the
	// confirmation. A row's earlier answer may be version 2's, which meant sharing only.
	// Taken when the post starts: once it succeeds the row holds the answer, and the
	// box (and with it askChapter) is gone before the confirmation renders.
	const chapterEmailTicked = $derived(!!chapter && askChapter && answerForCountry === 'yes')
	let chapterEmailAgreed = $state(false)
	// Step 2 needs at least one box ticked, never a particular one.
	const anyTicked = $derived(
		keepInformed ||
			urgentAlerts ||
			answerForCountry === 'yes' ||
			(chapterQ?.kind === 'none' && !!chapterQ.yes && launchNotice) ||
			volunteerTicked ||
			leadTicked ||
			basics.newsletter
	)

	// Who follows up on Volunteer and Lead (inTouch): the chapter where there is one,
	// unknown while the list can't be read, and PauseAI Global otherwise; never a
	// chapter in the US, which has none (Harry, 14 Dec).
	const contact = $derived(
		followUp(
			basics.country,
			chapter,
			chapterLookup !== null && !chapterLookup.failed,
			separate,
			onChapterSite
		)
	)
	// Volunteer or Lead ticked while who follows up isn't known (the list loading or
	// unreadable, as on the /subscribe continuation, which asks no chapter box): the
	// submit waits, as their line can't say who will contact the person yet.
	// Whether this post's details go to the chapter: its box ticked (or a stored Yes
	// where the box isn't asked), or Volunteer or Lead where an incorporated chapter
	// follows up. On its own site the footer then names both (privacyFooter).
	const sharesWithChapter = $derived(
		answerForCountry === 'yes' ||
			(!askChapter && rowAnswer === 'yes') ||
			((volunteerTicked || leadTicked) && !!contact.chapter)
	)
	const intentWaitsForList = $derived(
		asksChapterQuestion(basics.country) && contact.unknown && (volunteerTicked || leadTicked)
	)
	const listUnreadable = $derived(
		chapterUnavailable || (intentWaitsForList && waitsForChapterList(basics.country, chapterLookup))
	)
	const lead = $derived(leadOffer(contact, countryChapter))
	// The US: no chapter, no Volunteer or Lead boxes; the form points to People for a
	// Pause instead (onboarding_us_note), on step 1 and on a /subscribe continuation.
	const isUS = $derived(!asksChapterQuestion(basics.country))

	// Irina's Notion application form, which asks for more than an email did, to
	// filter out unserious requests.
	const LEAD_APPLICATION_URL =
		'https://pauseai-global.notion.site/943470de3ef7415e8d70948d0763cf35?pvs=105'

	const languageOptions = LANGUAGES.map((l) => ({ label: l.display, value: l.stored }))

	const showDiscoverySpecify = $derived(DISCOVERY_SPECIFY_TRIGGERS.includes(volunteer.discovery))

	// The browse card on a signup that already exists for this email (held, or about to
	// be picked up) sends only PauseAI Global's email choice: the server leaves the row's
	// Volunteer, Lead and chapter answers as they are, so the card shows no chapter box.
	// Not while a create is being resent after an unconfirmed save: that post is a create.
	const browseHeld = $derived(
		!unconfirmedCreate &&
			((!!recordId && (pickedUpFor === null || sameEmail(pickedUpFor, basics.email))) ||
				!!savedFor(basics.email))
	)

	function startBrowse() {
		mode = 'browse'
		setIntent(null)
		goToStep(3)
	}

	function toggleIn(list: string[], value: string) {
		const index = list.indexOf(value)
		if (index >= 0) list.splice(index, 1)
		else list.push(value)
	}

	function savedFor(email: string): SavedSignup | null {
		const saved = loadSavedSignup(email)
		// A stub-mode id (a preview before going live) names no Airtable row.
		if (!saved || (onboardingLive && saved.recordId.startsWith('stub-'))) return null
		return saved
	}

	function resume(email: string) {
		const saved = savedFor(email)
		if (!saved) return
		recordId = saved.recordId
		recordToken = saved.recordToken
		pickedUpFor = email
		pickedUp = saved
		boxesFor = null
		intentTouched = { volunteer: false, lead: false }
		resumed = true
		// Fresh choices start unticked. A pickup carries the saved subscription
		// separately, so a change of country never preselects it.
		keepInformed = false
		urgentAlerts = false
		rowChapterAnswer = saved.chapterAnswer
	}

	// Another address starts a signup of its own: nothing kept for the previous
	// one carries over, the opt-in least of all.
	function startOverUnlessFor(email: string): boolean {
		if (!recordId || pickedUpFor === null || sameEmail(pickedUpFor, email)) return false
		dropRecord()
		keepInformed = initialKeepInformed
		urgentAlerts = false
		return true
	}

	function dropRecord() {
		recordId = ''
		recordToken = ''
		pickedUpFor = null
		dropped = null
		pickedUp = null
		pickupUnjudged = false
		// Not boxesFor: a 410 leaves the boxes ticked, and they are still for that country.
		resumed = false
		unconfirmedCreate = false
		rowChapterAnswer = null
	}

	// Step 2's boxes for the picked-up request, in the country now chosen.
	function applyPickup(picked: SavedSignup) {
		pickupUnjudged = contact.unknown
		const kept = resumedIntentKey(picked, basics.country, contact)
		setBoxes(nextIntentBoxes(intentBoxes, intentTouched, kept))
		// A tick just lost to a change of country is the later request, so it stays the one
		// named; a box the person set themselves is not lost.
		const lost = droppedIntent(picked, basics.country, contact)
		if (lost && !intentTouched[lost]) dropped ??= lost
		// Ticked here, so there is nothing to tick again.
		if (dropped === intent) dropped = null
	}

	$effect(() => {
		// `pickupUnjudged` isn't reactive, so the others have to be read before it.
		if (step === 2 && pickedUp && !contact.unknown && pickupUnjudged) applyPickup(pickedUp)
	})

	function continueToIntent(event: SubmitEvent) {
		event.preventDefault()
		if (startOverUnlessFor(basics.email)) setIntent(null)
		if (!recordId) resume(basics.email)
		if (boxesFor !== basics.country) {
			boxesFor = basics.country
			// A request ticked again from the pick-up is older than a tick already lost.
			if (intent && intentTouched[intent]) dropped = intent
			else dropped ??= intent
			setIntent(null)
			if (pickedUp) applyPickup(pickedUp)
		}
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
		onSuccess: (data: Record<string, unknown> | undefined, startValue: T) => void,
		onFailure?: (startValue: T) => void
	): SubmitFunction {
		return ({ formData, cancel }) => {
			// The disabled button only lands on the next render; a second submit
			// before then would post without the id the first one is about to return.
			if (submitting || (step === 2 && finishWithoutPost)) {
				cancel()
				return
			}
			const email = posted(formData, 'email')
			startOverUnlessFor(email)
			// The browse form collects its own email, so it can only resume here. It
			// always posts Act now, which must not lower a Volunteer or Lead row.
			// The browse card picks a saved signup up again only when it submits.
			if (posted(formData, 'mode') === 'browse' && !recordId) {
				resume(email)
				// The card's own tick, which picking the signup up would otherwise clear.
				urgentAlerts = posted(formData, 'urgent_alerts') === 'on'
			}
			// A browse post on a signup that exists leaves its request as it was (the server
			// doesn't write Intent), so the saved copy keeps it too.
			const browseHeldPost =
				posted(formData, 'mode') === 'browse' && !!recordId && !unconfirmedCreate
			// The copy for the posted email, or the row's under its earlier email (the card
			// can change it), which then moves to the new one.
			const heldBefore = browseHeldPost ? (savedFor(email) ?? loadSignupFor(recordId)) : null
			// A create resent after an unconfirmed save is still a create, browse card or not.
			if (unconfirmedCreate) formData.set('create_retry', '1')
			// The row follows version 3 if this form saved it under a version 3 wording, or
			// this tab posted it so (in case storage is blocked or the copy expired).
			if (
				browseHeldPost &&
				(isConsentVersion(heldBefore?.consentVersion) || postedV3 === recordId)
			) {
				formData.set('held_v3', '1')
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
			// is passed to onSuccess or onFailure so it can act on it (e.g. navigate
			// the already-opened popup to its final URL once the record id is known,
			// or close it).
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
						// The row now holds what this post wrote, so there is no request to tick again.
						dropped = null
						resumed = false
						if (pickedUp && !browseHeldPost) {
							pickedUp = resumedChoices
								? {
										...pickedUp,
										intent: intent ? INTENT_VALUES[intent] : 'None',
										intentWording: intentWordingAfter(formData, pickedUp.intentWording)
									}
								: null
						}
						if (isConsentVersion(posted(formData, 'consent_version')) && !browseHeldPost) {
							postedV3 = recordId
						}
						// A browse post on a signup with no saved copy (expired, or another email)
						// leaves the request unknown here: nothing is saved over it.
						if (!browseHeldPost || heldBefore) {
							rowChapterAnswer = saveSignupFromPost(
								formData,
								recordId,
								recordToken,
								rowChapterAnswer,
								heldBefore ?? undefined
							)
						}
					}
					onSuccess(result.data, startValue)
				} else if (result.type === 'failure') {
					// 410: the row behind recordId no longer exists, or the post carried
					// no valid continuation token for it. Any other failure, an outage
					// included, keeps the id, or the retry would duplicate.
					// A US Volunteer or Lead request (a form state from before): drop it and go back
					// to step 2, which shows the US note in its place.
					if (result.status === 400 && result.data?.usVolunteering === true) {
						setIntent(null)
						if (mode === 'contact') step = 2
					}
					// Not for the browse card on an existing signup, which sent no chapter answer
					// and so changed none: the saved one stands.
					if (
						result.status === 400 &&
						result.data?.chapterAnswerMissing === true &&
						!browseHeldPost
					) {
						rowChapterAnswer = null
						chapterChoice = null
						launchNoticeFor = null
						forgetChapterAnswer()
						pickedUp = null
						reaskChapter = true
						if (afterChapterAnswerMissing(mode) === 'step-2') step = 2
					}
					saveError = failureMessage(result.data, msgs, browseHeldPost)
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
						launchNoticeFor = null
						const next = afterRecordGone(mode, isContinuation)
						if (next === 'step-1') step = 1
						else if (next === 'signup-form') onRecordGone?.(saveError)
					}
				} else {
					saveError = msgs.onboarding_error_unexpected
				}
				if (result.type !== 'success') onFailure?.(startValue)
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
	{#if showEmailChoices && basics.newsletter}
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
	{#if showEmailChoices && (keepInformed || urgentAlerts || chapterEmailAgreed || basics.newsletter)}
		<ul class="signup-confirmations">
			{#if keepInformed}
				<li>
					<span class="confirm-tick" aria-hidden="true">✓</span>
					{msgs.onboarding_confirm_keep_informed}
				</li>
			{/if}
			{#if urgentAlerts}
				<li>
					<span class="confirm-tick" aria-hidden="true">✓</span>
					{msgs.onboarding_confirm_urgent_alerts}
				</li>
			{/if}
			{#if chapterEmailAgreed && chapter}
				<li>
					<span class="confirm-tick" aria-hidden="true">✓</span>
					{msgs.onboarding_confirm_chapter_email(chapter)}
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
	{#if chapterUnavailable}
		<ChapterListUnavailable {msgs} onRetry={() => lookUpChapters(true)} />
	{:else if chapterQ}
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
			bind:launchNotice={
				() => launchNotice, (ticked: boolean) => (launchNoticeFor = ticked ? basics.country : null)
			}
		/>
		<!-- The continuation's re-asked box: PauseAI Global's Canada line is stored with
		     its wording, so it shows here too (the browse card shows it with its boxes). -->
		{#if isContinuation && countryContact && chapterQ.kind === 'box'}
			<CountryContactLine contact={countryContact} />
		{/if}
	{/if}
{/snippet}

<!-- Named by its label alone and described by the line under it, so a screen reader
     reads the label, then the notice once, and not the emoji.
     Disabled while submitting: the response picks the next step from the ticks, which
     have to be the ones that were posted. -->
{#snippet choiceBox(
	id: string,
	icon: string,
	label: string,
	sub: string,
	checked: boolean,
	toggle: () => void
)}
	<button
		type="button"
		class="intent-option"
		class:selected={checked}
		role="checkbox"
		aria-checked={checked}
		aria-labelledby="{id}-label"
		aria-describedby={sub ? `${id}-sub` : undefined}
		disabled={submitting}
		onclick={toggle}
	>
		<span class="checkbox-box" aria-hidden="true">{checked ? '✓' : ''}</span>
		<span class="intent-text">
			<span class="intent-label">
				<span class="intent-icon" aria-hidden="true">{icon}</span>
				<span id="{id}-label">{label}</span>
			</span>
			{#if sub}
				<span class="intent-sub" id="{id}-sub">{sub}</span>
			{/if}
		</span>
	</button>
{/snippet}

{#snippet gdprConsentField()}
	<label class="agreement">
		<input type="checkbox" name="agree_gdpr" required bind:checked={gdprConsent} />
		<span class="checkbox-box" aria-hidden="true"></span>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		<span>{@html msgs.onboarding_gdpr_consent}</span>
	</label>
{/snippet}

<!-- The second paragraph links to the actions list; leave it out where the cards follow. -->
{#snippet nextStepBlock(actionsLink = true)}
	<div class="next-step">
		<h3>{msgs.onboarding_next_step_title}</h3>
		<!-- eslint-disable-next-line svelte/no-at-html-tags -->
		<p>{@html msgs.onboarding_next_step_p1}</p>
		{#if actionsLink}
			<!-- eslint-disable-next-line svelte/no-at-html-tags -->
			<p>{@html msgs.onboarding_next_step_p2}</p>
		{/if}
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
	{#if mode === 'browse' && !browseSent}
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
					<!-- Step 1 gates on native validation (pattern, optional), like the
					     name/email/city fields above it, so the browser can explain an
					     invalid postcode on submit. The chapter's email box is on step 2. -->
					<button type="submit" class="primary">
						{msgs.onboarding_btn_continue}
					</button>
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
					() => (chapterEmailAgreed = chapterEmailTicked),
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
				{#if emailSubscription}
					<input type="hidden" name="keep_informed" value="on" />
				{/if}
				{#if urgentAlerts && showEmailChoices}
					<input type="hidden" name="urgent_alerts" value="on" />
				{/if}
				<input type="hidden" name="consent_version" value={CONSENT_VERSION} />
				<!-- What a Volunteer or Lead tick agreed to, as shown: the sender named in its
				     line may email the person about it (Intent wording). -->
				{#if !isUS && !contact.unknown && (volunteerTicked || leadTicked)}
					<input
						type="hidden"
						name="intent_wording"
						value={intentWording(msgs, intentBoxes, contact)}
					/>
				{/if}
				{#if resumedChoices}
					<input type="hidden" name="intent_only" value="1" />
				{:else if showEmailChoices}
					<!-- This post shows the consent boxes: the server stamps its answers. -->
					<input type="hidden" name="consent_shown" value="1" />
				{/if}
				<!-- Step 2 shows the privacy notice (the footer's policy link) and asks no
				     agreement: the record says the notice was shown, not agreed (Harry,
				     17 Dec). Only at least one box is required. -->
				{#if !isContinuation}
					<input type="hidden" name="privacy_notice_shown" value="1" />
				{/if}
				<h2 id="choices-heading">{msgs.onboarding_step2_heading}</h2>
				{#if resumedChoices}
					<p class="helper">{msgs.onboarding_saved_choices}</p>
				{/if}
				<!-- One unticked box per thing the person can ask for, each independent:
				     the chapter's email (naming it, and saying it gets their details), PauseAI
				     Global's email, volunteering, leading, and the Substack
				     (docs/join-form-flow.md, "Email consents"). -->
				<div class="intent-stack" role="group" aria-labelledby="choices-heading">
					<!-- The chapter's box can appear once the chapter list arrives; announced. -->
					<div class="chapter-slot" aria-live="polite">
						{#if showEmailChoices && chapterQ?.kind === 'box'}
							{@render choiceBox(
								'ob-choice-chapter',
								chapterIcon(basics.country, countryChapter),
								chapterQ.yes,
								chapterQ.body,
								answerForCountry === 'yes',
								() =>
									(chapterChoice = {
										country: basics.country,
										answer: answerForCountry === 'yes' ? 'no' : 'yes'
									})
							)}
							{#if chapterQ.chapterContact}
								<ChapterContactLine line={chapterQ.chapterContact} />
							{/if}
						{/if}
						{#if showEmailChoices && chapterQ?.kind === 'none' && chapterQ.yes}
							{@render choiceBox(
								'ob-choice-launch',
								countryFlag(basics.country),
								chapterQ.yes,
								chapterQ.body,
								launchNotice,
								() => {
									launchNoticeFor = launchNotice ? null : basics.country
								}
							)}
						{/if}
					</div>
					{#if showEmailChoices}
						{@render choiceBox(
							'ob-choice-global',
							'🔔',
							msgs.onboarding_intent_keep_informed_label,
							'',
							keepInformed,
							() => (keepInformed = !keepInformed)
						)}
						{@render choiceBox(
							'ob-choice-urgent',
							'🚨',
							msgs.onboarding_urgent_alerts_label,
							msgs.onboarding_urgent_alerts_sub,
							urgentAlerts,
							() => (urgentAlerts = !urgentAlerts)
						)}
						{@render choiceBox(
							'ob-choice-newsletter',
							'📰',
							msgs.onboarding_intent_newsletter_label,
							msgs.onboarding_intent_newsletter_sub,
							basics.newsletter,
							() => (basics.newsletter = !basics.newsletter)
						)}
						<!-- Under the email boxes, not Volunteer and Lead, which aren't subscriptions. -->
						{#if countryContact}
							<!-- Canada's CASL: the sender's contact details and the unsubscribe note. -->
							<CountryContactLine contact={countryContact} />
						{:else}
							<p class="helper">{msgs.onboarding_unsubscribe_any}</p>
						{/if}
					{/if}
					{#if dropped && !isUS && !leadTicked && (dropped === 'lead' || !volunteerTicked)}
						<p class="helper">
							{msgs.onboarding_request_tick_again(dropped === 'lead' ? 'Lead' : 'Volunteer')}
						</p>
					{/if}
					{#if isUS}
						<!-- No Volunteer or Lead boxes in the US: People for a Pause organises
						     volunteering there, and no US data goes to it (Harry, 14 Dec). -->
						<!-- eslint-disable-next-line svelte/no-at-html-tags -->
						<p class="helper us-note">{@html msgs.onboarding_us_note}</p>
					{/if}
					{#each isUS ? [] : intentOptions as option (option.key)}
						{@render choiceBox(
							`ob-choice-${option.key}`,
							option.icon,
							option.label,
							inTouch(msgs, option.key, contact),
							option.key === 'volunteer' ? volunteerTicked : leadTicked,
							() => {
								intentTouched[option.key] = true
								if (option.key === 'volunteer') volunteerTicked = !volunteerTicked
								else leadTicked = !leadTicked
								syncIntent()
							}
						)}
					{/each}
				</div>
				{#if !isContinuation}
					<!-- What the chapter box posts: its answer and wording. A post without
					     one (the box not asked, as for a row that already holds an answer
					     for this country) leaves the row's alone. -->
					{#if chapterQ && answerForCountry}
						<input type="hidden" name="chapter_share" value={answerForCountry} />
						<input type="hidden" name="chapter_share_wording" value={chapterWording} />
					{/if}
					{#if chapterQ?.kind === 'none' && chapterQ.yes && launchNotice}
						<input type="hidden" name="chapter_launch_notice" value="on" />
					{/if}
					<p class="helper">
						<!-- eslint-disable-next-line svelte/no-at-html-tags -->
						{@html privacyFooter(msgs, chapter, separate, onChapterSite, sharesWithChapter)}
					</p>
				{:else}
					<!-- Only after the server found no answer for the row's country. -->
					{@render chapterQuestionField(true, 3, msgs.onboarding_chapter_section_label)}
				{/if}
				<!-- The continuation's re-asked box (chapterQuestionField) shows its own. -->
				{#if listUnreadable && !(isContinuation && chapterUnavailable)}
					<ChapterListUnavailable {msgs} onRetry={() => lookUpChapters(true)} />
				{:else if chapterAnswerMissing || intentWaitsForList}
					<p class="helper centered">{msgs.onboarding_chapter_loading}</p>
				{:else if showEmailChoices && !anyTicked}
					<p class="helper centered" id="ob-tick-one">{msgs.onboarding_at_least_one}</p>
				{/if}
				<!-- A US /subscribe continuation has nothing to send: it only points to
				     People for a Pause. -->
				{#if finishWithoutPost}
					<button type="button" class="primary" onclick={() => goToStep(3)}>
						{msgs.onboarding_finish_unchanged}
					</button>
				{:else if !(isContinuation && isUS)}
					{#if onboardingLive && onboardingModeKnown}
						{#key turnstileNonce}
							<Turnstile bind:token={turnstileToken} />
						{/key}
					{/if}
					<button
						type="submit"
						class="primary"
						disabled={(isContinuation ? !intent : showEmailChoices && !anyTicked) ||
							chapterAnswerMissing ||
							intentWaitsForList ||
							!canSubmit}
						aria-describedby={!chapterAnswerMissing && showEmailChoices && !anyTicked
							? 'ob-tick-one'
							: undefined}
					>
						{submitting
							? msgs.onboarding_btn_submitting
							: isContinuation || intent
								? msgs.onboarding_btn_continue
								: msgs.onboarding_btn_submit}
					</button>
				{/if}
				{#if !isContinuation}
					<!-- Not while submitting: the response sets the step itself, without
					     continueToIntent's check of the country. -->
					<button type="button" class="back" disabled={submitting} onclick={() => goToStep(1)}>
						{msgs.onboarding_btn_back}
					</button>
				{/if}
			</form>
		{:else if step === 3 && !intent}
			<!-- Path A: confirmation, or the browse landing; both lead on to the actions -->
			{#if mode === 'contact'}
				<div class="confirmation">
					<CheckInbox {msgs} />
					{@render checkboxConfirmations()}
					{@render nextStepBlock(false)}
				</div>
			{:else}
				<div class="browse-header">
					<h2>{msgs.onboarding_browse_header_title}</h2>
					<p>
						{msgs.onboarding_browse_header_sub}
					</p>
				</div>
				{#if browseSent}
					<div class="inline-confirmation">
						<CheckInbox {msgs} />
						<p>{msgs.onboarding_confirm_keep_informed}</p>
						{#if browseSent.urgentAlerts}
							<p>{msgs.onboarding_confirm_urgent_alerts}</p>
						{/if}
						{#if browseSent.chapter}
							<p>{msgs.onboarding_confirm_chapter_email(browseSent.chapter)}</p>
						{/if}
					</div>
				{:else}
					<div class="keep-informed">
						<h3>{msgs.onboarding_browse_keep_informed_title}</h3>
						<form
							method="POST"
							action="/embed/onboarding-form?/submit"
							use:enhance={submitWith(
								() => ({
									urgentAlerts,
									chapter: confirmsChapterEmail(browseHeld, chapterEmailTicked) ? chapter : null
								}),
								(_, sent) => (browseSent = sent)
							)}
						>
							{@render honeypotField('ob-nickname-3')}
							<input type="hidden" name="mode" value="browse" />
							<input type="hidden" name="intent" value="Act now" />
							<input type="hidden" name="keep_informed" value="on" />
							<input type="hidden" name="consent_version" value={CONSENT_VERSION} />
							<input type="hidden" name="consent_shown" value="1" />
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
								<!-- On a signup that exists the card saves only the email choice (with the
								     name and email), so it doesn't ask for what it wouldn't save. -->
								{#if !browseHeld}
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
									{@render chapterQuestionField(true, 4)}
								{/if}
								<label class="agreement">
									<input type="checkbox" name="urgent_alerts" bind:checked={urgentAlerts} />
									<span class="checkbox-box" aria-hidden="true"></span>
									<span>
										{msgs.onboarding_urgent_alerts_label}<br />
										<small>{msgs.onboarding_urgent_alerts_sub}</small>
									</span>
								</label>
								{#if countryContact}
									<CountryContactLine contact={countryContact} />
								{/if}
								{@render gdprConsentField()}
								{#if onboardingLive && onboardingModeKnown}
									{#key turnstileNonce}
										<Turnstile bind:token={turnstileToken} />
									{/key}
								{/if}
								<button
									type="submit"
									class="primary"
									disabled={!gdprConsent ||
										(chapterAnswerMissing && !browseHeld) ||
										(!browseHeld && !ukPostcodeValid) ||
										!canSubmit}
								>
									{submitting ? msgs.onboarding_btn_signing_up : msgs.onboarding_btn_sign_me_up}
								</button>
							{/if}
						</form>
					</div>
				{/if}
			{/if}
			<p class="section-label">{msgs.onboarding_section_ways_to_help}</p>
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
						if (popup) {
							const params = new URLSearchParams({
								prefilled_email: basics.email,
								client_reference_id: recordId
							})
							popup.location.href = `${STRIPE_PAYMENT_LINK}?${params.toString()}`
						}
						step = 4
					},
					(popup) => popup?.close()
				)}
			>
				{@render honeypotField('ob-nickname-4')}
				<input type="hidden" name="mode" value="contact" />
				<input type="hidden" name="intent" value="Volunteer" />
				<input type="hidden" name="volunteer_details" value="on" />
				<!-- Every post names the rules it follows: CiviCRM takes the create-only
				     fields (Form version) from whichever post creates the contact. -->
				<input type="hidden" name="consent_version" value={CONSENT_VERSION} />
				<!-- The server writes Email subscription from this post every time, so a
				     post without this input clears the flag. Both forms that can update
				     the record have to carry it. -->
				{#if emailSubscription}
					<input type="hidden" name="keep_informed" value="on" />
				{/if}
				{@render hiddenBasics()}
				<!-- Kept for a US row already on this step from before 14 Dec; a new US
				     signup can't reach it, and the server refuses a US Volunteer post. -->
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
				<!-- Not while submitting: the confirmation this post leads to needs Volunteer
				     still ticked. -->
				<button type="button" class="back" disabled={submitting} onclick={() => goToStep(2)}>
					{msgs.onboarding_btn_back}
				</button>
			</form>
		{:else if step === 3 && intent === 'lead'}
			<!-- Path D: lead -->
			<div class="lead-check-inbox">
				<CheckInbox {msgs} />
			</div>
			<h2>{msgs.onboarding_lead_title(lead.role)}</h2>
			<p class="role-meta"><em>{msgs.onboarding_lead_meta}</em></p>
			{@render checkboxConfirmations()}
			{#if volunteerTicked}
				<p>{msgs.onboarding_lead_also_volunteer}</p>
			{/if}
			<div class="role-description">
				<p>{msgs.onboarding_lead_intro}</p>
				{#if lead.note === 'has-chapter'}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p>{@html msgs.onboarding_lead_has_chapter(basics.country)}</p>
				{:else if lead.note === 'check-chapter'}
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
				{#if contact.chapter}
					<!-- Plain text: it carries the chapter's name. -->
					<p>{msgs.onboarding_lead_next_steps_chapter(contact.chapter)}</p>
				{:else if contact.unknown}
					<p>{msgs.onboarding_lead_next_steps_unknown}</p>
				{:else}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					<p>{@html msgs.onboarding_lead_next_steps}</p>
				{/if}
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
		overflow-wrap: anywhere;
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

	/* The site's link colour is too light on the card at this size and opacity. The same rule
	   is in ChapterContactLine and CountryContactLine. */
	.helper :global(a),
	.agreement-sub :global(a) {
		color: inherit;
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

	button.back:disabled,
	.intent-option:disabled {
		cursor: not-allowed;
	}

	button.back:hover:not(:disabled) {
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
		gap: 0.6rem;
	}

	/* Kept in the page for aria-live, without a gap when it holds no box. */
	.chapter-slot:empty {
		margin-bottom: -0.6rem;
	}

	.intent-option {
		display: flex;
		align-items: flex-start;
		width: 100%;
		gap: 0.75rem;
		padding: 1rem;
		background-color: var(--bg);
		border: 1px solid var(--brand-subtle);
		border-radius: 16px;
		cursor: pointer;
		text-align: left;
		font-family: var(--font-body);
		color: var(--text);
		transition: border-color 0.15s;
	}

	.intent-option:hover:not(:disabled) {
		border-color: var(--brand);
	}

	.intent-option.selected {
		border-color: var(--brand);
		outline: 2px solid var(--brand);
	}

	.intent-text {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.checkbox-box {
		display: inline-flex;
		flex-shrink: 0;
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
		border: 1px solid var(--brand-subtle);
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
		box-shadow: inset 0 0 0 1px var(--brand);
	}

	.select-card .checkbox-box {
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
		min-width: 0;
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

	/* The flag font is only there on browsers without flag emoji (loadFlagFont). */
	.intent-icon {
		font-family: 'Twemoji Country Flags', var(--font-body);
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
			padding: 1.25rem 1rem;
			border-radius: 20px;
		}

		.intent-label {
			font-size: 0.95rem;
		}

		.intent-sub {
			font-size: 0.8rem;
		}

		.intent-grid,
		.select-card-grid {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 420px) {
		.intent-option {
			gap: 0.5rem;
			padding: 0.75rem 0.625rem;
		}
	}

	@media (max-width: 330px) {
		.form-card {
			padding-inline: 0.5rem;
		}
	}
</style>
