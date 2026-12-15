/** Pages that aren't articles, so they get no contents list (sidebar or floating button). */
const NO_CONTENTS_PAGES = ['/', '/communities', '/outcomes', '/pdoom', '/quotes', '/statement']

/**
 * Whether the layout shows the contents list on this (de-localized) path.
 * The volunteer tools (/tools) are apps, not articles, so they have none either.
 */
export function showsContentsList(pathname: string): boolean {
	return !NO_CONTENTS_PAGES.includes(pathname) && !/^\/tools(\/|$)/.test(pathname)
}
