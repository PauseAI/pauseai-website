import { describe, expect, it, vi } from 'vitest'

vi.mock('$env/static/public', () => ({ PUBLIC_MICROGRANT_BACKEND: '' }))

const { readMicrograntForm, isAcceptedQuote } = await import('./micrograntForm.js')
const { MAX_QUOTE_BYTES } = await import('$lib/microgrants')

const PDF_BYTES = new TextEncoder().encode('%PDF-1.4\nbody\n%%EOF\n')
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0])
const GIF_BYTES = new TextEncoder().encode('GIF89a....')

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes))

const ANSWERS: Record<string, string> = {
	submission_id: '6f1c2a9e-1b2c-4d5e-8f90-123456789abc',
	name: ' Mara Lindqvist ',
	email: 'mara@example.org',
	country: 'Germany',
	city: 'Leipzig',
	title: 'Street stall kit',
	amount: '204',
	currency: 'EUR',
	start_date: '2026-12-10',
	end_date: '2027-01-20',
	summary: 'Folding table,\r\nbanner and leaflets',
	budget: 'Table 60, banner 84, leaflets 60',
	deliverables: 'A stall every Saturday',
	impact: 'About 40 conversations a week',
	payment_type: 'reimbursement',
	agreed: 'on'
}

function formData(changes: Record<string, string | null> = {}, files: File[] = []) {
	const data = new FormData()
	for (const [field, value] of Object.entries({ ...ANSWERS, ...changes })) {
		if (value !== null) data.append(field, value)
	}
	// An empty file input posts one nameless, empty file.
	if (files.length === 0) data.append('quotes', new File([], ''))
	for (const file of files) data.append('quotes', file)
	return data
}

const read = (changes: Record<string, string | null> = {}, files: File[] = []) =>
	readMicrograntForm(formData(changes, files))

async function fieldsOf(changes: Record<string, string | null>, files: File[] = []) {
	const result = await read(changes, files)
	if (result.ok) throw new Error('expected a refusal')
	return result.fields
}

