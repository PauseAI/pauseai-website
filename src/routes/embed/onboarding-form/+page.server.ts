// Onboarding submit action, shared by /join (step 2, browse signup, step 3
// volunteer update), /embed/onboarding-form (the iframeable wrapper around the
// same component) and /subscribe (signup, then its "do more" hand-off).
//
// docs/join-form-flow.md maps the routes and collects the contracts this action
// takes part in, including the cross-file and cross-system ones no single file
// can show. Update it when this action's inputs or behaviour change.
//
// Stating a rule in both places is fine where it earns its keep: one worth
// writing down there is usually worth a comment at the site it governs too, so
// whoever edits that line sees it without opening the document. What does not
// work is the document alone, which is how it came to need correcting.
import { fail } from '@sveltejs/kit'
import type { FieldSet } from 'airtable'
import type { Actions, PageServerLoad } from './$types'
import { createRecord, getRecord, updateRecord } from '$lib/airtable'
import { afterResponse, queueCrmIntake, reportCrmProblem } from '$lib/server/crmIntake'
import {
	getNationalGroups,
	nationalGroupsBackgroundWork,
	nationalGroupsReadFailing
} from '$lib/server/nationalGroups'
import { platformWaitUntil } from '$lib/server/platformWaitUntil'
import { isOnboardingLive } from '$lib/server/onboarding'
import {
	checkContinuation,
	hasContinuationSecret,
	issueContinuationToken
} from '$lib/server/onboardingContinuation'
import { normaliseEmail } from '$lib/server/emailVerification'
import { MEMBERS_BASE_ID, MEMBERS_TABLE_ID } from '$lib/server/members'
import { recordStubSubmission } from '$lib/server/onboarding-stub'
import { subscribeToSubstackNewsletter } from '$lib/server/substack'
import { isSignupKey, signupBackend, mintSignupKey, submitSignup } from '$lib/server/memberCrm'
import { checkNotSpam } from '$lib/server/turnstile-verify'
import { hasUniversities, isKnownUniversity } from '$lib/data/universities'
import {
	offersLaunchNotice,
	possibleIntentWordings,
	possibleWordings,
	type ListedChapter
} from '$lib/components/onboarding/chapterShare'
import { chapterForCountry } from '$lib/nationalGroups'
import { onboardingMessages } from '$lib/components/onboarding/messages'
import {
	CONSENT_VERSION,
	findsCoveringChapter,
	consentVersionFor,
	type ConsentForm
} from '$lib/components/onboarding/options'
import {
	COUNTRIES,
	DISCOVERY_OPTIONS,
	INTENTS,
	LANGUAGES,
	MOTIVATIONS,
	SKILLS,
	WEEKLY_HOURS,
	FORM_VERSION,
	LEGACY_FORM_VERSION,
	asksChapterQuestion,
	isChapterAnswer,
	isConsentVersion,
	isValidUKPostcode,
	normaliseUKPostcode,
	signupSource,
	type Intent
} from '$lib/components/onboarding/options'

export const prerender = false

// Every query param +page.svelte reads. They change the server-rendered HTML,
// so each one must be in the CDN cache key below; keep the two lists in sync.
// Any other param is ignored by the page and must not fragment the cache.
const CACHE_VARY_PARAMS = [
	'locale',
	'country',
	'city',
	'source',
	'languages',
	'bg',
	'accent',
	'card'
]

// The embed is rendered on demand (a Netlify function), so an uncached hit pays
// a cold start (~4s seen). The HTML holds nothing per-visitor (mode, Turnstile
// and the referrer source are all resolved client-side), so let Netlify's edge
// cache serve it (s-maxage; max-age=0 keeps browsers revalidating). A deploy
// clears the cache. The form POST is not affected. Each edge node caches on its
// own: Netlify's shared `durable` cache doesn't apply because the site runs
// as Edge Functions (USE_EDGE_FUNCTIONS in svelte.config.js), so it was tried
// and had no effect.
export const load: PageServerLoad = ({ setHeaders }) => {
	setHeaders({
		'cache-control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=86400',
		'netlify-vary': `query=${CACHE_VARY_PARAMS.join('|')}`
	})
}

const STORED_LANGUAGES = LANGUAGES.map((l) => l.stored)
// The whole action's budget when it writes to CiviCRM, Turnstile (its own 5 s timeout) included.
// Below Netlify's limit for the response.
const ACTION_DEADLINE_MS = 25_000

// On a 410 the form drops its id and token and returns to a step that collects
// consent again (step 1, the /subscribe form, or a browse retry), so the next
// post creates a row.
const rowGone = (message: string) => fail(410, { message })
const ROW_MISSING = 'We could not find your earlier signup. Please go through the form again.'
// CiviCRM, the only copy of a signup key's signup, did not confirm the write. The form sends it
// again under the same key and token, a create's included (they come back with its 502).
const NOT_SAVED = "We couldn't confirm your signup was saved. Please try again."
const SESSION_EXPIRED = 'Your signup session has expired. Please fill in the form again.'
// Every CiviCRM signup carries a continuation token, so without the secret none can be written.
// Not a 410: the browser keeps a saved signup's key and token for when the secret is back.
async function crmNotConfigured() {
	await reportCrmProblem(
		'CRM signup not configured: ONBOARDING_CONTINUATION_SECRET is unset',
		{ check: 'crm-signup', cause: 'not_configured' },
		{ fingerprint: ['crm-signup', 'not_configured'], level: 'error' }
	)
	return fail(503, { message: NOT_SAVED })
}
const CHAPTER_ANSWER_MISSING =
	'Please answer whether to share your details with a PauseAI chapter. If you cannot see the question, reload the page.'
