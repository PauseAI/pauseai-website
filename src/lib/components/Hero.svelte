<script lang="ts">
	import Image from '$lib/components/images/Image.svelte'
	import Link from '$lib/components/Link.svelte'
	import heroPicture from '$assets/images/protests/london-march-against-ai-extinction-2026-11.jpg?picture'
	import problemPicture from '$assets/images/protests/london-whitehall-protest-tv-interview-wide-2026-09.jpg?picture'
	import askPicture from '$assets/images/brussels-european-parliament-panel-wide-2026-02.jpg?picture'

	// Each card is half the content column on desktop and the full column up to 1024px.
	const cardSizes = '(max-width: 1024px) calc(100vw - 3rem), 30rem'
</script>

<div class="hero">
	<!-- SLOGAN — the movement's permanent identity, over a full-bleed protest photo. -->
	<section class="slogan">
		<Image
			picture={heroPicture}
			alt="PauseAI's March Against AI Extinction, London, November 2026"
			class="slogan-photo"
			sizes="200vw"
			loading="eager"
			fetchpriority="high"
		/>

		<div class="slogan-inner">
			<h1>Keep humans in control.<br /><span class="nowrap"><em>Pause</em> AI.</span></h1>
			<div class="hero-buttons">
				<Link href="/join" class="btn-primary">Join the movement</Link>
				<Link href="/donate" class="btn-on-photo">Donate</Link>
			</div>
		</div>
	</section>

	<!-- PITCH — what PauseAI is about: the problem and our ask, as two cards. -->
	<section class="pitch" aria-labelledby="pitch-heading">
		<div class="pitch-inner">
			<h2 id="pitch-heading" class="home-heading">We understand the risks. We have solutions.</h2>
			<div class="pitch-parts">
				<div class="pitch-card">
					<Image
						picture={problemPicture}
						alt="A TV crew films an interview with a PauseAI protester on Whitehall, London, September 2026"
						class="pitch-photo"
						sizes={cardSizes}
						aspectRatio={16 / 9}
					/>
					<div class="pitch-body">
						<h3 class="pitch-eyebrow">The problem</h3>
						<p class="pitch-statement">
							Companies are racing to build smarter-than-human AI they cannot control.
						</p>
						<div class="hero-buttons">
							<Link href="/xrisk" class="btn-outline">Why pause</Link>
						</div>
					</div>
				</div>
				<div class="pitch-card">
					<Image
						picture={askPicture}
						alt="A panel discussion in a European Parliament committee room, Brussels, February 2026"
						class="pitch-photo"
						sizes={cardSizes}
						aspectRatio={16 / 9}
					/>
					<div class="pitch-body">
						<h3 class="pitch-eyebrow">Our ask</h3>
						<p class="pitch-statement">
							We call for an international pause in the development of advanced AI until it's safe
							and under democratic control.
						</p>
						<div class="hero-buttons">
							<Link href="/proposal" class="btn-outline">Our proposal</Link>
						</div>
					</div>
				</div>
			</div>
		</div>
	</section>
</div>