describe('readMicrograntForm', () => {
	it('reads a complete application as the CRM takes it', async () => {
		const result = await read({}, [new File([PDF_BYTES], 'offer.pdf')])
		expect(result).toEqual({
			ok: true,
			request: {
				submission_id: ANSWERS.submission_id,
				name: 'Mara Lindqvist',
				email: 'mara@example.org',
				country: 'DE',
				city: 'Leipzig',
				title: 'Street stall kit',
				amount: '204',
				currency: 'EUR',
				start_date: '2026-12-10',
				end_date: '2027-01-20',
				summary: 'Folding table,\nbanner and leaflets',
				budget: 'Table 60, banner 84, leaflets 60',
				deliverables: 'A stall every Saturday',
				impact: 'About 40 conversations a week',
				payment_type: 'reimbursement',
				agreed: true,
				quotes: [{ name: 'offer.pdf', content: base64(PDF_BYTES) }]
			}
		})
	})

	it('needs no quotes, and ignores an empty file input', async () => {
		const result = await read()
		expect(result.ok && result.request.quotes).toEqual([])
	})

	it('refuses without a usable submission id, naming no field', async () => {
		for (const submission_id of [null, '', 'short', 'has spaces in it', 'x'.repeat(65)]) {
			expect(await read({ submission_id })).toEqual({ ok: false, fields: {} })
		}
	})

	it('names every missing required answer', async () => {
		const fields = await fieldsOf({
			name: ' ',
			email: null,
			country: null,
			city: '',
			title: '',
			amount: '',
			start_date: '',
			end_date: '',
			summary: '\n',
			budget: '',
			deliverables: '',
			impact: '',
			payment_type: null,
			agreed: null
		})
		expect(Object.keys(fields).sort()).toEqual(
			[
				'name',
				'email',
				'country',
				'city',
				'title',
				'amount',
				'start_date',
				'end_date',
				'summary',
				'budget',
				'deliverables',
				'impact',
				'payment_type',
				'agreed'
			].sort()
		)
	})

	it('sends why an advance is needed only for an advance, and then requires it', async () => {
		expect(await fieldsOf({ payment_type: 'advance' })).toHaveProperty('advance_reason')

		const advance = await read({ payment_type: 'advance', advance_reason: 'Venue deposit' })
		expect(advance.ok && advance.request).toMatchObject({
			payment_type: 'advance',
			advance_reason: 'Venue deposit'
		})

		const reimbursement = await read({ advance_reason: 'Left over from a change of mind' })
		expect(reimbursement.ok && reimbursement.request).not.toHaveProperty('advance_reason')
	})

	it('sends the history answers only when their box is ticked, and then requires them', async () => {
		const unticked = await read({ volunteer_history: 'Leaflets', grant_history: 'A banner' })
		expect(unticked.ok && unticked.request).not.toHaveProperty('volunteer_history')
		expect(unticked.ok && unticked.request).not.toHaveProperty('grant_history')

		expect(Object.keys(await fieldsOf({ volunteered: 'on', had_grant: 'on' }))).toEqual([
			'volunteer_history',
			'grant_history'
		])

		const ticked = await read({
			volunteered: 'on',
			volunteer_history: 'Leaflets',
			had_grant: 'on',
			grant_history: 'A banner'
		})
		expect(ticked.ok && ticked.request).toMatchObject({
			volunteer_history: 'Leaflets',
			grant_history: 'A banner'
		})
	})

	it("holds the CRM's length caps in characters, not UTF-16 units", async () => {
		expect((await read({ name: '😀'.repeat(200) })).ok).toBe(true)
		expect(await fieldsOf({ name: 'a'.repeat(201) })).toHaveProperty('name')
		expect(await fieldsOf({ summary: 'a'.repeat(5001) })).toHaveProperty('summary')
	})

	it('refuses control characters, allowing tabs and line breaks only in longer answers', async () => {
		expect(await fieldsOf({ title: 'Stall\tkit' })).toHaveProperty('title')
		expect(await fieldsOf({ city: 'Leip\nzig' })).toHaveProperty('city')
		expect(await fieldsOf({ budget: 'Table\u0000' })).toHaveProperty('budget')
		expect((await read({ budget: 'Table\t60\nBanner\t84' })).ok).toBe(true)
	})

	it('takes only a plain ASCII address', async () => {
		expect(await fieldsOf({ email: 'mara@exämple.org' })).toHaveProperty('email')
		expect(await fieldsOf({ email: 'Mara <mara@example.org>' })).toHaveProperty('email')
		expect(await fieldsOf({ email: 'mara@localhost' })).toHaveProperty('email')
	})

	it('takes a country only from the list', async () => {
		expect(await fieldsOf({ country: 'Atlantis' })).toHaveProperty('country')
		expect(await fieldsOf({ country: 'DE' })).toHaveProperty('country')
	})

	it('takes an amount above 0 and up to 100,000,000, with at most two decimals', async () => {
		for (const amount of ['0', '0.00', '1.234', '100000000.01', '1e3', '-5', '1,50', 'abc']) {
			expect(await fieldsOf({ amount })).toHaveProperty('amount')
		}
		for (const amount of ['0.01', '1999.5', '100000', '2100000', '100000000', ' 204.00 ']) {
			expect((await read({ amount })).ok).toBe(true)
		}
	})

	it('takes a currency only from the list, and sends it', async () => {
		for (const currency of ['', 'XXX', 'eur', 'Euro']) {
			expect(await fieldsOf({ currency })).toHaveProperty('currency')
		}
		const result = await read({ currency: 'PLN', amount: '1300' })
		expect(result.ok && result.request.currency).toBe('PLN')
	})

	it('takes real dates within range, the end not before the start', async () => {
		expect(await fieldsOf({ start_date: '2027-02-30' })).toHaveProperty('start_date')
		expect(await fieldsOf({ start_date: '2019-12-31' })).toHaveProperty('start_date')
		expect(await fieldsOf({ end_date: '2101-01-01' })).toHaveProperty('end_date')
		expect(await fieldsOf({ end_date: '10/12/2026' })).toHaveProperty('end_date')
		expect(Object.keys(await fieldsOf({ end_date: '2026-12-09' }))).toEqual(['end_date'])
		expect((await read({ end_date: '2026-12-10' })).ok).toBe(true)
	})

	describe('quotes', () => {
		const file = (bytes: Uint8Array, name = 'quote.pdf') => new File([bytes as BlobPart], name)

		it('takes PDFs, JPEGs and PNGs by content, whatever their names say', async () => {
			const result = await read({}, [
				file(PDF_BYTES, 'a.png'),
				file(JPEG_BYTES, 'b'),
				file(PNG_BYTES, ' c.png ')
			])
			expect(result.ok && result.request.quotes.map((quote) => quote.name)).toEqual([
				'a.png',
				'b',
				'c.png'
			])
		})

		it('refuses other files, and a PDF cut short', async () => {
			expect(await fieldsOf({}, [file(GIF_BYTES, 'offer.pdf')])).toHaveProperty('quotes')
			expect(
				await fieldsOf({}, [file(new TextEncoder().encode('%PDF-1.4\nbody'), 'offer.pdf')])
			).toHaveProperty('quotes')
		})

		it('refuses more than five files, a file over 5 MB, or over 10 MB together', async () => {
			expect(
				await fieldsOf(
					{},
					Array.from({ length: 6 }, () => file(PDF_BYTES))
				)
			).toHaveProperty('quotes')

			const big = new Uint8Array(MAX_QUOTE_BYTES + 1)
			big.set(PNG_BYTES)
			expect(await fieldsOf({}, [file(big, 'big.png')])).toHaveProperty('quotes')

			const atCap = new Uint8Array(MAX_QUOTE_BYTES)
			atCap.set(PNG_BYTES)
			expect((await read({}, [file(atCap, 'a.png'), file(atCap, 'b.png')])).ok).toBe(true)
			expect(
				await fieldsOf({}, [file(atCap, 'a.png'), file(atCap, 'b.png'), file(PNG_BYTES, 'c.png')])
			).toHaveProperty('quotes')
		})
	})
})

describe('isAcceptedQuote', () => {
	it('looks for the PDF end marker only in the last kilobyte', () => {
		const padded = new Uint8Array(PDF_BYTES.length + 2048)
		padded.set(PDF_BYTES)
		expect(isAcceptedQuote(PDF_BYTES)).toBe(true)
		expect(isAcceptedQuote(padded)).toBe(false)
	})
})
