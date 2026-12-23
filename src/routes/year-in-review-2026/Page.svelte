<script lang="ts">
	import { YEAR_IN_REVIEW_PATH } from '$lib/standalonePages'
	import { content } from './content'
	import GroupMap from './GroupMap.svelte'
	import { EUROPE, WORLD } from './map'
	import PhotoFigure from './PhotoFigure.svelte'
	import Rich from './Rich.svelte'
	import type { Story } from './types'

	const { hero, numbers, groups, hellos, moments, news, teams, next, closing } = content
	const LOGO = '/images/logos/collateral/logo-color-on-dark.svg'

	const image = (file: string) => `${YEAR_IN_REVIEW_PATH}/img/${file}`
	const storyId = (story: Story) =>
		'story-' + story.groups[0].name.toLowerCase().replace(/[^a-z]+/g, '-')

	const allGroups = groups.stories
		.flatMap((story) => story.groups.map((group) => ({ group, story, storyId: storyId(story) })))
		.sort((a, b) => a.group.name.localeCompare(b.group.name, 'en'))
</script>

{#snippet arrow()}
	<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
{/snippet}

<a class="skip-link" href="#main">Skip to content</a>

<header class="site-header">
	<div class="wrap">
		<a class="brand" href="/" aria-label="PauseAI home">
			<img src={LOGO} alt="" width="243" height="66" />
		</a>
		<p class="page-label">{content.label}</p>
	</div>
</header>

<main id="main">
	<section class="hero">
		<img
			class="cover"
			src={image(hero.photo.file)}
			alt={hero.photo.alt}
			fetchpriority="high"
			style:object-position={hero.photo.position}
		/>
		<div class="hero-text">
			<h1>{hero.title}</h1>
			<p>{hero.intro}</p>
		</div>
		<p class="cover-caption">{hero.photo.caption}</p>
	</section>

	<section id="numbers" class="section">
		<div class="wrap">
			<h2 class="section-head">{numbers.title}</h2>
			<dl class="numbers">
				{#each numbers.items as { value, label } (label)}
					{@const [from, to] = value.split(' → ')}
					<div>
						<dt>{label}</dt>
						<dd>
							{from}{#if to}<span class="visually-hidden">
									&nbsp;to&nbsp;
								</span>{@render arrow()}{to}{/if}
						</dd>
					</div>
				{/each}
			</dl>
			<p class="note">{numbers.note}</p>
		</div>
	</section>

	<section id="groups" class="section night arch">
		<div class="wrap">
			<header class="section-head">
				<h2>{groups.title}</h2>
				<p class="lead">{groups.intro}</p>
			</header>
			<p class="visually-hidden">{groups.mapDescription}</p>
			<div class="maps" aria-hidden="true">
				<GroupMap area={WORLD} groups={allGroups} />
				<GroupMap area={EUROPE} groups={allGroups} showsEurope />
			</div>
			<div class="map-key">
				<p><strong>{groups.prompt}</strong> {groups.promptHow}</p>
				<ul>
					<li><span class="dot"></span>{groups.legendOld}</li>
					<li><span class="dot is-new"></span>{groups.legendNew}</li>
				</ul>
			</div>
			<ul class="group-list">
				{#each allGroups as { group, story, storyId } (group.name)}
					<li>
						<button type="button" popovertarget={storyId}>
							<span class="dot" class:is-new={group.isNew}></span>
							<span class="group-name">
								{group.name}{#if group.isNew}<span class="visually-hidden">
										({groups.legendNew})
									</span>{/if}
							</span>
							<span class="group-title">{story.title}</span>
						</button>
					</li>
				{/each}
			</ul>
		</div>
	</section>

	{#each groups.stories as story (storyId(story))}
		{@const id = storyId(story)}
		<!-- Focus belongs in the story once it opens -->
		<!-- svelte-ignore a11y_autofocus -->
		<div
			{id}
			class="story"
			popover="auto"
			role="dialog"
			aria-labelledby={`${id}-title`}
			tabindex="-1"
			autofocus
		>
			<div class="story-bar">
				<p>{story.groups.map((group) => group.name).join(' and ')}</p>
				<button type="button" data-step="-1" aria-label="Previous group">
					<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6" /></svg>
				</button>
				<button type="button" data-step="1" aria-label="Next group">
					<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
				</button>
				<button type="button" popovertarget={id} popovertargetaction="hide" aria-label="Close">
					<svg class="icon" aria-hidden="true" viewBox="0 0 24 24">
						<path d="M6 6l12 12M18 6L6 18" />
					</svg>
				</button>
			</div>
			<div class="story-body">
				<h3 id={`${id}-title`}>{story.title}</h3>
				{#if story.groups.some((group) => group.isNew)}
					<p class="story-new"><span class="dot is-new"></span>{groups.legendNew}</p>
				{/if}
				{#each story.text as paragraph (paragraph)}
					<p><Rich text={paragraph} /></p>
				{/each}
				{#each story.photos as photo (photo.file)}
					<PhotoFigure {photo} />
				{/each}
				{#each story.groups as { name, links } (name)}
					{#if links.length}
						<ul class="story-links" aria-label={name}>
							{#if story.groups.length > 1}<li>{name}</li>{/if}
							{#each links as { text, url } (url)}
								<li><a href={url}>{text}</a></li>
							{/each}
						</ul>
					{/if}
				{/each}
			</div>
		</div>
	{/each}

	<section id="hellos" class="section">
		<div class="wrap">
			<h2 class="section-head">{hellos.title}</h2>
			<ul class="hellos">
				{#each hellos.items as { greeting, photo } (greeting)}
					<li>
						<img src={image(photo.file)} alt={photo.alt} loading="lazy" />
						<div>
							<h3>{greeting}</h3>
							<p>{photo.caption}</p>
						</div>
					</li>
				{/each}
			</ul>
			<div class="ask">
				<h3>{hellos.question}</h3>
				<a class="btn btn-orange" href={hellos.link.url}>{hellos.link.text} {@render arrow()}</a>
			</div>
		</div>
	</section>

	<section id="moments" class="moments">
		<h2 class="section-head wrap">{moments.title}</h2>
		<ol>
			{#each moments.items as { when, title, text, stat, photos, note, feature } (title)}
				{@const shown = feature ? photos.slice(1) : photos}
				<li class="moment" class:feature class:arch={feature} class:wide={photos.length > 1}>
					{#if feature}
						<div class="feature-photo">
							<img
								class="cover"
								src={image(photos[0].file)}
								alt={photos[0].alt}
								loading="lazy"
								style:object-position={photos[0].position}
							/>
							<p class="cover-caption">{photos[0].caption}</p>
						</div>
					{/if}
					<div class="wrap moment-grid">
						<p class="when">{when}</p>
						<div class="moment-text">
							<h3>{title}</h3>
							<p>{text}</p>
							{#if note}<p class="note"><Rich text={note} /></p>{/if}
						</div>
						<p class="stat"><b>{stat.value}</b> {stat.label}</p>
						{#if shown.length}
							<div class="moment-photos">
								{#each shown as photo (photo.file)}<PhotoFigure {photo} />{/each}
							</div>
						{/if}
					</div>
				</li>
			{/each}
			<li class="moment last">
				<div class="wrap moment-grid">
					<p class="when">{moments.last.when}</p>
					<h3>{moments.last.title}</h3>
				</div>
			</li>
		</ol>
	</section>

	<section id="news" class="section">
		<div class="wrap">
			<header class="news-head">
				<h2>{news.title}</h2>
				<p class="stat"><b>{news.hits.value}</b> {news.hits.label}</p>
			</header>
			<ul class="news-list">
				{#each news.stories as { place, title, text } (title)}
					<li>
						<h3>{title}</h3>
						<p class="place">{place}</p>
						<p><Rich {text} /></p>
					</li>
				{/each}
			</ul>
			<div class="outlets">
				<h3>{news.outletsLabel}</h3>
				<ul>
					{#each news.outlets as { name, url } (name)}
						<li>
							{#if url}<a href={url}>{name}</a>{:else}{name}{/if}
						</li>
					{/each}
				</ul>
			</div>
			<p class="note">{news.note}</p>
		</div>
	</section>

	<section id="teams" class="section ruled">
		<div class="wrap">
			<header class="section-head">
				<h2>{teams.title}</h2>
				<p class="lead">{teams.intro}</p>
			</header>
			<dl class="teams">
				{#each teams.items as { name, text } (name)}
					<div>
						<dt>{name}</dt>
						<dd><Rich {text} /></dd>
					</div>
				{/each}
			</dl>
		</div>
	</section>

	<section id="next" class="section next">
		<div class="wrap">
			<h2 class="section-head">{next.title}</h2>
			<ul>
				{#each next.items as item (item)}<li>{item}</li>{/each}
			</ul>
		</div>
	</section>

	<section id="thanks" class="closing-section arch">
		<div class="closing-photo">
			<img src={image(closing.photo.file)} alt={closing.photo.alt} loading="lazy" />
		</div>
		<p class="closing-caption">{closing.photo.caption}</p>
		<div class="wrap closing">
			<h2>{closing.title}</h2>
			<p class="lead">{closing.text}</p>
			<p class="closing-question">{closing.question}</p>
			<a class="btn btn-orange btn-large" href={closing.link.url}>
				{closing.link.text}
				{@render arrow()}
			</a>
			<div class="share">
				<p><strong>{closing.share.question}</strong> {closing.share.text}</p>
				<button type="button" class="btn btn-outline-dark" data-share>
					{closing.share.button}
				</button>
				<p class="share-result" role="status" data-share-result></p>
			</div>
		</div>
	</section>
</main>
