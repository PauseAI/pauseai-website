# Join Form Flow

This document describes the flow of the PauseAI join / onboarding form, from the
landing page through to the Airtable write (or stub capture) and optional
Substack subscription. It also covers `/subscribe`, the newsletter-only signup,
which is a different form with a different consent model but posts to the same
endpoint.

## Entry points and how they interact

There are three entry points. Two mount the same `OnboardingFlow.svelte`
component with different wrappers; the third mounts `SubscribeFlow.svelte`, a
separate single-page form that can hand off to `OnboardingFlow` mid-flow. All
three share a single submit endpoint (`/embed/onboarding-form?/submit`), so the
server-side validation, Airtable write, and stub capture logic live in exactly
one place.

### Route 1 — `/join` (standalone page)

| File                                                  | Role                                                                                                                                                                   |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/posts/join.md`                                   | Markdown post rendered by the generic `src/routes/[slug]/+page.svelte` route. Holds the page's `<script>` and mounts the two components.                               |
| `src/lib/components/CollagenSignup.svelte`            | Detects a Collagen campaign UID from the URL (`?collagen_uid_sayno=…`) and takes the email the link carried. Binds `userHasUid` and `subscribeEmail` back to the post. |
| `src/lib/components/onboarding/OnboardingFlow.svelte` | The multi-step form itself. Mounted with `initialEmail={subscribeEmail}` so a returning Collagen visitor's email is pre-filled.                                        |

Flow on `/join`:

1. `CollagenSignup` runs `detectAndStoreCollagenUid('sayno', page.url.searchParams)`
   on mount. If a UID is present it sets `userHasUid = true` and reads
   `subscribeEmail` with `takeFromAddress()`. When both are set it shows a
   "Welcome collage member!" banner with a `NewsletterSignup` form.
2. `OnboardingFlow` is rendered immediately below, regardless of Collagen state,
   so every `/join` visitor sees the full onboarding form. The Collagen banner
   is purely additive — it does not gate or replace the form.
3. When `userHasUid && subscribeEmail` are both truthy, `join.md` appends a
   short "Consider becoming an active PauseAI member using the form above!"
   prompt beneath the form.
4. `OnboardingFlow` does **not** receive `initialCountry` / `initialCity` /
   `initialLanguages` here — those are left at their defaults (empty / empty /
   `['English']`). Prefilling by geography is an embed-only feature (see below).

**Also on the homepage.** `src/lib/components/Home.svelte` mounts the same
`OnboardingFlow` (no props, no `CollagenSignup`: Collagen links point at
`/join`) at the bottom of `/`. It imports it dynamically and mounts it only once
the reader scrolls near it, with a link to `/join` until then. Submissions post
from `/`, so `Source page` records `pauseai.info`.

### Route 2 — `/embed/onboarding-form` (iframeable embed)

| File                                                    | Role                                                                                                                                          |
| ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/embed/onboarding-form/+page.svelte`         | Thin wrapper around `OnboardingFlow`. Reads query params, sets the locale, applies the background color, and reports height to the host page. |
| `src/routes/embed/onboarding-form/+page.server.ts`      | Houses the `submit` action shared by **all three** entry points (see "Submit endpoint" below).                                                |
| `src/routes/embed/onboarding-form/stub/+page.svelte`    | Stub inspection page rendered when `ONBOARDING_LIVE` is not `true`.                                                                           |
| `src/routes/embed/onboarding-form/stub/+page.server.ts` | `load` function returning in-memory stub submissions.                                                                                         |

The embed wrapper does six things the `/join` route does not:

1. **Query-param prefill** — reads `?country=`, `?city=`, `?languages=` and
   passes them to `OnboardingFlow` as `initialCountry` / `initialCity` /
   `initialLanguages`. Unmatched language values are silently dropped against
   the stored values in `options.ts`. See `docs/ONBOARDING_EMBED.md` for the
   full param table and the rationale for which fields are not prefillable.
1. **Source attribution** — sets `initialSource` on `OnboardingFlow`, which
   posts it as a hidden `source` field on the create forms. It is `?source=` if
   present, else — when iframed — the host page URL from `document.referrer`
   (set in `onMount`, since `document.referrer` is not available during SSR).
   First-party pages (`/join`, `/subscribe`) pass nothing and the submit action
   falls back to the same-origin `Referer` path instead. Whatever arrives is
   sanitised and written to the `Source page` field on a create, e.g.
   `example.org/join`; `Signup source` is untouched. See "Signup source" under
   _Create versus update_ for the full resolution order.
1. **Locale** — reads `?locale=` and calls `setOnboardingLocale()` from
   `src/lib/components/onboarding/i18n.svelte.ts` so partner sites can render
   the form in a supported language (`en`, `de`, `fr`, `es`, `it`; anything
   else shows English).
1. **Colours**: reads `?bg=`, `?accent=` and `?card=` so the embed blends into the
   host page, and sets them on `body` (`embedColors.ts`). An accent or card that
   would make the form hard to read is ignored. See "Colours" in
   `docs/ONBOARDING_EMBED.md`.
1. **Height reporting** — when `window.self !== window.top` (i.e. iframed), a
   `ResizeObserver` posts `{ height: number }` to the parent via `postMessage`
   on every layout change so the host can resize the iframe. The wrapper also
   drops its `min-height: 100dvh` in embedded mode so the reported height can
   shrink as well as grow.
1. **No browse option** — passes `offerBrowse={false}`, so step 1 has no
   "I just want to take action now" button that skips signing up.

### Route 3 — `/subscribe` (newsletter-only signup)

| File                                                 | Role                                                                                                                           |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `src/posts/subscribe.md`                             | Markdown post, `showTitle: false` so `SubscribeFlow` can own the heading. Passes the email the link carried as `initialEmail`. |
| `src/lib/components/onboarding/SubscribeFlow.svelte` | The single-page signup form, its thanks screen, and the hand-off into `OnboardingFlow`.                                        |

