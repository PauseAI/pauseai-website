import { describe, expect, it } from 'vitest'
import { getMessages, isOnboardingLocale, setOnboardingLocale } from './i18n.svelte.js'
import { onboardingMessages } from './messages.js'

describe('onboarding locale', () => {
	it('accepts every supported locale, Italian and Portuguese included', () => {
		for (const locale of ['en', 'de', 'fr', 'es', 'it', 'pt']) {
			expect(isOnboardingLocale(locale), locale).toBe(true)
		}
		setOnboardingLocale('it')
		expect(getMessages()).toBe(onboardingMessages.it)
		setOnboardingLocale('pt')
		expect(getMessages()).toBe(onboardingMessages.pt)
	})

	it('ignores unknown values, including inherited object keys', () => {
		setOnboardingLocale('en')
		for (const value of ['xx', 'constructor', 'toString', '__proto__', 'hasOwnProperty']) {
			expect(isOnboardingLocale(value), value).toBe(false)
			setOnboardingLocale(value)
			expect(getMessages(), value).toBe(onboardingMessages.en)
		}
	})
})
