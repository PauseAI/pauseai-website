// Loads the photos of the map stories and timeline cards before they are opened. prepare.ts adds this to the page.
//
// The page keeps each story and card in a hidden element, with its photo, and copies it when opened. So it is enough
// to make the hidden photo load: the copy has the same srcset and sizes, and gets the same file from the cache.

;(function () {
	var AT_ONCE = 3
	/** How far below the window the timeline may be when its photos start loading. */
	var NEAR = '400px'

	/** @type {HTMLImageElement[]} */
	var queue = []
	var loading = 0

	/**
	 * @param {HTMLImageElement} photo
	 * @param {'high' | 'low'} priority
	 */
	function load(photo, priority) {
		if (photo.loading !== 'lazy' || photo.naturalWidth) return
		loading++
		var finished = function () {
			photo.removeEventListener('load', finished)
			photo.removeEventListener('error', finished)
			loading--
			loadNext()
		}
		photo.addEventListener('load', finished)
		photo.addEventListener('error', finished)
		photo.fetchPriority = priority
		photo.loading = 'eager'
	}

	function loadNext() {
		while (loading < AT_ONCE) {
			var photo = queue.shift()
			if (!photo) return
			load(photo, 'low')
		}
	}

	/** @param {Element | null | undefined} holder a hidden story or card, likely to be opened next */
	function loadNow(holder) {
		if (!holder) return
		holder.querySelectorAll('img').forEach(function (photo) {
			load(photo, 'high')
		})
	}

	var stories = Array.from(document.querySelectorAll('#mapstories article'))
	var cards = Array.from(document.querySelectorAll('#year .kms.tl > li'))

	/** @param {string | null | undefined} group */
	function storyOf(group) {
		return stories.find(function (story) {
			return !!group && (story.getAttribute('data-c') || '').split('|').includes(group)
		})
	}

	/** @type {string | null} */
	var lastOpen = null

	/**
	 * Loads the story that stepping would open next: it goes through the country buttons in order, round from the last to
	 * the first, from the last story opened.
	 * @param {number} step 1 for next, -1 for previous
	 */
	function loadNeighbour(step) {
		var groups = Array.from(document.querySelectorAll('.mchips [data-c]')).map(function (button) {
			return button.getAttribute('data-c')
		})
		var from = lastOpen ? groups.indexOf(lastOpen) : step > 0 ? -1 : 0
		loadNow(storyOf(groups[(from + step + groups.length) % groups.length]))
	}

	/** @param {Event} e */
	function onInterest(e) {
		if (!(e.target instanceof Element)) return
		var group = e.target.closest('.mapwrap [data-c], .mchips [data-c]')
		if (group) loadNow(storyOf(group.getAttribute('data-c')))
		var step = e.target.closest('.mbrowse [data-s]')
		if (step) loadNeighbour(Number(step.getAttribute('data-s')))
		var moment = e.target.closest('.tlx button')
		if (moment)
			loadNow(cards[Array.from(document.querySelectorAll('.tlx li button')).indexOf(moment)])
	}
	;['pointerover', 'pointerdown', 'focusin'].forEach(function (type) {
		document.addEventListener(type, onInterest, { passive: true })
	})

	var connection = /** @type {{ connection?: { saveData?: boolean } }} */ (navigator).connection
	var saveData =
		!!(connection && connection.saveData) || matchMedia('(prefers-reduced-data: reduce)').matches

	// Capturing, as the page stops some of these events from bubbling; and after its own handlers, which mark the group.
	;['click', 'keyup'].forEach(function (type) {
		document.addEventListener(
			type,
			function () {
				setTimeout(function () {
					var open = document.querySelector('.mchips .on')
					if (!open) return
					lastOpen = open.getAttribute('data-c')
					if (saveData) return
					loadNeighbour(1)
					loadNeighbour(-1)
				})
			},
			true
		)
	})

	if (saveData) return
	/** @param {Element[]} holders */
	function photosOf(holders) {
		var lists = holders.map(function (holder) {
			return Array.from(holder.querySelectorAll('img'))
		})
		// The photo each one opens with, then the rest of the sliders.
		return lists
			.map(function (list) {
				return list.slice(0, 1)
			})
			.concat(
				lists.map(function (list) {
					return list.slice(1)
				})
			)
			.flat()
	}

	function loadStories() {
		queue = queue.concat(photosOf(stories))
		loadNext()
	}

	function loadCardsWhenNear() {
		var timeline = document.querySelector('#year')
		if (!timeline || !('IntersectionObserver' in window)) return
		new IntersectionObserver(
			function (entries, observer) {
				var near = entries.some(function (entry) {
					return entry.isIntersecting
				})
				if (!near) return
				observer.disconnect()
				// Ahead of any stories still waiting: the reader has gone past the map.
				queue = photosOf(cards).concat(queue)
				loadNext()
			},
			{ rootMargin: NEAR + ' 0px' }
		).observe(timeline)
	}

	// The map is near the top, so nearly everyone reaches it: its photos load as soon as the page has finished loading and
	// the browser has nothing better to do.
	window.addEventListener('load', function () {
		if ('requestIdleCallback' in window) requestIdleCallback(loadStories, { timeout: 2000 })
		else setTimeout(loadStories, 200)
		loadCardsWhenNear()
	})
})()