This route exists so someone who only wants the newsletter can finish in one
screen instead of walking the multi-step join flow. It asks for the same four
basics (name, email, country, city), the chapter-sharing question (see "Chapter
sharing") and the Substack opt-in. Four of its hidden inputs
carry meaning: `subscribe_form=1` picks its `Signup source`, `agree_gdpr=on` records
that signing up here is itself the consent, `keep_informed=on` is posted
unconditionally so every completed submission subscribes, and
`intent=None` is fixed, because the form never asks about intent: the row records
no intent until the person picks one in the "Get involved" continuation.

`SubscribeFlow` is a three-phase machine rather than a step counter:

- `form` — the signup itself.
- `thanks` — asks them to check their inbox for the verification email, with a
  "Get involved" button.
- `more` — renders `OnboardingFlow` seeded from the row that was just created,
  so choosing to do more **updates** that record rather than creating a second
  one. The seed is `startStep={2}`, `initialRecordId={recordId}`,
  `initialKeepInformed={true}` and `initialChapterAnswer` (the answer given on
  the form, null where it was not asked), plus the four basics.

Navigating to `/subscribe` while already on it resets the machine to `form` and
clears every field, so a second visitor on a shared device does not see the
previous person's details.

**Email addresses stay out of page addresses.** Links to `/join` and `/subscribe`
can carry `?subscribe-email=…` to prefill the form. The first script in
`src/app.html` takes it out of the address before anything else on the page runs,
and `takeFromAddress()` in `src/lib/takenFromAddress.ts` gives it to the form
once. The same script covers `prefilled_email` (`/submitted`) and a verification
link's key and token (`/verify`). It lists the pages that read each one: only
there is a detail kept for the page. Don't make new links or forms that put an
email in an address: the request for the page still carries it.

### The shared submit endpoint

All three entry points' onboarding forms `POST` to the same action:

```
action="/embed/onboarding-form?/submit"
```

This is intentional: the `submit` action in
`src/routes/embed/onboarding-form/+page.server.ts` is the single source of
truth for validation, Airtable writes, and stub capture. The one exception
worth knowing: `NewsletterSignup`, on `/learn` and in the Collagen banner on
`/join`, posts straight to Substack and never reaches this action.

The `/join` route has **no** `+page.server.ts` with a `submit` action of its
own. SvelteKit's form actions are addressed by URL, so a form rendered on
`/join` can post to `/embed/onboarding-form?/submit` without any special
wiring.

The action returns `{ success: true, recordId, recordToken }` in live mode and
`{ success: true, recordId, recordToken, submission }` in stub mode. Both
components store that `recordId` and `recordToken`; `OnboardingFlow`'s
`submitWith` adds them to every later post as `record_id` and `record_token`,
which is what makes that submission an update instead of a duplicate. The
`/subscribe` hand-off passes both as props (`initialRecordId`,
`initialRecordToken`), never in a URL.

### Continuation token

An update needs more than a record id: `record_token` is the proof that the
browser posting `record_id` was handed it by the action.

`src/lib/server/onboardingContinuation.ts` mints and checks it. The token is
`v1.<expiry>.<signature>`: `<expiry>` is a Unix time in seconds, 25 hours after
minting (the stored copy's 24 hours, `SIGNUP_MAX_AGE_MS` in `signupMaxAge.ts`,
plus an hour, so a resume near the end of that window still carries a live
token), and `<signature>` is the unpadded base64url HMAC-SHA256, keyed by
`ONBOARDING_CONTINUATION_SECRET`, of
`onboarding-continuation:v1:<recordId>:<expiry>`. The action mints one with the
id on a create, and a fresh one on every update whose posted token was valid, so
a flow in progress never runs out, as the stored copy's age is reset on every
post. The holder keeps the row writable for as long as it posts at least once
every 24 hours. An update that went through without a valid token gets none
back, and the form keeps whatever token it held: a token is only ever issued
at a create or in exchange for a valid one.

On every update the action checks the posted token against the posted
`record_id`. What a missing, malformed, expired or wrong token does depends on
`ONBOARDING_CONTINUATION_ENFORCE`:

- not `true`: the update goes ahead, and the action reports it to Sentry
  (`Onboarding continuation token <verdict>`, with the record id, never the
  token). This is the rollout state: a session that began before tokens existed
  holds an id without one for up to 24 hours, and never gains one, so once
  enforcement is on its next update gets the 410 and it starts again.
- `true` (the same convention as `ONBOARDING_LIVE`): the update is refused with
  the same 410 status as a deleted row, so the form forgets the id and goes back
  to where consent is collected (see the 410 under "Resuming after a remount").
  Only the message differs: "Your signup session has expired. Please fill in the
  form again." rather than the deleted row's "We could not find your earlier
  signup. Please go through the form again." It never creates a row instead,
  which would bring back the duplicates the id exists to prevent.

Without `ONBOARDING_CONTINUATION_SECRET` the action mints no token and checks
nothing, whatever the switch says, and logs that once per cold start: a missing
secret must not break the volunteer step for everyone. The secret is only needed
where the form writes (Production); deploy previews run in stub mode without it.
Make it 32 random bytes (`openssl rand -base64 32`). Rotating it invalidates
every token in flight, so under enforcement every flow in progress gets the 410
and starts again: rotate it only when it may have leaked.

Rollout: set the secret, deploy, watch the reports fall off as sessions from
before the deploy expire, then after 24 hours set
`ONBOARDING_CONTINUATION_ENFORCE=true` and redeploy.

The verification link has its own token (next section). A create whose response
never arrived gets no token, so its retry creates a row, as before.

### Email verification link

The welcome email's link verifies the member's address in CiviCRM. It is `https://pauseai.info/verify?table=join&verificationKey=<key>&token=<token>`, where `<key>` is the row's `Airtable ID` formula (the record id without its `rec`) and `<token>` ties the link to the row's current address. CiviCRM mints and checks it; `src/lib/server/emailVerification.ts` holds the same format in TypeScript, tested against the shared vectors below.

The token is `v1.<expiry>.<signature>`, the continuation token's shape with its own payload and secret: `<expiry>` is a Unix time in seconds, 90 days after minting, and `<signature>` is the unpadded base64url HMAC-SHA256, keyed by the UTF-8 bytes of the verification secret (below), of `email-verification:v1:<recordId>:<emailHash>:<expiry>`. `<recordId>` is the full record id (`rec…`). `<emailHash>` is the lowercase hex SHA-256 of the UTF-8 bytes of the normalised `Email`: leading and trailing ASCII whitespace (space, tab, LF, VT, FF, CR) stripped, A to Z lowercased, nothing else changed (no Unicode case folding or normalisation); in PHP, `strtolower(trim($email, " \t\n\v\f\r"))` from PHP 8.2. The TypeScript and PHP implementations must produce the same tokens, so `src/lib/server/emailVerification.vectors.json` holds test vectors (inputs, normalised address, hash, payload, token) that both implementations must reproduce; change it together with any change to the format.

**Minting.** CiviCRM renders and sends the welcome, and signs its link over the address it is mailing. The website has no welcome render.

**Checking.** The first script in `src/app.html` takes the key and token out of the address before anything else on the page runs, and `/verify` posts them with the rest of the link's query to `/api/verify` in the request body, keeping it out of the API's request URLs (`redactLinkCredentials` in `src/lib/sentry.ts` also strips such a query from client and server Sentry reports). `/api/verify` sends every Members link (`table=join`, also the default when `table` is missing) to CiviCRM's `PauseaiMemberIntake.verify` (`src/lib/server/memberLinkCrm.ts`) with `CRM_URL` and `CRM_KEY`. CiviCRM finds the contact imported from the row and checks the token against that contact's primary email. A link without a token answers 410 without calling CiviCRM. A signup key goes to CiviCRM's signup check ("Verification" below); any other key of letters and digits that is not 14 long answers 404, also without calling CiviCRM (a key with any other character is refused with 400 before this, as for every link). CiviCRM's `ok` answers 200, `expired` and `invalid` the 410 refusal below, and a failed call 502.

A link CiviCRM marked with `click=1` asks for a click on `/verify` first, and `/api/verify` refuses it with 400 until then (`verificationNeedsClick` in `src/lib/config.ts`). For a member link the page's own text follows the browser's language, in English, Spanish, Swedish or German (`src/routes/verify/messages.ts`); the rest of the site is English.

Refused answers 410 `{ outcome: 'expired' }`, and `/verify` explains that links last 90 days and only for the address they were sent to, with a mailto to info@pauseai.info for a new link. A "send me a new link" button needs a sender that can mail one (CiviCRM, pauseai-civicrm#668) and is a later step.

**Bound to the address.** An update from the form that changes the row's normalised `Email` writes `Verified email: false` in the same Airtable write, so the tick does not carry over to the new address. Every live update therefore reads the row first.

**Secret.** CiviCRM holds the signing secret; the website needs none, since it neither mints nor checks these tokens. Rotating it invalidates every signed link in delivered mail: rotate only when needed.

### Resuming after a remount

The server never matches a signup by email, so the id in component state is
the only thing that stops a second row, and every fresh mount loses it: moving
to another page and back (the layout keys pages on their pathname), a reload,
the language switcher's reload, a reloaded iframe, or `/subscribe` followed by
the site's own "Join" link. `signupResume.ts` therefore also keeps the row in
`sessionStorage` for 24 hours: its id and continuation token, the email it was
posted with, and what it holds for the two fields every update rewrites from the
post, `Email subscription` and `Intent`, plus the chapter-sharing answer the row
holds, its country, the consent version used for the signup and the wording the
Volunteer or Lead request was ticked under.

- Both components save it after every successful post that returns an id.
- `OnboardingFlow` picks it up when step 1 continues (or, for the browse form,
  when it submits) **only for the same email**, ignoring case and surrounding
  spaces.
- A picked-up id is only ever posted with the email it was picked up for.
  Another email after Back starts a row of its own, and drops the opt-in and
  intent restored for the previous one. An id created in this mount is not
  bound, as before: fixing a typo in the email after Back corrects that row.
- On `/join` and the embed, `resumeChoices` checks the saved consent version,
  country and chapter answer. A current signup for the same country with a
  Yes or No for that country keeps its email choices. The US needs no chapter
  answer. This also applies after `/subscribe` followed by the site's Join link
  and after a reload on the volunteer step.
- Step 2 then offers only Volunteer and Lead, with a saved request ticked.
  With neither a saved request nor a new tick, **Finish without changes**
  goes to confirmation locally. Nothing is sent, including edits to step 1.
  This is the only finish option in the US. Unticking a saved request and
  submitting withdraws it and clears its wording.
- These updates carry `intent_only=1`, the current `consent_version`, the
  privacy notice marker and any chosen intent wording. Both this step and
  volunteer details carry the saved `keep_informed` value because the action
  writes `Email subscription` on every post. They omit `consent_shown`, the
  chapter answer, launch notice, urgent alerts and Substack. The original
  consent version and timestamp stay in place. Back, the privacy footer and
  410 recovery still work as on Join. Only the direct hand-off from
  `/subscribe` uses `isContinuation`.
- A changed country, missing or different consent version, or missing required
  answer brings back the full email choices, initially unticked. A prior
  Volunteer or Lead request carries over only for the current wording and
  country, and only while its line would still name the same organisation: a
  chapter can start covering the country, or become its own legal entity, in
  between. Otherwise step 2 asks the person to choose it again where available,
  and posting with it unticked withdraws it. While the chapter list is unknown
  the request stays ticked, the submit waits for the list, and the request is
  judged again when the list arrives.
  A live form ignores a stored `stub-` id.
- A Volunteer or Lead tick made on this visit is also only for the country it was
  made in, since its line names who gets the person's details there. After Back
  and another country, step 2 starts with both unticked, back in the first country
  too, and says so if one was ticked (not in the US, which offers neither). Only a
  picked-up request the person has not changed is ticked again in the country it was
  made for.
- The browse card on an existing signup collects Global email choices and
  name and email. It keeps the original country, intent, chapter answer and
  launch notice, even if the country shown for the US note differs. It cannot
  upgrade a version 2 row. On an unconfirmed version (Airtable below version 3
  or a CRM key without `held_v3`) the current card gets 409
  `emailChoiceNotSaved` and points to Join or the unsubscribe link.
- A pickup carries `resumed=1` until a post succeeds. A full signup still
  requires fresh answers. A 400 with `chapterAnswerMissing` clears the saved
  chapter answer in memory and storage and returns Join to the full choices.
  The direct subscribe continuation re-asks the chapter question. A held
  browse card points to Join. The embed's `onboarding_signup_complete`
  event fires only when a record is created.
- `SubscribeFlow` saves but never resumes: it always posts `intent=None`, which
  would undo an intent chosen on `/join`.
- A failed update keeps the stored id, so an outage's retry does not create a
  duplicate. Only when Airtable reports the row gone (`ROW_DOES_NOT_EXIST`, for a
  deleted row too), or once enforcement is on, the post carries no valid
  continuation token, does the action answer 410, and the form then drops the
  id, its token and their stored copy and goes back to where consent is
  collected, since the next pass creates a row (`afterRecordGone` in
  `signupResume.ts`): the browse form posts its own and just retries, the
  contact flow returns to step 1, and the `/subscribe` continuation, which hides
  consent, calls `onRecordGone` so `SubscribeFlow` shows its signup form again
  with the details kept. That last case is reachable: the thanks page left open
  past the token's expiry, or a row created while the secret was unset.

It does not cover another tab or device, or a chapter site's iframe, whose
storage the browser keeps apart from pauseai.info's. Nor a create whose response
never reached the browser; `subscribeToSubstackNewsletter` times out after five
seconds so that the response carrying the new id is not held up by Substack.

### Component overview

`OnboardingFlow.svelte` is a self-contained state machine. It owns:

- `step` (`1 → 4`), `mode` (`'contact' | 'browse'`), `intent`
  (`'volunteer' | 'lead' | null`), and the `basics` / `volunteer` /
  `agreements` / `gdprConsent` / `becomePayingMember` state.
- **Anti-bot protection state:** `turnstileToken`, `turnstileNonce` (manages
  widget remounts after each submission), and the derived `canSubmit` flag
  (gates submit buttons until Turnstile verification is complete).
- All form markup for steps 1–4, including the browse-mode inline signup and
  the lead-path `mailto:` hand-off (no submission).
- A `submitWith(onSuccess)` helper that wraps SvelteKit's `enhance` to manage
  the `submitting` flag, reset the Turnstile widget after submission, capture
  the returned `recordId`, and surface errors via `svelte-french-toast`.

It delegates rendering to a few child components and snippets:

| Child                                      | Used for                                                                   |
| ------------------------------------------ | -------------------------------------------------------------------------- |
| `Stepper.svelte`                           | The numbered step indicator above the form (contact mode only).            |
| `ActionCards.svelte`                       | The "ways to help" card grid shown on the no-intent confirmation / browse. |
| `Combobox.svelte`                          | The searchable country dropdown (used in step 1 and browse signup).        |
| `Turnstile.svelte`                         | The Cloudflare Turnstile anti-bot widget rendered before every submission. |
| `LinkWithoutIcon.svelte`, `Socials.svelte` | Footer links on confirmation screens.                                      |

`SubscribeFlow.svelte` is one screen of fields with the same honeypot and
Turnstile protection, plus the phase machine described under Route 3.

On mount, both components fetch `GET /api/onboarding-mode`. `OnboardingFlow`
logs the answer to the browser console; both use it to decide whether the
Turnstile widget renders and whether a token is required to submit. This is needed because the
pages embedding the form can be prerendered (e.g. `/join`), so the runtime env
isn't available at render time.

### Supporting API routes

| Route                      | File                                        | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/onboarding-mode` | `src/routes/api/onboarding-mode/+server.ts` | Returns `{ live: boolean }` so the prerendered form can discover the runtime mode.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `GET /api/national-groups` | `src/routes/api/national-groups/+server.ts` | Returns the list of national groups. Used by the components (whether the country has a chapter, for the chapter question and the lead-role copy) and the submit action (to check a wording naming a chapter after another country, and for stub inspection). Both read a cache in `src/lib/server/nationalGroups.ts`: one read of CiviCRM's chapter directory (`PauseaiChapterDetails.publicList`, with the intake key) per server instance every 10 minutes, given up after 5 seconds, and after a failed read (reported to Sentry) the last good list for a minute before trying again. |

### How a submission travels

```mermaid
flowchart LR
    Join["/join<br/>(join.md + CollagenSignup)"] --> Flow
    Embed["/embed/onboarding-form<br/>(+page.svelte wrapper)"] --> Flow
    Subscribe["/subscribe<br/>(subscribe.md)"] --> SubFlow
    SubFlow["SubscribeFlow.svelte<br/>(phase machine)"] -- "POST ?/submit<br/>subscribe_form=1" --> Action
    SubFlow -- "Get involved<br/>(seeded, startStep=2)" --> Flow
    Flow["OnboardingFlow.svelte<br/>(step machine)"] -- "POST /embed/onboarding-form?/submit" --> Action["+page.server.ts<br/>submit action"]
    Action -- "ONBOARDING_LIVE=true" --> Airtable["Airtable Members table"]
    Action -- "ONBOARDING_LIVE != true" --> Stub["recordStubSubmission()<br/>/embed/onboarding-form/stub"]
    Action -- "newsletter + create" --> Substack["Substack subscription"]
    Action -- "written row, after the response<br/>(CRM_INTAKE_ENABLED=true)" --> CRM["CiviCRM member intake"]
    Action -- "{ success, recordId }" --> Flow
    Flow -- "become_paying_member" --> Stripe["Stripe donation page<br/>(new tab)"]
    Stripe -- "success URL" --> Close["/close<br/>(closes the tab)"]
```

Every entry point converges on the same action, so validation rules, field
allowlists, and the live/stub switch only need to be maintained in one place.

## Step machine

`OnboardingFlow` is a small state machine with a `step` counter
(`1 → 2 → 3 → 4`) and two derived values: `mode` (`'contact' | 'browse'`) and
`intent` (`'volunteer' | 'lead' | null`).

```mermaid
stateDiagram-v2
    [*] --> Step1
    Step1: Step 1 — About you<br/>(name, email, country, city,<br/>optional UK postcode and university<br/>when country = United Kingdom)
    Step1 --> Step2: Continue (client-side, mode=contact)
    Step1 --> Browse: "I just want to take action now" (mode=browse, not on the embed)
    Browse: Browse mode<br/>(no signup)<br/>includes ActionCards

    Step2: Step 2 — Your choices<br/>(independent unticked boxes: chapter email,<br/>PauseAI Global email, volunteer, lead, Substack;<br/>at least one ticked)
    Step2 --> Step1: Back
    Step2 --> Submit2: Submit (POST /embed/onboarding-form?/submit)
    Submit2 --> Step3Confirm: neither Volunteer nor Lead ticked
    Submit2 --> Step3Volunteer: Volunteer ticked (Lead not)
    Submit2 --> Step3Lead: Lead ticked

    Browse --> BrowseSignup: "Email me news, events and campaigns from PauseAI Global" inline form
    BrowseSignup: POST /embed/onboarding-form?/submit<br/>(mode=browse, intent=Act now)
    BrowseSignup --> Browse: success → inline confirmation

    Step3Volunteer: Step 3 — Volunteer form<br/>(languages, skills, hours, agreements,<br/>optional paying-member opt-in)
    Step3Volunteer --> Step2: Back
    Step3Volunteer --> Submit3: Submit (POST, volunteer_details=on)
    Submit3 --> Stripe: success + become_paying_member<br/>(opens Stripe in new tab)
    Stripe --> Close: payment complete<br/>(Stripe success URL → /close)
    Close: /close<br/>(closes the tab)
    Submit3 --> Step4: success

    Step3Lead: Step 3 — Lead role description<br/>(link to PauseAI Global's application form)
    Step3Lead --> [*]: No further submission<br/>(the application form is external)

    Step3Confirm: Step 3 — Confirmation<br/>+ nextStepBlock + ActionCards
    Step4: Step 4 — Volunteer confirmation<br/>+ nextStepBlock (link to /action)
    Step3Confirm --> [*]
    Step4 --> [*]
    Browse --> [*]
```

Every screen that follows a created row (steps 3 and 4 above, the browse
form's inline confirmation, and the `/subscribe` thanks screen) leads with
"Check your inbox" and asks the person to click the link in the verification
email that creating the row sends. Browse mode shows it only after its inline
signup, since browsing alone submits no email.

Step 1 asks only about the person, and Continue gates only on native
validation. Step 2, "What would you like from us?", is a list of independent,
unticked boxes (see "Email consents"): the chapter's email (only where the
country has a named chapter), PauseAI Global's email, "I want to volunteer",
"I want to lead or start a group" and the Substack (with the launch notice box in
the chapter box's place where the country has no chapter yet), followed by "You can
unsubscribe from any of these at any time.", the critical-alert disclosure and
the line "By submitting you agree to our Privacy
Policy" (the post carries `agree_gdpr=on`). Submit needs at least one box
ticked, never a particular one; with none, a line above it says "Tick at least
one box to continue." It also waits for the chapter lookup, with a line saying
so. The Volunteer and Lead boxes are independent, but the row holds one
`Intent`: Lead when Lead is ticked (its application covers volunteering),
Volunteer when only Volunteer is, `None` otherwise. Their sub-lines say who
follows up: for Volunteer, the chapter where the country has one, whatever its email box says,
since coordinating a volunteer is not marketing, and PauseAI Global elsewhere;
for Lead, the chapter where there is one (it usually contacts a would-be lead
about a local group) and PauseAI Global elsewhere; the lead path still opens
PauseAI Global's application form. Where the chapter list could not be read, the form holds the signup with a
retryable error ("We couldn't load the list of PauseAI chapters…", Try again) and
shows no Volunteer or Lead line, so it never tells a volunteer who will contact them
without knowing (Harry, 17 Dec; `waitsForChapterList`).
Those notices are part of the `Consent version` set. The US is not asked the
chapter question and has no chapter (Harry, 14 Dec): its Volunteer and Lead lines
name PauseAI Global, no US data goes to People for a Pause, and the form shows no US
Volunteer or Lead boxes. Step 1 sends US visitors to People for a Pause ("In the US,
People for a Pause organises volunteering…"), and a /subscribe continuation shows
that note in place of the boxes, with nothing to send.
The lead path's step 3 says the same as the Lead line: the chapter's organisers
where there is one, a hedged line where the list could not be read, PauseAI
Global's organising director elsewhere. When Volunteer was ticked too, it says the
person is noted as a lead, which covers volunteering. A current signup picked up for the same country keeps its email choices
(see "Resuming after a remount").

### Continuation mode

The diagram above describes a fresh `/join` visit. When `OnboardingFlow` is
mounted by the `/subscribe` hand-off it runs in **continuation mode**, which
`isContinuation` derives from `startStep === 2 && !!initialRecordId`. The person
has already given their details and consent, so step 2 becomes a single
question, "what do you want to do", rather than a signup:

- The email and Substack boxes are hidden, as are the chapter box and the
  Privacy Policy line, because all were answered on the subscribe form. The post carries no chapter answer, so the server leaves the
  one from `/subscribe` alone; the Volunteer and Lead copy follows it. Only if
  the server answers that the row holds no answer for its country does step 2
  show the chapter box (see "Resuming after a remount").
- Ticking Volunteer or Lead becomes **required** to submit, in place of "at
  least one box".
- A 410 cannot go back to step 1, which would post without consent, so it calls
  `onRecordGone` and `SubscribeFlow` returns to its own form.

So the `Step2 --> Step1: Back` edge and the opt-in-only submit path in the
diagram do not exist in this mode.

## Create versus update

A post carrying `record_id` is an **update**; anything else is a **create**.
An update is gated on `record_token` (see "Continuation token" above).
This is the axis most of the action's behaviour turns on, and its rules
otherwise scatter across the write and the validation, so they are collected
here.

On an update:

- The required-field presence check is skipped, so it cannot re-demand what the
  create already collected. The `email` regex and the `intent` enum still run,
  so an update carrying neither is rejected anyway.
- `Signup source` is never rewritten. It is provenance, stamped once at create
  by `signupSource` in `options.ts`: `October 2026 subscribe form` for
  `/subscribe`, `October 2026 onboarding flow` otherwise, each with ` (US)`
  appended when the country is `United States`, which is not asked the chapter
  question. Rows created before the question keep their `June 2026 …` values.
  It is a label: the CRM does not match it (see "Chapter sharing" for what
  Airtable does). Without the "create only" rule the volunteer step, which
  carries no subscribe marker, would rewrite a subscribe row as a join row.
- `Form version` is written next to it, also create-only: the number
  `FORM_VERSION` in `options.ts` (2), on every row either form creates. It names
  the rules the CRM applies to the row (see "Chapter sharing"), so an update must
  not move it.
- `Signup emails sent by` = `CiviCRM` is written next to it, also create-only, so
  a row's sender is fixed when it is created (see "Signup emails sent by").
- `Source page` is written next to it, also create-only, recording where the
  signup came from. `resolveSourcePage` takes the first of: the hidden `source`
  field (an embed's `?source=`, or the host page URL the embed wrapper read from
  `document.referrer`); else this request's `Referer` path when it is same-origin
  and not `/embed/onboarding-form*` (first-party `/join` etc. → `pauseai.info/join`);
  else nothing (field left unset). The result is sanitised to a host/path slug
  (word chars, spaces, dashes, dots, slashes; max 80).
- GDPR consent is not required, because it was captured at create.
- `Full name`, `Country` and `City` are overwritten only when the post supplies
  a non-empty value, so a partial post cannot blank what the create collected.

That last guard covers those three fields and no others. `Email`, `Intent` and
`Email subscription` are taken from the post on every call (an `Email` that changes also unticks `Verified email`; see "Email verification link"), and
`Data privacy policy agreed` is `true` on a post carrying `agree_gdpr` and on
every post from a form before join-2026-12-17.2; step 2 of a 17.2 form writes
`Privacy notice shown` instead, and a later step of a 17.2 form writes neither (see
"Email consents").

**The hazard that follows.** An update omitting `keep_informed` writes
`Email subscription: false`, and nothing on the server preserves it. What
preserves it is the client reposting it from state, through **two** separate
`{#if emailSubscription}` hidden inputs in `OnboardingFlow`, one on the step-2
intent form and one on the step-3 volunteer form. Dropping either silently
clears that person's subscription flag, with no error and no other symptom.
On a current pickup both inputs use the saved Global email answer. On a
fresh signup they use the visible box.

Which form posted is carried by `subscribe_form=1`, set only by `/subscribe`.
It identifies the signup source and the form that showed the consent boxes.

## Data written to Airtable

Target: base `appWPTGqZmUcs3NWu`, table `tblL1icZBhTV1gQ9o` ("Members").

**Step 2 / browse signup / subscribe form (create):** `Full name`, `Email`,
`Country`, `City`, `Intent`, `Signup source`, `Form version`, `Signup emails sent by`
(`CiviCRM`), `Source page` (when resolved),
`Email subscription` (keep_informed), `Data privacy policy agreed` (or, from step
2 of a join-2026-12-17.2 form, `Privacy notice shown`),
`GDPR chapter share permission` and `GDPR chapter share wording` (cleared to
unticked and empty in the United States), plus `Zip code` when `country` is
`United Kingdom` and a postcode was entered (the optional step-1 UK postcode —
see "Validation rules" — carried in the `zip_code` field, sharing it with the US
volunteer ZIP below) and
`University` when a university was chosen (see "Validation rules").
Every field there has a rule under "Create versus update" above or "Chapter
sharing" below, so treat this list as the index to those rules.

**Step 3 volunteer (update, only when `volunteer_details=on`):** the volunteer
detail fields, written by the `intent === 'Volunteer' && hasVolunteerDetails`
block in the action. That block is the list. Copying it here only creates a
second one to keep in sync, which is how it came to be missing a field.

## Email consents

Every email a person can agree to on these forms has its own unticked box naming
the organisation that will send it, and no consent is inferred from another
answer (the legal approver's decision of 4 Dec 2026: an email needs a clear yes
naming the sender; legal-pack #43 and #28). Every email box reads "Email me
news, events and campaigns from <sender>", one pattern that also meets Canada's
CASL (Harry, 14 Dec, legal-pack #28). The boxes:

- **The chapter's email:** "Email me news, events and campaigns from PauseAI UK".
  Under it (Harry, 17 Dec evening, `join-2026-12-17.2`): for a chapter that is its
  own legal entity, "We'll share the details you give on this form with PauseAI
  UK, a separate organisation, so they can email you.", except on that chapter's
  own site; for a chapter that is part of Stichting PauseAI, nothing. No contact
  line under it. A chapter's own site is the `/embed` form whose `?country=` names
  the host chapter's country (pauseai.uk embeds with `?country=United+Kingdom`),
  when the visitor picks that country or another the same chapter covers
  (`onHostSite`); an embed without `?country=`, any other country picked, or
  pauseai.info are not. The server accepts the box with
  or without its line for every chapter, as it can't tell where the form was or
  (but for the UK and France) whether the chapter is its own legal entity.
  One box, one answer, covering both
  passing the details to the chapter and the chapter's email: there is no
  separate sharing question any more. It is on step 2 of `/join` and the embed,
  on the browse signup card and on `/subscribe`. It shows only where the country
  has a named chapter, as a box cannot name a sender that does not exist yet.
  In its place is a "Tell me when a PauseAI chapter starts in <country>" box
  ("PauseAI Global will email you when a chapter starts, with a link to sign up
  for its updates."; at most one reminder after that email, Harry, 17 Dec), sent by
  PauseAI Global and stored as `Chapter launch notice`. Where the chapter list could
  not be read (a failed or slow lookup), the UK and France still get their box (the
  form knows them without the list); elsewhere the form holds the signup with a
  retryable error until the list loads, on `/join`, the embed, the browse card and
  `/subscribe` alike. A list in which no row has `ownLegalEntity` is an old copy (browsers keep
  `/api/national-groups` for an hour, so right after a release one may predate the
  flag): the form reads it once more past the cache (`cache: 'reload'`) and, if that
  still lacks the flag, holds the signup as for a failed lookup, so it never words a
  chapter it can't place (pauseai-civicrm #1559). It never posts the "list could not be loaded" note; the server
  refuses it from a `join-2026-12-17.2` form (`chapter_answer_missing`) and accepts it
  only from a page loaded before.
- **Canada (CASL, Harry, 28 Dec, `join-2026-12-28.1`):** wherever someone who chose
  Canada is asked for permission to be emailed (step 2, the browse card,
  `/subscribe`), PauseAI Global's line "You can unsubscribe at any time. PauseAI
  Global's address and contact details are in our Privacy policy" (linked to
  `/privacy`, which has the postal address and privacy@pauseai.info) shows with the
  email boxes, in place of "You can unsubscribe from any of these at any time."
  (`contactLineFor`). PauseAI Canada's box has its own line under it: "You can
  unsubscribe at any time. See PauseAI Canada's contact details and Privacy policy.",
  linking pauseai.ca's About page (postal address) and privacy policy (email), the
  French pages on the French form (`chapterContactFor`, `CHAPTER_CONTACT_PAGES`;
  one link once its privacy page has the address). Both lines are stored after the
  box's text in `GDPR chapter share wording`; CiviCRM matches on the first line.
- **PauseAI Global's email:** "Email me news, events and campaigns from PauseAI Global" on step 2
  (`keep_informed`). The browse signup card is titled with the same words and
  always posts it, as signing up there is that request; `/subscribe` exists to
  sign up to PauseAI Global's newsletter, names it in its intro and microcopy,
  and posts it too.
- **PauseAI Global's urgent alerts:** "Email me urgent alerts from PauseAI Global",
  with "Rare, time-critical calls to action, for example after a major AI
  incident." under it, right after PauseAI Global's news box on step 2, and as its
  own checkbox on the browse card and `/subscribe` (`urgent_alerts`, stored as
  `Urgent alerts`). Its own opt-in (Harry, 15 Dec, after counsel: PECR marketing):
  the line that said critical alerts come whatever is ticked is gone. It counts
  toward "at least one box", and is written, ticked or not, by every post that shows
  it; a post that doesn't (the `/subscribe` continuation) leaves it alone.
- **The Substack:** "Subscribe to PauseAI Global's Substack" (`newsletter`), right
  after the urgent alerts box. "You can unsubscribe from any of these at any time."
  follows it, above Volunteer and Lead, which aren't subscriptions.
- **Volunteer and Lead:** each option's line names who will contact the person about
  it (Harry, 28 Dec, `join-2026-12-28.3`): an incorporated chapter, on pauseai.info,
  "We'll share the details you give on this form with PauseAI UK, a separate
  organisation, so it can contact you about volunteering." and, on its own site
  (`onHostSite`), "PauseAI UK will contact you about volunteering."; a chapter part
  of PauseAI Global, on either site, "PauseAI Global's volunteer organisers in
  Sweden will get the details you give on this form and contact you about
  volunteering." (the country as it reads after "in" in each language, written out
  by hand in `inCountry.ts`; a country not listed there reads "in the selected
  country (X)"); and "PauseAI Global will contact you about volunteering." / "…
  about leading." where there is no chapter. Lead's chapter lines end "about leading or
  starting a local group." The tick is that sender's consent for those emails; the
  chapter's own box stays for everything else. Step 2 and the `/subscribe`
  continuation post what was shown as `intent_wording`: for each option ticked,
  `[chosen] <label>` and its line on the next. The server stores it as `Intent
wording` only with Volunteer or Lead, from a form under today's consent version,
  and only if it is a line a form shows for the country (`possibleIntentWordings`);
  anything else is the 409 of an outdated form. The line must match the options
  ticked. A post that showed the options with neither ticked clears it; one without
  it (an older form, the volunteer step) leaves the stored one. The direct
  `/subscribe` continuation storing it is stamped with today's `Consent version`
  (`/continuation`) and time.
- **The footer** (instead of "By submitting you agree to our Privacy Policy"): a
  "Privacy policy" link, or on an incorporated chapter's own site, "PauseAI UK and
  PauseAI Global hold your details together. Privacy: PauseAI UK · PauseAI Global",
  linking each one's policy, when the details go to the chapter: its box, Volunteer
  or Lead ticked (`privacyFooter`, `CHAPTER_PRIVACY_URLS`).
  Step 2 asks no agreement, so it posts `privacy_notice_shown=1` and the record
  gets `Privacy notice shown` rather than `Data privacy policy agreed` (Harry, 17
  Dec). The browse card's checkbox and `/subscribe` ("By signing up you agree…")
  still record agreement; older pages' `agree_gdpr` stays accepted, and a later step
  of a join-2026-12-17.2 form sends neither.

A person's chapter is the one the chapter list names after their country, else the
first whose `countryCodes` include it (`chapterForCountry` in `src/lib/nationalGroups.ts`). The
list names a chapter by one country only, so one that covers several (PauseAI en
Español, listed as Spain) is found by its codes for the others. Everything about the
chapter then follows the chapter, not the person's country: its name, whether it is its
own legal entity, its contact and privacy links, its icon (a pin where it covers
several countries). What follows the person's country is PauseAI Global's contact line
(Canada's law), "in <country>" and the stored `Country`. A row without codes covers the
country it is named after.

The chapter is named "PauseAI <country>", after the country the list names it by, or
by its own name from `CHAPTER_DISPLAY_NAMES`. For a separately incorporated
chapter that must be the organisation's own name, as it is the legal sender
(legal-pack #28: PauseAI UK, and Pause IA in France). Whether a chapter is its
own legal entity is CiviCRM's "Own legal entity", read from the chapter list's
`ownLegalEntity` for each chapter, except that the UK's and
France's always are, whatever the list says (`OWN_ENTITY_CHAPTERS`): their box
never calls them PauseAI's local chapter, and the server refuses that wording for
them.

What is stored, per organisation:

| field                           | what it holds                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Email subscription`            | PauseAI Global's email: the box, ticked or not                                                                                                                                                                                                                                                                                                                                                               |
| `Urgent alerts`                 | PauseAI Global's urgent alerts: the box, ticked or not                                                                                                                                                                                                                                                                                                                                                       |
| `GDPR chapter share permission` | the chapter's consent (sharing and email): the box, ticked or not                                                                                                                                                                                                                                                                                                                                            |
| `GDPR chapter share wording`    | the chapter box's exact text in the language shown, marked `[ticked]` or `[not ticked]`, with the line under it where there is one (and a retired text's contact line, where it had one); where no box was shown, a note saying why ("No PauseAI chapter in Portugal yet, so no chapter email box was shown.", or, from a page loaded before `join-2026-12-17.2`, that the chapter list could not be loaded) |
| `Intent wording`                | what a Volunteer or Lead tick agreed to: each chosen option's label and line, as shown (above)                                                                                                                                                                                                                                                                                                               |
| `Chapter launch notice`         | where the country has no chapter yet: the launch notice box, ticked or not                                                                                                                                                                                                                                                                                                                                   |
| `Consent version`               | which wording set the form showed (`CONSENT_VERSION` in `options.ts`) and which form showed it: `join-2026-12-17.2/join`, `/browse`, `/subscribe` or `/continuation` (`consentVersionFor`)                                                                                                                                                                                                                   |
| `Consent recorded at`           | when, by the server's clock (ISO 8601, UTC)                                                                                                                                                                                                                                                                                                                                                                  |
| `Form version`                  | 3: the rules the CRM applies (below)                                                                                                                                                                                                                                                                                                                                                                         |

Every form that shows the boxes, and the volunteer step, posts `consent_version`,
and the forms that show email boxes (full step 2 of `/join`, the browse card,
`/subscribe`) post `consent_shown=1`. The action stores `Consent version` and
`Consent recorded at` on every post that carries `consent_shown`, whatever changed
on it, and on a direct `/subscribe` continuation that posts intent wording or a
fresh chapter answer. A resumed intent-only update and the volunteer step
leave both fields alone. A stamped post
also writes `Form version` 3: CiviCRM moves a version 2 contact to version 3 only
on a post carrying both (pauseai-civicrm #1559), so the stamp never goes without
it. The form that showed the boxes is part of the stored `Consent version`, so
PauseAI Global's email ticked on `/join` can be told apart from the browse card's
and `/subscribe`'s, whose purpose is that email. The action also refuses every
full version 3 signup with no box ticked (no email, no chapter Yes, no launch notice,
no Substack, no Volunteer or Lead), as the form does, whether or not the post
carries `consent_shown`.

An Airtable row created before version 3 and picked up again by a version 3 form
is a version 2 row: its stored chapter Yes meant sharing only, and its `Email
subscription` also carried chapter mail. The resumed signup carries a fresh
chapter box answer (it is refused without one), and moves the row to `Form
version` 3 along with the consent fields. Other posts to a version 2 row (the
volunteer step) write none of them. The reverse is refused: a form loaded before
version 3 shipped answers 409 "This form has been updated. Please reload the page
and submit again." on a row that already follows version 3, rather than write
version 2 answers into it. CiviCRM makes the same check for its contacts and
refuses `form_outdated`, which a signup in CiviCRM alone answers with the same 409. The 409 carries `formOutdated`, so the form shows its own copy of the
message in the page's language.

`Chapter launch notice` is written only from a post whose chapter answer is the
no-chapter note, the one case where the box is shown, so a crafted post cannot
record it, and a post that showed no chapter slot leaves the stored choice alone.

A post without a known `consent_version` comes from a form loaded before these
boxes shipped: it is checked against version 2's wordings and stored as `Form
version` 2 without a consent version, since what it showed followed version 2's
rules. Change `CONSENT_VERSION` whenever any box's wording changes, keep the old
id in `PAST_CONSENT_VERSIONS` and the old box text in `retiredBoxWordings`
(`messages.ts`), so a form loaded before the change still submits and each stored
id still points to the text shown.

`Form version` 3 tells the CRM: PauseAI Global's email follows `Email
subscription` alone, the chapter's email follows `GDPR chapter share permission`
alone, and a volunteer or a would-be lead (`Intent` Volunteer or Lead) for a
country with a chapter goes to that chapter's organisers whatever its box says,
without joining its mailing list (pauseai-civicrm #1503; leads in #1559, which
must ship before the form says so). That change, and the three new Members fields, have to
ship first, as Airtable refuses a write naming an unknown field.

### Chapter sharing

`GDPR chapter share permission` and `GDPR chapter share wording` hold the
chapter box's answer and the text shown with it (see "Email consents"). Rows
from before version 3 hold version 2's question: whether the person agreed to
their details being shared with the chapter in their country, with the heading,
explanation and option picked (`[chosen] …`). Both fields are written together,
in the same Airtable call as the rest of the row, and only from an explicit
answer: an unticked box is a No and is posted as one, with its wording.

Step 2 renders the box in its list; `ChapterShareQuestion.svelte` renders it on
the browse card, `/subscribe` and the `/subscribe` continuation; `chapterShare.ts`
builds the text. An answer belongs to the country it was given for: changing
the country asks again. The box waits for the chapter list. A failed request, an empty or malformed
directory, or a wait over five seconds triggers the retry flow (see "Email consents"
for the UK and France then); the form asks again after 3 and 10 seconds, and a
slow answer still counts once it arrives. The forms get
that list through the CDN, which may serve it up to an hour old (the route's
`max-age`). The action checks a wording naming a chapter after the person's own
country without the list (see "Validation rules"), so a form on an older list is not
refused for it; for up to that hour after a chapter is deactivated, a form may still
name it, and the stored wording records that faithfully. A chapter named after another
country is checked against the list, so for up to that hour after a country is taken
off such a chapter, a form still naming it there is refused.

The embed shows the same form on a chapter's own site as anywhere else, except that
the host chapter's box has no line under it there, and the footer names both
organisations for an incorporated chapter (above). Before
version 3 it detected the chapter's site from the iframe's referrer and required
a "Share my details with PauseAI UK" box there; under version 3 that box would
have recorded chapter email for everyone signing up on the chapter's site.

The country an answer is for is the posted `country`, or, on an update that
posts none, the one the row holds. An update whose post leaves the answer to the
row (no answer posted for a non-US country, or no country posted) reads the row
from Airtable first, after the continuation token check, to know that country
and whether the row holds an answer for it.

| case                                                                                                                         | what is written                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| create outside the United States                                                                                             | the box from the answer (ticked for Yes) and the wording; a create without an answer is refused with a 400                                                                                                          |
| any post whose country is United States (create or update)                                                                   | the box unticked and the wording empty: the question is not shown there, as PauseAI US is not a chapter, and a row whose country changed to the US after answering keeps no answer naming another country's chapter |
| update that carries an answer (Back to step 1 and resubmit, or a resumed row with no answer for this country yet)            | the box and the wording from the answer                                                                                                                                                                             |
| update that does not (the volunteer step, the `/subscribe` "do more" step, a current pickup with an answer for this country) | neither field, so the earlier answer stands, if the row holds one for this country; otherwise refused with a 400                                                                                                    |

The row holds an answer for a country when its stored wording is non-empty and
its stored `Country` is that country (ignoring case). The wording is not checked
again: it was checked against the form's exact text when it was posted, and a
later copy edit, chapter rename or deactivation, or a staff edit of the row must
not turn a given answer into a missing one, which a volunteer step or the
`/subscribe` continuation could not answer without being sent back to the
question. A row with no wording (a US row, or one from before the question), or
whose country is another, has none. Since only the country is compared, a staff
edit of a row's `Country` alone, leaving its wording, makes the row count as
answered for the new country. So outside the US an unticked box
on a row created by this form is a No (it carries the wording), not a question
never asked, whichever post last changed the row's country. In stub mode there is no
row to read, so an update without an answer is let through, as it writes
nothing.

The CRM matches no `Signup source` value. It reads two recorded facts instead:
whether the question was asked is the stored `GDPR chapter share wording`, which
the form writes only where it showed the question and clears where it is hidden
(an unticked box with a wording is a No, without one never asked), and which
rules the row follows is `Form version` (3 for these forms, see "Email
consents"; 2 for a form loaded before them: the newsletter only on Keep me
informed, the chapter answer and the memberships written at signup by intake,
and a chapter only on a recorded Yes). A row without
one gets the legacy rules, except one carrying an October 2026 label, which
predates the field and counts as version 2 (a closed list in the CRM). So a new
form or a new `Signup source` label needs no CRM change. Bump `FORM_VERSION`, together with the CRM's constant, only when the
rules a new row follows change. The Members field `Form version` (number,
integer) must exist before a deploy that writes it, since Airtable refuses a
write naming an unknown field. Airtable does not list the sources either. The
roster formula `Excluded from chapter roster` reads the stored wording, which the
form writes only when it asked, and the "Subscriber becomes Volunteer/Lead"
trigger matches the phrase "subscribe form", which every /subscribe value must
keep.

This field is not only stored. For rows the form marks as CiviCRM's (see "Signup emails sent by"), CiviCRM reads it to route the signup: only a recorded Yes, for a chapter with an onboarding address, sends the onboarder alert to that chapter and names the chapter in the welcome; anything else goes to the global onboarding inbox. Leaving it unticked is therefore a real routing decision, not a preference flag. The Airtable automations that routed on it were retired on 2026-10-09. The routing lives in pauseai-civicrm (`CRM_PauseaiCore_SignupMail`), not in this repository.

## Validation rules

Enforced in the `submit` action before any write. Bot protection runs before
all field validation; see "Bot protection" below. Which of these are relaxed on
an update is in "Create versus update" above.

- Required: `full_name`, `email`, `country`, `city`.
- `email` must match `^\S+@\S+\.\S+$`.
- `country` must be in `COUNTRIES`, checked only when one is supplied.
- UK postcode (`zip_code`) is **optional** when `country` is `United Kingdom`.
  When supplied, on a create or an update, it must match `UK_POSTCODE_PATTERN` —
  a **full** postcode (`SW1A 1AA`), inward half included, since the outward code
  alone can't identify a parliamentary constituency — else 400; a half-typed
  value is rejected rather than dropped. A missing or repeated inner space is
  tolerated. Collected on step 1 and the browse signup (the form blocks submit on
  an invalid one but accepts an empty one), and reposted from state by the
  volunteer step. Stored normalised (uppercased, one inner space) in Airtable's
  `Zip code` field, only when non-empty, so a partial repost can't blank it. For
  a non-UK country the field is ignored. The US volunteer ZIP uses the same
  `zip_code` field on the step-3 form (see below).
- `university` is optional, and only for a country with a list in
  `src/lib/data/universities` (today `United Kingdom`). When present it must be
  a `name` from that country's list, else 400; ignored for any other country.
  Stored as the plain name (no abbreviation) in Airtable's `University` field,
  only when non-empty. Collected on step 1 and the browse signup, and reposted
  from state on step 2.
- `intent` must be one of `INTENTS` (`None` | `Keep informed` | `Act now` |
  `Volunteer` | `Lead`). Step 2 submits `None` when no intent is picked; the
  browse signup posts `Act now`, which the server writes only on a create (on a
  signup that exists the browse card leaves `Intent` alone); `/subscribe` hardcodes `None`. Step 2 no
  longer offers `Act now`, and no form emits `Keep informed` any more, but both
  stay in `INTENTS` so a post carrying one (a cached copy of an older form) is
  still accepted rather than rejected.
- A chapter answer (`chapter_share` of `yes` or `no`, with a
  `chapter_share_wording`) is required on a create outside the United States,
  and on an update unless the row already holds an answer for the country,
  else 400. Whenever an answer is posted, its wording, line endings normalised
  to LF, must be exactly one the posting form renders for that country and answer
  (`possibleWordings` in `chapterShare.ts`), else the same 400: `/subscribe`'s
  variant when `subscribe_form=1`, `/join`'s otherwise, in any locale, either
  naming the chapter as the forms do when their list has one named after the country
  ("PauseAI <country>" or the `CHAPTER_DISPLAY_NAMES` entry)
  or as the no-chapter variant. Which set depends on `consent_version` (see
  "Email consents"): with a known one, only the chapter box's wordings; without,
  version 2's question, plus its retired wordings naming the chapter
  (`retiredChapterWordings`), `/join`'s including the chapter-site checkbox's,
  and the default "PauseAI <country>" for a chapter that has since gained a
  display name. The
  chapter list is not consulted for these, so the action and a form holding different
  copies of it cannot disagree. A version 3 wording that is none of them is checked
  against the list, for a chapter named after another country that covers this one, and
  against a newer read of it where the server's copy is over a minute old. That applies to
  ids whose forms look a chapter up by its countries (`findsCoveringChapter` in
  `options.ts`). Where the list can't be read, or the last read of it failed, the
  wording may be right, so the answer is a 502 asking to try again and nothing is
  written. `Intent wording`, accepted only under today's id, is
  checked against the list the same way (`possibleIntentWordings`). For the United States any posted answer is
  ignored and both fields are cleared. See "Chapter sharing".
- GDPR consent (`agree_gdpr`) required **only on the create path** — step-3
  volunteer updates are exempt because consent was captured at step 2.
  Step 2 of `/join` and `/subscribe` post it as a hidden field, since submitting
  them is itself the privacy-policy consent, which their microcopy links; the
  browse signup card keeps its checkbox.
- Volunteer path additionally requires: ≥1 language, a valid `hours` value, and
  both `agree_volunteer` and `agree_conduct` checkboxes.

## Bot protection

Two layers, catching different bots:

1. **Client-side honeypot:** a hidden `nickname` input that only bots render and
   complete. When non-empty the submission silently succeeds without writing
   anything, so bots learn nothing. This catches bots that render the page.
2. **Server-side Turnstile verification:** `checkNotSpam()` in
   `src/lib/server/turnstile-verify.ts`, which is commented in full and is the
   place to read the exact checks. This catches bots that POST directly to the
   endpoint, bypassing the honeypot.

One Turnstile property is easy to over-assume, so it is worth stating here: the
token's hostname is compared against the request hostname **only when Turnstile
reports one, and only outside dev**. An absent hostname is accepted by design,
so that a missing field cannot lock out legitimate senders, and the comparison
is hostname against hostname rather than a full origin match. Note that dev and
`ONBOARDING_LIVE` are independent, so a live-mode dev build skips the check.

Tokens are single-use and expire after five minutes, so both forms remount the
widget through a `turnstileNonce` state variable once a submission resolves, on
every result rather than only the successful ones: verification spends the token
whether or not the write succeeded. That is a cross-file contract, and dropping
the remount on any branch leaves a retry reposting a spent token.

Turnstile runs in live mode only, for the reasons under "Live vs. stub mode".

## Live vs. stub mode

`isOnboardingLive()` in `src/lib/server/onboarding.ts` reads the
`ONBOARDING_LIVE` env var. When false (default), submissions are captured
in-memory by `recordStubSubmission()` and rendered at
`/embed/onboarding-form/stub` for inspection — no Airtable write and no Substack
subscription occur. The component surfaces the current mode in the browser
console via `GET /api/onboarding-mode`.

Bot protection follows the same switch. The honeypot runs on every submission,
but Turnstile verification runs only in live mode: in stub mode there is no
record, no subscription and no mail to protect, and requiring it would make the
form untestable on deploy previews, whose hostname the Turnstile site key does
not allow (the widget refuses to render, so no token can exist). The client
mirrors this, and assumes live until `/api/onboarding-mode` says otherwise.

`ONBOARDING_LIVE=true` therefore has to stay scoped to the **Production**
context in Netlify, as it is today (production reports `live: true`, deploy
previews `live: false`). Set site-wide it would also make previews live, which
both brings the untestable-preview problem back and lets a preview run write
real Airtable and Substack data.

## CRM intake

After every Airtable write the action makes, create or update, the action reports the row to CiviCRM's member intake (`PauseaiMemberIntake.submit`), so the CRM learns of a signup at once rather than at its nightly import. That covers the step-2 create, the browse signup, the step-3 volunteer update, `/subscribe` and its continuation. The code is `src/lib/server/crmIntake.ts`; the contract (request, token rule, outcome codes) is pauseai-civicrm's [`docs/intake-endpoint-plan.md`](https://github.com/PauseAI/pauseai-civicrm/blob/main/docs/intake-endpoint-plan.md), and a renamed outcome code there needs a change here.

- **What is sent.** The record exactly as Airtable answered the write (`id`, `createdTime`, `fields`), which is why `createRecord` and `updateRecord` return it: the whole row every time, not only what the post changed. With it goes the continuation token the post carried (`record_token`), or `""` on a create. The server never mints one for the CRM: the CRM judges the browser's token itself, so an update the website let through without a valid token (`ONBOARDING_CONTINUATION_ENFORCE` not `true`) is refused there.
- **Never in the way of the signup.** The call is made only after Airtable accepted the write, and handed to the edge function's `context.waitUntil`, so the response does not wait for it; on the Node dev server, which has no platform context, it simply runs on. It gives up after 10 seconds. Whatever it returns, the user's response is the same.
- **Outcomes.** `ok`; `refused:<reason>` with the CRM's code (`token_required`, `merged`, ...); `error` for anything else (an HTTP error or an answer that is neither, a redirect, a timeout, a network failure, missing configuration). Refusals go to Sentry as warnings and errors as errors, one issue per outcome code, carrying the record id, the outcome and its cause (for an HTTP error, only the status), never a field value, the token, the key or the CRM's error text, which could echo what the request carried. Nothing is retried: the next step of the form or the CRM's nightly import sends the row again. Calls are idempotent but not order-safe: each writes the whole row and carries no row version, so two quick updates to the same row can land in the CRM out of order, which the nightly import repairs; and a create delayed past the update that follows it is refused `token_required`, one spurious Sentry warning.
- **Switching it on.** Stub mode never calls the CRM. In live mode the call needs `CRM_INTAKE_ENABLED=true` (anything else is off, the default), `CRM_URL` (the CRM's base URL, e.g. `https://crm.pauseai.info`) and `CRM_KEY` (the CRM's website API account key). `CRM_INTAKE_ENABLED` is set in Netlify's **Production** context only, like `ONBOARDING_LIVE`; `CRM_URL` and `CRM_KEY` are also read by the chapter list and the prerendered statement list, so they are set wherever those must work, including the Builds scope (`template.env`). With the flag on and either of the others missing, every write reports `error` (cause `not_configured`). Every CRM API call also sends the Cloudflare Access service token when both `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` are set and `CRM_URL` is `https://crm.pauseai.info`; set them in the same contexts and scopes as `CRM_KEY`. CRM API calls never follow a redirect: a 3xx is an `error` with cause `redirect`. The CRM refuses an update without a valid token, so turn it on only once `ONBOARDING_CONTINUATION_ENFORCE=true`, and only once the CRM has the same `ONBOARDING_CONTINUATION_SECRET`.

## Signups in CiviCRM alone (`SIGNUP_BACKEND`)

With `SIGNUP_BACKEND=civicrm` (Netlify's Production context; anything else is Airtable, the default), a new signup is written to CiviCRM alone, keyed by a signup key instead of an Airtable record id (pauseai-civicrm #1278). The code is `src/lib/server/memberCrm.ts`; the contract is pauseai-civicrm's [`docs/intake-endpoint-plan.md`](https://github.com/PauseAI/pauseai-civicrm/blob/main/docs/intake-endpoint-plan.md), "Signup keys". It needs `CRM_URL` and `CRM_KEY`, not `CRM_INTAKE_ENABLED`, which switches only the Airtable rows' report above.

- **The key.** On a create the action mints `mem` and 22 base62 characters (about 130 random bits) and its continuation token, and returns them as `recordId` and `recordToken` as before, so the components, `signupResume.ts` and the hand-off need no change. Never at render: the embed's HTML is shared-cached and `/join` and `/subscribe` are prerendered. Without `ONBOARDING_CONTINUATION_SECRET` every CiviCRM post fails closed (503, reported to Sentry as `CRM signup not configured` at error level), since CiviCRM needs the token on every call. A continuation gets the 503 too, not a 410, so the browser keeps its saved signup.
- **Routing.** The flag picks only where a new signup goes. A post continuing a signup goes where its id says: a `mem` key to CiviCRM, a `rec` id to Airtable and the after-response report above, whatever the flag. So switching the flag back leaves signups in progress working. Stub mode (not live) writes nowhere either way.
- **Every post is awaited.** No Airtable row is kept, so the response waits for `PauseaiMemberIntake.submit`, lists and mail scheduling included (about 1.5 to 2 s expected on production; 0.2 to 1 s against a local stack). Every post sends the token, the create's included, and the create-only fields (`Signup source`, `Form version`, `Signup emails sent by`, `Source page`), which CiviCRM uses only while the contact does not exist yet. A continuation must carry a valid token (410 otherwise, whatever `ONBOARDING_CONTINUATION_ENFORCE` says). An update sends only what its post sets, as an Airtable update did, and CiviCRM never clears a stored value; it makes the stored-row checks itself (the chapter answer for the stored country, clearing the verification on a new address), so the action reads no row.
- **Retries.** Retries repeat the call with the same key, token and record, under one deadline of 25 seconds for the whole action, Turnstile (5 s timeout) included. Network errors, timeouts, HTTP 502 to 504 and Cloudflare's 52x are retried on a schedule: retries start 1, 3, 7 and 15 s after the first attempt, or at once if the attempt before ran past its slot. A plain 500 is retried once, since CiviCRM answers every exception with it, permanent faults included. `error:locked` (another call for the same key held its lock through CiviCRM's 5 s wait, nothing written) is retried at once. Each attempt is cut off after 7.5 s, above the lock wait plus a normal answer; the last one, after which no retry could fit (no time or no slot left), gets whatever is left, since a slow CRM still writes after an abort. A retry starts only while 4 seconds are left. The Substack call and the Sentry reports run after the response (`context.waitUntil`), so they take nothing from it; the one exception is the missing-secret report below, flushed before its 503 since it is the only signal that every signup is failing. The retry repeats only the CRM call: no fresh Turnstile, no `resumed` mark, no rerun of validation or Substack.
- **Outcomes.** `ok` and `error:memberships` (the contact is written, its lists are not; Sentry gets the key, and pauseai-civicrm's `just railway-rerun-intake-memberships <key>` repairs them) are success. `refused:chapter_answer_missing` sends the form back to the question, `refused:form_outdated` answers the 409 of an outdated form (see "Email consents"), `refused:chapter_answer_held` (CiviCRM keeps an earlier No over a fresh tick of the chapter box, an objection or a version 2 No, and writes nothing) answers a 409 flagged `chapterAnswerHeld`, whose localised copy says the earlier answer was kept, that privacy@pauseai.info can have it changed, and that unticking the box saves any other boxes ticked (on an Airtable row the action makes the same check itself before writing, from the row's stored answer: a version 2 answer, or a ticked box with the flag off), and `merged`, `erased`, `trashed` and `not_a_member` get the 410 of a missing row on a continuation. `refused:token_expired` gets the 410 of an expired session on a continuation, since a token checked moments before can run out while the retries wait. On a create, whose key and token are new, these refusals answer as not saved. Any other `token_*` refusal is a configuration fault answered as not saved: the token was minted or checked by this server, so the CRM's secret disagrees with the website's or is unset. Anything else, once the retries are spent, answers 502 "We couldn't confirm your signup was saved. Please try again.", shown in place above the form as well as in a toast. A create's 502 carries its key and token, since a create CiviCRM did not confirm may still have landed; OnboardingFlow and SubscribeFlow keep them and send the signup again under them, marked `resumed` so it is still handled as the person's signup, and CiviCRM completes or repeats it instead of making a second contact. A continuation keeps its key and token and resends that step. Either resend passes a fresh Turnstile check.
- **Reports.** Every outcome but `ok` goes to Sentry (`CRM signup <outcome>`, Sentry tag `check` = `crm-signup`) with the key and the cause only, never a submitted value: as an error whenever the signup or its lists were not saved (`error`, `error:memberships`, a `token_*` refusal other than `token_expired`, `invalid_record`, an unknown refusal), which an alert rule on that tag and level routes to the CRM channel, and as a warning for the refusals the form acts on (chapter answer missing, form outdated, chapter answer held, expired session, row gone). On the Airtable backend (the after-response report under "CRM intake"), a `form_outdated` refusal, or a `chapter_answer_held` for a No the Airtable row doesn't show (an objection recorded only in CiviCRM), reaches only Sentry: the person was already told their signup was saved, and CiviCRM keeps nothing from that post. A No the row does show is refused by the action itself, before it writes.
- **Verification.** `/api/verify` forwards a `table=join` link whose key is a signup key to `PauseaiMemberIntake.verify`, which checks the token against the contact's current address. As for a record-id link, `ok` answers 200, `expired` and `invalid` the 410 refusal (a refused link most often went to an address the contact no longer has), a failed call 502, and a link without a token 410 without calling CiviCRM.

## Signup emails sent by

The mail a new signup triggers (the welcome with its verification link, and the alerts to onboarders) is sent by CiviCRM, which also renders the welcome. CiviCRM sends only for Members rows whose `Signup emails sent by` (single select) is `CiviCRM`. This form writes it; nothing else on the website does.

- **What is written.** Every row either form creates gets `Signup emails sent by` = `CiviCRM`, next to `Signup source` and `Form version`. In stub mode the field is only recorded in the stub submission, like the rest of the row.
- **Fixed at creation.** The field is never written on an update: not the volunteer step, the `/subscribe` continuation, or a resumed post. Rows created any other way (staff entries in Airtable) are never marked, so CiviCRM sends them no signup emails.

## Lead path (no further submission)

When `intent = 'lead'`, step 2's submit stores the signup with `Intent` Lead, and
step 3 renders a role description and a link to PauseAI Global's application
form (`LEAD_APPLICATION_URL`, a Notion form). The country is checked against
`/api/national-groups` to decide between "National Group Lead" (no existing
chapter), "Regional Group Lead" (a chapter named after the country exists) and "Local
Group Lead" (one named after another country covers it, or the list could not be
read); where there is a chapter,
the next steps say its organisers will be in touch. Step 3 posts nothing; the
application's answers stay in the Notion form.

## Paying member opt-in (volunteer step)

The volunteer form (step 3) includes an optional "I want to become a paying
member" checkbox (`become_paying_member`). It is **not** required, so it does
not gate the submit button.

When checked, the volunteer form opens the Stripe payment link in a new tab
with two query params, mirroring the legacy Tally form's `/submitted` contract:

- `prefilled_email` — the volunteer's email.
- `client_reference_id` — the signup's id, replacing Tally's submission id: the Airtable record id, or the signup key for a signup in CiviCRM alone (`SIGNUP_BACKEND`). CiviCRM's paying-member sync resolves either.

The popup is opened synchronously during the submit gesture (so iOS Safari
and Chrome on iOS allow it), then navigated to the final Stripe URL once the
record has been saved.

The user stays in the onboarding flow: the form advances to the step-4
volunteer confirmation regardless of whether the checkbox was checked. The
`/submitted` route is **not** used by this path — it remains for the legacy
Tally form only.

### Stripe success redirect (`/close`)

After completing payment, Stripe redirects the popup to [`/close`](../src/routes/close/+page.svelte),
which closes the tab automatically. If the browser blocks the close (e.g. the
user navigated manually), a brief "Thanks for your donation!" message is
shown as a fallback. The Stripe success URL must be configured to
`https://pauseai.info/close`.

## Related documents

- [`docs/ONBOARDING_EMBED.md`](./ONBOARDING_EMBED.md) — embed-specific details:
  the full query-param table (`country`, `city`, `languages`, `bg`, `accent`, `card`), the
  `postMessage` height-resize contract for host pages, and the rationale for
  which fields are intentionally not prefillable via URL.
