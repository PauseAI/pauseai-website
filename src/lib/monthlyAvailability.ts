import type { MonthlyDonationAvailability } from '$api/donate/monthly/+server.js'

/** Where donors manage a monthly donation, or null when monthly donations aren't on offer. */
export async function fetchMonthlyManageUrl(): Promise<string | null> {
	try {
		const response = await fetch('/api/donate/monthly')
		if (!response.ok) return null
		const answer = (await response.json()) as MonthlyDonationAvailability
		return answer.available ? answer.manageUrl : null
	} catch {
		return null
	}
}
