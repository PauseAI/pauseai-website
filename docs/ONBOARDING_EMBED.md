# Onboarding Form Embed

`/embed/onboarding-form` is the standalone, iframe-friendly onboarding form (replaces the old Tally volunteer form). Chapters and regional groups can embed it on their own sites, prefilled with their country/city/languages.

## Basic embed

```html
<iframe
	id="onboarding-iframe"
	src="https://pauseai.info/embed/onboarding-form"
	referrerpolicy="no-referrer-when-downgrade"
	style="width: 100%; border: none;"
></iframe>
```

`referrerpolicy="no-referrer-when-downgrade"` is **recommended**: without it a
cross-origin iframe only passes its host origin, so signups are attributed to
the bare domain instead of the page (see [Attribution](#attribution-signup-source--source-page)).
It sends the full URL only between HTTPS origins, and the query string is
dropped on our side.

Unlike `/join`, the embed has no "I just want to take action now" button on its first step, which skips signing up: a visitor on the host's page came there to join, so signing up is the only path offered.

The page reports its height so the host can resize the iframe as the form's steps change: see [Resizing the iframe](#resizing-the-iframe).

When someone completes a new signup, the page also posts `{ event: 'onboarding_signup_complete', version: 1 }` to the host (e.g. so the host can fire a conversion tag). It carries no form data and fires once per new signup, when the server confirms the record was created. It does not fire for later updates to that record (the volunteer details step), for silently dropped spam, or on the standalone page (not iframed). The height messages are unchanged, so tell the messages apart by shape:

```html
<script>
	window.addEventListener('message', (event) => {
		if (event.origin !== 'https://pauseai.info') return
		if (event.data?.event === 'onboarding_signup_complete') {
			// e.g. window.dataLayer?.push({ event: 'onboarding_signup_complete' })
		}
	})
</script>
```

## Resizing the iframe

Every page under `https://pauseai.info/embed/` (this form and the [statement form](./statement-signing-api.md#or-embed-our-form)) posts `{ type: 'pauseai-embed-resize', height: number }` to the host page whenever its height changes, with the height in CSS pixels. Resize the iframe to it:

```html
<script>
	function resizePauseAIEmbed(iframe) {
		window.addEventListener('message', (event) => {
			if (event.origin !== 'https://pauseai.info') return
			// Only this iframe's messages, so two embeds on one page don't resize each other.
			if (event.source !== iframe.contentWindow) return
			if (event.data?.type !== 'pauseai-embed-resize') return
			const height = event.data.height
			if (!Number.isFinite(height) || height <= 0) return
			iframe.style.height = height + 'px'
		})
	}

	resizePauseAIEmbed(document.getElementById('onboarding-iframe'))
</script>
```

Call `resizePauseAIEmbed` once for each embed on the page. The onboarding form also posts a bare `{ height: number }` with the same height, which older hosts listen for; new hosts should use the typed message above.

## Query params

| Param       | Effect                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `locale`    | Language the form is shown in: `en` (default), `de`, `fr`, `es` or `it`. Any other value shows English. Changes only the form's own text; option values sent to the CRM stay the same, and the chapter-sharing question is stored in the wording the visitor saw                                                                                                                                                                                                                                                                                                                        |
| `country`   | Prefills country of residence. Also marks the host as that country's PauseAI chapter: when the visitor keeps that country, the chapter's box has no line under it and, for an incorporated chapter, when the details go to it (its box, Volunteer or Lead ticked), the footer says it and PauseAI Global hold the details together, linking both privacy policies. Only a chapter's own site should set it.                                                                                                                                                                             |
| `city`      | Prefills city / town of residence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `languages` | Prefills the volunteer form's language selector. Comma-separated, matched against the stored language values in `src/lib/components/onboarding/options.ts` (unmatched values are silently ignored)                                                                                                                                                                                                                                                                                                                                                                                      |
| `bg`        | Sets the embed's background color, so it blends into the host page. Accepts a hex value (`bg=fff` or `bg=%23fff`) or a CSS color name (`bg=white`). Anything else is ignored                                                                                                                                                                                                                                                                                                                                                                                                            |
| `accent`    | Colour of the button, borders, ticks and step bar, as a hex value (`accent=7A5E12`, 3 or 6 digits, with or without `%23`). See [Colours](#colours)                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `card`      | Colour of the card the form sits on, as a hex value (`card=ffffff`). See [Colours](#colours)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `source`    | Overrides the auto-detected attribution. Sanitised server-side (word chars, spaces, dashes, dots, slashes; max 80 — e.g. `pauseai.uk/join`) and written to the `Source page` field on new records. `Signup source` is unaffected — it stays the stable flow literal. Applies to new signups only, not updates. **Usually unneeded**: an embed already self-attributes from the host page URL (`document.referrer`), and first-party pages from the request `Referer`. Pass it only to force a specific label, or when the host sends `Referrer-Policy: no-referrer` (which blanks both) |
| `sentry`    | Set `sentry=off` to turn off our error reporting (Sentry) for your visitors: their browsers then send nothing to Sentry, though they still download its code as part of our JavaScript. Default is on. Google Tag Manager and analytics are never loaded on embeds                                                                                                                                                                                                                                                                                                                      |

Example — a French-speaking regional chapter embed:

```html
<iframe
	src="https://pauseai.info/embed/onboarding-form?locale=fr&country=France&city=Paris&languages=French,English&bg=fff&source=pauseai.fr/join"
></iframe>
```

### Colours

`bg`, `accent` and `card` make the form match the site around it. Without them it has PauseAI's orange. Set `bg` to your page's background, `card` to white or a light tint, and `accent` to a dark colour from your site:

```html
<iframe
	src="https://pauseai.info/embed/onboarding-form?locale=de&country=Austria&bg=F7F5F0&accent=7A5E12&card=ffffff"
></iframe>
```

An `accent` or `card` that would make the form hard to read is ignored, and the default shows instead. If yours doesn't appear, make the accent darker (it needs a contrast of at least 4.5:1 against the card) or the card lighter (it has to be at least as light as the default `ffe7cc`). `bg` isn't checked: keep it light, because the step names on it are black.

There is no way to add your own CSS. The form records consent, so what each box looks like has to be the same everywhere we check it, and custom CSS would break when the form changes.

### Why only these params

Country/city/languages are things a chapter can reasonably know in advance about its audience — who's filling the form out, they can't. Personal fields (name, email, phone, intent, discovery source, etc.) are intentionally **not** prefillable via URL:

- Consent checkboxes (GDPR, volunteer agreement, code of conduct, newsletter/keep-informed opt-ins) must be actively given by the visitor — prefilling them via a shareable URL would be a dark pattern. The volunteer step's "become a paying member" opt-in is also not prefillable today, though this is less deliberate than the consent-box exclusion.
- Contact details (name, email, phone, Discord username) have no legitimate source when the same embed link is shared broadly to an unknown audience.

## Attribution: `Signup source` + `Source page`

Two fields, written once at record creation and never on an update:

- **`Signup source`** — a stable flow literal: `October 2026 onboarding flow`,
  or `October 2026 subscribe form` from `/subscribe`, each with ` (US)` appended
  for a United States signup (see "Signup source" in `docs/join-form-flow.md`).
  Match it exactly in views and automations; it never carries a where-from
  suffix.
- **`Source page`** — the host/path the signup came from (`example.org/join`),
  or empty. Resolved server-side, first match wins:

  1. the `source` query param, if given (sanitised);
  2. else, for an iframe embed, the host page from `document.referrer`;
  3. else, for a first-party page, its own path from the request `Referer`
     (`pauseai.info/join`);
  4. else nothing — `Source page` is left unset.

**What the referrer gives you (case 2).** Under the browser default referrer
policy, a cross-origin iframe only sees the host's **origin**, so a plain
`<iframe src=".../embed/onboarding-form">` on `example.org/join` records
`Source page` = `example.org` — domain, not page. Set
`referrerpolicy="no-referrer-when-downgrade"` on the iframe tag (recommended, and
already in the [basic embed](#basic-embed) snippet) to record the full path
`example.org/join`. It sends the full URL only between HTTPS origins, and the
query string is dropped on our side.

`Referrer-Policy: no-referrer` on the host page blanks case 2 entirely — use
`?source=` then. For an exact, policy-independent label, pass `?source=` and skip
all of this.

## Mode: stub vs. live

The form's submit behavior depends on the `ONBOARDING_LIVE` env var:

- **Live** (`ONBOARDING_LIVE=true`): submissions write to Airtable and subscribe to Substack.
- **Stub** (default): submissions are captured at `/embed/onboarding-form/stub` — no Airtable write, no Substack subscription. Useful for testing an embed without creating real records.

The active mode is logged to the browser console on load.

Two more env vars guard updates to a row created earlier in the flow (see "Continuation token" in [`docs/join-form-flow.md`](./join-form-flow.md)):

- `ONBOARDING_CONTINUATION_SECRET`: the HMAC key for continuation tokens, 32 random bytes (`openssl rand -base64 32`). Set it wherever the form is live. Without it no token is issued or checked. Rotating it sends every flow in progress back to the start once enforcement is on.
- `ONBOARDING_CONTINUATION_ENFORCE`: `true` refuses an update without a valid token; anything else only reports it.

Three more report each written row to the CRM, and two more get those calls past Cloudflare Access (see "CRM intake" in [`docs/join-form-flow.md`](./join-form-flow.md)). Set them in the Production context only:

- `CRM_INTAKE_ENABLED`: `true` sends each row the form writes to CiviCRM's member intake after the response; anything else sends nothing. Has no effect in stub mode.
- `CRM_URL`: the CRM's base URL, e.g. `https://crm.pauseai.info`.
- `CRM_KEY`: the API key of the CRM's website API account. A secret: it is sent only in the `X-Civi-Auth` header and never logged or reported.
- `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`: the website API account's Cloudflare Access service token, which the CRM API needs once it sits behind Cloudflare Access. Set both or neither. They are sent as `CF-Access-Client-Id` and `CF-Access-Client-Secret`, only when `CRM_URL` is `https://crm.pauseai.info`, and never logged or reported. `CF_ACCESS_CLIENT_SECRET` is a secret like `CRM_KEY`.

## Related

- Flow contract (step machine, validation, live/stub mode, data written):
  [`docs/join-form-flow.md`](./join-form-flow.md)
- Form component: `src/lib/components/onboarding/OnboardingFlow.svelte`
- Embed route: `src/routes/embed/onboarding-form/+page.svelte`
- Field options (languages, countries, motivations, etc.): `src/lib/components/onboarding/options.ts`
