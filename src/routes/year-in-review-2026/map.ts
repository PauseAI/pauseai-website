interface Pin {
	x: number
	y: number
	/** Shown and named on the map of Europe; only a small dot on the world map. */
	europe?: boolean
	/** The name goes to the left of the dot, where the right-hand side is taken. */
	labelLeft?: boolean
	/** A shorter name than the group's own. */
	label?: string
}

/** The part of the drawing each file in static/year-in-review-2026/img shows, in the pins' coordinates. */
export const WORLD = { file: 'map-world.svg', x: 265, y: 22, width: 680, height: 390 }
export const EUROPE = { file: 'map-europe.svg', x: 462, y: 50, width: 118, height: 78 }

/**
 * Where each group's dot goes. Keys are the group names in content.ts. A few are nudged off the exact
 * place so that names don't touch.
 */
export const pins: Record<string, Pin> = {
	Australia: { x: 865.6, y: 398.5 },
	Austria: { x: 538.5, y: 90.5, europe: true, labelLeft: true },
	Belgium: { x: 510.0, y: 82.7, europe: true },
	Canada: { x: 323.6, y: 98.8 },
	'Czech Republic': { x: 533.4, y: 85.0, europe: true },
	France: { x: 505.5, y: 88.6, europe: true, labelLeft: true },
	Germany: { x: 531.8, y: 77.9, europe: true },
	Ghana: { x: 499.5, y: 239.8, labelLeft: true },
	Hungary: { x: 545.0, y: 92.7, europe: true },
	India: { x: 715.2, y: 212.2 },
	Ireland: { x: 485.9, y: 75.5, europe: true, labelLeft: true },
	Israel: { x: 590.5, y: 143.0 },
	Italy: { x: 530.7, y: 110.2, europe: true },
	Japan: { x: 856.6, y: 130.7 },
	Kenya: { x: 603.4, y: 265.9 },
	Netherlands: { x: 509.8, y: 78.3, europe: true },
	Nigeria: { x: 516, y: 236.4 },
	Norway: { x: 522.8, y: 58.0, europe: true, labelLeft: true },
	Poland: { x: 549.3, y: 78.7, europe: true },
	Portugal: { x: 477.1, y: 120.6, europe: true, labelLeft: true },
	Romania: { x: 563.1, y: 102.2, europe: true },
	Serbia: { x: 549.3, y: 101.0, europe: true, labelLeft: true },
	'South Korea': { x: 820.7, y: 124.4, labelLeft: true },
	Spain: { x: 490.8, y: 115.0, europe: true },
	Sweden: { x: 538.5, y: 59.5, europe: true },
	Switzerland: { x: 517.7, y: 94.3, europe: true },
	Uganda: { x: 591.5, y: 259.7, labelLeft: true },
	'United Kingdom': { x: 499.7, y: 80.8, europe: true, labelLeft: true },
	'United States (People For a Pause)': { x: 307.0, y: 120.0, label: 'United States' }
}
