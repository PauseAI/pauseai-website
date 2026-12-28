import { readEdgeManifest, searchRenderFunction, writeEdgeManifest } from './utils/utils'
import { USE_EDGE_FUNCTIONS } from '../svelte.config.js'

if (!USE_EDGE_FUNCTIONS) {
	console.log('⏭️  Skipping edge function exclusion - not using edge functions')
	process.exit(0)
}

// /year-in-review-2026/ is excluded with its trailing slash too, so Netlify serves the static page for both
const EXCLUDE_PATHS: `/${string}`[] = ['/pagefind/*', '/year-in-review-2026/*']

const manifest = await readEdgeManifest()
const renderFunction = searchRenderFunction(manifest)!
if (!renderFunction.excludedPath) renderFunction.excludedPath = []
renderFunction.excludedPath = EXCLUDE_PATHS.concat(renderFunction.excludedPath)
await writeEdgeManifest(manifest)
