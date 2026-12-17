<!-- Chapters have this URL bookmarked, so it stays and points them to the CRM. -->
<script lang="ts">
	import Link from '$lib/components/Link.svelte'

	const GALLERY_URL =
		'https://crm.pauseai.info/civicrm/pauseai/welcome-gallery?token=ec0d30ba376bd5e84aa685720b97910fcdc4c853e6afa9fe'
</script>

<svelte:head>
	<title>Welcome emails</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<h1>Welcome emails</h1>
<p>
	Welcome emails for new signups are now written and sent from the PauseAI CRM, so this page no
	longer shows them.
</p>
<p>
	See the welcome emails every chapter sends now (Non-volunteers and Volunteers) in the
	<Link href={GALLERY_URL}>welcome gallery</Link>.
</p>
<p>
	To change your chapter's email, post the new text in #help-crm on the PauseAI Discord. If your
	chapter has CRM access, you can edit it yourself under Welcome emails.
</p>
