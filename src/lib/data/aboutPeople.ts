import type { AboutApiResponse } from '$lib/types'

/** Edited by hand. Each group's people appear on /about in this order; AboutPeople.svelte
 * sets the order of the groups. */
export const ABOUT_PEOPLE: AboutApiResponse = {
	'Global Board': [
		{
			name: ' Joep Meindertsma',
			title: 'Founder PauseAI Global, Board Chair',
			image: '/images/about/joep-meindertsma.jpg'
		},
		{ name: 'Otto Barten', title: 'Board Member (NL)', image: '/images/about/otto-barten.jpg' },
		{
			name: 'Michiel van den Ingh',
			title: 'Board Member (NL)',
			image: '/images/about/michiel-van-den-ingh.png'
		}
	],
	'Executive Team': [
		{
			name: 'Maxime Fournes',
			title: 'CEO PauseAI Global',
			image: '/images/about/maxime-fournes.png'
		},
		{ name: 'Irina Tavera', title: 'Organizing Director', image: '/images/about/irina-tavera.jpg' },
		{ name: 'Jonathan Moody', title: 'Comms Director', image: '/images/about/jonathan-moody.jpg' },
		{
			name: 'Matilda da Rui',
			title: 'Strategy Director',
			image: '/images/about/matilda-da-rui.jpg'
		},
		{
			name: 'Anthony Bailey',
			title: 'Software Team Lead',
			image: '/images/about/anthony-bailey.jpg'
		},
		{
			name: 'Patricio Vercesi',
			title: 'Technical Ops',
			image: '/images/about/patricio-vercesi.png'
		}
	],
	'National Leaders': [
		{
			name: 'Ayoze García González',
			title: 'PauseAI Spain',
			image: '/images/about/ayoze-garcia-gonzalez.jpg'
		},
		{
			name: 'Benjamin Schmidt',
			title: 'PauseAI Germany',
			image: '/images/about/benjamin-schmidt.jpg'
		},
		{ name: 'Carl', title: 'PauseAI Sweden' },
		{
			name: 'Clémence Peyrot',
			title: 'PauseAI France',
			image: '/images/about/clemence-peyrot.jpg'
		},
		{ name: 'Giulia Consonni', title: 'PauseAI Italy' },
		{
			name: 'Jeremy Eliosoff',
			title: 'PauseAI Canada',
			image: '/images/about/jeremy-eliosoff.png'
		},
		{ name: 'Joseph Miller', title: 'PauseAI UK', image: '/images/about/joseph-miller.jpg' },
		{ name: 'Khadija Sabiu', title: 'PauseAI Nigeria', image: '/images/about/khadija-sabiu.png' },
		{ name: 'Matěj Jaroš', title: 'PauseAI Czechia', image: '/images/about/matej-jaros.jpg' },
		{ name: 'Michael Huang', title: 'PauseAI Australia', image: '/images/about/michael-huang.png' },
		{ name: 'Peter Horniak', title: 'PauseAI Australia', image: '/images/about/peter-horniak.png' },
		{ name: 'Raluca Spataru', title: 'PauseAI Romania', image: '/images/about/raluca-spataru.jpg' },
		{ name: 'Seth Momanyi Ouko', title: 'PauseAI Kenya' },
		{
			name: 'Svetozar Jankovic',
			title: 'PauseAI Serbia',
			image: '/images/about/svetozar-jankovic.jpg'
		},
		{ name: 'Will Petillo', title: 'Onboarding Team Lead', image: '/images/about/will-petillo.jpg' }
	]
}
