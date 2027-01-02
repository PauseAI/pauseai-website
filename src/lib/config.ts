import { dev } from '$app/environment'

export const title = 'PauseAI'
export const description =
	'Halt the development of AI models that are too dangerous to be deployed.'
export const url = dev ? 'http://localhost:37572' : 'https://pauseai.info'
export const botName = 'RogueGPT'
export const verificationParameter = 'verificationKey'
/** Sent by /verify once someone has clicked to confirm a link that needs it. */
export const verificationConfirmedParameter = 'confirmed'
export const layoutWidth = '768px' /** 40rem in px, required for "sizes" attribute **/

/**
 * Whether a /verify link only takes effect after a click. Statement links publish a name,
 * and carry no token or expiry, so a mail scanner opening one must not be enough. A member
 * link confirms on load, unless CiviCRM marked it with `click=1` when it mailed it.
 */
export const verificationNeedsClick = (linkParameters: string | URLSearchParams) => {
	const params = new URLSearchParams(linkParameters)
	return params.get('table') === 'statement' || params.get('click') === '1'
}
