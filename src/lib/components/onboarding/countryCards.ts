import type { OnboardingMessages } from './messages.js'

export const ACTION_HUB_URL = 'https://action.pauseai.info'
export const PAUSEAI_UK_EVENTS_URL = 'https://luma.com/pauseai.uk'
export const EMAIL_BUILDER_PATH = '/email-builder'
export const PAUSEAI_UK_PM_LETTER_URL = 'https://pauseai.uk/campaigns/regulate-letter-pm'

type CountryCard = {
	href: string
	title: keyof OnboardingMessages
	sub: keyof OnboardingMessages
}

// Cards in the act-now list that PauseAI UK runs its own version of. They follow the
// country picked on the form: United Kingdom gets PauseAI UK's; any other country,
// or none picked yet (browsing without signing up), gets the global one.
const isUk = (country: string) => country === 'United Kingdom'

// The "find something to do" card. PauseAI UK does not use the Action Hub and asked
// for UK people to go to its events calendar instead.
export function volunteerCard(country: string): CountryCard {
	return isUk(country)
		? {
				href: PAUSEAI_UK_EVENTS_URL,
				title: 'onboarding_action_uk_events_title',
				sub: 'onboarding_action_uk_events_sub'
			}
		: {
				href: ACTION_HUB_URL,
				title: 'onboarding_action_hub_title',
				sub: 'onboarding_action_hub_sub'
			}
}

// The "email your representatives" card. UK people go to PauseAI UK's tool for
// emailing their MP about its letter to the Prime Minister.
export function emailRepsCard(country: string): CountryCard {
	return isUk(country)
		? {
				href: PAUSEAI_UK_PM_LETTER_URL,
				title: 'onboarding_action_uk_email_mp_title',
				sub: 'onboarding_action_uk_email_mp_sub'
			}
		: {
				href: EMAIL_BUILDER_PATH,
				title: 'onboarding_action_email_reps_title',
				sub: 'onboarding_action_email_reps_sub'
			}
}
