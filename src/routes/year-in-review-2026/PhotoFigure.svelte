<script lang="ts">
	import { YEAR_IN_REVIEW_PATH } from '$lib/standalonePages'
	import Rich from './Rich.svelte'
	import type { Photo } from './types'

	let { photo }: { photo: Photo } = $props()
</script>

<figure class="photo">
	<img
		src={`${YEAR_IN_REVIEW_PATH}/img/${photo.file}`}
		alt={photo.alt}
		loading="lazy"
		style:object-position={photo.position}
		style:aspect-ratio={photo.shape}
	/>
	<figcaption><Rich text={photo.caption} /></figcaption>
</figure>