// `chapterAnswerMissing` sends the form back to the question (OnboardingFlow), which
// a resumed row or the /subscribe continuation may not be showing.
const chapterAnswerMissing = () =>
	fail(400, { message: CHAPTER_ANSWER_MISSING, chapterAnswerMissing: true })
// A form loaded before the row's Form version, found here or by CiviCRM
// (`form_outdated`): its answers would be read by the wrong rules. `formOutdated`
// has the form show its own localised copy of this. On an update the row and id
// stay, so a reload picks the signup up again; a create returns no id, so the
// person fills the reloaded form in again.
const FORM_OUTDATED = 'This form has been updated. Please reload the page and submit again.'
const formOutdated = () => fail(409, { message: FORM_OUTDATED, formOutdated: true })
// CiviCRM keeps an earlier No over a fresh tick of the chapter box (`chapter_answer_held`)
// and writes nothing. `chapterAnswerHeld` has the form show its own localised copy,
// which says how to have it changed and how to save the rest without the tick.
// The English copy is the form's own, so the two never drift apart.
const CHAPTER_ANSWER_HELD = onboardingMessages.en.onboarding_chapter_answer_held
const chapterAnswerHeld = () => fail(409, { message: CHAPTER_ANSWER_HELD, chapterAnswerHeld: true })
// The browse card's email choice on a signup it can't record it for (an older form's):
// the form's own English copy.
const EMAIL_CHOICE_NOT_SAVED = onboardingMessages.en.onboarding_email_choice_not_saved
// The form's own English copy, as for CHAPTER_ANSWER_HELD.
const US_VOLUNTEERING = onboardingMessages.en.onboarding_us_note_text
// Far above the longest wording any locale renders; only stops a bloated post.
const MAX_WORDING_LENGTH = 2000

// Whether a stored row holds a chapter No that a fresh tick doesn't replace, as
// CiviCRM rules (pauseai-civicrm #1559), for this country with the flag off: a version
// 2 answer (its wording ends with the option picked, "[chosen] …"), or the version 3
// box ticked and then objected to (staff turn the flag off and leave the wording).
// Not the version 3 box left unticked, and not a note saying no box was shown (no
// chapter yet, or the list couldn't be read): neither is an answer to keep.
function holdsChapterNo(row: FieldSet, country: string): boolean {
	const wording = row['GDPR chapter share wording']
	const rowCountry = row.Country
	if (row['GDPR chapter share permission'] === true || typeof wording !== 'string') return false
	if (typeof rowCountry !== 'string') return false
	if (rowCountry.trim().toLowerCase() !== country.trim().toLowerCase()) return false
	return wording.startsWith('[ticked] ') || /(^|\n)\[chosen\] /.test(wording)
}

const NOT_WRITTEN = 'Sorry, we could not save your details. Please try again.'

// A form's copy of the chapter list may be newer than this instance's (getNationalGroups
// caches it): before a wording is refused for the list, one older than this is
// read again. A minute, so posts with made-up wordings can't have the CRM read each time.
const RECHECK_LIST_AFTER_MS = 60_000

// Whether a posted wording is one a form shows for the country (`wordings`:
// possibleWordings or possibleIntentWordings for it). First without the chapter list, as
// most name no chapter or one named after the country, and those signups must not depend
// on reading it; then with the chapter the list gives the country. Null where the list
// can't be read, or only an old copy can: the wording may be right, so the person is
// asked to try again, and it is not stored unchecked.
async function isOffered(
	wording: string,
	wordings: (chapters?: readonly ListedChapter[]) => string[],
	platform: Readonly<App.Platform> | undefined
): Promise<boolean | null> {
	if (wording.length > MAX_WORDING_LENGTH) return false
	if (wordings().includes(wording)) return true
	for (const maxAgeMs of [undefined, RECHECK_LIST_AFTER_MS]) {
		const groups = await getNationalGroups(maxAgeMs)
		platformWaitUntil(platform)?.(nationalGroupsBackgroundWork())
		if (!groups) return null
		if (wordings(groups).includes(wording)) return true
	}
	return nationalGroupsReadFailing() ? null : false
}

function getString(formData: FormData, field: string): string {
	const value = formData.get(field)
	return typeof value === 'string' ? value.trim() : ''
}

function getStrings(formData: FormData, field: string): string[] {
	return formData
		.getAll(field)
		.filter((value): value is string => typeof value === 'string')
		.map((value) => value.trim())
		.filter(Boolean)
}

function isIntent(value: string): value is Intent {
	return (INTENTS as readonly string[]).includes(value)
}

