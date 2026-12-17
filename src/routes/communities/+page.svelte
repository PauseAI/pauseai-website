<script lang="ts">
	import PostMeta from '$lib/components/PostMeta.svelte'
	import Link from '$lib/components/Link.svelte'
	import CommunitiesList from './CommunitiesList.svelte'
	import EventsCalendar from '$lib/components/EventsCalendar.svelte'
	import type { GeoApiResponse } from '$api/geo/+server'
	import type { Event as CalendarEvent } from '$api/calendar/+server'
	import type { StyleSpecification } from 'maplibre-gl'
	import * as maplibregl from 'maplibre-gl'
	import 'maplibre-gl/dist/maplibre-gl.css'
	import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
	import { isMapboxURL, transformMapboxUrl } from 'maplibregl-mapbox-request-transformer'
	import { onDestroy, onMount } from 'svelte'
	import {
		buildCommunities,
		communitiesMeta,
		popupHtml,
		refreshCommunities,
		type Community
	} from './communities'
	import type { PageData } from './$types'
	import { fetchNationalGroups } from '$lib/nationalGroups'
	import { withAbortAfter } from '$lib/utils'
	import { eventUrl } from '$lib/upcomingEvents'
	import { MAPBOX_KEY } from './constants'
	import { HERO_ORANGE } from '$lib/colors'
	import escape from 'escape-html'

	// maplibre-gl v6 is ESM-only; the worker URL must be set explicitly under
	// bundlers like Vite (see v5→v6 migration guide).
	maplibregl.setWorkerUrl(workerUrl)

	// maplibre-gl doesn't support named imports on the server
	const { GeolocateControl, Map, Marker, Popup } = maplibregl

	const LOCATED_ZOOM = 4
	// A location that lands later would move a map the visitor is already reading
	const LOCATION_TIMEOUT_MS = 8000
	const STYLE_URL =
		'https://api.mapbox.com/styles/v1/mapbox/outdoors-v11?access_token=' + MAPBOX_KEY

	let { title, description, date } = communitiesMeta

	let { data }: { data: PageData } = $props()

	// The chapters as they were at the last deploy, until the browser has read the list as it is now
	let refreshed: Community[] | null = $state.raw(null)
	const communities = $derived(refreshed ?? buildCommunities(data.chapters))

	let map: maplibregl.Map
	let mapLoaded = false
	let destroyed = false
	let communityMarkers: maplibregl.Marker[] = []
	let eventMarkers: maplibregl.Marker[] = []
	let events: CalendarEvent[] = []
	let mapContainer: HTMLDivElement
	let lng: number = $state(-71.224518)
	let lat: number = $state(42.213995)
	let zoom: number = $state(1)

	function updateData() {
		zoom = map.getZoom()
		lng = map.getCenter().lng
		lat = map.getCenter().lat
	}

	async function fetchUserLocation(): Promise<{ userLng?: number; userLat?: number }> {
		try {
			return await withAbortAfter(LOCATION_TIMEOUT_MS, async (signal) => {
				const response = await fetch('/api/geo', { signal })
				if (!response.ok) throw new Error(response.statusText)
				const geoData = (await response.json()) as GeoApiResponse
				return { userLng: geoData.longitude, userLat: geoData.latitude }
			})
		} catch (error) {
			console.error('Failed to fetch user location:', error)
			return {}
		}
	}

	/**
	 * Adds a marker and records it at once, so one that fails later in a redraw leaves none behind
	 * unrecorded. maplibre throws on a point it can't place, so those are left out.
	 */
	function addMarker(
		markers: maplibregl.Marker[],
		name: string,
		lon: number | undefined | null,
		lat: number | undefined | null,
		color: string,
		popup: string
	) {
		if (lon == null || lat == null) return
		if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) {
			console.warn(`Left off the map, its point is not valid: ${name} (${lon}, ${lat})`)
			return
		}
		markers.push(
			new Marker({ color, opacityWhenCovered: '0' })
				.setPopup(new Popup({ offset: [0, -15] }).setHTML(popup))
				.setLngLat([lon, lat])
				.addTo(map)
		)
	}

	function drawCommunityMarkers() {
		for (const marker of communityMarkers) marker.remove()
		communityMarkers = []
		for (const community of communities)
			addMarker(
				communityMarkers,
				community.name,
				community.lon,
				community.lat,
				community.type === 'adjacent'
					? 'rgba(0,0,0,.5)'
					: community.type === 'national'
						? 'rgb(0, 150, 255)'
						: HERO_ORANGE,
				popupHtml(community)
			)
	}

	function drawEventMarkers() {
		for (const marker of eventMarkers) marker.remove()
		eventMarkers = []
		// Sort descending so earlier events' markers are added last and render on top
		const latestFirst = [...events].sort(
			(a, b) => new Date(b.start_at).getTime() - new Date(a.start_at).getTime()
		)
		for (const event of latestFirst)
			addMarker(
				eventMarkers,
				event.name,
				event.geo_longitude,
				event.geo_latitude,
				'var(--event-marker)',
				`<h3><a href="${escape(eventUrl(event))}">${escape(event.name)}</a></h3>` +
					`<p>${new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long' }).format(new Date(event.start_at))}</p>`
			)
	}

	/** Events last, to render on top of the communities */
	function drawMarkers() {
		drawCommunityMarkers()
		drawEventMarkers()
	}

	function showEvents(loaded: CalendarEvent[]) {
		if (destroyed) return
		events = loaded
		// EventsCalendar calls this inside the try around its fetch: a throw here would show its
		// list as failed to load
		try {
			if (mapLoaded) drawEventMarkers()
		} catch (error) {
			console.error('Could not draw the events on the map:', error)
		}
	}

	onMount(async () => {
		// The map waits for none of these: each adds to it when it lands
		void fetchNationalGroups().then((groups) => {
			const changed = refreshCommunities(communities, groups)
			if (destroyed || !changed) return
			refreshed = changed
			if (mapLoaded) drawMarkers()
		})
		const userLocation = fetchUserLocation()

		// Required, can throw
		const style = (await fetch(STYLE_URL).then((res) => res.json())) as StyleSpecification
		if (!style || destroyed) return

		map = new Map({
			container: mapContainer,
			style: {
				...style,
				projection: {
					type: 'globe'
				}
			},
			center: [lng, lat],
			zoom,
			transformRequest: (url, resourceType) => {
				if (isMapboxURL(url)) return transformMapboxUrl(url, resourceType, MAPBOX_KEY)
			}
		})

		map.addControl(
			new GeolocateControl({
				fitBoundsOptions: {
					maxZoom: 4
				},
				positionOptions: {
					enableHighAccuracy: true
				},
				// When active the map will receive updates to the device's location as it changes.
				trackUserLocation: true
			})
		)

		map.on('move', () => {
			updateData()
		})

		// A visitor's drag or zoom has an originalEvent; the locate-me control's move carries
		// geolocateSource instead
		let movedByVisitor = false
		map.on('movestart', (event) => {
			if (event.originalEvent || 'geolocateSource' in event) movedByVisitor = true
		})
		void userLocation.then(({ userLng, userLat }) => {
			if (userLat == null || userLng == null || movedByVisitor || destroyed) return
			map.jumpTo({ center: [userLng, userLat], zoom: LOCATED_ZOOM })
		})

		map.on('load', () => {
			mapLoaded = true
			drawMarkers()
		})
	})

	onDestroy(() => {
		destroyed = true
		map?.remove()
	})
