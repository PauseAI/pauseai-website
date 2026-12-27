// Members verification links whose key is an Airtable record id, checked by CiviCRM's
// PauseaiMemberIntake.verify with the website API account's key (crmIntake.ts). The contract is
// pauseai-civicrm's docs/intake-endpoint-plan.md, "Signup keys", `verify`.
import { reportCrmProblem, verifyLinkInCrm, type CrmVerifyResult } from '$lib/server/crmIntake'

/** `key` is the link's verificationKey as it arrived, without `rec`. Never rejects. */
export const verifyMemberLinkInCrm = (key: string, token: string): Promise<CrmVerifyResult> =>
	verifyLinkInCrm('PauseaiMemberIntake/verify', key, token, (details) =>
		reportCrmProblem(
			'CRM member link verify error',
			{ check: 'crm-member-link', action: 'verify', recordId: `rec${key}`, ...details },
			{ fingerprint: ['crm-member-link', 'verify', 'error'], level: 'error' }
		)
	)
