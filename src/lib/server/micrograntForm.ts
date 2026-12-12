// Reads the MicroGrant application form into what the CRM takes (micrograntCrm.ts), with the
// CRM's own rules, so a valid-looking application is never refused there.
import { ADDR_SPEC, NON_ASCII } from '$lib/server/addrSpec'
import { ISO_CODE_BY_COUNTRY } from '$lib/server/countryCodes'
import type { MicrograntQuote, MicrograntRequest } from '$lib/server/micrograntCrm'
import {
	MAX_AMOUNT,
	MICROGRANT_CURRENCIES,
	MAX_QUOTE_BYTES,
	MAX_QUOTES,
	MAX_QUOTES_TOTAL_BYTES,
	MICROGRANT_TEXT_FIELDS,
	SUBMISSION_ID_PATTERN,
	type MicrograntTextField
} from '$lib/microgrants'

/** Every field a message can be about, as the form names it. */
export type MicrograntField =
	| MicrograntTextField
	| 'country'
	| 'amount'
	| 'currency'
	| 'start_date'
	| 'end_date'
	| 'payment_type'
	| 'agreed'
	| 'quotes'

export type MicrograntFieldErrors = Partial<Record<MicrograntField, string>>

export type MicrograntFormResult =
	| { ok: true; request: MicrograntRequest }
	/** `fields` is empty when the fault is in no field the person can fix. */
	| { ok: false; fields: MicrograntFieldErrors }

/** What a message calls each text field. */
const LABELS: Record<MicrograntTextField, string> = {
	name: 'your name',
	email: 'your email',
	city: 'your city',
	title: 'the project title',
	summary: 'the summary',
	budget: 'the budget breakdown',
	deliverables: 'the deliverables',
	impact: 'the expected impact',
	advance_reason: 'why you need an advance',
	volunteer_history: 'your volunteering',
	grant_history: 'your earlier microgrant'
}

// The CRM refuses any control character in a one-line field, and any but tab and line break
// in the others.
const CONTROL_CHARACTER = /\p{Cc}/u
const CONTROL_CHARACTER_IN_TEXT = /[^\P{Cc}\t\n]/u
const AMOUNT = /^\d{1,9}(\.\d{1,2})?$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const EARLIEST_DATE = '2020-01-01'
const LATEST_DATE = '2100-12-31'

const isCalendarDate = (value: string) => {
	if (!DATE.test(value) || value < EARLIEST_DATE || value > LATEST_DATE) return false
	const [year, month, day] = value.split('-').map(Number)
	const date = new Date(Date.UTC(year, month - 1, day))
	return date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

// The CRM counts characters, not UTF-16 units.
const characterCount = (value: string) => [...value].length

const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d] // %PDF-
const PDF_END = '%%EOF'
const JPEG = [0xff, 0xd8, 0xff]
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

const startsWith = (bytes: Uint8Array, signature: number[]) =>
	signature.every((byte, i) => bytes[i] === byte)

/**
 * Whether the bytes are a file the CRM takes: a PDF that ends as one should (the CRM looks for
 * its end marker in the last kilobyte), or a JPEG or PNG. The CRM checks images further.
 */
export function isAcceptedQuote(bytes: Uint8Array): boolean {
	if (startsWith(bytes, PDF)) {
		const tail = new TextDecoder('latin1').decode(bytes.subarray(-1024))
		return tail.includes(PDF_END)
	}
	return startsWith(bytes, JPEG) || startsWith(bytes, PNG)
}

function toBase64(bytes: Uint8Array): string {
	const CHUNK = 0x8000
	let binary = ''
	for (let i = 0; i < bytes.length; i += CHUNK) {
		binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
	}
	return btoa(binary)
}

const megabytes = (bytes: number) => bytes / 1_000_000

async function readQuotes(data: FormData): Promise<MicrograntQuote[] | string> {
	// A file input left empty still posts one nameless, empty file.
	const files = data
		.getAll('quotes')
		.filter((value): value is File => typeof value !== 'string' && value.size > 0)
	if (files.length > MAX_QUOTES) return `Please attach at most ${MAX_QUOTES} files.`
	const total = files.reduce((sum, file) => sum + file.size, 0)
	if (files.some((file) => file.size > MAX_QUOTE_BYTES)) {
		return `Each file can be at most ${megabytes(MAX_QUOTE_BYTES)} MB.`
	}
	if (total > MAX_QUOTES_TOTAL_BYTES) {
		return `The files together can be at most ${megabytes(MAX_QUOTES_TOTAL_BYTES)} MB.`
	}
	const quotes: MicrograntQuote[] = []
	for (const file of files) {
		const bytes = new Uint8Array(await file.arrayBuffer())
		if (!isAcceptedQuote(bytes)) {
			return 'Please attach quotes as PDF, JPEG or PNG files.'
		}
		quotes.push({ name: file.name.trim() || 'quote', content: toBase64(bytes) })
	}
	return quotes
}

