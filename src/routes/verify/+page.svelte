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
	import Link from '$lib/components/Link.svelte'
	import Processing from '$lib/components/Processing.svelte'
	import LinkProblem from './LinkProblem.svelte'
	import SignatureConfirmed from './SignatureConfirmed.svelte'
	import SignupConfirmed from './SignupConfirmed.svelte'

	const NEW_LINK_MAIL =
		'mailto:info@pauseai.info?subject=' +
		encodeURIComponent('New email verification link') +
		'&body=' +
		encodeURIComponent(
			'Hi, my verification link has expired. Please send me a new one. (Sent from the address I signed up with.)'
		)

	// The link is already gone from the address bar, so a reload cannot retry.
	const FAILED_MESSAGE =
		'Verification failed. Check your connection, then open the link from your email again.'

	let status: Status = $state('processing')
	let verificationStarted = false
	let linkParameters = ''
	let isStatement = $state(false)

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

{#if status === 'signatureConfirmed'}
	<SignatureConfirmed />
{:else if status === 'signupConfirmed'}
	<SignupConfirmed />
{:else if status === 'awaitingClick' && isStatement}
	<h1>Confirm your signature</h1>
	<p>
		Please confirm that you signed the PauseAI statement with this email address. Your signature is
		listed after you confirm, under your name unless you chose to be anonymous.
	</p>
	<Button onclick={confirm}>Confirm my signature</Button>
	<p class="not-you">Didn't sign it? Just close this page, and nothing will be published.</p>
{:else if status === 'awaitingClick'}
	<h1>Confirm your email address</h1>
	<p>
		Please confirm that you signed up with PauseAI using this email address. After you confirm,
		we'll start sending any emails you chose when you signed up.
	</p>
	<Button onclick={confirm}>Confirm my email address</Button>
	<p class="not-you">Didn't sign up? Just close this page, and nothing will change.</p>
{:else if status === 'linkMissing'}
	<LinkProblem reason="missing" />
{:else if status === 'notFound'}
	<LinkProblem reason="notFound" />
{:else if status === 'expired'}
	<h1>This link has expired</h1>
	<p>
		Verification links work for 90 days, and only for the email address they were sent to. This one
		is older than that, or the address on your signup has changed since.
	</p>
	<p>
		To get a new link, <Link href={NEW_LINK_MAIL}>email us at info@pauseai.info</Link> from the address
		you signed up with, and we will send you one.
	</p>
	<p>
		Questions about your data? See our <Link href="/privacy">privacy policy</Link> or write to
		<Link href="mailto:privacy@pauseai.info">privacy@pauseai.info</Link>.
	</p>
{:else}
	<Processing errorMessage={status === 'failed' ? FAILED_MESSAGE : undefined} />
{/if}

<style>
	.not-you {
		margin-top: 1rem;
	}
</style>