<style>
	.hero {
		flex: 1;
		isolation: isolate;
		display: flex;
		flex-direction: column;
	}

	/* ---------- SLOGAN ---------- */
	.slogan {
		position: relative;
		/* Menu band + slogan + pitch together fill the viewport; the slogan
		   flexes to take whatever height is left after the (compact) pitch band.
		   The min-height guarantees enough photo + headline room. */
		flex: 1;
		/* Most of the screen, so the march photo shows. */
		min-height: clamp(480px, 75vh, 820px);
		overflow: hidden;
		/* Solid orange while the photo loads, matching the menu band above. */
		background-color: var(--hero-orange);
		color: white;
	}

	.slogan :global(.slogan-photo) {
		position: absolute;
		inset: 0;
		pointer-events: none;
		display: block;
		width: 100%;
		height: 100%;
		border-radius: 0;
		object-fit: cover;
		/* Wide crops show the lower half: the PAUSE AI banner and the front row,
		   with the headline over the upper street. */
		object-position: 50% 56%;
	}

	.slogan-inner {
		position: relative;
		z-index: 1;
		width: 100%;
		/* The site doesn't load reset.css: without this the inline padding adds to
		   the 100% width and long headlines run off the right edge on phones. */
		box-sizing: border-box;
		padding-block: 1.75rem 3rem;
		padding-inline: clamp(1.5rem, 20vw, 18rem);
	}
	.slogan-inner h1 {
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: clamp(2.5rem, 5.4vw, 5rem);
		line-height: 1;
		color: white;
		margin: 0 0 1.5rem;
		letter-spacing: 0.005em;
		/* No overlay on the photo: a soft dark glow around the letters (layered,
		   wide, low-opacity shadows) and a halo behind the line (::before) keep it
		   legible. */
		text-shadow:
			0 0 2px rgba(var(--black-rgb), 0.55),
			0 0 8px rgba(var(--black-rgb), 0.45),
			0 0 20px rgba(var(--black-rgb), 0.4),
			0 0 40px rgba(var(--black-rgb), 0.35),
			0 0 70px rgba(var(--black-rgb), 0.3),
			0 0 110px rgba(var(--black-rgb), 0.25);
		position: relative;
	}
	/* Soft dark halos just behind the headline and the buttons: radial, fading
	   to transparent, so there's no visible box. Behind the text, above the photo
	   (.slogan-inner is the stacking context). */
	.slogan-inner h1::before,
	.slogan-inner .hero-buttons::before {
		content: '';
		position: absolute;
		/* Spread far beyond the text with a gentle falloff and a blur, so it reads
		   as a softening of the photo, not a shape. */
		inset: -110% -35%;
		z-index: -1;
		pointer-events: none;
		background: radial-gradient(
			closest-side,
			rgba(var(--black-rgb), var(--halo, 0.42)) 0%,
			rgba(var(--black-rgb), calc(var(--halo, 0.42) * 0.85)) 25%,
			rgba(var(--black-rgb), calc(var(--halo, 0.42) * 0.55)) 50%,
			rgba(var(--black-rgb), calc(var(--halo, 0.42) * 0.25)) 75%,
			transparent 100%
		);
		filter: blur(24px);
	}
	.slogan-inner .hero-buttons {
		position: relative;
		--halo: 0.3;
	}
	/* "Pause AI." always gets its own line and never splits. */
	.slogan-inner h1 .nowrap {
		white-space: nowrap;
	}
	.slogan-inner h1 em {
		color: var(--brand);
		font-style: normal;
	}

	/* ---------- PITCH ---------- */
	.pitch {
		position: relative;
		background: var(--bg);
		color: var(--text);
	}
	.pitch-inner {
		/* 5rem: the same gap as the homepage dividers' margin (Home.svelte). */
		padding-block: 5rem 2.25rem;
		padding-inline: clamp(1.5rem, 20vw, 18rem);
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}
	.pitch h2 {
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: clamp(1.75rem, 3.6vw, 2.75rem);
		line-height: 1.04;
		color: var(--text);
		margin: 0;
	}
	.pitch-parts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 1.5rem;
	}
	/* Grid rows stretch, so both cards share a height; the button's top margin
	   pushes it to the bottom so the two buttons line up. */
	.pitch-card {
		display: flex;
		flex-direction: column;
		background: var(--bg-subtle);
		color: var(--text);
		border-radius: 8px;
		overflow: hidden;
	}
	/* Full-bleed across the top of the card; the card's overflow rounds its top corners. */
	.pitch-card :global(.pitch-photo) {
		display: block;
		width: 100%;
		aspect-ratio: 16 / 9;
		height: auto;
		object-fit: cover;
		border-radius: 0;
	}
	.pitch-body {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 1rem;
		padding: 1.75rem;
	}
	.pitch-card .hero-buttons {
		margin-top: auto;
		padding-top: 0.5rem;
	}
	.pitch-eyebrow {
		display: inline-block;
		background: var(--brand);
		color: var(--grey-800);
		font-family: var(--font-heading);
		font-weight: 700;
		letter-spacing: 0.02em;
		font-size: 1rem;
		line-height: 1.2;
		padding: 0.4rem 0.75rem;
		border-radius: 4px;
		margin: 0;
	}
	.pitch-statement {
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: clamp(1.375rem, 2vw, 1.75rem);
		line-height: 1.15;
		color: var(--text);
		margin: 0;
	}

	/* ---------- BUTTONS ----------
	   Global so the homepage's other sections (Home.svelte) use the same buttons;
	   .hero-buttons only appears on the homepage. Sentence case, as in the redesign. */
	:global(.hero-buttons) {
		display: flex;
		gap: 0.75rem;
		flex-wrap: wrap;
	}
	:global(.hero-buttons a) {
		font-family: var(--font-heading);
		font-weight: 700;
		font-size: 1rem;
		line-height: 1.2;
		padding: 0.75rem 1.375rem;
		border: 2px solid transparent;
		border-radius: 4px;
		text-decoration: none;
		display: inline-block;
		text-align: center;
		transition:
			background-color 0.15s,
			color 0.15s,
			scale 0.1s;
		cursor: pointer;
	}
	:global(.hero-buttons a.btn-primary) {
		background: var(--brand);
		border-color: var(--brand);
		/* Near-black, not white: white on this orange is about 2.2:1; #1a1a1a is about 7.5:1. */
		color: var(--grey-800);
	}
	:global(.hero-buttons a.btn-primary:hover) {
		background: var(--brand-dark);
		border-color: var(--brand-dark);
	}
	/* Secondary CTA over the photo — solid white reads clearly on the dark scrim. */
	:global(.hero-buttons a.btn-on-photo) {
		background: white;
		border-color: white;
		color: var(--grey-800);
	}
	:global(.hero-buttons a.btn-on-photo:hover) {
		background: var(--cream);
		border-color: var(--cream);
	}
	/* Secondary CTA in the pitch cards — outlined so it stays quiet. */
	:global(.hero-buttons a.btn-outline) {
		background: transparent;
		border-color: var(--text);
		color: var(--text);
	}
	:global(.hero-buttons a.btn-outline:hover) {
		background: var(--text);
		color: var(--bg);
	}
	:global(.hero-buttons a:active) {
		scale: 0.97;
	}

	/* ---------- RESPONSIVE ---------- */
	/* Two cards side by side only above tablet width; narrower, the text wraps
	   every few words. */
	@media (max-width: 1024px) {
		.pitch-parts {
			grid-template-columns: 1fr;
		}
	}

	/* Phones and tablets (below the desktop menu): the headline at the top and the
	   buttons at the bottom, with the crowd and the PAUSE AI banner between. */
	@media (max-width: 1023px) {
		.slogan {
			min-height: 60vh;
			min-height: 60svh;
			display: flex;
		}
		.slogan :global(.slogan-photo) {
			object-position: 52% 72%;
		}
		.slogan-inner {
			display: flex;
			flex-direction: column;
		}
		.slogan-inner .hero-buttons {
			margin-top: auto;
		}
	}

	@media (max-width: 850px) {
		.slogan-inner {
			padding: 1.25rem 1.5rem 2rem;
		}
		.slogan-inner h1 {
			font-size: clamp(2.25rem, 10vw, 3rem);
			max-width: none;
			/* Phones show the bright sky behind the headline: a stronger halo. */
			--halo: 0.7;
		}
		.pitch-inner {
			padding: 5rem 1.5rem 2.25rem;
		}
		.pitch h2 {
			font-size: clamp(1.6rem, 7.5vw, 2.25rem);
		}
		/* Keeps "Join the movement" and "Donate" on one row at phone widths. */
		:global(.hero-buttons a) {
			padding-inline: 1.125rem;
		}
		@media (max-width: 360px) {
			:global(.hero-buttons a) {
				padding-inline: 0.75rem;
			}
		}
		.pitch-parts {
			gap: 1rem;
		}
		.pitch-body {
			padding: 1.5rem;
		}
	}
</style>
