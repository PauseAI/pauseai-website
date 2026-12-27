export const prerender = false

import { AIRTABLE_WRITE_API_KEY } from '$env/static/private'
import { airtableFormulaString } from '$lib/airtable'
import {
	verificationConfirmedParameter,
	verificationNeedsClick,
	verificationParameter
} from '$lib/config.js'
import { MEMBERS_BASE_ID, STATEMENT_TABLE_ID } from '$lib/server/members'
import { verifyMemberLinkInCrm } from '$lib/server/memberLinkCrm'
import { statementBackend, verifyStatementInCrm } from '$lib/server/statementCrm'
import { isSignupKey, verifySignupInCrm } from '$lib/server/memberCrm'
import type { CrmVerifyResult } from '$lib/server/crmIntake'
import { json } from '@sveltejs/kit'
import Airtable from 'airtable'
import { StatusCodes } from 'http-status-codes'
import type { RequestHandler } from './$types'

const TABLE_PARAMETER = 'table'
const TOKEN_PARAMETER = 'token'
const MEMBERS_TABLE = 'join'
const STATEMENT_TABLE = 'statement'

// /verify answers this with an explanation of how to get a new link, not an error.
const linkExpired = () => json({ outcome: 'expired' }, { status: StatusCodes.GONE })

// The key in the statement links CiviCRM mails: its signature's activity id.
const CRM_STATEMENT_KEY = /^s\d+$/

/**
 * A link CiviCRM mailed goes to CiviCRM whichever backend is set, so it keeps working after
 * a rollback to Airtable. With the CiviCRM backend every statement link goes there, old
 * Airtable ones included: CiviCRM holds the imported rows and judges those links itself.
 */
const verifiesInCrm = (key: string, token: string) =>
	(CRM_STATEMENT_KEY.test(key) && token !== '') || statementBackend() === 'civicrm'

const linkNotValid = () =>
	new Response('This verification link is not valid', { status: StatusCodes.NOT_FOUND })

// The key in the Members links mailed before signups moved to CiviCRM: the record id without
// its "rec".
const RECORD_ID_KEY = /^[A-Za-z0-9]{14}$/

/** The answer to a link CiviCRM judged; `refused` is the answer to its `invalid`. */
function crmVerifyResponse(result: CrmVerifyResult, refused: () => Response): Response {
	switch (result) {
		case 'ok':
			return new Response('OK', { status: StatusCodes.OK })
		case 'expired':
			return linkExpired()
		case 'invalid':
			return refused()
		case 'failed':
			return new Response('Verification is unavailable right now. Please try again later.', {
				status: StatusCodes.BAD_GATEWAY
			})
	}
}

// The link's parameters arrive form-encoded in the body, never in this URL, so a live
// link stays out of request logs and error reports.
export const POST: RequestHandler = async ({ request }) => {
	const params = new URLSearchParams(await request.text())
	const key = params.get(verificationParameter)
	if (!key) {
		return new Response(`Parameter "${verificationParameter}" is required`, {
			status: StatusCodes.BAD_REQUEST
		})
	}
	if (!/^[a-zA-Z0-9]+$/.test(key)) {
		return new Response(`Parameter "${verificationParameter}" must be alphanumeric`, {
			status: StatusCodes.BAD_REQUEST
		})
	}

	const tableName = params.get(TABLE_PARAMETER) || MEMBERS_TABLE
	if (tableName !== MEMBERS_TABLE && tableName !== STATEMENT_TABLE) {
		return new Response(`Invalid table name "${tableName}"`, { status: StatusCodes.BAD_REQUEST })
	}

	// Refusing here means only the click on /verify can take effect, not a stale copy of the
	// page that posts on load.
	if (verificationNeedsClick(params) && params.get(verificationConfirmedParameter) !== 'true') {
		return new Response(`Parameter "${verificationConfirmedParameter}" is required`, {
			status: StatusCodes.BAD_REQUEST
		})
	}

	const token = params.get(TOKEN_PARAMETER) ?? ''
	if (tableName === MEMBERS_TABLE) {
		// A refused member link most often went to an address the contact no longer has, which
		// the expired page explains.
		if (!token) return linkExpired()
		if (isSignupKey(key)) return crmVerifyResponse(await verifySignupInCrm(key, token), linkExpired)
		if (!RECORD_ID_KEY.test(key)) return linkNotValid()
		return crmVerifyResponse(await verifyMemberLinkInCrm(key, token), linkExpired)
	}
	if (verifiesInCrm(key, token)) {
		return crmVerifyResponse(await verifyStatementInCrm(key, token), linkNotValid)
	}

	const table = new Airtable({ apiKey: AIRTABLE_WRITE_API_KEY })
		.base(MEMBERS_BASE_ID)
		.table(STATEMENT_TABLE_ID)
	const records = await table
		.select({ filterByFormula: `{airtable_id} = ${airtableFormulaString(key)}` })
		.firstPage()
	if (!records.length) return new Response('Record not found', { status: StatusCodes.NOT_FOUND })
	await table.update(records[0].id, { email_verified: true })
	return new Response('OK', { status: StatusCodes.OK })
}
