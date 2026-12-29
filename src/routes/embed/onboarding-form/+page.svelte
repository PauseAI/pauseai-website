<script lang="ts">
	import { onMount } from 'svelte'
	import { page } from '$app/state'
	import OnboardingFlow from '$lib/components/onboarding/OnboardingFlow.svelte'
	import PostMeta from '$lib/components/PostMeta.svelte'
	import { embedColors } from './embedColors'
	import {
		isOnboardingLocale,
		setOnboardingLocale,
		getMessages
	} from '$lib/components/onboarding/i18n.svelte'

	// Query params read here (locale, country, city, source, languages, bg, accent, card) are
	// listed in CACHE_VARY_PARAMS in +page.server.ts for the CDN cache key. Add
	// any new one there too.
	$effect(() => {
		const locale = page.url.searchParams.get('locale')
		if (locale && isOnboardingLocale(locale)) setOnboardingLocale(locale)
	})

	const msgs = $derived(getMessages())
	const title = $derived(msgs.onboarding_page_title)
	const description = $derived(msgs.onboarding_page_description)

	const initialCountry = $derived(page.url.searchParams.get('country') ?? '')
	const initialCity = $derived(page.url.searchParams.get('city') ?? '')
	// Signup-source attribution, written to `Source page` on the server (create
	// only; the server sanitises it again, so this is only a precedence filter):
	//  - explicit ?source= wins — how a partner labels its embed
	//  - otherwise, when iframed, fall back to the host page from document.referrer
	//    (`example.org/join`), so an embed self-attributes with no param at all.
	//    Set in onMount because document.referrer isn't available during SSR.
	// The strip mirrors the server's accepted charset (see cleanSource): a
	// ?source= that is all punctuation / non-Latin sanitises to nothing there, so
	// don't let it shadow the document.referrer fallback here.
	const explicitSource = $derived(
		(page.url.searchParams.get('source') ?? '').replace(/[^\w \-./]/g, '').trim()
	)
	let referrerSource = $state('')
	const initialSource = $derived(explicitSource || referrerSource)
	const initialLanguages = $derived(
		(page.url.searchParams.get('languages') ?? '')
			.split(',')
			.map((l) => l.trim())
			.filter(Boolean)
	)

	onMount(() => {
		if (window.self === window.top) return

		// The host page's URL, for source attribution when no ?source= was given.
		// A cross-origin parent can't be read via script, but the browser still
		// exposes its URL here as a plain string (unless the host sends
		// Referrer-Policy: no-referrer, in which case this is empty and the
		// submission records no `Source page`).
		if (document.referrer) {
			try {
				const ref = new URL(document.referrer)
				// Ignore a referrer that is our own embed route (a redirect chain, or
				// the page linking to itself) — it says nothing about the host. The
				// host check keeps a real partner page at a similar path usable.
				const isSelfEmbed =
					ref.host === window.location.host && ref.pathname.startsWith('/embed/onboarding-form')
				if (!isSelfEmbed) {
					referrerSource = `${ref.host}${ref.pathname}`.replace(/\/+$/, '')
				}
			} catch {
				// Unparseable referrer — leave attribution to ?source= or nothing.
			}
		}
	})

	// Tell the host page a signup completed, so it can fire its own conversion
	// tracking (a cross-origin host can't see inside the iframe). No form data in
	// the payload; '*' is fine for the same reason as the height message. Keyed
	// by `event`, so it never collides with the height messages (see the embed layout).
	function reportSignup() {
		if (window.parent !== window) {
			window.parent.postMessage({ event: 'onboarding_signup_complete', version: 1 }, '*')
		}
	}

	const colors = $derived(embedColors(page.url.searchParams))
</script>

<PostMeta {title} {description} />

<svelte:head>
	{#if colors}
		<!-- On body only: html keeps the opaque site background, so a translucent bg composites once. -->
		<!-- eslint-disable-next-line svelte/no-at-html-tags -- embedColors lets only hex values and bare colour names through -->
		{@html `<${'style'}>:root body{${colors}}</style>`}
	{/if}
</svelte:head>

<OnboardingFlow
	{initialCountry}
	{initialCity}
	{initialLanguages}
	{initialSource}
	offerBrowse={false}
	hostCountry={initialCountry}
	onSignup={reportSignup}
/>
