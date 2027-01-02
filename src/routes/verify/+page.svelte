<script lang="ts" module>
	type Status =
		| 'processing'
		| 'awaitingClick'
		| 'linkMissing'
		| 'notFound'
		| 'expired'
		| 'failed'
		| 'signatureConfirmed'
		| 'signupConfirmed'

	// For a visitor who leaves this page and comes Back, when neither the address nor takeFromAddress
	// has the link any more. In memory only. A member link is posted once, and Back shows its result.
	let openedLink = ''
	let memberResult: Promise<Status> | undefined
</script>

<script lang="ts">
	import * as Sentry from '@sentry/svelte'
	import { afterNavigate, replaceState } from '$app/navigation'
	import { page } from '$app/state'
	import {
		verificationConfirmedParameter,
		verificationNeedsClick,
		verificationParameter
	} from '$lib/config'
	import { takeFromAddress } from '$lib/takenFromAddress'
	import { StatusCodes } from 'http-status-codes'
	import Button from '$lib/components/Button.svelte'
	import Processing from '$lib/components/Processing.svelte'
	import LinkProblem from './LinkProblem.svelte'
	import { preferredVerifyLocale, verifyMessages, type VerifyLocale } from './messages'
	import SignatureConfirmed from './SignatureConfirmed.svelte'
	import SignupConfirmed from './SignupConfirmed.svelte'
	import TextWithLinks from './TextWithLinks.svelte'

	const NEW_LINK_MAIL =
		'mailto:info@pauseai.info?subject=' +
		encodeURIComponent('New email verification link') +
		'&body=' +
		encodeURIComponent(
			'Hi, my verification link has expired. Please send me a new one. (Sent from the address I signed up with.)'
		)

	let status: Status = $state('processing')
	let verificationStarted = false
	let linkParameters = ''
	let isStatement = $state(false)
	let locale: VerifyLocale = $state('en')
	let messages = $derived(verifyMessages[locale])

	// replaceState needs the router started. On a direct load onMount runs while
	// SvelteKit is still constructing the root component (in production that
	// crashes on `root.$set`), and the first afterNavigate runs just before
	// SvelteKit marks the router started, so wait one microtask after it.
	// afterNavigate also fires on every later navigation that keeps this page
	// mounted, but verification must run once.
	afterNavigate(() => {
		if (verificationStarted) return
		verificationStarted = true
		void start()
	})

	async function start() {
		// app.html has already taken the key and token out of the address. Join them with the rest of
		// the link's query, and take that out of the address bar too.
		const link = new URLSearchParams([...page.url.searchParams, ...takeFromAddress()])
		if (link.has(verificationParameter)) {
			openedLink = link.toString()
			memberResult = undefined
		}
		linkParameters = openedLink
		await Promise.resolve()
		// The strip is only hygiene: if it fails (say a SvelteKit upgrade changes
		// the router timing this relies on), report it and carry on with the
		// verification, which is the point of the page.
		try {
			replaceState(page.url.pathname, {})
		} catch (error) {
			console.error('Failed to clear the address bar:', error)
			Sentry.captureException(error)
		}
		// A reload or a restored tab lands here with no link: it was used, and only Back finds it again.
		const params = new URLSearchParams(linkParameters)
		isStatement = params.get('table') === 'statement'
		// What a statement link shows is English only.
		locale = isStatement ? 'en' : preferredVerifyLocale(navigator.languages)
		if (!params.get(verificationParameter)) status = 'linkMissing'
		else if (verificationNeedsClick(params) && !memberResult) status = 'awaitingClick'
		else {
			memberResult ??= verify(linkParameters, 'signupConfirmed')
			status = await memberResult
		}
	}

	async function confirm() {
		status = 'processing'
		const result = verify(
			`${linkParameters}&${verificationConfirmedParameter}=true`,
			isStatement ? 'signatureConfirmed' : 'signupConfirmed'
		)
		if (!isStatement) memberResult = result
		status = await result
	}

	// Never throws: start() and confirm() leave rejections unhandled.
	async function verify(body: string, confirmed: Status): Promise<Status> {
		try {
			const response = await fetch('/api/verify', {
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body
			})
			if (response.ok) return confirmed
			const code: StatusCodes = response.status
			if (code === StatusCodes.GONE) return 'expired'
			if (code === StatusCodes.BAD_REQUEST || code === StatusCodes.NOT_FOUND) return 'notFound'
			// A gateway error from Netlify never reached the function, so nothing
			// server-side reports it.
			if (code >= StatusCodes.INTERNAL_SERVER_ERROR)
				Sentry.captureMessage(`Verification failed with HTTP ${code}`, {
					level: 'error',
					fingerprint: ['verify', 'http', String(code)]
				})
		} catch (error) {
			Sentry.captureException(error)
		}
		return 'failed'
	}
</script>

<div lang={locale}>
	{#if status === 'signatureConfirmed'}
		<SignatureConfirmed />
	{:else if status === 'signupConfirmed'}
		<SignupConfirmed {messages} />
	{:else if status === 'awaitingClick' && isStatement}
		<h1>Confirm your signature</h1>
		<p>
			Please confirm that you signed the PauseAI statement with this email address. Your signature
			is listed after you confirm, under your name unless you chose to be anonymous.
		</p>
		<Button onclick={confirm}>Confirm my signature</Button>
		<p class="not-you">Didn't sign it? Just close this page, and nothing will be published.</p>
	{:else if status === 'awaitingClick'}
		<h1>{messages.confirmHeading}</h1>
		<p>{messages.confirmText}</p>
		<Button onclick={confirm}>{messages.confirmButton}</Button>
		<p class="not-you">{messages.confirmNotYou}</p>
	{:else if status === 'linkMissing'}
		<LinkProblem reason="missing" {messages} />
	{:else if status === 'notFound'}
		<LinkProblem reason="notFound" {messages} />
	{:else if status === 'expired'}
		<h1>{messages.expiredHeading}</h1>
		<p>{messages.expiredText}</p>
		<p><TextWithLinks text={messages.expiredNewLink} hrefs={[NEW_LINK_MAIL]} /></p>
		<p>
			<TextWithLinks
				text={messages.expiredData}
				hrefs={['/privacy', 'mailto:privacy@pauseai.info']}
			/>
		</p>
	{:else}
		<Processing
			heading={messages.processing}
			errorHeading={messages.errorHeading}
			errorMessage={status === 'failed' ? messages.failedText : undefined}
		/>
	{/if}
</div>

<style>
	.not-you {
		margin-top: 1rem;
	}
</style>
