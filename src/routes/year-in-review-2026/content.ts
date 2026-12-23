import type { YearInReview } from './types'

/**
 * Every word, link and photo on the page. Wording changes happen here and nowhere else.
 *
 * - A link inside a sentence is written [like this](https://example.com), and _this_ is italic.
 * - Photos are files in static/year-in-review-2026/img. `alt` describes the photo for people who can't
 *   see it; `caption` is the line shown under it, with the photographer's credit.
 *   A story or moment can have several photos: add another { file, alt, caption } and the layout adapts.
 * - A new country group also needs a dot on the map: see map.ts. The tests say so if one is missing.
 */
export const content: YearInReview = {
	title: 'PauseAI 2026 year in review',
	label: '2026 in review',
	hero: {
		title: 'A year of firsts',
		intro:
			'Our first groups in Asia. France’s first march. The biggest AI safety protest ever. 14 new country groups, and politicians listening from Bucharest to Canberra.',
		photo: {
			file: 'uk-hero.jpg',
			alt: 'Hundreds of marchers behind an orange PauseAI banner in central London, with placards from groups across the UK and Romania',
			position: '62% 50%',
			caption: 'March Against AI Extinction, London, 21 November. Photo: PauseAI UK'
		}
	},

	numbers: {
		title: '2026 in numbers',
		items: [
			{
				value: '15 → 29',
				label: 'country groups, with 14 new ones in a single year'
			},
			{
				value: '5',
				label: 'continents with PauseAI groups'
			},
			{
				value: '14,000+',
				label: 'emails to decision-makers*'
			},
			{
				value: '265',
				label: 'meetings with decision-makers*'
			},
			{
				value: '400+',
				label: 'public events*'
			},
			{
				value: '165',
				label: 'organisers trained at two PauseCons'
			}
		],
		note: '* January to September, from groups’ own quarterly reports. The real totals are higher: not every group reports every quarter, and October to December isn’t counted yet.'
	},

	groups: {
		title: 'From 15 groups to 29',
		intro:
			'PauseAI gained 14 new country groups this year, from India and Ireland to Japan, South Korea, Israel and Uganda, and new ones are still forming.',
		prompt: 'Explore every group’s story.',
		promptHow: 'Choose a country to see what it did this year.',
		mapDescription:
			'World map of PauseAI’s 29 country groups: 15 that were active at the start of 2026 and 14 new ones on five continents, including People For a Pause in the United States',
		legendOld: 'Groups active at the start of 2026',
		legendNew: 'New in 2026',

		// In alphabetical order. Groups listed together share one story.
		stories: [
			{
				groups: [
					{
						name: 'Australia',
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.org.au/'
							},
							{
								text: 'Facebook',
								url: 'https://www.facebook.com/groups/571590459293618/'
							},
							{
								text: 'LinkedIn',
								url: 'https://www.linkedin.com/company/pauseai-australia'
							},
							{
								text: 'YouTube',
								url: 'https://www.youtube.com/channel/UCjjMieiOlSFf7jud0yhHQSg'
							},
							{
								text: 'Events',
								url: 'https://luma.com/PauseAIAustralia'
							}
						]
					}
				],
				title: 'Quoted by Parliament',
				text: [
					'When Parliament’s AI committee recommended at least ten times more funding for the AI Safety Institute, it quoted PauseAI Australia’s submissions. The all-volunteer team also met about 25 politicians or their offices, drafted Senate Estimates questions that government departments answered, and opened local groups in Sydney, Brisbane, Perth and South Australia.'
				],
				photos: [
					{
						file: 'australia.jpg',
						alt: 'Volunteers in Melbourne holding a large orange PAUSE AI banner, some wearing cardboard masks of tech executives',
						caption: 'Melbourne, September. Photo: PauseAI Australia'
					}
				]
			},
			{
				groups: [
					{
						name: 'Austria',
						isNew: true,
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.at'
							},
							{
								text: 'Events',
								url: 'https://luma.com/pauseAI_austria'
							}
						]
					}
				],
				title: 'A fast start in Vienna',
				text: [
					'PauseAI Austria only started in October, and is already meeting every week in Vienna, hosting public talks on AI risk and registering as an association, with its own website up and running. Next it’s taking the case to Austria’s MEPs and to the UN in Vienna.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Belgium',
						isNew: true,
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.be/'
							},
							{
								text: 'Events',
								url: 'https://luma.com/PauseAI.be'
							}
						]
					}
				],
				title: 'A team three times bigger',
				text: [
					'PauseAI Belgium tripled its active team, from 5 to 15, and held its first Brussels demonstration in September with 30 to 40 people. In a single quarter it sent 1,400 emails to decision-makers, and Brussels hosted February’s PauseCon for the whole federation.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Canada',
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.ca/en/'
							},
							{
								text: 'X',
								url: 'https://x.com/pauseaicanada'
							},
							{
								text: 'Bluesky',
								url: 'https://bsky.app/profile/pauseaicanada.bsky.social'
							},
							{
								text: 'Instagram',
								url: 'https://www.instagram.com/pauseaicanada/'
							},
							{
								text: 'Events',
								url: 'https://luma.com/calendar/cal-tsYv79s4aTQC16Q'
							}
						]
					}
				],
				title: 'From meetup to national organisation',
				text: [
					'PauseAI Canada started the year as a Montreal meetup and ends it as an incorporated national organisation, with groups in Montreal, Toronto and Ottawa and new ones in Vancouver and Calgary. 3,887 people signed its India AI Summit petition, and on 14 November about 50 marched in Montreal and another 50 in Toronto, the city’s first ever march.'
				],
				photos: [
					{
						file: 'canada.jpg',
						alt: 'Marchers in the rain in Montreal with PauseAI placards and a sign reading Stoppons l’IA',
						caption: 'Montreal, 14 November. Photo: Clara Lacasse'
					}
				]
			},
			{
				groups: [
					{
						name: 'Czech Republic',
						links: [
							{
								text: 'Website',
								url: 'https://www.pauseai.cz/'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/BbMwBxQWGjbJ97SLhzb9tP'
							},
							{
								text: 'Discord',
								url: 'https://discord.gg/4rZ2nGZB3r'
							}
						]
					}
				],
				title: 'MPs on the march',
				text: [
					'PauseAI Czech Republic quadrupled its active team, from 11 to 44, and its “Monday for Future” marches through Prague had Czech MPs among the speakers. It held a roundtable in Parliament with two MPs and an MEP, the national telecoms regulator asked it to draft an AI regulation proposal, and it helped PauseAI Slovakia get started next door.'
				],
				photos: [
					{
						file: 'czech.jpg',
						alt: 'Protesters with handmade signs gathered on a cobbled square in Prague in sunshine',
						caption: 'Prague, September. Photo: PauseAI Czech Republic'
					}
				]
			},
			{
				groups: [
					{
						name: 'France',
						links: [
							{
								text: 'Website',
								url: 'https://pauseia.fr'
							},
							{
								text: 'X',
								url: 'https://x.com/pause_ia'
							},
							{
								text: 'Discord',
								url: 'https://discord.gg/vyXGd7AeGc'
							}
						]
					}
				],
				title: 'A mayor on board',
				text: [
					'In France’s spring elections, 15 candidates signed Pause IA’s Charter for Mayors, and one of them is now a mayor. More than 30 public figures co-signed its op-ed in Le Nouvel Obs, and on 14 November it co-organised France’s first march for AI safety, with about 100 people in Paris.'
				],
				photos: [
					{
						file: 'france.jpg',
						alt: 'Pause IA marchers in Paris carrying a large orange PAUSE banner and signs reading Nous sommes au bord de la perte de contrôle',
						caption: 'Paris, 14 November. Photo: Pause IA'
					}
				]
			},
			{
				groups: [
					{
						name: 'Germany',
						links: [
							{
								text: 'Website',
								url: 'https://www.pause-ai.de/'
							},
							{
								text: 'X',
								url: 'https://x.com/pauseai_germany'
							},
							{
								text: 'Instagram',
								url: 'https://www.instagram.com/pause_ai_germany'
							},
							{
								text: 'TikTok',
								url: 'https://www.tiktok.com/@pauseai.germany'
							},
							{
								text: 'Linktree',
								url: 'https://linktr.ee/pauseai.germany'
							},
							{
								text: 'Events',
								url: 'https://lu.ma/pauseai_de'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/C7p9cdH41IE1MQwPHQLWCX'
							},
							{
								text: 'Discord',
								url: 'https://discord.gg/VuVVyJQ37M'
							}
						]
					}
				],
				title: '90+ Bundestag briefings',
				text: [
					'PauseAI Germany briefed more than 90 Bundestag offices across four parties, as well as a former chancellor. Since October, MPs have debated extinction risk in the Bundestag for the first time, and the Greens have put a temporary moratorium on AI training into their programme.',
					'152 professors, including a Fields Medallist, signed its appeal, and more than 150 priests and a bishop have signed the PauseAI statement. Its first Berlin protest, organised in three days, made Die Zeit and 13 other outlets, and the group grew from two local groups to 19.'
				],
				photos: [
					{
						file: 'germany.jpg',
						alt: 'Protesters with a PauseAI banner and German-language signs in front of the Brandenburg Gate',
						caption: 'Brandenburg Gate, 15 September. Photo: PauseAI Germany'
					}
				]
			},
			{
				groups: [
					{
						name: 'Ghana',
						isNew: true,
						links: []
					}
				],
				title: 'Laying the groundwork',
				text: [
					'PauseAI Ghana joined the federation this year and has started registering as an organisation. Its small team meets regularly as it lays the groundwork for a full launch in 2027.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Hungary',
						isNew: true,
						links: []
					}
				],
				title: 'Just in time for 2027',
				text: [
					'PauseAI Hungary held a well-attended first country call on 22 December and now has its own national lead, ready to join PauseAI’s campaigns in 2027.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'India',
						isNew: true,
						links: [
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/JnlRNLPmwTGJASNNB44RN3'
							}
						]
					}
				],
				title: 'A stand at EA Summit Bengaluru',
				text: [
					'PauseAI India only had a country lead from November, and already has 15 to 20 volunteers and a first call of about 30 people. In December it ran a publicity stand at EA Summit Bengaluru, and next it’s heading out for street interviews on what people really think about AI.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Ireland',
						isNew: true,
						links: [
							{
								text: 'Website',
								url: 'https://pauseaiireland.com/'
							},
							{
								text: 'X',
								url: 'https://x.com/PauseaiIre'
							},
							{
								text: 'Bluesky',
								url: 'https://bsky.app/profile/pauseaiire.bsky.social'
							},
							{
								text: 'Instagram',
								url: 'https://www.instagram.com/pauseai_ireland/'
							},
							{
								text: 'TikTok',
								url: 'https://www.tiktok.com/@pauseai_ireland'
							},
							{
								text: 'Facebook',
								url: 'https://www.facebook.com/profile.php?id=61594171837866'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/KCA0ZFptOKS03dhqmnfDjn'
							}
						]
					}
				],
				title: '230 politicians emailed',
				text: [
					'PauseAI Ireland started from scratch and hit the ground running: in its first quarter a team of six emailed 230 politicians, wrote to Ireland’s new AI Office and had two parliamentary questions asked on its behalf. It now has a website, five social channels, a petition and a wave of new volunteers ready for a big 2027.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Israel',
						isNew: true,
						links: []
					}
				],
				title: 'A strong first meeting',
				text: ['PauseAI Israel’s first meeting drew 17 people.'],
				photos: []
			},
			{
				groups: [
					{
						name: 'Italy',
						links: [
							{
								text: 'Website',
								url: 'https://www.pauseai.it/'
							},
							{
								text: 'Instagram',
								url: 'https://www.instagram.com/pauseai.italia/'
							},
							{
								text: 'LinkedIn',
								url: 'https://www.linkedin.com/company/pauseai-italia'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/Cue9aeK6kpJFoDxT3xV9Zx'
							}
						]
					}
				],
				title: 'From nine volunteers to a weekly podcast',
				text: [
					'PauseAI Italia started the year with nine volunteers and no public events. By the summer it was sending more than 700 emails a quarter to MEPs, it partnered with WeMove Europe on a petition with more than 88,000 signatures, and La Verità named it the most significant AI safety presence in Italy. It has now launched [_L’Ultima Domanda_](https://youtube.com/@ultimadomandapodcast), a weekly video podcast.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Japan',
						isNew: true,
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.jp/'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/Kgl95eeW4AiENrl9g5kBHh'
							}
						]
					}
				],
				title: 'First protest, global headlines',
				text: [
					'Within days of launching, PauseAI Japan was on national TV, with its lead interviewed on ABEMA News. On 6 December about 30 people marched through Tokyo calling for an international AI treaty, photographed by Reuters and covered by Al Jazeera and the Guardian.'
				],
				photos: [
					{
						file: 'japan.jpg',
						alt: 'Akira Hayashi being interviewed on ABEMA News, with an on-screen caption in Japanese naming him as the head of PauseAI Japan',
						shape: '16 / 9',
						caption:
							'Akira Hayashi on [ABEMA News](https://www.youtube.com/watch?v=JJQMWiOvhzI), September. Image: ABEMA News'
					}
				]
			},
			{
				groups: [
					{
						name: 'Kenya',
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.co.ke/'
							},
							{
								text: 'X',
								url: 'https://x.com/Pauseaikenya'
							}
						]
					}
				],
				title: 'A protest at the ICT Ministry',
				text: [
					'On 25 September more than 45 people protested outside Kenya’s ICT Ministry in Nairobi to deliver a petition for a moratorium on unregulated advanced AI, and the team hand-delivered letters to eight elected representatives. PauseAI Kenya is now a registered organisation with an elected board, and with a national AI Bill about to be drafted, it’s ready for 2027.'
				],
				photos: [
					{
						file: 'kenya.jpg',
						alt: 'PauseAI Kenya volunteers in orange vests holding a PauseAI Kenya sign and a handwritten placard reading Build what you can control',
						caption: 'Nairobi, 25 September. Photo: PauseAI Kenya'
					}
				]
			},
			{
				groups: [
					{
						name: 'Netherlands',
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.nl'
							},
							{
								text: 'Instagram',
								url: 'https://www.instagram.com/pauseainederland/'
							},
							{
								text: 'Events',
								url: 'https://luma.com/calendar/cal-0dMbO8NmMCgRASa'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/EOGvhoPCiCqDqwuf9JUxtB'
							}
						]
					}
				],
				title: 'Off to a flying start',
				text: [
					'Starting with very little to build on, PauseAI Netherlands grew its active team from 10 to 18 and was meeting a dozen decision-makers a quarter by the summer. It brought AI experts, including Stuart Russell, to brief Dutch MPs at a parliamentary breakfast, and in December more than 100 people filled Amsterdam’s Dam Square to hear around ten speakers.'
				],
				photos: [
					{
						file: 'nl-dam.jpg',
						alt: 'Protesters with handmade signs marching across Amsterdam’s Dam Square in front of the Royal Palace',
						caption: 'Dam Square, Amsterdam, 13 December. Photo: TwenZoe'
					}
				]
			},
			{
				groups: [
					{
						name: 'Nigeria',
						links: [
							{
								text: 'Facebook',
								url: 'https://www.facebook.com/profile.php?id=61585704817897'
							},
							{
								text: 'LinkedIn',
								url: 'https://www.linkedin.com/company/pauseai-nigeria/'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/L4o2IiOX1HI2GWQi0J9ZJv'
							}
						]
					}
				],
				title: 'Nearly official',
				text: [
					'PauseAI Nigeria’s name has been approved and published in two national newspapers, so it can soon register as an official organisation. Its first meetup, online in August, drew 15 people.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Norway',
						isNew: true,
						links: []
					}
				],
				title: 'Back up and running',
				text: [
					'PauseAI Norway restarted this year under a new national lead, and its first country call, in December, drew strong interest from people keen to get things going in Norway.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Poland',
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.pl/'
							}
						]
					},
					{
						name: 'Romania',
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.ro/'
							},
							{
								text: 'Facebook',
								url: 'https://www.facebook.com/people/Pause-AI-Romania/61581783381263/'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/EtjHxEL6eEHIRoRJEpRVfc'
							}
						]
					}
				],
				title: 'Every MP heard from us',
				text: [
					'With a team of seven, PauseAI Poland emailed every member of parliament twice, appealed directly to the president and met Magdalena Biejat, the Senate’s Vice Marshal. It also made the case in an [op-ed in Rzeczpospolita](https://www.rp.pl/publicystyka/art44922421-maya-ozbayoglu-gigafabryka-ai-to-gigaodpowiedzialnosc).',
					'PauseAI Romania wrote to every MP and senator, the relevant ministers and the president, met MPs at the Palace of Parliament, and has an MP’s agreement to host a roundtable on AI risk in Parliament. Since October, 13 university professors have signed the PauseAI statement.'
				],
				photos: [
					{
						file: 'poland.jpg',
						alt: 'Three PauseAI Poland volunteers smiling beside the Polish Senate’s nameplate in Warsaw',
						caption: 'The Senate, Warsaw. Photo: Maya Ozbayoglu'
					},
					{
						file: 'romania.jpg',
						alt: 'Two PauseAI Romania members with an MP at the Palace of Parliament, in front of Romanian, EU and NATO flags',
						caption: 'Palace of Parliament, Bucharest. Photo: PauseAI Romania'
					}
				]
			},
			{
				groups: [
					{
						name: 'Portugal',
						isNew: true,
						links: []
					}
				],
				title: 'A first country call',
				text: [
					'PauseAI Portugal held its first country call in December and now has its own national lead, ready to build in 2027.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Serbia',
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.rs/'
							},
							{
								text: 'Facebook',
								url: 'https://www.facebook.com/PauseAISerbia'
							},
							{
								text: 'LinkedIn',
								url: 'https://www.linkedin.com/company/pauseai-serbia'
							}
						]
					}
				],
				title: 'An NGO with a press partner',
				text: [
					'PauseAI Serbia set itself up as an NGO this year, launched its website and partnered with a journalists’ association. It also publicly called for transparency on the government’s “Serbian LLM” project.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'South Korea',
						isNew: true,
						links: [
							{
								text: 'KakaoTalk (Korean)',
								url: 'https://open.kakao.com/o/gFH2MgRi'
							},
							{
								text: 'KakaoTalk (English)',
								url: 'https://open.kakao.com/o/pnOIX4Xi'
							}
						]
					}
				],
				title: '59,000 views and counting',
				text: [
					'PauseAI South Korea joined this year and has grown to a community of about 40 over three online meetings. A [YouTube video about the group](https://youtu.be/e-iJMQzCeks) has passed 59,000 views.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Spain',
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.es'
							},
							{
								text: 'X',
								url: 'https://x.com/ESPauseAI'
							},
							{
								text: 'Newsletter',
								url: 'https://pauseaispanish.substack.com/'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/KEgD22LEo6xEVvjH4fD8br'
							}
						]
					}
				],
				title: 'First protest in Madrid',
				text: [
					'PauseAI Spain more than doubled its active volunteers, from 8 to 20, and held its first protest, in Madrid’s Puerta del Sol. It met an MEP and six MPs, built [a site comparing the parties’ AI proposals](https://iaenlasurnas.es) when elections were called, and was interviewed by El Mundo and Página 12 and given 40 minutes on Capital Radio.'
				],
				photos: [
					{
						file: 'spain.jpg',
						alt: 'A protester in Madrid’s Puerta del Sol holding a hand-lettered sign reading No a un mundo sin humanos',
						caption: 'Puerta del Sol, Madrid, 21 November. Photo: Pablo Aguilera'
					}
				]
			},
			{
				groups: [
					{
						name: 'Sweden',
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.se/'
							},
							{
								text: 'Instagram',
								url: 'https://www.instagram.com/pauseai_sverige'
							},
							{
								text: 'Facebook',
								url: 'https://www.facebook.com/pauseaisverige'
							},
							{
								text: 'Events',
								url: 'https://luma.com/PauseAI-Sweden'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/JL1WAcK5KRW9MrqRhnElKN'
							}
						]
					}
				],
				title: 'From 20 people to 700',
				text: [
					'Two months after a demonstration of about 20 people, around 700 filled Stockholm’s Medborgarplatsen, with speakers including Jonas von Essen and 19-year-old volunteer Paula Lagos. SVT, TV4, Sveriges Radio and Sweden’s biggest newspapers all covered it. More than 650 people have signed up this year, and the whole thing is volunteer-run.'
				],
				photos: [
					{
						file: 'sweden.jpg',
						alt: 'A large crowd in winter coats with placards gathered around speakers at Medborgarplatsen, Stockholm',
						caption: 'Medborgarplatsen, Stockholm, 5 December. Photo: Viktor Wallström'
					}
				]
			},
			{
				groups: [
					{
						name: 'Switzerland',
						isNew: true,
						links: [
							{
								text: 'Website',
								url: 'https://pause-ai.ch/'
							},
							{
								text: 'Instagram (English and French)',
								url: 'https://www.instagram.com/pauseai_ch'
							},
							{
								text: 'Instagram (German)',
								url: 'https://www.instagram.com/pauseai_ch_deutschschweiz/'
							},
							{
								text: 'Events',
								url: 'https://luma.com/pauseai-ch'
							},
							{
								text: 'WhatsApp group',
								url: 'https://chat.whatsapp.com/BKt0uKPVLDKFLomW4CrTVH'
							}
						]
					}
				],
				title: 'On national TV',
				text: [
					'PauseAI Switzerland doubled its community to about 100 this year, appeared on RTS’s Mise au point and sent its own input to the Geneva AI summit.'
				],
				photos: []
			},
			{
				groups: [
					{
						name: 'Uganda',
						isNew: true,
						links: []
					}
				],
				title: 'Launched across its universities',
				text: [
					'PauseAI Uganda launched in October with an event that reached students across the country’s universities. Four MPs have since agreed to carry its petition to the Speaker of Parliament, and the group is part-way through registering as an organisation.'
				],
				photos: [
					{
						file: 'uganda.jpg',
						alt: 'A student holding a PauseAI Uganda photo frame reading Let’s use AI responsibly',
						caption: 'University launch, 18 October. Photo: PauseAI Uganda'
					}
				]
			},
			{
				groups: [
					{
						name: 'United Kingdom',
						links: [
							{
								text: 'Website',
								url: 'https://pauseai.uk/'
							},
							{
								text: 'X',
								url: 'https://x.com/PauseAI_UK'
							},
							{
								text: 'Instagram',
								url: 'https://instagram.com/pauseai_uk'
							},
							{
								text: 'TikTok',
								url: 'https://tiktok.com/@pauseai_uk'
							},
							{
								text: 'Facebook',
								url: 'https://www.facebook.com/people/Pause-AI-UK/61587358827177/'
							},
							{
								text: 'LinkedIn',
								url: 'https://www.linkedin.com/company/pauseai-uk/'
							},
							{
								text: 'Events',
								url: 'https://lu.ma/pauseai.uk'
							},
							{
								text: 'WhatsApp group',
								url: 'https://pauseai.uk/whatsapp'
							}
						]
					}
				],
				title: 'The biggest AI safety protest ever',
				text: [
					'Around 1,000 people marched to Downing Street in PauseAI UK’s March Against AI Extinction, the biggest AI safety protest ever, with photos carried in the New York Times. It also organised an emergency Downing Street protest in four days, hosted PauseCon London for the whole federation, and took the case into Parliament with two lobby days and a Westminster conference.'
				],
				photos: [
					{
						file: 'uk.jpg',
						alt: 'Marchers behind an orange PauseAI banner in central London',
						caption: 'London, 21 November. Photo: PauseAI UK'
					}
				]
			},
			{
				groups: [
					{
						name: 'United States (People For a Pause)',
						isNew: true,
						links: [
							{
								text: 'Website',
								url: 'https://peopleforapause.net/'
							},
							{
								text: 'Events',
								url: 'https://luma.com/pfp'
							}
						]
					}
				],
				title: 'PauseAI’s US partner',
				text: [
					'People For a Pause got off the ground this year. It now has three active local groups, with more forming: its Washington DC group has held two protests, including its launch protest, and its New York group recently held its first. PfP has run workshops on meeting members of Congress, some members have already spoken to newly elected members, and it is building its national teams.',
					'In 2027, PfP will help anyone who wants to start a local group to pause AI, even outside big cities. If you’re in the US, [join People For a Pause](https://peopleforapause.net/join/) and bring your friends.'
				],
				photos: [
					{
						file: 'pfp-dc.jpg',
						alt: 'People For a Pause protesters on Freedom Plaza in Washington DC holding a PAUSE AI NOW banner and handmade signs',
						caption: 'Washington DC. Photo: Ben Aybar'
					}
				]
			}
		]
	},

	hellos: {
		title: 'A quick hello from some of our newbies…',
		items: [
			{
				greeting: 'Greetings from Uganda',
				photo: {
					file: 'new-uganda.jpg',
					alt: 'Two students smiling inside a PauseAI Uganda photo frame reading Let’s use AI responsibly',
					caption: 'PauseAI Uganda’s university launch, 18 October. Photo: PauseAI Uganda'
				}
			},
			{
				greeting: 'Greetings from Dublin',
				photo: {
					file: 'new-ireland-crop.jpg',
					alt: 'A protester in Dublin holding up an orange placard reading Not their data, not their power, Pause AI',
					caption: 'Dublin, 7 November. Photo: Lauren Martin'
				}
			},
			{
				greeting: 'Greetings from India',
				photo: {
					file: 'new-india-workshop.jpg',
					alt: 'People talking around a table beside a PauseAI India poster at EA Summit Bengaluru',
					caption: 'PauseAI India’s workshop at EA Summit Bengaluru. Photo: PauseAI India'
				}
			}
		],
		question: 'Your country next?',
		link: { text: 'Start a group', url: 'https://pauseai.info' }
	},

	moments: {
		title: 'Some of 2026’s top moments',
		// In date order. The one marked `feature` fills the width of the page.
		items: [
			{
				when: 'Feb',
				title: 'PauseCon Brussels',
				text: '80 organisers from 15 countries trained together and filled a European Parliament conference with Stuart Russell. Twelve groups also pressed their governments ahead of the India AI Summit.',
				stat: {
					value: '80',
					label: 'organisers trained in Brussels'
				},
				photos: [
					{
						file: 'brussels-hd.jpg',
						alt: 'A crowd on a Brussels square behind a large white PauseAI banner',
						caption: 'Near the European Parliament. Photo: Jonathan'
					}
				]
			},
			{
				when: 'Feb',
				title: 'London’s biggest anti-AI protest yet',
				text: 'On 28 February PauseAI UK and Pull the Plug led a couple of hundred people through King’s Cross, home to the UK offices of OpenAI, Meta and Google DeepMind. MIT Technology Review called it London’s biggest-ever anti-AI protest.',
				stat: {
					value: '100s',
					label: 'marching past OpenAI, Meta and DeepMind'
				},
				note: 'Coverage: [MIT Technology Review](https://www.technologyreview.com/2026/03/02/1133814/i-checked-out-londons-biggest-ever-anti-ai-protest/)',
				photos: []
			},
			{
				when: 'Mar',
				title: 'A charter for mayors',
				text: 'In France’s municipal elections, 15 candidates signed Pause IA’s Charter for Mayors. One of them is now a mayor.',
				stat: {
					value: '15',
					label: 'mayoral candidates sign up'
				},
				photos: [
					{
						file: 'france-eiffel.jpg',
						alt: 'A Pause IA marcher holding a placard reading Nous sommes au bord de la perte de contrôle, with the Eiffel Tower behind',
						position: '50% 30%',
						caption: 'Pause IA in Paris, November. Photo: Pause IA'
					}
				]
			},
			{
				when: 'Spring',
				title: '“AI is not just coming for your job”',
				text: 'Groups took the campaign to decision-makers at home: 110 meetings, 37 new partners and 168 stories from people already feeling AI’s impact, in the spring quarter alone.',
				stat: {
					value: '110',
					label: 'meetings in one quarter'
				},
				photos: [
					{
						file: 'uk-westminster-june.jpg',
						alt: 'A group of PauseAI UK volunteers with visitor lanyards on the steps of Westminster Hall',
						position: '50% 60%',
						caption: 'PauseAI UK lobby day at Westminster, June. Photo: PauseAI UK'
					}
				]
			},
			{
				when: 'Summer',
				title: 'A summer in the press',
				text: 'The Observer’s “The People vs AI” series, La Verità naming PauseAI Italia Italy’s leading AI safety voice, a GB News debate on shutting AI down, the New Statesman’s “The anti-AI revolt is here”, and PauseAI Germany on Deutschlandfunk.',
				stat: {
					value: '5',
					label: 'national outlets in three countries'
				},
				note: 'May to August',
				photos: []
			},
			{
				when: 'Aug',
				title: 'Marching to Prague Castle',
				text: 'PauseAI Czech Republic’s first “Monday for Future” march, on 31 August, ended at Prague Castle with Czech MPs among the speakers. Two more followed, the latest on 13 December.',
				stat: {
					value: '3',
					label: 'Prague marches since August'
				},
				photos: [
					{
						file: 'czech.jpg',
						alt: 'Protesters with handmade signs gathered on a cobbled square in Prague',
						caption: 'Prague, September. Photo: PauseAI Czech Republic'
					}
				]
			},
			{
				when: 'Sept',
				title: 'PauseCon London',
				text: '85 organisers from 20 countries, followed by a panel in Parliament with Stuart Russell, Dame Chi Onwurah and Brando Benifei MEP.',
				stat: {
					value: '85',
					label: 'organisers in London'
				},
				photos: [
					{
						file: 'pausecon-hd.jpg',
						alt: 'A large group of organisers, many in orange PauseAI T-shirts, cheering at PauseCon London',
						caption: 'Photo: John Sherman'
					}
				]
			},
			{
				when: 'Sept',
				title: 'An emergency protest at Downing Street',
				text: 'After an Anthropic researcher put the chance of AI killing everyone within a decade at more than 10%, PauseAI UK brought around 100 people to Downing Street on 16 September. ITV, Channel 4 and the Guardian covered it.',
				stat: {
					value: '4',
					label: 'days to organise'
				},
				photos: [
					{
						file: 'uk-downing.jpg',
						alt: 'Protesters with placards and a PauseAI banner at the gates of Downing Street',
						caption: 'Downing Street. Photo: PauseAI UK'
					}
				]
			},
			{
				when: 'Sept',
				title: 'A Global Week of Action',
				text: 'Protests from Berlin and London to Melbourne, Montreal and Washington DC, and sign-ups more than doubled.',
				stat: {
					value: '12',
					label: 'cities in one week'
				},
				photos: [
					{
						file: 'germany.jpg',
						alt: 'Protesters with a PauseAI banner in front of the Brandenburg Gate',
						caption: 'Brandenburg Gate, Berlin, September. Photo: PauseAI Germany'
					},
					{
						file: 'australia.jpg',
						alt: 'Volunteers in Melbourne holding a large orange PAUSE AI banner',
						caption: 'Melbourne, September. Photo: PauseAI Australia'
					}
				]
			},
			{
				when: 'Sept',
				title: 'A protest at the ICT Ministry',
				text: 'In Nairobi, more than 45 people from PauseAI Kenya protested outside the ICT Ministry to deliver a petition calling for a moratorium on unregulated advanced AI.',
				stat: {
					value: '45+',
					label: 'protesting at the ICT Ministry'
				},
				photos: [
					{
						file: 'new-kenya.jpg',
						alt: 'PauseAI Kenya volunteers in orange vests holding PauseAI placards',
						position: '50% 12%',
						caption: 'Photo: PauseAI Kenya'
					}
				]
			},
			{
				when: 'Autumn',
				title: 'PauseAI reaches Asia',
				text: 'South Korea and Japan became PauseAI’s first groups in Asia, and Japan was on national TV within days.',
				stat: {
					value: '2',
					label: 'first groups in Asia'
				},
				photos: [
					{
						file: 'japan.jpg',
						alt: 'Akira Hayashi being interviewed on ABEMA News, with an on-screen caption in Japanese naming him as the head of PauseAI Japan',
						shape: '16 / 9',
						caption: 'PauseAI Japan on ABEMA News, September. Image: ABEMA News'
					}
				]
			},
			{
				when: 'Nov',
				title: 'The biggest AI safety protest ever',
				text: 'Treaty marches in Paris, Berlin, Hamburg, Toronto and Montreal, then around 1,000 people marching to Downing Street in London.',
				stat: {
					value: '1,000+',
					label: 'marching on Downing Street'
				},
				photos: [
					{
						file: 'uk-nov.jpg',
						alt: 'Marchers with PauseAI placards filling Regent Street in London on 21 November',
						caption: 'Regent Street, London, 21 November. Photo: PauseAI UK'
					},
					{
						file: 'france.jpg',
						alt: 'Pause IA marchers in Paris with a large orange PAUSE banner',
						caption: 'Paris, 14 November. Photo: Pause IA'
					},
					{
						file: 'canada.jpg',
						alt: 'Marchers in the rain in Montreal with PauseAI placards',
						caption: 'Montreal, 14 November. Photo: Clara Lacasse'
					}
				],
				feature: true
			},
			{
				when: 'Dec',
				title: 'Winter on the streets',
				text: 'PauseAI Japan’s first march in Tokyo, around 700 people in Stockholm, and more than 100 on Amsterdam’s Dam Square.',
				stat: {
					value: '700',
					label: 'in Stockholm, in December'
				},
				photos: [
					{
						file: 'sweden.jpg',
						alt: 'A large crowd in winter coats at Medborgarplatsen, Stockholm',
						caption: 'Stockholm, 5 December. Photo: Viktor Wallström'
					},
					{
						file: 'nl-dam.jpg',
						alt: 'Protesters marching across Amsterdam’s Dam Square',
						caption: 'Dam Square, Amsterdam, 13 December. Photo: TwenZoe'
					}
				]
			}
		],
		last: { when: '2027', title: 'The year we achieve a pause?' }
	},

	news: {
		title: 'The movement asking the world to slow down is speeding up!',
		hits: { value: '130+', label: 'media hits since April, from local papers to national TV*' },
		stories: [
			{
				place: 'Stockholm',
				title: 'Swedes swap fika for placards',
				text: 'Around 700 people gathered in Stockholm in December, and [SVT](https://www.svt.se/nyheter/lokalt/stockholm/demonstration-i-stockholm-mot-ai-utvecklingen), [TV4](https://tv4.se/artikel/6zXnbEaNnC4OKmpTZG0gTE/kraever-paus-i-ai-utvecklingen-kaenns-vaeldigt-akut), [Sveriges Radio](https://www.sverigesradio.se/artikel/hundratals-demonstrerade-mot-ai-utvecklingen-kraver-paus) and Sweden’s biggest papers all turned up.'
			},
			{
				place: 'Downing Street',
				title: 'ITV and Channel 4 at Downing Street',
				text: 'PauseAI UK pulled together an emergency protest in four days. [ITV](https://www.youtube.com/shorts/TFxdevKHM8s), [Channel 4](https://www.youtube.com/shorts/2JRtI-dDwgc) and [the Guardian](https://www.theguardian.com/technology/2026/sep/18/a-critical-moment-concern-uk-is-not-up-to-speed-in-acting-on-ai-risks) were there; AP and AFP later photographed the London march for papers including the New York Times.'
			},
			{
				place: 'Tokyo',
				title: 'Japan on national TV within days',
				text: 'Akira was on [ABEMA News](https://www.youtube.com/watch?v=JJQMWiOvhzI) about three days after becoming PauseAI Japan’s lead. Its first march on 6 December was covered by Reuters, Al Jazeera and the Guardian.'
			},
			{
				place: 'Switzerland · RTS',
				title: 'Swiss lead makes it onto national TV',
				text: 'Guillaume, who leads PauseAI Switzerland, appeared on RTS’s [Mise au point](https://www.rts.ch/play/tv/-/video/-?urn=urn%3Arts%3Avideo%3Ad87e022f-1c01-3f6a-8474-62ea81128a24) in November, urging that AI’s risks be taken seriously and that more people need to know about them.'
			},
			{
				place: 'Paris',
				title: 'French mayoral candidates sign up',
				text: 'In the spring’s municipal elections, 15 candidates signed Pause IA’s Charter for Mayors, and one of them is now a mayor. France 3, France Culture and Contexte covered it, and more than 30 public figures co-signed Pause IA’s op-ed in Le Nouvel Obs.'
			},
			{
				place: 'Italy',
				title: 'La Verità names Italy’s top AI-safety voice',
				text: 'In June the national daily La Verità named PauseAI Italia the most significant AI-safety presence in Italy. Now it makes its own media too, with a weekly video podcast, [L’Ultima Domanda](https://youtube.com/@ultimadomandapodcast).'
			},
			{
				place: 'Seoul',
				title: 'South Korea video passes 59,000 views',
				text: 'A [YouTube video](https://youtu.be/e-iJMQzCeks) featuring PauseAI South Korea has passed 59,000 views, just months after the group got started.'
			},
			{
				place: 'Germany · ARD',
				title: 'ARD’s Monitor films PauseAI Germany',
				text: 'ARD’s political magazine Monitor filmed PauseAI Germany flyering for its report on the race to superintelligence, which has nearly 240,000 views on YouTube.'
			}
		],
		outletsLabel: 'As seen on',
		outlets: [
			{
				name: 'Reuters'
			},
			{
				name: 'SVT',
				url: 'https://www.svt.se/nyheter/lokalt/stockholm/demonstration-i-stockholm-mot-ai-utvecklingen'
			},
			{
				name: 'ITV',
				url: 'https://www.youtube.com/shorts/TFxdevKHM8s'
			},
			{
				name: 'Channel 4',
				url: 'https://www.youtube.com/shorts/2JRtI-dDwgc'
			},
			{
				name: 'Die Zeit',
				url: 'https://www.zeit.de/digital/internet/2026-09/pauseai-demonstration-berlin-ki-entwicklung'
			},
			{
				name: 'The Guardian',
				url: 'https://www.theguardian.com/technology/2026/sep/18/a-critical-moment-concern-uk-is-not-up-to-speed-in-acting-on-ai-risks'
			},
			{
				name: 'AP',
				url: 'https://www.bta.bg/bg/galleries/world/540045'
			},
			{
				name: 'AFP'
			},
			{
				name: 'The New York Times'
			},
			{
				name: 'ABEMA',
				url: 'https://www.youtube.com/watch?v=JJQMWiOvhzI'
			},
			{
				name: 'TV4',
				url: 'https://tv4.se/artikel/6zXnbEaNnC4OKmpTZG0gTE/kraever-paus-i-ai-utvecklingen-kaenns-vaeldigt-akut'
			},
			{
				name: 'Sveriges Radio',
				url: 'https://www.sverigesradio.se/artikel/hundratals-demonstrerade-mot-ai-utvecklingen-kraver-paus'
			},
			{
				name: 'BBC'
			},
			{
				name: 'Deutschlandfunk'
			},
			{
				name: 'ARD'
			},
			{
				name: 'The Observer',
				url: 'https://shows.acast.com/endgame-can-we-live-with-artificial-general-intelligence/episodes/the-people-vs-ai'
			},
			{
				name: 'Wall Street Journal'
			},
			{
				name: 'El Mundo',
				url: 'https://www.elmundo.es/papel/lideres/2026/09/29/6ab2c1dafc6c836f688b45ae.html'
			},
			{
				name: 'Rzeczpospolita',
				url: 'https://www.rp.pl/publicystyka/art44922421-maya-ozbayoglu-gigafabryka-ai-to-gigaodpowiedzialnosc'
			},
			{
				name: 'RTS',
				url: 'https://www.rts.ch/play/tv/-/video/-?urn=urn%3Arts%3Avideo%3Ad87e022f-1c01-3f6a-8474-62ea81128a24'
			},
			{
				name: 'GB News',
				url: 'https://www.instagram.com/p/DdrlqaNOraN/'
			},
			{
				name: 'TalkTV'
			},
			{
				name: 'Al Arabiya'
			},
			{
				name: 'New Statesman'
			},
			{
				name: 'Aftonbladet',
				url: 'https://www.aftonbladet.se/nyheter/a/yzROLa/paula-19-engagerar-sig-mot-ai-har-spelat-ut-alla-vara-kort'
			},
			{
				name: 'Expressen',
				url: 'https://www.expressen.se/nyheter/sverige/demonstrerar-mot-ai-ar-orolig/'
			},
			{
				name: 'SvD',
				url: 'https://www.svd.se/a/7PKdkK/demonstration-mot-ai-i-stockholm-och-malmo-paula-vill-pausa-utvecklingen'
			},
			{
				name: 'Anadolu',
				url: 'https://aa.com.tr/en/artificial-intelligence/-risk-of-human-extinction-london-protesters-demand-limits-on-advanced-ai/4135571'
			},
			{
				name: 'Türkiye Today',
				url: 'https://www.turkiyetoday.com/region/hundreds-march-to-downing-street-with-a-warning-on-ai-3232969'
			},
			{
				name: 'IBTimes UK',
				url: 'https://www.ibtimes.co.uk/london-protesters-demand-tougher-advanced-ai-controls-1820296'
			}
		],
		note: '* Counted from April, when groups’ reports added media hits, to mid-December. October to December reports aren’t in yet, so the real total is higher.'
	},

	teams: {
		title: 'The teams behind the federation',
		intro:
			'None of these wins happen without the people who welcome newcomers, find the money and keep the systems running.',
		items: [
			{
				name: 'Organising',
				text: 'The Organising team ran our global campaigns, from the India AI Summit push to September’s Week of Action, trained 165 organisers at two PauseCons, and helped PauseAI grow from 15 groups to 29 with new guidance and resources.'
			},
			{
				name: 'Infrastructure',
				text: 'The Infrastructure team gave volunteers [Action Hub](https://action.pauseai.info), built PauseAI’s own supporter database and the UK’s lobby-day and email-your-MP tools, and is building and adopting tools to help with activities like tracking interactions with politicians, greeting new members, and making [flyers and posters](https://pauseai.info/tools/materials) for their group.'
			},
			{
				name: 'Communications',
				text: 'The Communications team built a toolkit any group can pick up: a comms basics guide, a shared photo and video library, a guide to filming demonstrations, a free Canva Pro team and a refreshed brand kit. For the November marches it coordinated coverage across cities and wrote the press releases.'
			},
			{
				name: 'Fundraising',
				text: 'The Fundraising team worked hard all year to help PauseAI grow, applying to funder after funder and securing our largest grant yet, from the Survival and Flourishing Fund.'
			},
			{
				name: 'Onboarding',
				text: 'When sign-ups more than doubled in September, volunteer hosts ran welcome sessions twice a fortnight across time zones and answered three to five new volunteers a day. Next: a four-week course in Action Hub to turn newcomers into active members.'
			}
		]
	},

	next: {
		title: 'Coming up in 2027',
		items: [
			'Two PauseCons, including our biggest yet',
			'More multi-day actions, bringing groups onto the streets together',
			'PauseAI UK’s March to Freeze AI in London, Saturday 13 March',
			'A joint Nordic day of action from Sweden and Denmark',
			'A parliamentary roundtable on AI risk in Romania',
			'The People’s Demand for a Pause campaign',
			'A brand-new pauseai.info, with translations so groups can bring it home',
			'Regional councils, so neighbouring groups can plan and act together',
			'Even more new groups around the world'
		]
	},

	closing: {
		title: 'Thank you to every volunteer who made 2026 happen.',
		text: 'Wherever you are, and whatever you celebrate, we hope you get some rest before an even bigger year. See you in 2027.',
		question: 'Want to start or join a group where you live?',
		link: { text: 'Join PauseAI', url: 'https://pauseai.info' },
		// Shown whole at every width, so people at the edges stay in view.
		photo: {
			file: 'pausecon-hd.jpg',
			alt: 'A large group of organisers, many in orange PauseAI T-shirts, cheering at PauseCon London',
			caption: 'PauseCon London, September. Photo: John Sherman'
		},
		share: {
			question: 'Proud of your group’s year?',
			text: 'Share this page with your volunteers, partners and anyone who should see what PauseAI did in 2026.',
			button: 'Copy link to share'
		}
	}
}
