<!--
	Where the chapter list couldn't be loaded and a fresh chapter answer is needed: a
	retryable error in the chapter box's place. The form holds the signup until the
	list loads, so it never posts "the list could not be loaded" as a No and never
	tells a volunteer who will contact them without knowing (Harry, 17 Dec,
	pauseai-civicrm #1559).
-->
<script lang="ts">
	import type { OnboardingMessages } from './messages'

	let { msgs, onRetry }: { msgs: OnboardingMessages; onRetry: () => void } = $props()
</script>

<p class="chapter-unavailable" role="alert">
	{msgs.onboarding_chapter_lookup_failed}
	<button type="button" class="link-button" onclick={onRetry}>
		{msgs.onboarding_chapter_retry}
	</button>
</p>

<style>
	.chapter-unavailable {
		margin: 0.5rem 0;
		font-size: 0.9rem;
		color: var(--text);
	}
	.link-button {
		background: none;
		border: none;
		padding: 0;
		color: var(--brand);
		text-decoration: underline;
		cursor: pointer;
		font: inherit;
	}
</style>