/** The posted form as the CRM takes it, or a message for each field at fault. */
export async function readMicrograntForm(data: FormData): Promise<MicrograntFormResult> {
	const text = (field: string) => {
		const value = data.get(field)
		return typeof value === 'string' ? value : ''
	}
	const fields: MicrograntFieldErrors = {}

	const submissionId = text('submission_id')
	if (!SUBMISSION_ID_PATTERN.test(submissionId)) return { ok: false, fields: {} }

	const paymentType = text('payment_type')
	if (paymentType !== 'advance' && paymentType !== 'reimbursement') {
		fields.payment_type = 'Please choose how you would like to be paid.'
	}
	// The optional text fields are sent only when the form asks for them, and then required.
	const asked: Record<MicrograntTextField, boolean> = {
		...(Object.fromEntries(
			Object.entries(MICROGRANT_TEXT_FIELDS).map(([field, { required }]) => [field, required])
		) as Record<MicrograntTextField, boolean>),
		advance_reason: paymentType === 'advance',
		volunteer_history: text('volunteered') === 'on',
		grant_history: text('had_grant') === 'on'
	}

	const values: Partial<Record<MicrograntTextField, string>> = {}
	for (const field of Object.keys(MICROGRANT_TEXT_FIELDS) as MicrograntTextField[]) {
		if (!asked[field]) continue
		const { max, multiline } = MICROGRANT_TEXT_FIELDS[field]
		const value = text(field).replace(/\r\n?/g, '\n').trim()
		const label = LABELS[field]
		if (value === '') {
			fields[field] = `Please enter ${label}.`
		} else if (characterCount(value) > max) {
			fields[field] = `Please shorten ${label} to at most ${max} characters.`
		} else if ((multiline ? CONTROL_CHARACTER_IN_TEXT : CONTROL_CHARACTER).test(value)) {
			fields[field] = multiline
				? `Please remove the invisible control characters from ${label} (line breaks are fine).`
				: `Please enter ${label} on one line, without invisible control characters.`
		} else {
			values[field] = value
		}
	}

	const email = values.email
	if (email !== undefined) {
		if (NON_ASCII.test(email)) {
			fields.email = 'Please use a plain email address, without accents or non-Latin letters.'
		} else if (!ADDR_SPEC.test(email)) {
			fields.email = 'Please enter a valid email address.'
		}
	}

	const country = ISO_CODE_BY_COUNTRY.get(text('country'))
	if (!country) fields.country = 'Please select your country from the list.'

	const amount = text('amount').trim()
	if (!AMOUNT.test(amount) || Number(amount) <= 0 || Number(amount) > MAX_AMOUNT) {
		fields.amount = `Please enter an amount above 0 and up to ${MAX_AMOUNT.toLocaleString('en-US')}, with at most two decimals.`
	}

	const currency = text('currency')
	if (!MICROGRANT_CURRENCIES.some(([code]) => code === currency)) {
		fields.currency = 'Please select the currency from the list.'
	}

	const startDate = text('start_date')
	const endDate = text('end_date')
	if (!isCalendarDate(startDate)) fields.start_date = 'Please enter the start date.'
	if (!isCalendarDate(endDate)) fields.end_date = 'Please enter the end date.'
	else if (!fields.start_date && endDate < startDate) {
		fields.end_date = 'The end date cannot be before the start date.'
	}

	if (text('agreed') !== 'on') fields.agreed = 'Please agree to the statements to apply.'

	const quotes = await readQuotes(data)
	if (typeof quotes === 'string') fields.quotes = quotes

	if (Object.keys(fields).length > 0 || typeof quotes === 'string' || !country) {
		return { ok: false, fields }
	}
	const optional = (field: 'advance_reason' | 'volunteer_history' | 'grant_history') =>
		values[field] === undefined ? {} : { [field]: values[field] }
	return {
		ok: true,
		request: {
			submission_id: submissionId,
			name: values.name!,
			email: values.email!,
			country,
			city: values.city!,
			title: values.title!,
			amount,
			currency,
			start_date: startDate,
			end_date: endDate,
			summary: values.summary!,
			budget: values.budget!,
			deliverables: values.deliverables!,
			impact: values.impact!,
			payment_type: paymentType as MicrograntRequest['payment_type'],
			...optional('advance_reason'),
			...optional('volunteer_history'),
			...optional('grant_history'),
			agreed: true,
			quotes
		}
	}
}
