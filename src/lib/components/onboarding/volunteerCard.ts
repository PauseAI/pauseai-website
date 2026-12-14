import type { OnboardingMessages } from './messages.js'

export const ACTION_HUB_URL = 'https://action.pauseai.info'
export const PAUSEAI_UK_EVENTS_URL = 'https://luma.com/pauseai.uk'

type VolunteerCard = {
	href: string
	title: keyof OnboardingMessages
	sub: keyof OnboardingMessages
}

// The "find something to do" card in the act-now list. PauseAI UK does not use the
// Action Hub and asked for UK people to go to its events calendar instead, so a UK
// country of residence gets that card; everyone else, and anyone whose country is
// not known yet (browsing without signing up), gets the Action Hub.
export function volunteerCard(country: string): VolunteerCard {
	return country === 'United Kingdom'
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
