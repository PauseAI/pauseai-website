import type { MonthlyDonationAvailability } from '$api/donate/monthly/+server.js'

/** What the server says to show about monthly donations; nothing if it can't be asked. */
export async function fetchMonthlyAvailability(): Promise<MonthlyDonationAvailability> {
	try {
		const response = await fetch('/api/donate/monthly')
		if (response.ok) return (await response.json()) as MonthlyDonationAvailability
	} catch {
		// Answered below.
	}
	return { available: false, manageUrl: null }
}