</script>

<PostMeta {title} {description} {date} />

<h1>{title}</h1>
<p>
	PauseAI Global has chapters and communities across the world. These communities are groups of
	individuals that care about the future and agree a <Link href="/proposal">
		pause is the solution
	</Link>. They work together to educate members of the public and their political representatives
	about the <Link href="/risks">risks</Link>.
</p>

<p>
	If you're looking for a group closer to home, check out our map below to find the people nearest
	to you. The map also includes adjacent AI Safety communities in grey, and upcoming events in
	green.
</p>
<div>
	<div class="map-wrap">
		<div class="map" bind:this={mapContainer}></div>
	</div>
</div>
<CommunitiesList {communities} />

<p>
	Can't find a community near you and want to lead the way? Learn how to do it <Link
		href="/national-groups#how-to-set-up-a-pauseai-national-group"
	>
		here
	</Link>.
</p>

<h2 id="events">Events</h2>

<p>Interested in attending a PauseAI community event? Find one below.</p>

<EventsCalendar onload={showEvents} />

<style>
	.map-wrap {
		position: relative;
		padding-bottom: 56.25%; /* 16:9 */
		overflow: hidden;
		border-radius: 24px;
		border: 1px solid var(--text-subtle);
	}

	.map {
		position: absolute;
		width: 100%;
		height: 100%;
	}

	:global(.maplibregl-ctrl-group) {
		border-radius: 24px !important;
		border: 1px solid var(--text-subtle) !important;
		overflow: hidden;
	}

	:global(.maplibregl-ctrl-group button) {
		border-radius: 0 !important;
	}

	:global(.maplibregl-ctrl-group button:first-child) {
		border-top-left-radius: 24px !important;
		border-top-right-radius: 24px !important;
	}

	:global(.maplibregl-ctrl-group button:last-child) {
		border-bottom-left-radius: 24px !important;
		border-bottom-right-radius: 24px !important;
	}

	/* Maplibre popups stay white for contrast against the dark-mode map; force dark text on it */
	:global(.maplibregl-popup-content) {
		color: var(--grey-500);
		text-align: center;
	}

	:global(.maplibregl-popup-content p) {
		font-family: var(--font-body);
	}
</style>