// A short host/path-style slug: word chars, spaces, dashes, dots and slashes
// (e.g. `pauseai.uk/join`), collapsed and capped so a hand-edited value can't
// bloat the field or carry markup. Non-ASCII path segments strip to nothing —
// acceptable for an attribution slug. `\w` is ASCII-only here on purpose.
function cleanSource(value: string): string {
	return (
		value
			.replace(/[^\w \-./]/g, '')
			.replace(/\s+/g, ' ')
			.replace(/\/{2,}/g, '/')
			.trim()
			.slice(0, 80)
			// A slice landing mid-token, or a stripped trailing segment, can leave a
			// dangling separator; drop it so the value stays a clean host/path.
			.replace(/[\s\-./]+$/, '')
	)
}

// The `Source page` value written on a create, recording where the signup came
// from. Never set on an update. Two ways in, explicit first:
//  1. ?source= on the embed URL (threaded through as a hidden `source` field) —
//     how a partner site attributes its own iframe, and how the embed passes on
//     the host page it read from document.referrer.
//  2. otherwise, for a first-party submission, the page it was posted from, read
//     from the same-origin Referer (e.g. `pauseai.info/join`). The embed wrapper
//     itself is excluded: an iframe with no ?source= stays unattributed rather
//     than being tagged as the wrapper route.
// Returns '' when neither applies.
function resolveSourcePage(data: FormData, request: Request, selfUrl: URL): string {
	const explicit = cleanSource(getString(data, 'source'))
	if (explicit) return explicit

	const referer = request.headers.get('referer')
	if (!referer) return ''
	let ref: URL
	try {
		ref = new URL(referer)
	} catch {
		return ''
	}
	if (ref.host !== selfUrl.host) return ''
	if (ref.pathname.startsWith('/embed/onboarding-form')) return ''
	return cleanSource(`${ref.host}${ref.pathname}`)
}

