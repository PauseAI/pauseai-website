// "In <country>" in each language the form speaks, for the line under Volunteer and
// Lead naming PauseAI Global's volunteer organisers in a country whose chapter is
// part of PauseAI Global (Harry, 28 Dec). The form's country is its English name
// (as posted in Country), which reads badly after "in" in other languages and needs
// an article in some (the Netherlands, der Schweiz, au Canada, aux Pays-Bas), so each
// chapter country is written out by hand. A country not listed (a chapter added
// later) falls back to naming it as a value: "in the selected country (Atlantis)".
// Add a new chapter's country here in every language.

type Locale = 'en' | 'de' | 'fr' | 'es' | 'it'

const IN_COUNTRY: Record<string, Record<Locale, string>> = {
	Australia: {
		en: 'in Australia',
		de: 'in Australien',
		fr: 'en Australie',
		es: 'en Australia',
		it: 'in Australia'
	},
	Austria: {
		en: 'in Austria',
		de: 'in Österreich',
		fr: 'en Autriche',
		es: 'en Austria',
		it: 'in Austria'
	},
	Belgium: {
		en: 'in Belgium',
		de: 'in Belgien',
		fr: 'en Belgique',
		es: 'en Bélgica',
		it: 'in Belgio'
	},
	Canada: { en: 'in Canada', de: 'in Kanada', fr: 'au Canada', es: 'en Canadá', it: 'in Canada' },
	'Czech Republic': {
		en: 'in the Czech Republic',
		de: 'in Tschechien',
		fr: 'en Tchéquie',
		es: 'en Chequia',
		it: 'nella Repubblica Ceca'
	},
	France: {
		en: 'in France',
		de: 'in Frankreich',
		fr: 'en France',
		es: 'en Francia',
		it: 'in Francia'
	},
	Germany: {
		en: 'in Germany',
		de: 'in Deutschland',
		fr: 'en Allemagne',
		es: 'en Alemania',
		it: 'in Germania'
	},
	Ghana: { en: 'in Ghana', de: 'in Ghana', fr: 'au Ghana', es: 'en Ghana', it: 'in Ghana' },
	India: { en: 'in India', de: 'in Indien', fr: 'en Inde', es: 'en la India', it: 'in India' },
	Ireland: {
		en: 'in Ireland',
		de: 'in Irland',
		fr: 'en Irlande',
		es: 'en Irlanda',
		it: 'in Irlanda'
	},
	Israel: { en: 'in Israel', de: 'in Israel', fr: 'en Israël', es: 'en Israel', it: 'in Israele' },
	Italy: { en: 'in Italy', de: 'in Italien', fr: 'en Italie', es: 'en Italia', it: 'in Italia' },
	Japan: { en: 'in Japan', de: 'in Japan', fr: 'au Japon', es: 'en Japón', it: 'in Giappone' },
	Kenya: { en: 'in Kenya', de: 'in Kenia', fr: 'au Kenya', es: 'en Kenia', it: 'in Kenya' },
	Netherlands: {
		en: 'in the Netherlands',
		de: 'in den Niederlanden',
		fr: 'aux Pays-Bas',
		es: 'en los Países Bajos',
		it: 'nei Paesi Bassi'
	},
	Nigeria: {
		en: 'in Nigeria',
		de: 'in Nigeria',
		fr: 'au Nigeria',
		es: 'en Nigeria',
		it: 'in Nigeria'
	},
	Poland: { en: 'in Poland', de: 'in Polen', fr: 'en Pologne', es: 'en Polonia', it: 'in Polonia' },
	Romania: {
		en: 'in Romania',
		de: 'in Rumänien',
		fr: 'en Roumanie',
		es: 'en Rumanía',
		it: 'in Romania'
	},
	Serbia: { en: 'in Serbia', de: 'in Serbien', fr: 'en Serbie', es: 'en Serbia', it: 'in Serbia' },
	'South Korea': {
		en: 'in South Korea',
		de: 'in Südkorea',
		fr: 'en Corée du Sud',
		es: 'en Corea del Sur',
		it: 'in Corea del Sud'
	},
	Spain: { en: 'in Spain', de: 'in Spanien', fr: 'en Espagne', es: 'en España', it: 'in Spagna' },
	Sweden: { en: 'in Sweden', de: 'in Schweden', fr: 'en Suède', es: 'en Suecia', it: 'in Svezia' },
	Switzerland: {
		en: 'in Switzerland',
		de: 'in der Schweiz',
		fr: 'en Suisse',
		es: 'en Suiza',
		it: 'in Svizzera'
	},
	Uganda: { en: 'in Uganda', de: 'in Uganda', fr: 'en Ouganda', es: 'en Uganda', it: 'in Uganda' },
	'United Kingdom': {
		en: 'in the United Kingdom',
		de: 'im Vereinigten Königreich',
		fr: 'au Royaume-Uni',
		es: 'en el Reino Unido',
		it: 'nel Regno Unito'
	}
}

const FALLBACK: Record<Locale, (country: string) => string> = {
	en: (country) => `in the selected country (${country})`,
	de: (country) => `im ausgewählten Land (${country})`,
	fr: (country) => `dans le pays sélectionné (${country})`,
	es: (country) => `en el país seleccionado (${country})`,
	it: (country) => `nel paese selezionato (${country})`
}

export function inCountry(locale: Locale, country: string): string {
	const key = Object.keys(IN_COUNTRY).find(
		(name) => name.toLowerCase() === country.trim().toLowerCase()
	)
	return key ? IN_COUNTRY[key][locale] : FALLBACK[locale](country.trim())
}

// The countries written out by hand, for the tests.
export const IN_COUNTRY_NAMES: readonly string[] = Object.keys(IN_COUNTRY)
