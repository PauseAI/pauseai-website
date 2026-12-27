import { describe, expect, it } from 'vitest'
import {
	formatEuros,
	isValidMonthlyCents,
	MAX_MONTHLY_CENTS,
	MIN_MONTHLY_CENTS,
	monthlyCentsFromLink,
	parseEuros
} from './monthlyDonation'

describe('parseEuros', () => {
	it.each([
		['35', 3500],
		[' 35 ', 3500],
		['€35', 3500],
		['35€', 3500],
		['35,50 €', 3550],
		['35.5', 3550],
		['35.50', 3550],
		['35,50', 3550],
		['0.29', 29],
		['19.99', 1999]
	])('reads %j as %i cents', (text, cents) => {
		expect(parseEuros(text)).toBe(cents)
	})

	// "1,000" could be one euro or a thousand, so it is refused rather than guessed.
	it.each([
		'',
		' ',
		'abc',
		'-5',
		'5.555',
		'1,000',
		'1.000',
		'1e3',
		'0x10',
		'5 0',
		'5€0',
		'Infinity',
		'.5'
	])('refuses %j', (text) => {
		expect(parseEuros(text)).toBeNull()
	})
})

describe('isValidMonthlyCents', () => {
	it('accepts whole cents from the minimum to the maximum', () => {
		for (const cents of [MIN_MONTHLY_CENTS, 3550, MAX_MONTHLY_CENTS]) {
			expect(isValidMonthlyCents(cents)).toBe(true)
		}
	})

	it('refuses anything outside the limits or not whole', () => {
		for (const cents of [0, -500, MIN_MONTHLY_CENTS - 1, MAX_MONTHLY_CENTS + 1, 500.5, NaN]) {
			expect(isValidMonthlyCents(cents)).toBe(false)
		}
	})
})

describe('formatEuros', () => {
	it('shows cents only when there are some', () => {
		expect(formatEuros(3500)).toBe('€35')
		expect(formatEuros(3550)).toBe('€35.50')
		expect(formatEuros(100_000)).toBe('€1,000')
	})
})

describe('monthlyCentsFromLink', () => {
	it('reads an amount in euros', () => {
		expect(monthlyCentsFromLink('22')).toBe(2200)
		expect(monthlyCentsFromLink('35.5')).toBe(3550)
	})

	it.each([null, '', 'lots', '1', '1001', '-22'])('ignores %j', (value) => {
		expect(monthlyCentsFromLink(value)).toBeNull()
	})
})