export const actions: Actions = {
	submit: async ({ request, url, platform }) => {
		// Taken before anything is awaited.
		const started = Date.now()
		const deadline = started + ACTION_DEADLINE_MS
		const data = await request.formData()

		// Honeypot
		if (getString(data, 'nickname')) {
			return { success: true }
		}

		// Read once, so the check below and the writes at the end can't disagree.
		const live = isOnboardingLive()

		// Only when the submission writes: a preview can't produce a token at all
		// (its hostname isn't allowed by the site key), and stub mode writes nothing.
		if (live) {
			const spam = await checkNotSpam(data, url.hostname)
			if (spam.drop) return { success: true }
			if (spam.message) return fail(403, { message: spam.message })
		}

		const fullName = getString(data, 'full_name')
		const email = getString(data, 'email')
		const country = getString(data, 'country')
		const city = getString(data, 'city')
		const intent = getString(data, 'intent')
		const mode = getString(data, 'mode') === 'browse' ? 'browse' : 'contact'
		// The browse card on a signup that already exists (picked up again, or created on
		// this form) sends only PauseAI Global's email choice (with the basics): it shows no
		// Volunteer, Lead or chapter box for it, so it leaves the row's Intent and chapter
		// answer as they are, and never moves a version 2 row to version 3. A version 2
		// row stays so until the full form is used.
		// A create retried after an unconfirmed save (`create_retry`) is still a create.
		const browseHeld =
			mode === 'browse' && !!getString(data, 'record_id') && data.get('create_retry') !== '1'
		const newsletter = data.get('newsletter') === 'on'
		const keepInformed = data.get('keep_informed') === 'on'
		// PauseAI Global's urgent alerts, its own opt-in (Harry, 15 Dec, after counsel).
		const urgentAlerts = data.get('urgent_alerts') === 'on'
		// GDPR consent gates every record-creating submission. Updates carry no
		// checkbox, so the check below exempts them. Step 2 of a join-2026-12-17.2 form
		// asks no agreement: it shows the privacy notice and says so
		// (privacy_notice_shown, Harry, 17 Dec), which gates a signup in its place. Older
		// pages' agree_gdpr stays accepted.
		const gdprAgreed = data.get('agree_gdpr') === 'on'
		const privacyNoticeShown = data.get('privacy_notice_shown') === '1'
		// Set when an earlier submission already created the person's record, so
		// this one updates it instead of creating a duplicate: /join step 2 then the
		// volunteer form, or /subscribe then its "do more" hand-off.
		// Not secret, so an update is gated on the `record_token` minted with it.
		const existingRecordId = getString(data, 'record_id')
		// A form that picked the record up again after a remount (signupResume.ts)
		// marks its posts until one succeeds. For the person that post is this
		// form's signup, so consent and the Substack opt-in are handled as on a
		// create, though the write is an update.
		const isSignup = !existingRecordId || data.get('resumed') === '1'
		// The volunteer detail fields are only present on the step-3 form post.
		const hasVolunteerDetails = data.get('volunteer_details') === 'on'
		// The /subscribe newsletter form, which stamps its own Signup source.
		const isSubscribeForm = data.get('subscribe_form') === '1'
		const toCrm =
			live &&
			(isSignupKey(existingRecordId) || (!existingRecordId && signupBackend() === 'civicrm'))
		// The chapter-sharing answer and the text shown with it, posted only by a form
		// that showed the question.
		const postedAnswer = getString(data, 'chapter_share')
		const chapterAnswer = isChapterAnswer(postedAnswer) ? postedAnswer : null
		// Multipart encoding turns the wording's line breaks into CRLF; stored as LF.
		const chapterWording = getString(data, 'chapter_share_wording').replace(/\r\n?/g, '\n')
		// The email consent wordings the form showed (docs/join-form-flow.md, "Email
		// consents"). A form loaded before they shipped posts none: it showed version 2's
		// chapter question and Keep me informed, so its row follows version 2's rules.
		const postedConsentVersion = getString(data, 'consent_version')
		const namedConsents = isConsentVersion(postedConsentVersion)
		// Set by the forms that show the consent boxes (/join step 2, the browse card,
		// /subscribe): their answers are given on this post, so it is stamped.
		const consentShown = namedConsents && data.get('consent_shown') === '1'
		// Which form showed the boxes: /join's step 2 (a signup, or after Back an update
		// marked consent_shown), the browse card, /subscribe, or a /subscribe continuation
		// asking the chapter box again (the only update stamped without that mark).
		const consentForm: ConsentForm = isSubscribeForm
			? 'subscribe'
			: mode === 'browse'
				? 'browse'
				: consentShown || isSignup
					? 'join'
					: 'continuation'

		// Creates (both forms) require all four fields; an update (the volunteer
		// step, or the subscribe "do more" hand-off) patches an existing record and
		// skips the check, so it can't re-require what the original create collected.
		if (!existingRecordId && (!fullName || !email || !country || !city)) {
			return fail(400, { message: 'Please fill in your name, email, country and city.' })
		}
		if (!/^\S+@\S+\.\S+$/.test(email)) {
			return fail(400, { message: 'Please enter a valid email address.' })
		}
		if (country && !COUNTRIES.includes(country)) {
			return fail(400, { message: 'Please select a country from the list.' })
		}
		// UK postcode: collected on step 1 (and the browse signup) for every UK
		// signup, posted through the same `zip_code` field the US volunteer ZIP
		// uses. Optional, but whatever's entered must be a full valid postcode —
		// the outward code alone isn't enough to identify a constituency, so a
		// half-typed value is rejected rather than silently dropped.
		const isUK = country === 'United Kingdom'
		const ukPostcode = isUK ? normaliseUKPostcode(getString(data, 'zip_code')) : ''
		if (isUK && ukPostcode && !isValidUKPostcode(ukPostcode)) {
			return fail(400, {
				message: 'Please enter a valid UK postcode, e.g. SW1A 1AA.'
			})
		}
		// University: optional, and only for a country with a list in
		// $lib/data/universities. Must be a name from that list, so free text
		// can't reach Airtable. Ignored for any other country.
		const university = getString(data, 'university')
		if (hasUniversities(country) && university && !isKnownUniversity(country, university)) {
			return fail(400, { message: 'Please select a university from the list.' })
		}
		if (!isIntent(intent)) {
			return fail(400, { message: 'Please choose what brings you here.' })
		}
		// Other updates (the volunteer step, the /subscribe continuation) already
		// consented at the signup; require consent only there.
		// The notice alone counts only from a form under today's consent version, the
		// one whose step 2 shows no agreement.
		const noticeOnly = privacyNoticeShown && postedConsentVersion === CONSENT_VERSION
		if (isSignup && !gdprAgreed && !noticeOnly) {
			// Today's step 2 has nothing to agree to: a post missing the notice marker
			// is from a page out of step, so ask for a reload.
			if (postedConsentVersion === CONSENT_VERSION && !privacyNoticeShown && consentShown) {
				return formOutdated()
			}
			return fail(400, { message: 'Please agree to the data processing consent to continue.' })
		}

		const fields: FieldSet = {
			Email: email,
			...(browseHeld ? {} : { Intent: intent }),
			// Taken from the post on every call, updates included, so an update that
			// omits keep_informed clears it. The forms repost it from state.
			'Email subscription': keepInformed,
			// The privacy policy: agreed where the form asked (the browse card's checkbox,
			// the /subscribe microcopy, and every form before join-2026-12-17.2); step 2
			// of a join-2026-12-17.2 form only shows the notice, so it records that
			// instead (Harry, 17 Dec; pauseai-civicrm #1559). A later step of a 17.2 form
			// (the volunteer step, the continuation) sends neither.
			...(gdprAgreed || !namedConsents ? { 'Data privacy policy agreed': true } : {}),
			...(noticeOnly && !gdprAgreed ? { 'Privacy notice shown': true } : {})
		}
		// Which form produced the row — provenance, so it's written once at create and
		// never on an update, or the volunteer step (which carries no subscribe marker)
		// would rewrite a /subscribe row as a /join one. Kept a stable literal so
		// views/automations can still match it exactly; the where-from detail goes in
		// `Source page` alongside it, never folded into this value. `Form version`
		// (FORM_VERSION) is create-only for the same reason: it names the rules the
		// CRM applies to the row, which a later step must not move.
		//
		// `Source page` is either an embed's explicit ?source= or the first-party
		// page it was posted from — see resolveSourcePage. Both inputs are
		// attacker-influenced (a URL param, a spoofable-looking Referer), so the
		// helper constrains the result to a short host/path slug. Both fields are
		// free text, so no option needs to exist for a new value.
		// CiviCRM is sent them on every post and uses them only while the contact does not exist
		// yet, so a retried create whose first attempt never landed is still whole.
		if (!existingRecordId || toCrm) {
			fields['Signup source'] = signupSource(isSubscribeForm ? 'subscribe' : 'join', country)
			// Not from the browse card on a signup that exists: CiviCRM would move a version 2
			// contact to version 3 on it.
			// A page from before version 3 still says so (Form version 2), so CiviCRM refuses
			// it for a version 3 contact (form_outdated).
			if (!browseHeld || !namedConsents) {
				fields['Form version'] = namedConsents ? FORM_VERSION : LEGACY_FORM_VERSION
			}
			// CiviCRM sends the signup emails only for rows marked as its own. Create-only, so
			// a row's sender is fixed when it is created and no later post can change it.
			fields['Signup emails sent by'] = 'CiviCRM'
			const sourcePage = resolveSourcePage(data, request, url)
			if (sourcePage) fields['Source page'] = sourcePage
		}
		// A create always writes the basics (they're validated above). An update only
		// overwrites them when non-empty, so a partial post can't blank what the
		// create collected.
		if (!existingRecordId || fullName) fields['Full name'] = fullName
		// Not from the browse card on a signup that exists: a new country there would leave
		// the old country's chapter answer and request standing for it.
		if (!browseHeld && (!existingRecordId || country)) fields.Country = country
		if (!browseHeld && (!existingRecordId || city)) fields.City = city
		// UK postcode shares Airtable's `Zip code` field with the US volunteer ZIP
		// (written further down, in the volunteer block). Only ever set when
		// non-empty, so a partial repost can't blank it.
		if (isUK && ukPostcode && !browseHeld) fields['Zip code'] = ukPostcode
		// Like the postcode, only set when non-empty so a partial repost can't blank it.
		if (hasUniversities(country) && university && !browseHeld) fields.University = university

		if (intent === 'Volunteer' && hasVolunteerDetails) {
			const languages = getStrings(data, 'languages').filter((l) => STORED_LANGUAGES.includes(l))
			const motivations = getStrings(data, 'motivations').filter((m) => MOTIVATIONS.includes(m))
			const skills = getStrings(data, 'skills').filter((s) => SKILLS.includes(s))
			const discovery = getString(data, 'discovery')
			const hours = getString(data, 'hours')

			if (!languages.length) {
				return fail(400, { message: 'Please select at least one language you speak.' })
			}
			if (!WEEKLY_HOURS.includes(hours)) {
				return fail(400, { message: 'Please tell us how much time you can commit weekly.' })
			}
			if (data.get('agree_volunteer') !== 'on' || data.get('agree_conduct') !== 'on') {
				return fail(400, {
					message: 'Please agree to the Volunteer Agreement and Code of Conduct.'
				})
			}
			if (discovery && !DISCOVERY_OPTIONS.includes(discovery)) {
				return fail(400, { message: 'Please select a valid option for how you found us.' })
			}

			fields['Discord Username'] = getString(data, 'discord_username')
			fields['Phone'] = getString(data, 'phone')
			fields['Languages'] = languages
			fields['Other languages'] = getString(data, 'languages_other')
			if (discovery) {
				fields['Discovery method of PAI'] = discovery
			}
			fields['Discovery method of PAI (Other)'] = getString(data, 'discovery_specify')
			fields['Motivation'] = motivations
			fields['Motivation (Other)'] = getString(data, 'motivations_other')
			fields['Skills & Interests'] = skills
			fields['Skill & Interests (Other)'] = getString(data, 'skills_other')
			fields['Projected weekly hours'] = hours
			fields['Volunteer Agreement'] = true
			fields['Code of Conduct agreed'] = true
			fields['Paying Interest'] = data.get('become_paying_member') === 'on'

			if (country === 'United States') {
				fields['Zip code'] = getString(data, 'zip_code')
			}
		}

		if (toCrm && !hasContinuationSecret()) return crmNotConfigured()
		const postedToken = getString(data, 'record_token')
		const continuation = existingRecordId
			? await checkContinuation(existingRecordId, postedToken)
			: null
		// Refused as if the row were gone, never by creating one, which would bring
		// back the duplicates the id exists to prevent.
		// CiviCRM refuses a signup key's call without its token whatever the enforce switch says.
		if (continuation === 'refused' || (toCrm && existingRecordId && continuation !== 'proven')) {
			return rowGone(SESSION_EXPIRED)
		}
		// Which posts earn a token: see checkContinuation.
		const issueToken = (recordId: string) =>
			continuation !== 'allowed' ? issueContinuationToken(recordId) : undefined

		// Chapter sharing (docs/join-form-flow.md, "Chapter sharing"). The country an
		// answer is for is the posted one, else the row's. The US is not asked, so a
		// post landing there clears both fields. Elsewhere the post must carry an
		// answer unless the row already holds one for that country: the CRM reads an
		// unticked box with a wording as a No, and one without as never asked. A
		// posted wording must be one the form renders; a stored one was checked when
		// posted, so it stands as long as the row's country does, through copy changes.
		// A live update reads the row, for this and for its address below. A stub update
		// has no row to read and writes nothing, so it is let through.
		// A signup key's stored state is CiviCRM's, which makes the same checks itself
		// (chapter_answer_missing below, and clearing the verification on a new address).
		let storedRow: FieldSet | null = null
		if (existingRecordId && live && !toCrm) {
			const row = await getRecord(MEMBERS_BASE_ID, MEMBERS_TABLE_ID, existingRecordId)
			if (row === 'missing') return rowGone(ROW_MISSING)
			if (row === 'failed') {
				return fail(502, { message: NOT_WRITTEN })
			}
			storedRow = row
		}
		const storedCountry = typeof storedRow?.Country === 'string' ? storedRow.Country.trim() : ''
		const chapterCountry = country || storedCountry
		// No Volunteer or Lead in the US (Harry, 14 Dec): People for a Pause organises
		// volunteering there and gets no data from us, and the form offers neither. A post
		// asking for one anyway (a form loaded before, or a crafted one) is refused, by the
		// posted country or the row's; `usVolunteering` has the form show its own copy of
		// the note. CiviCRM's rows aren't read, so a Volunteer or Lead post to a signup key
		// must say its country (every form posts it).
		if (intent === 'Volunteer' || intent === 'Lead') {
			if (chapterCountry && !asksChapterQuestion(chapterCountry)) {
				return fail(400, { message: US_VOLUNTEERING, usVolunteering: true })
			}
			if (!chapterCountry && toCrm) {
				return fail(400, { message: 'Please select a country from the list.' })
			}
		}
		if (browseHeld) {
			// The browse card on a signup that exists shows no chapter box: the row's answer
			// stands, whatever is posted.
		} else if (chapterCountry && !asksChapterQuestion(chapterCountry)) {
			fields['GDPR chapter share permission'] = false
			fields['GDPR chapter share wording'] = ''
		} else if (chapterCountry && chapterAnswer !== null) {
			// A version 3 form shows the chapter's email box; an older one version 2's
			// question, where 'chapter-site' was 'join' with the wording shown while
			// embedded on that chapter's own site (chapterShare.ts), and the post
			// doesn't say which.
			const wordings = (chapters?: readonly ListedChapter[]) =>
				possibleWordings(
					namedConsents ? ['box'] : isSubscribeForm ? ['subscribe'] : ['join', 'chapter-site'],
					chapterCountry,
					chapterAnswer,
					postedConsentVersion,
					chapters
				)
			const offered = findsCoveringChapter(postedConsentVersion)
				? await isOffered(chapterWording, wordings, platform)
				: wordings().includes(chapterWording)
			if (offered === null) return fail(502, { message: NOT_WRITTEN })
			if (!offered) return chapterAnswerMissing()
			// A tick over a No CiviCRM keeps (chapter_answer_held there): a version 2 No, or
			// an objection, whose wording isn't the version 3 box left unticked. On an Airtable
			// row the action checks it itself, as CiviCRM only hears of the row after the
			// person has been answered.
			const held = namedConsents && !!storedRow && holdsChapterNo(storedRow, chapterCountry)
			if (held && chapterAnswer === 'yes') return chapterAnswerHeld()
			// Its box left unticked keeps the held answer as it is: overwriting its wording
			// with the unticked box's would let a later tick replace it here while CiviCRM
			// keeps the No.
			if (!held) {
				fields['GDPR chapter share permission'] = chapterAnswer === 'yes'
				fields['GDPR chapter share wording'] = chapterWording
			}
		} else if (chapterCountry && (storedRow || !existingRecordId)) {
			const storedWording = storedRow?.['GDPR chapter share wording']
			const answered =
				typeof storedWording === 'string' &&
				storedWording.trim() !== '' &&
				storedCountry.toLowerCase() === chapterCountry.toLowerCase()
			if (!answered) return chapterAnswerMissing()
		}

		// A form loaded before version 3 shipped must not write version 2 answers into a
		// row that already follows version 3's rules: its sharing-only Yes would be read
		// as chapter email. (CiviCRM makes the same check for its contacts,
		// pauseai-civicrm #1503.)
		const storedFormVersion = Number(storedRow?.['Form version']) || 0
		// The browse card's email choice on a signup that exists is PauseAI Global's email
		// only under version 3: under version 2, Email subscription also meant chapter
		// mail. So it is written only to a row known to follow version 3: an Airtable row
		// that says so, or a signup key the form saved under version 3 (`held_v3`; CiviCRM
		// keeps it only for a version 3 contact anyway).
		// Where it can't be, nothing is saved and the person is told, rather than shown a
		// success they'd read as their choice being recorded. Only from a version 3 card
		// (an older form's post means what version 2 meant), and only where there is a
		// real row: in stub mode nothing is read or written.
		const rowNotV3 = toCrm
			? data.get('held_v3') !== '1'
			: storedRow !== null && storedFormVersion < FORM_VERSION
		if (browseHeld && namedConsents && rowNotV3) {
			return fail(409, { message: EMAIL_CHOICE_NOT_SAVED, emailChoiceNotSaved: true })
		}
		if (!namedConsents && storedFormVersion >= FORM_VERSION) {
			return formOutdated()
		}
		// A pickup with current answers posts just the intent and privacy notice.
		// Airtable must already have a v3 answer for this country (checked above).
		// CiviCRM checks its own stored version and country on an unstamped update.
		const intentOnly =
			data.get('intent_only') === '1' &&
			!!existingRecordId &&
			mode === 'contact' &&
			noticeOnly &&
			!consentShown &&
			chapterAnswer === null &&
			!newsletter &&
			!isSubscribeForm &&
			!hasVolunteerDetails &&
			!!country &&
			asksChapterQuestion(country)
		if (intentOnly && storedRow && storedFormVersion < FORM_VERSION) return chapterAnswerMissing()
		if (
			namedConsents &&
			isSignup &&
			!intentOnly &&
			existingRecordId &&
			!browseHeld &&
			chapterCountry &&
			asksChapterQuestion(chapterCountry) &&
			chapterAnswer === null
		) {
			return chapterAnswerMissing()
		}
		// Its answers then move a version 2 Airtable row to version 3, so they are read
		// by version 3's rules. (CiviCRM is sent Form version on every post.)
		const upgradesRow =
			namedConsents &&
			isSignup &&
			!browseHeld &&
			storedRow !== null &&
			storedFormVersion < FORM_VERSION
		if (upgradesRow) fields['Form version'] = FORM_VERSION

		// Proof of what the person agreed to by email, and when: the wording set the
		// form showed and the server's clock, written on every post from a form that
		// shows the boxes (whatever changed on it), and on a /subscribe continuation
		// that showed the chapter box again. The volunteer step only reposts what was
		// given. Never on a version 2 row the post does not move to version 3.
		const rowFollowsNamedConsents =
			!existingRecordId || toCrm || upgradesRow || storedFormVersion >= FORM_VERSION
		// What a Volunteer or Lead tick agreed to (Intent wording): the sender its line
		// names may email the person about it. Only a form under today's consent version
		// posts it, with Volunteer or Lead; it must be the line that form shows for the
		// country and the options ticked (possibleIntentWordings), or the page is out of
		// date. A post without it (an older form, the volunteer step's repost) leaves the
		// stored one; a post that showed the options with neither ticked clears it.
		const postedIntentWording = getString(data, 'intent_wording').replace(/\r\n?/g, '\n')
		const choosesIntent = intent === 'Volunteer' || intent === 'Lead'
		let intentWording: string | null = null
		if (namedConsents && rowFollowsNamedConsents && !browseHeld) {
			if (choosesIntent && postedIntentWording !== '') {
				const offered =
					postedConsentVersion === CONSENT_VERSION &&
					(await isOffered(
						postedIntentWording,
						(chapters) => possibleIntentWordings(chapterCountry, intent, chapters),
						platform
					))
				if (offered === null) return fail(502, { message: NOT_WRITTEN })
				if (!offered) return formOutdated()
				intentWording = postedIntentWording
			} else if (!choosesIntent && (consentShown || intentOnly)) {
				intentWording = ''
			}
			if (intentWording !== null) fields['Intent wording'] = intentWording
		}
		// A pickup preserves the original email evidence. The direct /subscribe
		// continuation still stamps its fresh Intent wording, so the
		// stored version and time are those of the wording it holds.
		if (
			namedConsents &&
			rowFollowsNamedConsents &&
			(consentShown || chapterAnswer !== null || (!!intentWording && !intentOnly))
		) {
			// Tagged with the form that showed the boxes, so the record tells PauseAI
			// Global's email ticked on /join apart from the browse card's and /subscribe's,
			// whose purpose is that email (consentVersionFor).
			fields['Consent version'] = consentVersionFor(postedConsentVersion, consentForm)
			fields['Consent recorded at'] = new Date().toISOString()
			// From a form that shows its box (step 2, the browse card, /subscribe): ticked or
			// not. A post that doesn't show it (the /subscribe continuation) leaves it alone.
			if (consentShown) fields['Urgent alerts'] = urgentAlerts
			// Never a version 3 stamp beside an older Form version: CiviCRM moves a version 2
			// contact to version 3 only on a post carrying both (pauseai-civicrm #1559), and
			// an Airtable row stamped here follows version 3 already or is moved above. Not
			// from the browse card on a signup that exists, which moves nothing: CiviCRM keeps
			// these fields only for a contact already on version 3, and on Airtable it is
			// stamped only then (rowFollowsNamedConsents).
			if (!browseHeld) fields['Form version'] = FORM_VERSION
		}
		// The box in the chapter's place where the country has no chapter yet: one
		// email from PauseAI Global when a chapter starts there. Only from a post that
		// showed it: one carrying the no-chapter note as its chapter answer.
		if (namedConsents && rowFollowsNamedConsents && chapterAnswer !== null && !browseHeld) {
			fields['Chapter launch notice'] =
				data.get('chapter_launch_notice') === 'on' &&
				offersLaunchNotice(chapterCountry, chapterWording)
		}
		// At least one box: the form's rule, also here, so no signup stores someone's
		// details for nothing they asked for. Every version 3 signup, whether or not the
		// post says it showed the boxes, so leaving that marker out can't skip it.
		if (
			namedConsents &&
			isSignup &&
			!intentOnly &&
			!keepInformed &&
			// Counted only where it is stored: from a form that shows its box.
			!(urgentAlerts && consentShown) &&
			!newsletter &&
			chapterAnswer !== 'yes' &&
			fields['Chapter launch notice'] !== true &&
			intent === 'None'
		) {
			return fail(400, { message: 'Please tick at least one box.' })
		}

		// Verification vouches for one address (docs/join-form-flow.md, "Email verification
		// link"), so an update that changes it unticks `Verified email` in the same write.
		const storedEmail = typeof storedRow?.Email === 'string' ? storedRow.Email : ''
		if (storedRow && normaliseEmail(storedEmail) !== normaliseEmail(email)) {
			fields['Verified email'] = false
		}

		if (toCrm) {
			const key = existingRecordId || mintSignupKey()
			const token = existingRecordId ? postedToken : await issueContinuationToken(key)
			if (!token) return crmNotConfigured()
			const record = { id: key, createdTime: new Date(started).toISOString(), fields }
			switch (await submitSignup(record, token, deadline, platform)) {
				case 'chapter_answer_missing':
					return chapterAnswerMissing()
				case 'form_outdated':
					return formOutdated()
				case 'chapter_answer_held':
					return chapterAnswerHeld()
				// A create has no earlier signup to have lost or to have run out: a refusal of its
				// fresh key and token is a fault, and the person's next try mints new ones.
				case 'session_expired':
					return existingRecordId ? rowGone(SESSION_EXPIRED) : fail(502, { message: NOT_SAVED })
				case 'row_gone':
					return existingRecordId ? rowGone(ROW_MISSING) : fail(502, { message: NOT_SAVED })
				// An unconfirmed create may still have landed (a slow CRM writes after the abort), so
				// its key and token go back with the 502: the form resends the create under them,
				// which CiviCRM completes or repeats, instead of minting a second contact.
				case 'not_saved':
					return fail(
						502,
						existingRecordId
							? { message: NOT_SAVED }
							: { message: NOT_SAVED, recordId: key, recordToken: token }
					)
			}
			if (newsletter && isSignup) {
				await afterResponse(platform, subscribeToSubstackNewsletter(email))
			}
			// A continuation's token was proven above, so it is renewed.
			return {
				success: true,
				recordId: key,
				recordToken: existingRecordId ? await issueContinuationToken(key) : token
			}
		}

		if (live) {
			const written = existingRecordId
				? await updateRecord(MEMBERS_BASE_ID, MEMBERS_TABLE_ID, existingRecordId, fields)
				: await createRecord(MEMBERS_BASE_ID, MEMBERS_TABLE_ID, fields)
			// The row was deleted since the browser got its id.
			if (written === 'missing') return rowGone(ROW_MISSING)
			// A failed write; surface it instead of telling the user they're signed up
			// when no record was written.
			if (!written || written === 'failed') {
				return fail(502, { message: NOT_WRITTEN })
			}
			const recordId = written.id
			// Only after Airtable has the row, since the CRM keys the contact on its id.
			// The CRM checks the token the browser posted, so the server never vouches
			// for an id itself; a create has none.
			// Airtable's answer leaves an unticked checkbox out, and CiviCRM never reads a
			// missing value as unticked: an urgent-alerts No this post wrote is sent as false.
			const toIntake =
				fields['Urgent alerts'] === false
					? { ...written, fields: { ...written.fields, 'Urgent alerts': false } }
					: written
			queueCrmIntake(platform, toIntake, existingRecordId ? postedToken : '')
			// Only on the signup, which for /subscribe is its own form rather than a
			// step 2. No other update re-subscribes.
			if (newsletter && isSignup) {
				await afterResponse(platform, subscribeToSubstackNewsletter(email))
			}
			return { success: true, recordId, recordToken: await issueToken(recordId) }
		}

		// Recorded only for stub inspection, so it is resolved here rather than on
		// every submit. The live branch has no use for it: CiviCRM routes the signup
		// to a chapter itself.
		const groups = await getNationalGroups()
		platformWaitUntil(platform)?.(nationalGroupsBackgroundWork())
		const chapterMatch = chapterForCountry(groups ?? [], country)
		const chapter = chapterMatch ? { name: chapterMatch.name } : null
		const submission = recordStubSubmission({
			airtable: {
				baseId: MEMBERS_BASE_ID,
				tableId: MEMBERS_TABLE_ID,
				tableName: 'Members'
			},
			fields,
			meta: {
				mode,
				updatesRecordId: existingRecordId || null,
				chapterMatch: chapter,
				wouldSubscribeToSubstackNewsletter: newsletter && isSignup,
				stubbed: 'No Airtable write or Substack subscription was performed.'
			}
		})

		const recordId = existingRecordId || `stub-${submission.id}`
		return {
			success: true,
			recordId,
			recordToken: await issueToken(recordId),
			submission
		}
	}
}
