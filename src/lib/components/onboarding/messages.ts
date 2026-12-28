import { inCountry } from './inCountry'

// Hardcoded translations for the onboarding embed.
// This is a temporary local alternative to paraglide-based localisation, which
// requires the private l10n cage (PauseAI/paraglide) to compile translations
// into the runtime. Until that access is available, translations live here and
// are reviewable/shippable via normal PRs.

// The chapter-sharing question (chapterShare.ts) and the copy that follows its
// answer. `chapter` is the chapter's name, or null where the country has none yet.
// The question's text is stored on the person's record as what they were shown, so
// a change here changes what new records hold. When a wording naming a chapter
// changes, add the old one to retiredChapterWordings below.
interface ChapterShareMessages {
	onboarding_chapter_loading: string
	// Where the chapter list couldn't be loaded and a chapter answer is needed: the
	// form holds the signup and offers to try again (ChapterListUnavailable).
	onboarding_chapter_lookup_failed: string
	onboarding_chapter_retry: string
	onboarding_chapter_section_label: string
	onboarding_chapter_heading: (chapter: string) => string
	onboarding_chapter_body: (chapter: string) => string
	// /subscribe's explanation: its Yes also covers chapter email, so it says so.
	onboarding_chapter_subscribe_body: (chapter: string) => string
	onboarding_chapter_yes: (chapter: string) => string
	// The chapter-site checkbox's label and the line under it (chapterShare.ts,
	// 'chapter-site'), stored together as its wording.
	onboarding_chapter_site_label: (chapter: string) => string
	onboarding_chapter_site_body: (chapter: string) => string
	onboarding_chapter_subscribe_heading: (chapter: string) => string
	onboarding_chapter_subscribe_yes: (chapter: string) => string
	onboarding_chapter_none_heading: (country: string) => string
	onboarding_chapter_none_body: (country: string) => string
	onboarding_chapter_none_yes: string
	onboarding_chapter_none_subscribe_heading: (country: string) => string
	onboarding_chapter_none_subscribe_yes: string
	onboarding_chapter_no: string
	// The chapter email box (chapterShare.ts, 'box'): its label, which names the chapter
	// as the sender, and, for a chapter that is its own legal entity and off its own
	// site, the line under it saying its details are passed to it.
	// Stored together as its wording, so a change here changes what new records hold:
	// change CONSENT_VERSION (options.ts) with it.
	onboarding_chapter_box_label: (chapter: string) => string
	onboarding_chapter_box_body: (chapter: string) => string
	// Shown when the server asks for the boxes again (a row picked up again).
	onboarding_check_choices: string
	// Stored, never shown, where no box was shown because the country has no named
	// chapter.
	onboarding_chapter_box_none: (country: string) => string
	// Stored, never shown, where no box was shown because the chapter list could not
	// be read.
	onboarding_chapter_box_unavailable: (country: string) => string
	// The line under a chapter's box where its country's rules ask for the chapter's
	// contact details (CHAPTER_CONTACT_PAGES: PauseAI Canada, CASL): the text around its
	// two links, the contact page and the privacy policy (Harry, 28 Dec). Stored with
	// the box's wording.
	onboarding_chapter_contact: (chapter: string) => {
		before: string
		contact: string
		between: string
		privacy: string
		after: string
	}
	// The contact line with the email boxes where a country's rules ask for one
	// (contactLineFor: Canada, CASL): the text before the policy link, and its name.
	// Stored as the last line of the chapter wording. Change CONSENT_VERSION with it.
	onboarding_country_contact_lead: string
	onboarding_country_contact_policy: string
	// The box shown in the chapter's place where the country has no chapter yet: a
	// single email from PauseAI Global when one starts (`Chapter launch notice`).
	// Change CONSENT_VERSION with it.
	onboarding_chapter_launch_label: (country: string) => string
	onboarding_chapter_launch_body: string
	// Harry, 28 Dec: an incorporated chapter (`separate`) on pauseai.info says the
	// details go to it, a separate organisation, so it can contact the person; on its
	// own site (`embedded`, onHostSite) it just says it will; a chapter part of PauseAI
	// Global names PauseAI Global's volunteer organisers in the country (inCountry).
	// The Volunteer and Lead options' sub-lines: who will contact the person, whatever
	// the chapter email box says: the chapter by name where it is its own legal entity
	// (`separate`), else PauseAI Global's members in `country` (the country as posted),
	// and PauseAI Global where there is no chapter (Harry, 17 Dec evening); none while the
	// chapter list can't be read, as the form holds the signup then. The tick is
	// that sender's consent for those emails (Intent wording, pauseai-civicrm #1559).
	// The lead path still opens PauseAI Global's application form
	// (OnboardingFlow's LEAD_APPLICATION_URL). No line while the chapter list can't be
	// read: the form holds the signup then (ChapterListUnavailable).
	onboarding_in_touch_volunteer: (
		chapter: string | null,
		country: string,
		separate?: boolean,
		embedded?: boolean
	) => string
	onboarding_in_touch_lead: (
		chapter: string | null,
		country: string,
		separate?: boolean,
		embedded?: boolean
	) => string
	onboarding_confirm_chapter_email: (chapter: string) => string
}

const PRIVACY_EMAIL = 'privacy@pauseai.info'

// Wordings naming a chapter that forms no longer show, by locale and form, word
// for word as they were. A form loaded before a wording changed still posts the
// old one, and the server stores only wordings a form can show
// (possibleWordings), so these stay accepted. The No answer is the current one.
export type RetiredChapterWording = (chapter: string) => {
	heading: string
	body: string
	yes: string
}
// The chapter email box's earlier wordings (Form version 3), by locale, word for word,
// for a form loaded before a change: its `consent_version` stays in
// PAST_CONSENT_VERSIONS (options.ts) and its box text is listed here, as
// retiredChapterWordings does for version 2. `separate` picks the line under the box
// for a chapter that is its own legal entity. `id` is the consent version that showed
// it: a post is offered only the text of the id it carries.
export type RetiredBoxWording = (
	chapter: string,
	country: string,
	separate: boolean
) => { id: string; yes: string; body: string; contact?: string }
export const retiredBoxWordings: Record<string, RetiredBoxWording[]> = {
	en: [
		// join-2026-12-15.1 and join-2026-12-15.2: the details named field by field, and
		// "to stop" in the contact line
		...['join-2026-12-15.2', 'join-2026-12-15.1'].map(
			(id): RetiredBoxWording =>
				(chapter, country, separate) => ({
					id,
					yes: `Email me news, events and campaigns from ${chapter}`,
					body: separate
						? `We'll share your name, email and location with ${chapter}, a separate organisation, so they can email you.`
						: `${chapter} is PauseAI's local chapter in ${country}. We'll share your name, email and location with its organisers so they can email you.`,
					contact: `Questions, or to stop: privacy@pauseai.info · Privacy policy`
				})
		),
		// join-2026-12-14.1: no "separate organisation" in the line under the box
		(chapter, country, separate) => ({
			id: 'join-2026-12-14.1',
			yes: `Email me news, events and campaigns from ${chapter}`,
			body: separate
				? `We'll share your name, email and location with ${chapter} so they can email you.`
				: `${chapter} is PauseAI's local chapter in ${country}. We'll share your name, email and location with its organisers so they can email you.`,
			contact: `Questions, or to stop: privacy@pauseai.info · Privacy policy`
		}),
		// join-2026-12-13.1
		(chapter, country, separate) => ({
			id: 'join-2026-12-13.1',
			yes: `Email me updates from ${chapter}`,
			body: separate
				? `We'll share your name, email and location with ${chapter}, a separate organisation, so they can email you.`
				: `${chapter} is PauseAI's local chapter in ${country}. We'll share your name, email and location with its organisers so they can email you.`
		})
	],
	de: [
		// join-2026-12-15.1 and join-2026-12-15.2: the details named field by field, and
		// "to stop" in the contact line
		...['join-2026-12-15.2', 'join-2026-12-15.1'].map(
			(id): RetiredBoxWording =>
				(chapter, country, separate) => ({
					id,
					yes: `Schick mir Neuigkeiten, Veranstaltungen und Kampagnen von ${chapter} per E-Mail`,
					body: separate
						? `Wir geben deinen Namen, deine E-Mail-Adresse und deinen Wohnort an ${chapter}, eine eigenständige Organisation, weiter, damit sie dir E-Mails schicken kann.`
						: `${chapter} ist die lokale Gruppe von PauseAI in ${country}. Wir geben deinen Namen, deine E-Mail-Adresse und deinen Wohnort an ihr Orga-Team weiter, damit es dir E-Mails schicken kann.`,
					contact: `Fragen oder abmelden: privacy@pauseai.info · Datenschutzerklärung`
				})
		),
		// join-2026-12-14.1: no "separate organisation" in the line under the box
		(chapter, country, separate) => ({
			id: 'join-2026-12-14.1',
			yes: `Schick mir Neuigkeiten, Veranstaltungen und Kampagnen von ${chapter} per E-Mail`,
			body: separate
				? `Wir geben deinen Namen, deine E-Mail-Adresse und deinen Wohnort an ${chapter} weiter, damit sie dir E-Mails schicken kann.`
				: `${chapter} ist die lokale Gruppe von PauseAI in ${country}. Wir geben deinen Namen, deine E-Mail-Adresse und deinen Wohnort an ihr Orga-Team weiter, damit es dir E-Mails schicken kann.`,
			contact: `Fragen oder abmelden: privacy@pauseai.info · Datenschutzerklärung`
		}),
		// join-2026-12-13.1
		(chapter, country, separate) => ({
			id: 'join-2026-12-13.1',
			yes: `Schick mir Neuigkeiten von ${chapter} per E-Mail`,
			body: separate
				? `Wir geben deinen Namen, deine E-Mail-Adresse und deinen Wohnort an ${chapter} weiter, eine eigenständige Organisation, damit sie dir E-Mails schicken kann.`
				: `${chapter} ist die lokale Gruppe von PauseAI in ${country}. Wir geben deinen Namen, deine E-Mail-Adresse und deinen Wohnort an ihr Orga-Team weiter, damit es dir E-Mails schicken kann.`
		})
	],
	fr: [
		// join-2026-12-15.1 and join-2026-12-15.2: the details named field by field, and
		// "to stop" in the contact line
		...['join-2026-12-15.2', 'join-2026-12-15.1'].map(
			(id): RetiredBoxWording =>
				(chapter, country, separate) => ({
					id,
					yes: `Recevoir par e-mail les actualités, événements et campagnes de ${chapter}`,
					body: separate
						? `Nous transmettrons ton nom, ton adresse e-mail et ton lieu de résidence à ${chapter}, une organisation distincte, pour qu'elle puisse t'envoyer des e-mails.`
						: `${chapter} est le groupe local de PauseAI dans le pays sélectionné (${country}). Nous transmettrons ton nom, ton adresse e-mail et ton lieu de résidence à son équipe organisatrice pour qu'elle puisse t'envoyer des e-mails.`,
					contact: `Des questions, ou pour arrêter : privacy@pauseai.info · Politique de confidentialité`
				})
		),
		// join-2026-12-14.1: no "separate organisation" in the line under the box
		(chapter, country, separate) => ({
			id: 'join-2026-12-14.1',
			yes: `Recevoir par e-mail les actualités, événements et campagnes de ${chapter}`,
			body: separate
				? `Nous transmettrons ton nom, ton adresse e-mail et ton lieu de résidence à ${chapter} pour qu'elle puisse t'envoyer des e-mails.`
				: `${chapter} est le groupe local de PauseAI dans le pays sélectionné (${country}). Nous transmettrons ton nom, ton adresse e-mail et ton lieu de résidence à son équipe organisatrice pour qu'elle puisse t'envoyer des e-mails.`,
			contact: `Des questions, ou pour arrêter : privacy@pauseai.info · Politique de confidentialité`
		}),
		// join-2026-12-13.1
		(chapter, country, separate) => ({
			id: 'join-2026-12-13.1',
			yes: `Recevoir par e-mail les nouvelles de ${chapter}`,
			body: separate
				? `Nous transmettrons ton nom, ton adresse e-mail et ton lieu de résidence à ${chapter}, une organisation distincte, pour qu'elle puisse t'envoyer des e-mails.`
				: `${chapter} est le groupe local de PauseAI dans le pays sélectionné (${country}). Nous transmettrons ton nom, ton adresse e-mail et ton lieu de résidence à son équipe organisatrice pour qu'elle puisse t'envoyer des e-mails.`
		})
	],
	es: [
		// join-2026-12-15.1 and join-2026-12-15.2: the details named field by field, and
		// "to stop" in the contact line
		...['join-2026-12-15.2', 'join-2026-12-15.1'].map(
			(id): RetiredBoxWording =>
				(chapter, country, separate) => ({
					id,
					yes: `Enviarme por correo noticias, eventos y campañas de ${chapter}`,
					body: separate
						? `Compartiremos tu nombre, correo electrónico y ubicación con ${chapter}, una organización independiente, para que pueda enviarte correos.`
						: `${chapter} es el grupo local de PauseAI en ${country}. Compartiremos tu nombre, correo electrónico y ubicación con su equipo organizador para que pueda enviarte correos.`,
					contact: `Preguntas, o para darte de baja: privacy@pauseai.info · Política de privacidad`
				})
		),
		// join-2026-12-14.1: no "separate organisation" in the line under the box
		(chapter, country, separate) => ({
			id: 'join-2026-12-14.1',
			yes: `Enviarme por correo noticias, eventos y campañas de ${chapter}`,
			body: separate
				? `Compartiremos tu nombre, correo electrónico y ubicación con ${chapter} para que pueda enviarte correos.`
				: `${chapter} es el grupo local de PauseAI en ${country}. Compartiremos tu nombre, correo electrónico y ubicación con su equipo organizador para que pueda enviarte correos.`,
			contact: `Preguntas, o para darte de baja: privacy@pauseai.info · Política de privacidad`
		}),
		// join-2026-12-13.1
		(chapter, country, separate) => ({
			id: 'join-2026-12-13.1',
			yes: `Enviarme por correo novedades de ${chapter}`,
			body: separate
				? `Compartiremos tu nombre, correo electrónico y ubicación con ${chapter}, una organización independiente, para que pueda enviarte correos.`
				: `${chapter} es el grupo local de PauseAI en ${country}. Compartiremos tu nombre, correo electrónico y ubicación con su equipo organizador para que pueda enviarte correos.`
		})
	],
	it: [
		// join-2026-12-15.1 and join-2026-12-15.2: the details named field by field, and
		// "to stop" in the contact line
		...['join-2026-12-15.2', 'join-2026-12-15.1'].map(
			(id): RetiredBoxWording =>
				(chapter, country, separate) => ({
					id,
					yes: `Inviami via e-mail notizie, eventi e campagne di ${chapter}`,
					body: separate
						? `Condivideremo il tuo nome, la tua e-mail e il tuo luogo di residenza con ${chapter}, un'organizzazione indipendente, così potrà inviarti e-mail.`
						: `${chapter} è il gruppo locale di PauseAI in ${country}. Condivideremo il tuo nome, la tua e-mail e il tuo luogo di residenza con il suo team organizzativo, così potrà inviarti e-mail.`,
					contact: `Domande, o per interrompere: privacy@pauseai.info · Informativa sulla privacy`
				})
		),
		// join-2026-12-14.1: no "separate organisation" in the line under the box
		(chapter, country, separate) => ({
			id: 'join-2026-12-14.1',
			yes: `Inviami via e-mail notizie, eventi e campagne di ${chapter}`,
			body: separate
				? `Condivideremo il tuo nome, la tua e-mail e il tuo luogo di residenza con ${chapter}, così potrà inviarti e-mail.`
				: `${chapter} è il gruppo locale di PauseAI in ${country}. Condivideremo il tuo nome, la tua e-mail e il tuo luogo di residenza con il suo team organizzativo, così potrà inviarti e-mail.`,
			contact: `Domande, o per interrompere: privacy@pauseai.info · Informativa sulla privacy`
		}),
		// join-2026-12-13.1
		(chapter, country, separate) => ({
			id: 'join-2026-12-13.1',
			yes: `Inviami via e-mail aggiornamenti da ${chapter}`,
			body: separate
				? `Condivideremo il tuo nome, la tua e-mail e il tuo luogo di residenza con ${chapter}, un'organizzazione indipendente, così potrà inviarti e-mail.`
				: `${chapter} è il gruppo locale di PauseAI in ${country}. Condivideremo il tuo nome, la tua e-mail e il tuo luogo di residenza con il suo team organizzativo, così potrà inviarti e-mail.`
		})
	]
}

export const retiredChapterWordings: Record<
	string,
	Partial<Record<'join' | 'subscribe' | 'chapter-site', RetiredChapterWording[]>>
> = {
	en: {
		join: [
			(chapter) => ({
				heading: `Share your details with ${chapter}?`,
				body: `If you say yes, we share your signup details with ${chapter}, which may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.`,
				yes: `Yes, share my details with ${chapter}`
			})
		],
		subscribe: [
			(chapter) => ({
				heading: `Hear from ${chapter} too?`,
				body: `If you say yes, we share your signup details with ${chapter}, which may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing privacy@pauseai.info.`,
				yes: `Yes, share my details with ${chapter} so it can email me local news`
			})
		],
		'chapter-site': [
			(chapter) => ({
				heading: '',
				body: '',
				yes: `Share my details with ${chapter} and PauseAI Global`
			})
		]
	},
	de: {
		join: [
			(chapter) => ({
				heading: `Deine Daten mit ${chapter} teilen?`,
				body: `Wenn du zustimmst, teilen wir deine Anmeldeangaben mit ${chapter}. Dabei kann es sich um eine von PauseAI Global getrennte Organisation handeln. Du kannst deine Meinung jederzeit ändern, indem du eine E-Mail an privacy@pauseai.info schreibst.`,
				yes: `Ja, meine Daten mit ${chapter} teilen`
			})
		],
		subscribe: [
			(chapter) => ({
				heading: `Auch Nachrichten von ${chapter} erhalten?`,
				body: `Wenn du zustimmst, teilen wir deine Anmeldeangaben mit ${chapter}. Dabei kann es sich um eine von PauseAI Global getrennte Organisation handeln. Du kannst deine Meinung jederzeit ändern, indem du eine E-Mail an privacy@pauseai.info schreibst.`,
				yes: `Ja, meine Daten mit ${chapter} teilen, damit mir die Gruppe lokale Neuigkeiten per E-Mail schicken kann`
			})
		],
		'chapter-site': [
			(chapter) => ({
				heading: '',
				body: '',
				yes: `Meine Daten mit ${chapter} und PauseAI Global teilen`
			})
		]
	},
	fr: {
		join: [
			(chapter) => ({
				heading: `Partager tes données avec ${chapter} ?`,
				body: `Si tu réponds oui, nous partageons tes données d'inscription avec ${chapter}, qui peut être une organisation distincte de PauseAI Global. Tu peux changer d'avis à tout moment en écrivant à privacy@pauseai.info.`,
				yes: `Oui, partager mes données avec ${chapter}`
			})
		],
		subscribe: [
			(chapter) => ({
				heading: `Recevoir aussi des nouvelles de ${chapter} ?`,
				body: `Si tu réponds oui, nous partageons tes données d'inscription avec ${chapter}, qui peut être une organisation distincte de PauseAI Global. Tu peux changer d'avis à tout moment en écrivant à privacy@pauseai.info.`,
				yes: `Oui, partager mes données avec ${chapter} pour qu'il puisse m'envoyer des nouvelles locales par e-mail`
			})
		],
		'chapter-site': [
			(chapter) => ({
				heading: '',
				body: '',
				yes: `Partager mes données avec ${chapter} et PauseAI Global`
			})
		]
	},
	es: {
		join: [
			(chapter) => ({
				heading: `¿Compartir tus datos con ${chapter}?`,
				body: `Si dices que sí, compartimos tus datos de inscripción con ${chapter}, que puede ser una organización distinta de PauseAI Global. Puedes cambiar de opinión en cualquier momento escribiendo a privacy@pauseai.info.`,
				yes: `Sí, compartir mis datos con ${chapter}`
			})
		],
		subscribe: [
			(chapter) => ({
				heading: `¿Recibir también noticias de ${chapter}?`,
				body: `Si dices que sí, compartimos tus datos de inscripción con ${chapter}, que puede ser una organización distinta de PauseAI Global. Puedes cambiar de opinión en cualquier momento escribiendo a privacy@pauseai.info.`,
				yes: `Sí, compartir mis datos con ${chapter} para que pueda enviarme noticias locales por correo electrónico`
			})
		],
		'chapter-site': [
			(chapter) => ({
				heading: '',
				body: '',
				yes: `Compartir mis datos con ${chapter} y PauseAI Global`
			})
		]
	},
	it: {
		join: [
			(chapter) => ({
				heading: `Condividere i tuoi dati con ${chapter}?`,
				body: `Se rispondi sì, condividiamo i tuoi dati di iscrizione con ${chapter}, che può essere un'organizzazione distinta da PauseAI Global. Puoi cambiare idea in qualsiasi momento scrivendo a privacy@pauseai.info.`,
				yes: `Sì, condividi i miei dati con ${chapter}`
			})
		],
		subscribe: [
			(chapter) => ({
				heading: `Ricevere notizie anche da ${chapter}?`,
				body: `Se rispondi sì, condividiamo i tuoi dati di iscrizione con ${chapter}, che può essere un'organizzazione distinta da PauseAI Global. Puoi cambiare idea in qualsiasi momento scrivendo a privacy@pauseai.info.`,
				yes: `Sì, condividi i miei dati con ${chapter} così che possa inviarmi notizie locali via e-mail`
			})
		],
		'chapter-site': [
			(chapter) => ({
				heading: '',
				body: '',
				yes: `Condividi i miei dati con ${chapter} e PauseAI Global`
			})
		]
	}
}

const chapterShareEn: ChapterShareMessages = {
	onboarding_chapter_loading: 'Loading the chapter question…',
	onboarding_chapter_lookup_failed:
		"We couldn't load the list of PauseAI chapters, which we need to save your choices. Please try again.",
	onboarding_chapter_retry: 'Try again',
	onboarding_chapter_section_label: 'Your local chapter',
	onboarding_chapter_heading: (chapter) => `Share your details with ${chapter}?`,
	onboarding_chapter_body: (chapter) =>
		`If you say yes, ${chapter}'s organisers will use your details to coordinate PauseAI's local activities. ${chapter} may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing ${PRIVACY_EMAIL}.`,
	onboarding_chapter_subscribe_body: (chapter) =>
		`If you say yes, ${chapter}'s organisers will use your details to coordinate PauseAI's local activities and email you local news. ${chapter} may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing ${PRIVACY_EMAIL}.`,
	onboarding_chapter_yes: (chapter) => `Yes, share my details with ${chapter}`,
	onboarding_chapter_site_label: (chapter) => `Share my details with ${chapter}`,
	onboarding_chapter_site_body: (chapter) =>
		`${chapter}'s organisers will use your details to coordinate PauseAI's local activities. ${chapter} may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing ${PRIVACY_EMAIL}.`,
	onboarding_chapter_subscribe_heading: (chapter) => `Hear from ${chapter} too?`,
	onboarding_chapter_subscribe_yes: (chapter) =>
		`Yes, share my details with ${chapter} so it can email me local news`,
	onboarding_chapter_none_heading: (country) =>
		`Share your details with a PauseAI chapter in ${country} when one starts?`,
	onboarding_chapter_none_body: (country) =>
		`If you say yes and a chapter starts in ${country}, we share your signup details with it. It may be a separate organisation from PauseAI Global. You can change your mind at any time by emailing ${PRIVACY_EMAIL}.`,
	onboarding_chapter_none_yes: 'Yes, share my details with the chapter when it starts',
	onboarding_chapter_none_subscribe_heading: (country) =>
		`Hear from a PauseAI chapter in ${country} when one starts?`,
	onboarding_chapter_none_subscribe_yes:
		'Yes, share my details with the chapter when it starts, so it can email me local news',
	onboarding_chapter_no: 'No, only PauseAI Global',
	onboarding_chapter_box_label: (chapter) => `Email me news, events and campaigns from ${chapter}`,
	onboarding_chapter_box_body: (chapter) =>
		`We'll share the details you give on this form with ${chapter}, a separate organisation, so they can email you.`,
	onboarding_check_choices: 'Please check your choices again and submit.',
	onboarding_chapter_box_none: (country) =>
		`No PauseAI chapter in ${country} yet, so no chapter email box was shown.`,
	onboarding_chapter_box_unavailable: (country) =>
		`The chapter list could not be loaded, so no chapter email box was shown for ${country}.`,
	onboarding_chapter_contact: (chapter) => ({
		before: `You can unsubscribe at any time. See ${chapter}'s `,
		contact: 'contact details',
		between: ' and ',
		privacy: 'Privacy policy',
		after: '.'
	}),
	onboarding_country_contact_lead:
		"You can unsubscribe at any time. PauseAI Global's address and contact details are in our ",
	onboarding_country_contact_policy: 'Privacy policy',
	onboarding_chapter_launch_label: (country) =>
		`Tell me when a PauseAI chapter starts in ${country}`,
	onboarding_chapter_launch_body:
		'PauseAI Global will email you when a chapter starts, with a link to sign up for its updates.',
	onboarding_in_touch_volunteer: (chapter, country, separate, embedded) =>
		chapter
			? separate
				? embedded
					? `${chapter} will contact you about volunteering.`
					: `We'll share the details you give on this form with ${chapter}, a separate organisation, so it can contact you about volunteering.`
				: `PauseAI Global's volunteer organisers ${inCountry('en', country)} will get the details you give on this form and contact you about volunteering.`
			: 'PauseAI Global will contact you about volunteering.',
	onboarding_in_touch_lead: (chapter, country, separate, embedded) =>
		chapter
			? separate
				? embedded
					? `${chapter} will contact you about leading or starting a local group.`
					: `We'll share the details you give on this form with ${chapter}, a separate organisation, so it can contact you about leading or starting a local group.`
				: `PauseAI Global's volunteer organisers ${inCountry('en', country)} will get the details you give on this form and contact you about leading or starting a local group.`
			: 'PauseAI Global will contact you about leading.',
	onboarding_confirm_chapter_email: (chapter) =>
		`You'll get news, events and campaigns from ${chapter}.`
}

// Machine translations awaiting a native speaker's check. The country name stays in
// English, as the form's country list is English.
const chapterShareDe: ChapterShareMessages = {
	onboarding_chapter_loading: 'Die Frage zur lokalen Gruppe wird geladen …',
	onboarding_chapter_lookup_failed:
		'Wir konnten die Liste der PauseAI-Gruppen nicht laden, die wir zum Speichern deiner Auswahl brauchen. Bitte versuch es erneut.',
	onboarding_chapter_retry: 'Erneut versuchen',
	onboarding_chapter_section_label: 'Deine lokale Gruppe',
	onboarding_chapter_heading: (chapter) => `Deine Daten mit ${chapter} teilen?`,
	onboarding_chapter_body: (chapter) =>
		`Wenn du zustimmst, nutzt das Orga-Team von ${chapter} deine Daten, um die Arbeit von PauseAI vor Ort zu organisieren. Bei ${chapter} kann es sich um eine von PauseAI Global getrennte Organisation handeln. Du kannst deine Meinung jederzeit ändern, indem du eine E-Mail an ${PRIVACY_EMAIL} schreibst.`,
	onboarding_chapter_subscribe_body: (chapter) =>
		`Wenn du zustimmst, nutzt das Orga-Team von ${chapter} deine Daten, um die Arbeit von PauseAI vor Ort zu organisieren und dir lokale Neuigkeiten per E-Mail zu schicken. Bei ${chapter} kann es sich um eine von PauseAI Global getrennte Organisation handeln. Du kannst deine Meinung jederzeit ändern, indem du eine E-Mail an ${PRIVACY_EMAIL} schreibst.`,
	onboarding_chapter_yes: (chapter) => `Ja, meine Daten mit ${chapter} teilen`,
	onboarding_chapter_site_label: (chapter) => `Meine Daten mit ${chapter} teilen`,
	onboarding_chapter_site_body: (chapter) =>
		`Das Orga-Team von ${chapter} nutzt deine Daten, um die Arbeit von PauseAI vor Ort zu organisieren. Bei ${chapter} kann es sich um eine von PauseAI Global getrennte Organisation handeln. Du kannst deine Meinung jederzeit ändern, indem du eine E-Mail an ${PRIVACY_EMAIL} schreibst.`,
	onboarding_chapter_subscribe_heading: (chapter) => `Auch Nachrichten von ${chapter} erhalten?`,
	onboarding_chapter_subscribe_yes: (chapter) =>
		`Ja, meine Daten mit ${chapter} teilen, damit mir die Gruppe lokale Neuigkeiten per E-Mail schicken kann`,
	onboarding_chapter_none_heading: (country) =>
		`Deine Daten mit einer PauseAI-Gruppe in ${country} teilen, sobald eine gegründet wird?`,
	onboarding_chapter_none_body: (country) =>
		`Wenn du zustimmst und eine Gruppe in ${country} gegründet wird, teilen wir deine Anmeldeangaben mit ihr. Sie kann eine von PauseAI Global getrennte Organisation sein. Du kannst deine Meinung jederzeit ändern, indem du an ${PRIVACY_EMAIL} schreibst.`,
	onboarding_chapter_none_yes: 'Ja, meine Daten mit der Gruppe teilen, sobald sie gegründet wird',
	onboarding_chapter_none_subscribe_heading: (country) =>
		`Nachrichten von einer PauseAI-Gruppe in ${country} erhalten, sobald eine gegründet wird?`,
	onboarding_chapter_none_subscribe_yes:
		'Ja, meine Daten mit der Gruppe teilen, sobald sie gegründet wird, damit sie mir lokale Neuigkeiten per E-Mail schicken kann',
	onboarding_chapter_no: 'Nein, nur PauseAI Global',
	onboarding_chapter_box_label: (chapter) =>
		`Schick mir Neuigkeiten, Veranstaltungen und Kampagnen von ${chapter} per E-Mail`,
	onboarding_chapter_box_body: (chapter) =>
		`Wir geben die Angaben, die du in diesem Formular machst, an ${chapter}, eine eigenständige Organisation, weiter, damit sie dir E-Mails schicken kann.`,
	onboarding_check_choices: 'Bitte prüfe deine Auswahl noch einmal und sende sie ab.',
	onboarding_chapter_box_none: (country) =>
		`Noch keine PauseAI-Gruppe in ${country}, daher wurde kein Kästchen für E-Mails einer Gruppe angezeigt.`,
	onboarding_chapter_box_unavailable: (country) =>
		`Die Liste der Gruppen konnte nicht geladen werden, daher wurde für ${country} kein Kästchen für E-Mails einer Gruppe angezeigt.`,
	onboarding_chapter_contact: (chapter) => ({
		before: 'Du kannst dich jederzeit abmelden. Siehe die ',
		contact: 'Kontaktdaten',
		between: ' und die ',
		privacy: 'Datenschutzerklärung',
		after: ` von ${chapter}.`
	}),
	onboarding_country_contact_lead:
		'Du kannst dich jederzeit abmelden. Die Adresse und die Kontaktdaten von PauseAI Global stehen in unserer ',
	onboarding_country_contact_policy: 'Datenschutzerklärung',
	onboarding_chapter_launch_label: (country) =>
		`Sag mir Bescheid, wenn in ${country} eine PauseAI-Gruppe startet`,
	onboarding_chapter_launch_body:
		'PauseAI Global schickt dir eine E-Mail, wenn eine Gruppe startet, mit einem Link, um dich für die Neuigkeiten der Gruppe anzumelden.',
	onboarding_in_touch_volunteer: (chapter, country, separate, embedded) =>
		chapter
			? separate
				? embedded
					? `${chapter} meldet sich bei dir wegen der Mitarbeit.`
					: `Wir geben die Angaben, die du in diesem Formular machst, an ${chapter}, eine eigenständige Organisation, weiter, damit sie sich bei dir wegen der Mitarbeit melden kann.`
				: `Das Freiwilligen-Team von PauseAI Global ${inCountry('de', country)} bekommt die Angaben, die du in diesem Formular machst, und meldet sich bei dir wegen der Mitarbeit.`
			: 'PauseAI Global meldet sich bei dir wegen der Mitarbeit.',
	onboarding_in_touch_lead: (chapter, country, separate, embedded) =>
		chapter
			? separate
				? embedded
					? `${chapter} meldet sich bei dir wegen der Leitung oder Gründung einer lokalen Gruppe.`
					: `Wir geben die Angaben, die du in diesem Formular machst, an ${chapter}, eine eigenständige Organisation, weiter, damit sie sich bei dir wegen der Leitung oder Gründung einer lokalen Gruppe melden kann.`
				: `Das Freiwilligen-Team von PauseAI Global ${inCountry('de', country)} bekommt die Angaben, die du in diesem Formular machst, und meldet sich bei dir wegen der Leitung oder Gründung einer lokalen Gruppe.`
			: 'PauseAI Global meldet sich bei dir wegen der Leitung.',
	onboarding_confirm_chapter_email: (chapter) =>
		`Du bekommst Neuigkeiten, Veranstaltungen und Kampagnen von ${chapter}.`
}

const chapterShareFr: ChapterShareMessages = {
	onboarding_chapter_loading: 'Chargement de la question sur le groupe local…',
	onboarding_chapter_lookup_failed:
		"Nous n'avons pas pu charger la liste des groupes PauseAI, nécessaire pour enregistrer tes choix. Réessaie, s'il te plaît.",
	onboarding_chapter_retry: 'Réessayer',
	onboarding_chapter_section_label: 'Ton groupe local',
	onboarding_chapter_heading: (chapter) => `Partager tes données avec ${chapter} ?`,
	onboarding_chapter_body: (chapter) =>
		`Si tu réponds oui, l'équipe organisatrice de ${chapter} utilisera tes données pour coordonner les activités locales de PauseAI. ${chapter} peut être une organisation distincte de PauseAI Global. Tu peux changer d'avis à tout moment en écrivant à ${PRIVACY_EMAIL}.`,
	onboarding_chapter_subscribe_body: (chapter) =>
		`Si tu réponds oui, l'équipe organisatrice de ${chapter} utilisera tes données pour coordonner les activités locales de PauseAI et t'envoyer des nouvelles locales par e-mail. ${chapter} peut être une organisation distincte de PauseAI Global. Tu peux changer d'avis à tout moment en écrivant à ${PRIVACY_EMAIL}.`,
	onboarding_chapter_yes: (chapter) => `Oui, partager mes données avec ${chapter}`,
	onboarding_chapter_site_label: (chapter) => `Partager mes données avec ${chapter}`,
	onboarding_chapter_site_body: (chapter) =>
		`L'équipe organisatrice de ${chapter} utilisera tes données pour coordonner les activités locales de PauseAI. ${chapter} peut être une organisation distincte de PauseAI Global. Tu peux changer d'avis à tout moment en écrivant à ${PRIVACY_EMAIL}.`,
	onboarding_chapter_subscribe_heading: (chapter) => `Recevoir aussi des nouvelles de ${chapter} ?`,
	onboarding_chapter_subscribe_yes: (chapter) =>
		`Oui, partager mes données avec ${chapter} pour qu'il puisse m'envoyer des nouvelles locales par e-mail`,
	onboarding_chapter_none_heading: (country) =>
		`Partager tes données avec un groupe PauseAI dans le pays sélectionné (${country}) dès qu'il sera créé ?`,
	onboarding_chapter_none_body: (country) =>
		`Si tu réponds oui et qu'un groupe est créé dans le pays sélectionné (${country}), nous partageons tes données d'inscription avec lui. Il peut être une organisation distincte de PauseAI Global. Tu peux changer d'avis à tout moment en écrivant à ${PRIVACY_EMAIL}.`,
	onboarding_chapter_none_yes: 'Oui, partager mes données avec le groupe dès sa création',
	onboarding_chapter_none_subscribe_heading: (country) =>
		`Recevoir des nouvelles d'un groupe PauseAI dans le pays sélectionné (${country}) dès qu'il sera créé ?`,
	onboarding_chapter_none_subscribe_yes:
		"Oui, partager mes données avec le groupe dès sa création, pour qu'il puisse m'envoyer des nouvelles locales par e-mail",
	onboarding_chapter_no: 'Non, seulement PauseAI Global',
	onboarding_chapter_box_label: (chapter) =>
		`Recevoir par e-mail les actualités, événements et campagnes de ${chapter}`,
	onboarding_chapter_box_body: (chapter) =>
		`Nous transmettrons les informations que tu donnes dans ce formulaire à ${chapter}, une organisation distincte, pour qu'elle puisse t'envoyer des e-mails.`,
	onboarding_check_choices: 'Vérifie tes choix et envoie à nouveau.',
	onboarding_chapter_box_none: (country) =>
		`Pas encore de groupe PauseAI dans le pays sélectionné (${country}), donc aucune case pour les e-mails d'un groupe n'a été affichée.`,
	onboarding_chapter_box_unavailable: (country) =>
		`La liste des groupes n'a pas pu être chargée, donc aucune case pour les e-mails d'un groupe n'a été affichée pour ${country}.`,
	onboarding_chapter_contact: (chapter) => ({
		before: 'Tu peux te désinscrire à tout moment. Consulte les ',
		contact: 'coordonnées',
		between: ' et la ',
		privacy: 'politique de confidentialité',
		after: ` de ${chapter}.`
	}),
	onboarding_country_contact_lead:
		"Tu peux te désinscrire à tout moment. L'adresse et les coordonnées de PauseAI Global figurent dans notre ",
	onboarding_country_contact_policy: 'politique de confidentialité',
	onboarding_chapter_launch_label: (country) =>
		`Me prévenir quand un groupe PauseAI démarre dans le pays sélectionné (${country})`,
	onboarding_chapter_launch_body:
		"PauseAI Global t'enverra un e-mail quand un groupe démarre, avec un lien pour t'inscrire aux nouvelles du groupe.",
	onboarding_in_touch_volunteer: (chapter, country, separate, embedded) =>
		chapter
			? separate
				? embedded
					? `${chapter} te contactera au sujet du bénévolat.`
					: `Nous transmettrons les informations que tu donnes dans ce formulaire à ${chapter}, une organisation distincte, pour qu'elle puisse te contacter au sujet du bénévolat.`
				: `Les organisateurs bénévoles de PauseAI Global ${inCountry('fr', country)} recevront les informations que tu donnes dans ce formulaire et te contacteront au sujet du bénévolat.`
			: 'PauseAI Global te contactera au sujet du bénévolat.',
	onboarding_in_touch_lead: (chapter, country, separate, embedded) =>
		chapter
			? separate
				? embedded
					? `${chapter} te contactera au sujet de la direction ou de la création d'un groupe local.`
					: `Nous transmettrons les informations que tu donnes dans ce formulaire à ${chapter}, une organisation distincte, pour qu'elle puisse te contacter au sujet de la direction ou de la création d'un groupe local.`
				: `Les organisateurs bénévoles de PauseAI Global ${inCountry('fr', country)} recevront les informations que tu donnes dans ce formulaire et te contacteront au sujet de la direction ou de la création d'un groupe local.`
			: 'PauseAI Global te contactera au sujet de ton rôle de responsable.',
	onboarding_confirm_chapter_email: (chapter) =>
		`Tu recevras les actualités, événements et campagnes de ${chapter}.`
}

const chapterShareEs: ChapterShareMessages = {
	onboarding_chapter_loading: 'Cargando la pregunta sobre el grupo local…',
	onboarding_chapter_lookup_failed:
		'No pudimos cargar la lista de grupos de PauseAI, que necesitamos para guardar tus opciones. Inténtalo de nuevo.',
	onboarding_chapter_retry: 'Intentar de nuevo',
	onboarding_chapter_section_label: 'Tu grupo local',
	onboarding_chapter_heading: (chapter) => `¿Compartir tus datos con ${chapter}?`,
	onboarding_chapter_body: (chapter) =>
		`Si dices que sí, el equipo organizador de ${chapter} usará tus datos para coordinar las actividades locales de PauseAI. ${chapter} puede ser una organización distinta de PauseAI Global. Puedes cambiar de opinión en cualquier momento escribiendo a ${PRIVACY_EMAIL}.`,
	onboarding_chapter_subscribe_body: (chapter) =>
		`Si dices que sí, el equipo organizador de ${chapter} usará tus datos para coordinar las actividades locales de PauseAI y enviarte noticias locales por correo electrónico. ${chapter} puede ser una organización distinta de PauseAI Global. Puedes cambiar de opinión en cualquier momento escribiendo a ${PRIVACY_EMAIL}.`,
	onboarding_chapter_yes: (chapter) => `Sí, compartir mis datos con ${chapter}`,
	onboarding_chapter_site_label: (chapter) => `Compartir mis datos con ${chapter}`,
	onboarding_chapter_site_body: (chapter) =>
		`El equipo organizador de ${chapter} usará tus datos para coordinar las actividades locales de PauseAI. ${chapter} puede ser una organización distinta de PauseAI Global. Puedes cambiar de opinión en cualquier momento escribiendo a ${PRIVACY_EMAIL}.`,
	onboarding_chapter_subscribe_heading: (chapter) => `¿Recibir también noticias de ${chapter}?`,
	onboarding_chapter_subscribe_yes: (chapter) =>
		`Sí, compartir mis datos con ${chapter} para que pueda enviarme noticias locales por correo electrónico`,
	onboarding_chapter_none_heading: (country) =>
		`¿Compartir tus datos con un grupo de PauseAI en ${country} cuando se cree uno?`,
	onboarding_chapter_none_body: (country) =>
		`Si dices que sí y se crea un grupo en ${country}, compartimos tus datos de inscripción con él. Puede ser una organización distinta de PauseAI Global. Puedes cambiar de opinión en cualquier momento escribiendo a ${PRIVACY_EMAIL}.`,
	onboarding_chapter_none_yes: 'Sí, compartir mis datos con el grupo cuando se cree',
	onboarding_chapter_none_subscribe_heading: (country) =>
		`¿Recibir noticias de un grupo de PauseAI en ${country} cuando se cree uno?`,
	onboarding_chapter_none_subscribe_yes:
		'Sí, compartir mis datos con el grupo cuando se cree, para que pueda enviarme noticias locales por correo electrónico',
	onboarding_chapter_no: 'No, solo PauseAI Global',
	onboarding_chapter_box_label: (chapter) =>
		`Enviarme por correo noticias, eventos y campañas de ${chapter}`,
	onboarding_chapter_box_body: (chapter) =>
		`Compartiremos los datos que indiques en este formulario con ${chapter}, una organización independiente, para que pueda enviarte correos.`,
	onboarding_check_choices: 'Revisa tus opciones y vuelve a enviar.',
	onboarding_chapter_box_none: (country) =>
		`Aún no hay un grupo de PauseAI en ${country}, así que no se mostró ninguna casilla para correos de un grupo.`,
	onboarding_chapter_box_unavailable: (country) =>
		`No se pudo cargar la lista de grupos, así que no se mostró ninguna casilla para correos de un grupo para ${country}.`,
	onboarding_chapter_contact: (chapter) => ({
		before: 'Puedes darte de baja en cualquier momento. Consulta los ',
		contact: 'datos de contacto',
		between: ' y la ',
		privacy: 'política de privacidad',
		after: ` de ${chapter}.`
	}),
	onboarding_country_contact_lead:
		'Puedes darte de baja en cualquier momento. La dirección y los datos de contacto de PauseAI Global están en nuestra ',
	onboarding_country_contact_policy: 'Política de privacidad',
	onboarding_chapter_launch_label: (country) =>
		`Avisarme cuando empiece un grupo de PauseAI en ${country}`,
	onboarding_chapter_launch_body:
		'PauseAI Global te enviará un correo cuando empiece un grupo, con un enlace para suscribirte a las novedades del grupo.',
	onboarding_in_touch_volunteer: (chapter, country, separate, embedded) =>
		chapter
			? separate
				? embedded
					? `${chapter} se pondrá en contacto contigo sobre el voluntariado.`
					: `Compartiremos los datos que indiques en este formulario con ${chapter}, una organización independiente, para que pueda ponerse en contacto contigo sobre el voluntariado.`
				: `Los organizadores de voluntariado de PauseAI Global ${inCountry('es', country)} recibirán los datos que indiques en este formulario y se pondrán en contacto contigo sobre el voluntariado.`
			: 'PauseAI Global se pondrá en contacto contigo sobre el voluntariado.',
	onboarding_in_touch_lead: (chapter, country, separate, embedded) =>
		chapter
			? separate
				? embedded
					? `${chapter} se pondrá en contacto contigo para dirigir o crear un grupo local.`
					: `Compartiremos los datos que indiques en este formulario con ${chapter}, una organización independiente, para que pueda ponerse en contacto contigo para dirigir o crear un grupo local.`
				: `Los organizadores de voluntariado de PauseAI Global ${inCountry('es', country)} recibirán los datos que indiques en este formulario y se pondrán en contacto contigo para dirigir o crear un grupo local.`
			: 'PauseAI Global se pondrá en contacto contigo sobre el liderazgo.',
	onboarding_confirm_chapter_email: (chapter) =>
		`Recibirás noticias, eventos y campañas de ${chapter}.`
}

const chapterShareIt: ChapterShareMessages = {
	onboarding_chapter_loading: 'Caricamento della domanda sul gruppo locale…',
	onboarding_chapter_lookup_failed:
		"Non siamo riusciti a caricare l'elenco dei gruppi PauseAI, che ci serve per salvare le tue scelte. Riprova.",
	onboarding_chapter_retry: 'Riprova',
	onboarding_chapter_section_label: 'Il tuo gruppo locale',
	onboarding_chapter_heading: (chapter) => `Condividere i tuoi dati con ${chapter}?`,
	onboarding_chapter_body: (chapter) =>
		`Se rispondi sì, il team organizzativo di ${chapter} userà i tuoi dati per coordinare le attività locali di PauseAI. ${chapter} può essere un'organizzazione distinta da PauseAI Global. Puoi cambiare idea in qualsiasi momento scrivendo a ${PRIVACY_EMAIL}.`,
	onboarding_chapter_subscribe_body: (chapter) =>
		`Se rispondi sì, il team organizzativo di ${chapter} userà i tuoi dati per coordinare le attività locali di PauseAI e inviarti notizie locali via e-mail. ${chapter} può essere un'organizzazione distinta da PauseAI Global. Puoi cambiare idea in qualsiasi momento scrivendo a ${PRIVACY_EMAIL}.`,
	onboarding_chapter_yes: (chapter) => `Sì, condividi i miei dati con ${chapter}`,
	onboarding_chapter_site_label: (chapter) => `Condividi i miei dati con ${chapter}`,
	onboarding_chapter_site_body: (chapter) =>
		`Il team organizzativo di ${chapter} userà i tuoi dati per coordinare le attività locali di PauseAI. ${chapter} può essere un'organizzazione distinta da PauseAI Global. Puoi cambiare idea in qualsiasi momento scrivendo a ${PRIVACY_EMAIL}.`,
	onboarding_chapter_subscribe_heading: (chapter) => `Ricevere notizie anche da ${chapter}?`,
	onboarding_chapter_subscribe_yes: (chapter) =>
		`Sì, condividi i miei dati con ${chapter} così che possa inviarmi notizie locali via e-mail`,
	onboarding_chapter_none_heading: (country) =>
		`Condividere i tuoi dati con un gruppo PauseAI in ${country} quando ne nascerà uno?`,
	onboarding_chapter_none_body: (country) =>
		`Se rispondi sì e nasce un gruppo in ${country}, condividiamo con esso i tuoi dati di iscrizione. Può essere un'organizzazione distinta da PauseAI Global. Puoi cambiare idea in qualsiasi momento scrivendo a ${PRIVACY_EMAIL}.`,
	onboarding_chapter_none_yes: 'Sì, condividi i miei dati con il gruppo quando nascerà',
	onboarding_chapter_none_subscribe_heading: (country) =>
		`Ricevere notizie da un gruppo PauseAI in ${country} quando ne nascerà uno?`,
	onboarding_chapter_none_subscribe_yes:
		'Sì, condividi i miei dati con il gruppo quando nascerà, così che possa inviarmi notizie locali via e-mail',
	onboarding_chapter_no: 'No, solo PauseAI Global',
	onboarding_chapter_box_label: (chapter) =>
		`Inviami via e-mail notizie, eventi e campagne di ${chapter}`,
	onboarding_chapter_box_body: (chapter) =>
		`Condivideremo i dati che fornisci in questo modulo con ${chapter}, un'organizzazione indipendente, così potrà inviarti e-mail.`,
	onboarding_check_choices: 'Controlla di nuovo le tue scelte e invia.',
	onboarding_chapter_box_none: (country) =>
		`Non c'è ancora un gruppo PauseAI in ${country}, quindi non è stata mostrata alcuna casella per le e-mail di un gruppo.`,
	onboarding_chapter_box_unavailable: (country) =>
		`Non è stato possibile caricare l'elenco dei gruppi, quindi non è stata mostrata alcuna casella per le e-mail di un gruppo per ${country}.`,
	onboarding_chapter_contact: (chapter) => ({
		before: "Puoi annullare l'iscrizione in qualsiasi momento. Consulta i ",
		contact: 'recapiti',
		between: " e l'",
		privacy: 'informativa sulla privacy',
		after: ` di ${chapter}.`
	}),
	onboarding_country_contact_lead:
		"Puoi annullare l'iscrizione in qualsiasi momento. L'indirizzo e i recapiti di PauseAI Global si trovano nella nostra ",
	onboarding_country_contact_policy: 'Informativa sulla privacy',
	onboarding_chapter_launch_label: (country) =>
		`Avvisami quando nasce un gruppo PauseAI in ${country}`,
	onboarding_chapter_launch_body:
		"PauseAI Global ti invierà un'e-mail quando nasce un gruppo, con un link per iscriverti agli aggiornamenti del gruppo.",
	onboarding_in_touch_volunteer: (chapter, country, separate, embedded) =>
		chapter
			? separate
				? embedded
					? `${chapter} ti contatterà per il volontariato.`
					: `Condivideremo i dati che fornisci in questo modulo con ${chapter}, un'organizzazione indipendente, così potrà contattarti per il volontariato.`
				: `Gli organizzatori dei volontari di PauseAI Global ${inCountry('it', country)} riceveranno i dati che fornisci in questo modulo e ti contatteranno per il volontariato.`
			: 'PauseAI Global ti contatterà per il volontariato.',
	onboarding_in_touch_lead: (chapter, country, separate, embedded) =>
		chapter
			? separate
				? embedded
					? `${chapter} ti contatterà per guidare o avviare un gruppo locale.`
					: `Condivideremo i dati che fornisci in questo modulo con ${chapter}, un'organizzazione indipendente, così potrà contattarti per guidare o avviare un gruppo locale.`
				: `Gli organizzatori dei volontari di PauseAI Global ${inCountry('it', country)} riceveranno i dati che fornisci in questo modulo e ti contatteranno per guidare o avviare un gruppo locale.`
			: 'PauseAI Global ti contatterà per il ruolo di responsabile.',
	onboarding_confirm_chapter_email: (chapter) =>
		`Riceverai notizie, eventi e campagne di ${chapter}.`
}

export interface OnboardingMessages extends ChapterShareMessages {
	onboarding_page_title: string
	onboarding_page_description: string
	onboarding_browse_banner: string
	onboarding_field_full_name: string
	onboarding_placeholder_full_name: string
	onboarding_field_email: string
	onboarding_placeholder_email: string
	onboarding_field_country: string
	onboarding_placeholder_country: string
	onboarding_field_city: string
	onboarding_placeholder_city: string
	onboarding_us_note: string
	// The same as plain text, for a toast or the server's message (the link as its address).
	onboarding_us_note_text: string
	onboarding_btn_continue: string
	onboarding_btn_browse: string
	onboarding_browse_helper: string
	onboarding_step2_heading: string
	// HTML. Step 2's footer: a link to the privacy policy. On a chapter's own site for
	// that chapter, when it is its own legal entity and the details go to it (its box,
	// Volunteer or Lead ticked), onboarding_joint_privacy instead (Harry, 17 Dec): `chapterLink` is the chapter's name, linked to its privacy policy where
	// known (CHAPTER_PRIVACY_URLS).
	onboarding_privacy_notice: string
	onboarding_joint_privacy: (chapter: string, chapterLink: string) => string
	onboarding_saved_choices: string
	onboarding_finish_unchanged: string
	onboarding_at_least_one: string
	// Under step 2's boxes, before Submit.
	onboarding_unsubscribe_any: string
	// PauseAI Global's urgent alerts box (Harry, 15 Dec, after counsel: its own opt-in,
	// replacing the line that said critical alerts come whatever is ticked), right after
	// its news box; and its confirmation.
	onboarding_urgent_alerts_label: string
	onboarding_urgent_alerts_sub: string
	onboarding_confirm_urgent_alerts: string
	onboarding_intent_keep_informed_label: string
	onboarding_confirm_keep_informed: string
	onboarding_intent_newsletter_label: string
	onboarding_intent_newsletter_sub: string
	onboarding_intent_volunteer_label: string
	onboarding_intent_lead_label: string
	onboarding_gdpr_consent: string
	onboarding_btn_submit: string
	onboarding_btn_submitting: string
	onboarding_btn_back: string
	onboarding_confirm_newsletter: string
	onboarding_check_inbox_title: string
	onboarding_check_inbox_body: string
	onboarding_confirm_b_sub: string
	onboarding_confirm_volunteer_title: string
	onboarding_confirm_volunteer_sub: string
	onboarding_browse_header_title: string
	onboarding_browse_header_sub: string
	onboarding_browse_keep_informed_title: string
	onboarding_btn_sign_me_up: string
	onboarding_btn_signing_up: string
	onboarding_section_ways_to_help: string
	onboarding_next_step_title: string
	onboarding_next_step_p1: string
	onboarding_next_step_p2: string
	onboarding_footer_join_conversation: string
	onboarding_footer_discord_btn: string
	onboarding_footer_follow_us: string
	onboarding_step_about: string
	onboarding_step_intent: string
	onboarding_step_volunteer_form: string
	onboarding_step_check_inbox: string
	onboarding_step_next_steps: string
	onboarding_volunteer_title: string
	onboarding_volunteer_intro: string
	onboarding_field_zip: string
	onboarding_placeholder_zip: string
	onboarding_helper_zip: string
	onboarding_field_uk_postcode: string
	onboarding_placeholder_uk_postcode: string
	onboarding_helper_uk_postcode: string
	onboarding_field_university: string
	onboarding_placeholder_university: string
	onboarding_helper_university: string
	onboarding_field_discord: string
	onboarding_helper_discord: string
	onboarding_field_phone: string
	onboarding_placeholder_dial_code: string
	onboarding_placeholder_phone: string
	onboarding_field_languages: string
	onboarding_placeholder_languages: string
	onboarding_field_discovery: string
	onboarding_placeholder_discovery: string
	onboarding_field_motivations: string
	onboarding_field_skills: string
	onboarding_field_hours: string
	onboarding_placeholder_specify: string
	onboarding_agree_volunteer: string
	onboarding_agree_conduct: string
	onboarding_become_paying_member: string
	onboarding_become_paying_member_disclaimer: string
	onboarding_paying_member_heading: string
	onboarding_paying_member_description: string
	onboarding_paying_member_donate_notice: string
	onboarding_lead_title: (role: string) => string
	onboarding_lead_meta: string
	onboarding_lead_intro: string
	onboarding_lead_has_chapter: (country: string) => string
	onboarding_lead_check_chapter: string
	onboarding_lead_what_you_do_title: string
	onboarding_lead_do_1: string
	onboarding_lead_do_2: string
	onboarding_lead_do_3: string
	onboarding_lead_do_4: string
	onboarding_lead_looking_for_title: string
	onboarding_lead_looking_1: string
	onboarding_lead_looking_2: string
	onboarding_lead_looking_3: string
	onboarding_lead_looking_4: string
	onboarding_lead_looking_5: string
	onboarding_lead_looking_6: string
	onboarding_lead_nice_to_have_title: string
	onboarding_lead_nice_1: string
	onboarding_lead_nice_2: string
	onboarding_lead_nice_3: string
	onboarding_lead_imperfect: string
	onboarding_lead_support_title: string
	onboarding_lead_support: string
	onboarding_lead_next_steps_title: string
	onboarding_lead_next_steps: string
	// In place of onboarding_lead_next_steps where the country has a chapter, which
	// usually follows up about a local group (see onboarding_in_touch_lead).
	onboarding_lead_next_steps_chapter: (chapter: string) => string
	// In its place where the chapter list is not known when the lead step opens (the
	// form holds a Lead submit until it is, so only if the list was lost after).
	onboarding_lead_next_steps_unknown: string
	// On the lead path when Volunteer was ticked too: the row holds Lead alone.
	onboarding_lead_also_volunteer: string
	// On step 2 above the Volunteer and Lead boxes, for the same request, until its box
	// is ticked (or Lead, which covers volunteering).
	onboarding_request_tick_again: (intent: 'Volunteer' | 'Lead') => string
	onboarding_lead_apply_btn: string
	onboarding_discovery_pauseai_social: string
	onboarding_discovery_other_social: string
	onboarding_discovery_referral: string
	onboarding_discovery_news: string
	onboarding_discovery_event: string
	onboarding_discovery_search: string
	onboarding_discovery_other: string
	onboarding_motivation_ai_safety: string
	onboarding_motivation_democratic_oversight: string
	onboarding_motivation_ethical_tech: string
	onboarding_motivation_ai_governance: string
	onboarding_motivation_job_displacement: string
	onboarding_motivation_misinformation: string
	onboarding_motivation_deepfakes: string
	onboarding_motivation_power: string
	onboarding_motivation_privacy: string
	onboarding_motivation_environment: string
	onboarding_motivation_addiction: string
	onboarding_motivation_weapons: string
	onboarding_motivation_cyber: string
	onboarding_motivation_bioweapons: string
	onboarding_motivation_other: string
	onboarding_skill_software: string
	onboarding_skill_video: string
	onboarding_skill_social_media: string
	onboarding_skill_events: string
	onboarding_skill_speaking: string
	onboarding_skill_writing: string
	onboarding_skill_design: string
	onboarding_skill_research: string
	onboarding_skill_comms: string
	onboarding_skill_fundraising: string
	onboarding_skill_community: string
	onboarding_skill_advocacy: string
	onboarding_skill_education: string
	onboarding_skill_admin: string
	onboarding_skill_legal: string
	onboarding_skill_other: string
	onboarding_hours_under_3: string
	onboarding_hours_3_6: string
	onboarding_hours_6_10: string
	onboarding_hours_10_20: string
	onboarding_hours_20_plus: string
	onboarding_action_ai_concerns_title: string
	onboarding_action_ai_concerns_sub: string
	onboarding_action_email_reps_title: string
	onboarding_action_email_reps_sub: string
	onboarding_action_lobby_title: string
	onboarding_action_lobby_sub: string
	onboarding_action_talk_title: string
	onboarding_action_talk_sub: string
	onboarding_action_hub_title: string
	onboarding_action_hub_sub: string
	onboarding_action_uk_events_title: string
	onboarding_action_uk_events_sub: string
	onboarding_action_uk_email_mp_title: string
	onboarding_action_uk_email_mp_sub: string
	onboarding_action_petitions_title: string
	onboarding_action_petitions_sub: string
	onboarding_action_donate_title: string
	onboarding_action_donate_sub: string
	onboarding_error_generic: string
	onboarding_error_unexpected: string
	// The server's answer to a post from a form older than the signup it updates
	// (`formOutdated`, a 409, CiviCRM's `form_outdated` included).
	onboarding_form_outdated: string
	// CiviCRM kept an earlier No over a tick of the chapter box and saved nothing
	// (`chapterAnswerHeld`, a 409): only staff change it.
	onboarding_chapter_answer_held: string
	// The browse card on an earlier signup it can't record the email choice for (made
	// on an older form): nothing was saved; where to make the choice instead.
	onboarding_email_choice_not_saved: string
}

const en: OnboardingMessages = {
	...chapterShareEn,
	onboarding_page_title: 'Get involved',
	onboarding_page_description:
		'Find the highest-impact way for you to help pause the development of superhuman AI.',
	onboarding_browse_banner:
		"You're browsing without signing up, leave your email below so we can tell you when new opportunities go live.",
	onboarding_field_full_name: 'Full name *',
	onboarding_placeholder_full_name: 'Full name',
	onboarding_field_email: 'Email *',
	onboarding_placeholder_email: 'Email',
	onboarding_field_country: 'Country of residence *',
	onboarding_placeholder_country: 'Select your country',
	onboarding_field_city: 'City / town of residence *',
	onboarding_placeholder_city: 'City / town',
	onboarding_us_note:
		'In the US, People for a Pause organises volunteering. Head over to <a target="_blank" rel="noopener noreferrer" href="https://peopleforapause.org/get-involved">People for a Pause</a> to get involved.',
	onboarding_us_note_text:
		'In the US, People for a Pause organises volunteering. Head over to People for a Pause (peopleforapause.org/get-involved) to get involved.',
	onboarding_btn_continue: 'Continue →',
	onboarding_btn_browse: '👀 I just want to take action now',
	onboarding_browse_helper: 'Skip ahead to see the actions you can take today, no email required.',
	onboarding_step2_heading: 'What would you like from us?',
	onboarding_privacy_notice:
		'<a target="_blank" rel="noopener noreferrer" href="/privacy">Privacy policy</a>',
	onboarding_joint_privacy: (chapter, chapterLink) =>
		`${chapter} and PauseAI Global hold your details together. Privacy: ${chapterLink} · <a target="_blank" rel="noopener noreferrer" href="/privacy">PauseAI Global</a>`,
	onboarding_saved_choices: 'Your earlier email choices are saved.',
	onboarding_finish_unchanged: 'Finish without changes',
	onboarding_at_least_one: 'Tick at least one box to continue.',
	onboarding_unsubscribe_any: 'You can unsubscribe from any of these at any time.',
	onboarding_urgent_alerts_label: 'Email me urgent alerts from PauseAI Global',
	onboarding_urgent_alerts_sub:
		'Rare, time-critical calls to action, for example after a major AI incident.',
	onboarding_confirm_urgent_alerts: "You'll get urgent alerts from PauseAI Global.",
	onboarding_intent_keep_informed_label: 'Email me news, events and campaigns from PauseAI Global',
	onboarding_confirm_keep_informed: "You'll get news, events and campaigns from PauseAI Global.",
	onboarding_intent_newsletter_label: "Subscribe to PauseAI Global's Substack",
	onboarding_intent_newsletter_sub: "AI news from the PauseAI team's perspective.",
	onboarding_intent_volunteer_label: 'I want to volunteer',
	onboarding_intent_lead_label: 'I want to lead or start a group',
	onboarding_gdpr_consent:
		'I agree to the <a target="_blank" rel="noopener noreferrer" href="/privacy">Privacy Policy</a>.&nbsp;*',
	onboarding_btn_submit: 'Submit →',
	onboarding_btn_submitting: 'Submitting...',
	onboarding_btn_back: '← Back',
	onboarding_confirm_newsletter:
		"You're subscribed to our Substack: AI news from the PauseAI team's perspective, delivered by email.",
	onboarding_check_inbox_title: 'Check your inbox',
	onboarding_check_inbox_body:
		"We've sent you an email. Click the link in it to confirm your address. If it's not there, check your spam folder.",
	onboarding_confirm_b_sub: 'Here are a few ways to make a difference today.',
	onboarding_confirm_volunteer_title: 'Welcome to the team.',
	onboarding_confirm_volunteer_sub: "You're on the volunteer list. We'll be in touch soon.",
	onboarding_browse_header_title: 'Take action right now.',
	onboarding_browse_header_sub:
		'Below are some actions you can take right now. The best way to stay informed about new opportunities is to sign up below.',
	onboarding_browse_keep_informed_title: 'Email me news, events and campaigns from PauseAI Global',
	onboarding_btn_sign_me_up: 'Sign me up →',
	onboarding_btn_signing_up: 'Signing up...',
	onboarding_section_ways_to_help: 'A few ways to help today',
	onboarding_next_step_title: '★ Recommended next step',
	onboarding_next_step_p1:
		'Join one of our Member Community Welcome Meetings, or a local social event, to find out more about PauseAI\'s community: <a target="_blank" rel="noopener noreferrer" href="/events">see upcoming events</a>.',
	onboarding_next_step_p2:
		'Want to get kick-started into action straight away? Check out our <a target="_blank" rel="noopener noreferrer" href="/action">list of actions</a>.',
	onboarding_footer_join_conversation: 'Join the conversation',
	onboarding_footer_discord_btn: 'Join PauseAI on Discord',
	onboarding_footer_follow_us: 'Follow us',
	onboarding_step_about: 'About you',
	onboarding_step_intent: 'Your choices',
	onboarding_step_volunteer_form: 'Volunteer form',
	onboarding_step_check_inbox: 'Check your inbox',
	onboarding_step_next_steps: 'Next steps',
	onboarding_volunteer_title: 'Sign up to volunteer',
	onboarding_volunteer_intro: 'Tell us a bit about yourself so we can find a role that fits.',
	onboarding_field_zip: 'Zip code',
	onboarding_placeholder_zip: 'e.g. 02134',
	onboarding_helper_zip: 'Your 5-digit zip code is used to find your Local Group.',
	onboarding_field_uk_postcode: 'Postcode',
	onboarding_placeholder_uk_postcode: 'e.g. SW1A 1AA',
	onboarding_helper_uk_postcode:
		"Your full postcode. We use it to connect you with your MP's constituency and your nearest local group.",
	onboarding_field_university: 'University (optional)',
	onboarding_placeholder_university: 'Search by name or abbreviation, e.g. LSE',
	onboarding_helper_university: 'Studying at a university? Let us know which one.',
	onboarding_field_discord: 'Discord username',
	onboarding_helper_discord:
		'If you don\'t have a Discord account, we encourage you to <a target="_blank" rel="noopener noreferrer" href="https://discord.com/register">create one here</a>.',
	onboarding_field_phone: 'Phone number',
	onboarding_placeholder_dial_code: '+1',
	onboarding_placeholder_phone: '(555) 000-0000',
	onboarding_field_languages: 'What languages do you speak? *',
	onboarding_placeholder_languages: 'Select languages',
	onboarding_field_discovery: 'How did you find out about PauseAI?',
	onboarding_placeholder_discovery: 'Select an option',
	onboarding_field_motivations: 'What motivated you to join?',
	onboarding_field_skills: 'Skills & interests',
	onboarding_field_hours: 'How much time can you commit weekly? *',
	onboarding_placeholder_specify: 'Please specify',
	onboarding_agree_volunteer:
		'I agree with the <a target="_blank" rel="noopener noreferrer" href="/volunteer-agreement">Volunteer Agreement</a>&nbsp;*',
	onboarding_agree_conduct:
		'I agree with the <a target="_blank" rel="noopener noreferrer" href="/code-of-conduct">Code of Conduct</a>&nbsp;*',
	onboarding_become_paying_member:
		'I want to become a paying member — open the donation page after submitting.',
	onboarding_become_paying_member_disclaimer:
		'The payment processor (Stripe) will open in a new tab when you submit.',
	onboarding_paying_member_heading: 'Would you like to become a paying member of PauseAI Global?',
	onboarding_paying_member_description:
		'By contributing a $5 monthly fee, you can support the work of PauseAI Global volunteers to protest, lobby and coordinate for a global pause on the development of Artificial General Intelligence. To unsubscribe, message us at <a href="mailto:unsubscribe@pauseai.info">unsubscribe@pauseai.info</a>.',
	onboarding_paying_member_donate_notice:
		'You can also make a larger contribution to PauseAI Global by donating to us <a target="_blank" rel="noopener noreferrer" href="https://pauseai.info/donate">here</a>.',
	onboarding_lead_title: (role) => `${role} Volunteer Description`,
	onboarding_lead_meta: 'Part-time volunteer role · 5–15 hours/week',
	onboarding_lead_intro:
		'Pause AI Global is looking for leaders around the world to run local groups that lead organising efforts in their area. This is a part-time volunteer role requiring 5-15 hours per week. Each group leader will be responsible for planning direct actions, mobilising volunteers and coordinating with the Global PauseAI team.',
	onboarding_lead_has_chapter: (country) =>
		`<strong>${country} already has a PauseAI chapter</strong>, so rather than founding a national group, you could lead a regional or city group within it. Find your chapter at <a target="_blank" rel="noopener noreferrer" href="/communities">pauseai.info/communities</a>, or apply below and we'll talk it through.`,
	onboarding_lead_check_chapter:
		'<strong>First, check that your country doesn\'t already have a chapter:</strong> <a target="_blank" rel="noopener noreferrer" href="/communities">pauseai.info/communities</a>.',
	onboarding_lead_what_you_do_title: "What you'll do",
	onboarding_lead_do_1:
		'Recruit and grow your local group by welcoming new volunteers and organising events together.',
	onboarding_lead_do_2: 'Build relationships with local activist groups and journalists.',
	onboarding_lead_do_3:
		"Meet monthly with PauseAI's Global team to swap ideas and stay coordinated with the global strategy and quarterly campaigns.",
	onboarding_lead_do_4: 'Share what your chapter is up to on social media and help promote events.',
	onboarding_lead_looking_for_title: "What we're looking for",
	onboarding_lead_looking_1:
		'Ability to plan and execute direct actions, including workshops and public events.',
	onboarding_lead_looking_2:
		'Excellent communication skills, eager and able to engage diverse communities.',
	onboarding_lead_looking_3:
		'Self-motivated, with the ability to work independently and as part of a team.',
	onboarding_lead_looking_4: "Passion for AI safety and alignment with PauseAI's mission.",
	onboarding_lead_looking_5: 'Comfortable communicating in English',
	onboarding_lead_looking_6: 'Adhere and practice to a non-violent, legal approach.',
	onboarding_lead_nice_to_have_title: 'What would be nice to have',
	onboarding_lead_nice_1: 'Strong organising skills and experience in grassroots activism.',
	onboarding_lead_nice_2: 'Lobbying skills and policymaker engagement experience',
	onboarding_lead_nice_3: 'Media and content writing experience',
	onboarding_lead_imperfect:
		'If you do not meet all of the requirements, we still want to hear from you. The commitment to AI Safety and the belief we can make an impact is the most important factor; we can provide training, resources and a community to lean on.',
	onboarding_lead_support_title: "Support you'll get",
	onboarding_lead_support:
		"You'll join a global network of organisers who are all figuring this out together. We meet monthly, share resources across our chat platforms and help each other troubleshoot. It's a great way to learn new skills, meet thoughtful people and be part of a fast-growing movement that's working on one of the most important issues of our time.",
	onboarding_lead_next_steps_title: 'Next steps',
	onboarding_lead_next_steps:
		'If this sounds like you, please fill in our lead application form below. Our PauseAI Global organising director Irina Tavera reviews every application and will be in touch about next steps.',
	onboarding_lead_next_steps_chapter: (chapter) =>
		`If this sounds like you, please fill in our lead application form below. ${chapter}'s organisers will be in touch about leading or starting a local group.`,
	onboarding_lead_next_steps_unknown:
		"If this sounds like you, please fill in our lead application form below. If PauseAI has a chapter in your country, its organisers will be in touch about leading or starting a local group; otherwise PauseAI Global's organising director reviews every application and will be in touch.",
	onboarding_lead_also_volunteer:
		"You also ticked volunteering: we've noted you as a lead, which covers volunteering.",
	onboarding_request_tick_again: (intent) =>
		`Your earlier request to ${intent === 'Lead' ? 'lead or start a group' : 'volunteer'} wasn't carried over, as the form or your country has changed. Tick it again below if you still want it.`,
	onboarding_lead_apply_btn: 'Apply to become a lead',
	onboarding_discovery_pauseai_social: 'PauseAI affiliated social media',
	onboarding_discovery_other_social: 'Non-PauseAI affiliated social media',
	onboarding_discovery_referral: 'Friend/Family referral',
	onboarding_discovery_news: 'News article',
	onboarding_discovery_event: 'Event/Presentation',
	onboarding_discovery_search: 'Internet search',
	onboarding_discovery_other: 'Other',
	onboarding_motivation_ai_safety: 'AI Safety',
	onboarding_motivation_democratic_oversight: 'Need for democratic oversight',
	onboarding_motivation_ethical_tech: 'Ethical technology',
	onboarding_motivation_ai_governance: 'AI Governance',
	onboarding_motivation_job_displacement: 'Job Displacement',
	onboarding_motivation_misinformation: 'Misinformation',
	onboarding_motivation_deepfakes: 'Deepfake scams and harassment',
	onboarding_motivation_power: 'Concentration of power',
	onboarding_motivation_privacy: 'Privacy loss',
	onboarding_motivation_environment: 'Environmental damage',
	onboarding_motivation_addiction: 'Technology addiction',
	onboarding_motivation_weapons: 'Autonomous weapons',
	onboarding_motivation_cyber: 'Cyberattacks',
	onboarding_motivation_bioweapons: 'Bioweapons',
	onboarding_motivation_other: 'Other',
	onboarding_skill_software: 'Software Development',
	onboarding_skill_video: 'Video Creation',
	onboarding_skill_social_media: 'Social Media Management',
	onboarding_skill_events: 'Event Organization',
	onboarding_skill_speaking: 'Public Speaking/ Presentation',
	onboarding_skill_writing: 'Writing',
	onboarding_skill_design: 'Graphic Design/ Visual Arts',
	onboarding_skill_research: 'Research',
	onboarding_skill_comms: 'Communications/ PR',
	onboarding_skill_fundraising: 'Fundraising',
	onboarding_skill_community: 'Community Organizing',
	onboarding_skill_advocacy: 'Political Advocacy/ Lobbying',
	onboarding_skill_education: 'Education/ Teaching',
	onboarding_skill_admin: 'Administrative Support',
	onboarding_skill_legal: 'Legal Knowledge',
	onboarding_skill_other: 'Other',
	onboarding_hours_under_3: 'Less than 3 hours',
	onboarding_hours_3_6: '3-6 hours',
	onboarding_hours_6_10: '6-10 hours',
	onboarding_hours_10_20: '10-20 hours',
	onboarding_hours_20_plus: '20+ hours',
	onboarding_action_ai_concerns_title: 'Share your AI concerns',
	onboarding_action_ai_concerns_sub: 'Tell your story and add your voice to the public record.',
	onboarding_action_email_reps_title: 'Email your elected representatives',
	onboarding_action_email_reps_sub:
		'Use our Email Builder for a pre-drafted message you can personalize and send.',
	onboarding_action_lobby_title: 'Contact your elected officials',
	onboarding_action_lobby_sub: 'Our lobby tips walk you through what to say.',
	onboarding_action_talk_title: 'Talk to someone in your life about AI safety',
	onboarding_action_talk_sub:
		'A friend, neighbour, colleague, or family member. Our <a target="_blank" rel="noopener noreferrer" href="/counterarguments">counterarguments guide</a> can help you answer tough questions and encourage others to act.',
	onboarding_action_hub_title: 'Action Hub — find a volunteer project',
	onboarding_action_hub_sub:
		'Browse volunteer projects and join one that matches your skills and time.',
	onboarding_action_uk_events_title: 'PauseAI UK events — join one near you',
	onboarding_action_uk_events_sub:
		'See what PauseAI UK has coming up, from local meetups to protests, and sign up.',
	onboarding_action_uk_email_mp_title: 'Email your MP: regulate AI developers now',
	onboarding_action_uk_email_mp_sub:
		"Use PauseAI UK's tool to ask your MP to back the letter to the Prime Minister calling for AI developers to be regulated.",
	onboarding_action_petitions_title: 'Sign the petitions',
	onboarding_action_petitions_sub:
		'Add your name alongside thousands of others calling for safer AI.',
	onboarding_action_donate_title: 'Donate or pick up some gear',
	onboarding_action_donate_sub:
		'Make a <a target="_blank" rel="noopener noreferrer" href="/donate">donation</a> or pick up some gear from our <a target="_blank" rel="noopener noreferrer" href="https://pauseai-shop.fourthwall.com/">store</a>.',
	onboarding_error_generic: 'Something went wrong. Please try again.',
	onboarding_error_unexpected: 'An unexpected error occurred. Please try again.',
	onboarding_form_outdated: 'This form has been updated. Please reload the page and submit again.',
	onboarding_chapter_answer_held: `We've kept your earlier answer about sharing your details with your local chapter, so this wasn't saved. To change that answer, email ${PRIVACY_EMAIL} and our team will update it. If you ticked other boxes, untick the chapter box and submit again to save those.`,
	onboarding_email_choice_not_saved:
		"Nothing was saved: this card can't update an earlier signup that may have used an older version of this form. Please use the join form to make your choice, or the unsubscribe link in any of our emails to stop them."
}

const de: OnboardingMessages = {
	...chapterShareDe,
	onboarding_page_title: 'Mitmachen',
	onboarding_page_description:
		'Finde heraus, wie du am meisten dazu beitragen kannst, die Entwicklung übermenschlicher KI zu pausieren.',
	onboarding_browse_banner:
		'Du schaust dich gerade ohne Anmeldung um. Hinterlass unten deine E-Mail-Adresse, dann geben wir dir Bescheid, sobald es Neues zum Mitmachen gibt.',
	onboarding_field_full_name: 'Vor- und Nachname *',
	onboarding_placeholder_full_name: 'Vor- und Nachname',
	onboarding_field_email: 'E-Mail-Adresse *',
	onboarding_placeholder_email: 'E-Mail-Adresse',
	onboarding_field_country: 'Land *',
	onboarding_placeholder_country: 'Land auswählen',
	onboarding_field_city: 'Wohnort *',
	onboarding_placeholder_city: 'Stadt oder Gemeinde',
	onboarding_us_note:
		'In den USA organisiert People for a Pause die ehrenamtliche Mitarbeit. Besuche <a target="_blank" rel="noopener noreferrer" href="https://peopleforapause.org/get-involved">People for a Pause</a>, um dich zu engagieren.',
	onboarding_us_note_text:
		'In den USA organisiert People for a Pause die ehrenamtliche Mitarbeit. Besuche People for a Pause (peopleforapause.org/get-involved), um dich zu engagieren.',
	onboarding_btn_continue: 'Weiter →',
	onboarding_btn_browse: '👀 Direkt loslegen',
	onboarding_browse_helper: 'Sieh dir an, was du heute schon tun kannst, ganz ohne E-Mail-Adresse.',
	onboarding_step2_heading: 'Was möchtest du von uns?',
	onboarding_privacy_notice:
		'<a target="_blank" rel="noopener noreferrer" href="/privacy">Datenschutzerklärung</a>',
	onboarding_joint_privacy: (chapter, chapterLink) =>
		`${chapter} und PauseAI Global verwalten deine Daten gemeinsam. Datenschutz: ${chapterLink} · <a target="_blank" rel="noopener noreferrer" href="/privacy">PauseAI Global</a>`,
	onboarding_saved_choices: 'Deine bisherigen E-Mail-Einstellungen sind gespeichert.',
	onboarding_finish_unchanged: 'Ohne Änderungen abschließen',
	onboarding_at_least_one: 'Kreuze mindestens ein Kästchen an, um fortzufahren.',
	onboarding_unsubscribe_any: 'Du kannst dich jederzeit von jeder dieser Optionen abmelden.',
	onboarding_urgent_alerts_label:
		'Schick mir dringende Benachrichtigungen von PauseAI Global per E-Mail',
	onboarding_urgent_alerts_sub:
		'Seltene, zeitkritische Aufrufe zum Handeln, zum Beispiel nach einem schweren KI-Vorfall.',
	onboarding_confirm_urgent_alerts: 'Du bekommst dringende Benachrichtigungen von PauseAI Global.',
	onboarding_intent_keep_informed_label:
		'Schick mir Neuigkeiten, Veranstaltungen und Kampagnen von PauseAI Global per E-Mail',
	onboarding_confirm_keep_informed:
		'Du bekommst Neuigkeiten, Veranstaltungen und Kampagnen von PauseAI Global.',
	onboarding_intent_newsletter_label: 'Den Substack von PauseAI Global abonnieren',
	onboarding_intent_newsletter_sub: 'KI-Nachrichten aus Sicht des PauseAI-Teams.',
	onboarding_intent_volunteer_label: 'Ich möchte mich freiwillig engagieren',
	onboarding_intent_lead_label: 'Ich möchte eine Gruppe leiten oder gründen',
	onboarding_gdpr_consent:
		'Ich stimme der <a target="_blank" rel="noopener noreferrer" href="/privacy">Datenschutzerklärung</a> zu.&nbsp;*',
	onboarding_btn_submit: 'Absenden →',
	onboarding_btn_submitting: 'Wird gesendet …',
	onboarding_btn_back: '← Zurück',
	onboarding_confirm_newsletter:
		'Du hast unseren Substack abonniert und bekommst KI-Nachrichten aus Sicht des PauseAI-Teams per E-Mail.',
	onboarding_check_inbox_title: 'Schau in dein Postfach',
	onboarding_check_inbox_body:
		'Wir haben dir eine E-Mail geschickt. Klick auf den Link darin, um deine E-Mail-Adresse zu bestätigen. Falls du die E-Mail nicht findest, schau im Spam-Ordner nach.',
	onboarding_confirm_b_sub: 'So kannst du heute schon etwas bewirken.',
	onboarding_confirm_volunteer_title: 'Willkommen im Team.',
	onboarding_confirm_volunteer_sub:
		'Du stehst auf der Freiwilligenliste. Wir melden uns bald bei dir.',
	onboarding_browse_header_title: 'Jetzt loslegen.',
	onboarding_browse_header_sub:
		'Im Folgenden findest du Aktionen, die du sofort ergreifen kannst. Am besten bleibst du über neue Möglichkeiten informiert, indem du dich unten anmeldest.',
	onboarding_browse_keep_informed_title:
		'Schick mir Neuigkeiten, Veranstaltungen und Kampagnen von PauseAI Global per E-Mail',
	onboarding_btn_sign_me_up: 'Anmelden →',
	onboarding_btn_signing_up: 'Wird angemeldet …',
	onboarding_section_ways_to_help: 'So kannst du heute helfen',
	onboarding_next_step_title: '★ Empfohlener nächster Schritt',
	onboarding_next_step_p1:
		'Komm zu einem Willkommenstreffen für Mitglieder oder zu einem Treffen in deiner Nähe und lern die PauseAI-Community kennen: <a target="_blank" rel="noopener noreferrer" href="/events">Termine ansehen</a>.',
	onboarding_next_step_p2:
		'Möchtest du sofort aktiv werden? Sieh dir unsere <a target="_blank" rel="noopener noreferrer" href="/action">Aktionsliste</a> an.',
	onboarding_footer_join_conversation: 'Mitreden',
	onboarding_footer_discord_btn: 'Zum PauseAI-Discord',
	onboarding_footer_follow_us: 'Folge uns',
	onboarding_step_about: 'Über dich',
	onboarding_step_intent: 'Deine Auswahl',
	onboarding_step_volunteer_form: 'Freiwilligenformular',
	onboarding_step_check_inbox: 'Postfach prüfen',
	onboarding_step_next_steps: 'Nächste Schritte',
	onboarding_volunteer_title: 'Anmeldung für Freiwillige',
	onboarding_volunteer_intro:
		'Erzähl uns ein bisschen von dir, damit wir eine passende Aufgabe für dich finden.',
	onboarding_field_zip: 'Postleitzahl',
	onboarding_placeholder_zip: 'z. B. 02134',
	onboarding_helper_zip:
		'Deine 5-stellige Postleitzahl wird verwendet, um deine lokale Gruppe zu finden.',
	onboarding_field_uk_postcode: 'Postleitzahl (UK)',
	onboarding_placeholder_uk_postcode: 'z. B. SW1A 1AA',
	onboarding_helper_uk_postcode:
		'Deine vollständige Postleitzahl. Wir nutzen sie, um dich deinem Wahlkreis und der nächsten lokalen Gruppe zuzuordnen.',
	onboarding_field_university: 'Universität (optional)',
	onboarding_placeholder_university: 'Nach Name oder Abkürzung suchen, z. B. LSE',
	onboarding_helper_university: 'Studierst du an einer Universität? Sag uns, an welcher.',
	onboarding_field_discord: 'Discord-Benutzername',
	onboarding_helper_discord:
		'Noch kein Discord-Konto? Wir empfehlen dir, <a target="_blank" rel="noopener noreferrer" href="https://discord.com/register">eins zu erstellen</a>.',
	onboarding_field_phone: 'Telefonnummer',
	onboarding_placeholder_dial_code: '+49',
	onboarding_placeholder_phone: '170 0000000',
	onboarding_field_languages: 'Welche Sprachen sprichst du? *',
	onboarding_placeholder_languages: 'Sprachen auswählen',
	onboarding_field_discovery: 'Wie hast du von PauseAI erfahren?',
	onboarding_placeholder_discovery: 'Option auswählen',
	onboarding_field_motivations: 'Warum machst du mit?',
	onboarding_field_skills: 'Fähigkeiten & Interessen',
	onboarding_field_hours: 'Wie viel Zeit hast du pro Woche? *',
	onboarding_placeholder_specify: 'Bitte angeben',
	onboarding_agree_volunteer:
		'Ich stimme der <a target="_blank" rel="noopener noreferrer" href="/volunteer-agreement">Freiwilligenvereinbarung</a> zu&nbsp;*',
	onboarding_agree_conduct:
		'Ich stimme dem <a target="_blank" rel="noopener noreferrer" href="/code-of-conduct">Verhaltenskodex</a> zu&nbsp;*',
	onboarding_become_paying_member:
		'Ich möchte zahlendes Mitglied werden (nach dem Absenden öffnet sich die Spendenseite).',
	onboarding_become_paying_member_disclaimer:
		'Beim Absenden öffnet sich die Zahlungsseite von Stripe in einem neuen Tab.',
	onboarding_paying_member_heading: 'Möchtest du zahlendes Mitglied von PauseAI Global werden?',
	onboarding_paying_member_description:
		'Mit 5 US-Dollar im Monat unterstützt du die Freiwilligen von PauseAI Global. Sie organisieren Proteste, machen Lobbyarbeit und koordinieren den Einsatz für eine weltweite Pause bei der Entwicklung allgemeiner künstlicher Intelligenz (AGI). Wenn du deine Mitgliedschaft beenden möchtest, schreib uns an <a href="mailto:unsubscribe@pauseai.info">unsubscribe@pauseai.info</a>.',
	onboarding_paying_member_donate_notice:
		'Du kannst PauseAI Global auch mit einer <a target="_blank" rel="noopener noreferrer" href="https://pauseai.info/donate">größeren Spende</a> unterstützen.',
	onboarding_lead_title: (role) => `${role}: Aufgabenbeschreibung`,
	onboarding_lead_meta: 'Ehrenamt · 5–15 Stunden pro Woche',
	onboarding_lead_intro:
		'PauseAI Global sucht auf der ganzen Welt Menschen, die lokale Gruppen leiten und die Arbeit in ihrer Region koordinieren. Das ist ein Ehrenamt, für das du mit 5 bis 15 Stunden pro Woche rechnen solltest. Als Gruppenleitung planst du Aktionen, gewinnst Freiwillige und stimmst dich mit dem globalen PauseAI-Team ab.',
	onboarding_lead_has_chapter: (country) =>
		`<strong>${country} hat bereits eine nationale PauseAI-Gruppe</strong>, daher könntest du stattdessen eine regionale oder städtische Gruppe leiten. Finde sie unter <a target="_blank" rel="noopener noreferrer" href="/communities">pauseai.info/communities</a>, oder bewirb dich unten, dann besprechen wir es gemeinsam.`,
	onboarding_lead_check_chapter:
		'<strong>Schau zuerst nach, ob es in deinem Land schon eine nationale Gruppe gibt:</strong> <a target="_blank" rel="noopener noreferrer" href="/communities">pauseai.info/communities</a>.',
	onboarding_lead_what_you_do_title: 'Deine Aufgaben',
	onboarding_lead_do_1:
		'Deine lokale Gruppe aufbauen und wachsen lassen, indem du neue Freiwillige willkommen heißt und gemeinsam Events organisierst.',
	onboarding_lead_do_2:
		'Kontakte zu anderen Aktivist:innen und zu Journalist:innen vor Ort knüpfen.',
	onboarding_lead_do_3:
		'Dich einmal im Monat mit dem globalen PauseAI-Team treffen, um Ideen auszutauschen und eure Arbeit auf die globale Strategie und die Quartalskampagnen abzustimmen.',
	onboarding_lead_do_4:
		'Die Aktivitäten deiner Gruppe in sozialen Medien teilen und Events bekannt machen.',
	onboarding_lead_looking_for_title: 'Das bringst du mit',
	onboarding_lead_looking_1:
		'Du kannst Aktionen planen und durchführen, zum Beispiel Workshops und öffentliche Veranstaltungen.',
	onboarding_lead_looking_2:
		'Du kommunizierst sehr gut und gehst gern auf ganz unterschiedliche Menschen zu.',
	onboarding_lead_looking_3:
		'Du ergreifst selbst die Initiative und arbeitest sowohl eigenständig als auch im Team.',
	onboarding_lead_looking_4:
		'KI-Sicherheit liegt dir am Herzen, und du stehst hinter den Zielen von PauseAI.',
	onboarding_lead_looking_5: 'Du kannst dich gut auf Englisch verständigen.',
	onboarding_lead_looking_6: 'Du handelst gewaltfrei und hältst dich an geltendes Recht.',
	onboarding_lead_nice_to_have_title: 'Von Vorteil',
	onboarding_lead_nice_1:
		'Du kannst gut organisieren und hast Erfahrung mit Aktivismus an der Basis.',
	onboarding_lead_nice_2: 'Du hast Erfahrung mit Lobbyarbeit und im Umgang mit Politiker:innen.',
	onboarding_lead_nice_3: 'Du hast Erfahrung mit Medien und im Schreiben.',
	onboarding_lead_imperfect:
		'Auch wenn du nicht alle Anforderungen erfüllst, freuen wir uns über deine Bewerbung. Am wichtigsten ist, dass dir KI-Sicherheit ein Anliegen ist und du überzeugt bist, dass wir etwas bewirken können. Wir bieten dir Schulungen, Material und eine Community, die dich unterstützt.',
	onboarding_lead_support_title: 'So unterstützen wir dich',
	onboarding_lead_support:
		'Du wirst Teil eines weltweiten Netzwerks von Organisator:innen, die gemeinsam herausfinden, was funktioniert. Wir treffen uns einmal im Monat, teilen Material in unseren Chats und helfen einander, wenn es irgendwo hakt. So lernst du Neues, triffst kluge Köpfe und bist Teil einer schnell wachsenden Bewegung, die an einem der wichtigsten Themen unserer Zeit arbeitet.',
	onboarding_lead_next_steps_title: 'Nächste Schritte',
	onboarding_lead_next_steps:
		'Wenn das zu dir passt, fülle bitte unten unser Bewerbungsformular aus. Irina Tavera, die globale Organizing Director von PauseAI, prüft jede Bewerbung und meldet sich bei dir wegen der nächsten Schritte.',
	onboarding_lead_next_steps_chapter: (chapter) =>
		`Wenn das zu dir passt, fülle bitte unten unser Bewerbungsformular aus. Das Orga-Team von ${chapter} meldet sich bei dir wegen der Leitung oder Gründung einer lokalen Gruppe.`,
	onboarding_lead_next_steps_unknown:
		'Wenn das zu dir passt, fülle bitte unten unser Bewerbungsformular aus. Gibt es in deinem Land eine PauseAI-Gruppe, meldet sich ihr Orga-Team wegen der Leitung oder Gründung einer lokalen Gruppe bei dir; sonst prüft die globale Organizing Director von PauseAI jede Bewerbung und meldet sich bei dir.',
	onboarding_lead_also_volunteer:
		'Du hast auch Mitarbeit angekreuzt: Wir haben dich als Leitung vermerkt, das schließt die Mitarbeit ein.',
	onboarding_request_tick_again: (intent) =>
		`Deine frühere Anfrage, ${intent === 'Lead' ? 'eine Gruppe zu leiten oder zu gründen' : 'mitzuarbeiten'}, wurde nicht übernommen, da sich das Formular oder dein Land geändert hat. Kreuze sie unten erneut an, wenn du sie weiterhin möchtest.`,
	onboarding_lead_apply_btn: 'Jetzt bewerben',
	onboarding_discovery_pauseai_social: 'Social Media von PauseAI',
	onboarding_discovery_other_social: 'Andere Social Media',
	onboarding_discovery_referral: 'Freundeskreis oder Familie',
	onboarding_discovery_news: 'Medienbericht',
	onboarding_discovery_event: 'Veranstaltung / Vortrag',
	onboarding_discovery_search: 'Internetsuche',
	onboarding_discovery_other: 'Sonstiges',
	onboarding_motivation_ai_safety: 'KI-Sicherheit',
	onboarding_motivation_democratic_oversight: 'Demokratische Kontrolle',
	onboarding_motivation_ethical_tech: 'Ethische Technologie',
	onboarding_motivation_ai_governance: 'KI-Regulierung',
	onboarding_motivation_job_displacement: 'Jobverlust durch KI',
	onboarding_motivation_misinformation: 'Falschinformationen',
	onboarding_motivation_deepfakes: 'Betrug und Belästigung durch Deepfakes',
	onboarding_motivation_power: 'Machtkonzentration',
	onboarding_motivation_privacy: 'Verlust der Privatsphäre',
	onboarding_motivation_environment: 'Umweltschäden',
	onboarding_motivation_addiction: 'Technologiesucht',
	onboarding_motivation_weapons: 'Autonome Waffen',
	onboarding_motivation_cyber: 'Cyberangriffe',
	onboarding_motivation_bioweapons: 'Biowaffen',
	onboarding_motivation_other: 'Sonstiges',
	onboarding_skill_software: 'Softwareentwicklung',
	onboarding_skill_video: 'Videoproduktion',
	onboarding_skill_social_media: 'Social-Media-Management',
	onboarding_skill_events: 'Veranstaltungen organisieren',
	onboarding_skill_speaking: 'Reden halten / Präsentieren',
	onboarding_skill_writing: 'Schreiben',
	onboarding_skill_design: 'Grafikdesign / Bildende Kunst',
	onboarding_skill_research: 'Recherche / Forschung',
	onboarding_skill_comms: 'Kommunikation / PR',
	onboarding_skill_fundraising: 'Fundraising',
	onboarding_skill_community: 'Community-Aufbau',
	onboarding_skill_advocacy: 'Politisches Engagement / Lobbying',
	onboarding_skill_education: 'Bildung / Unterricht',
	onboarding_skill_admin: 'Verwaltungsaufgaben',
	onboarding_skill_legal: 'Rechtskenntnisse',
	onboarding_skill_other: 'Sonstiges',
	onboarding_hours_under_3: 'Weniger als 3 Stunden',
	onboarding_hours_3_6: '3–6 Stunden',
	onboarding_hours_6_10: '6–10 Stunden',
	onboarding_hours_10_20: '10–20 Stunden',
	onboarding_hours_20_plus: 'Mehr als 20 Stunden',
	onboarding_action_ai_concerns_title: 'Erzähl, was dir an KI Sorgen macht',
	onboarding_action_ai_concerns_sub:
		'Teile deine Geschichte, damit auch deine Stimme öffentlich festgehalten wird.',
	onboarding_action_email_reps_title: 'Schreib deinen Abgeordneten',
	onboarding_action_email_reps_sub:
		'Unser E-Mail-Baukasten (auf Englisch) liefert dir einen fertigen Entwurf, den du anpassen und abschicken kannst.',
	onboarding_action_lobby_title: 'Sprich gewählte Politiker:innen direkt an',
	onboarding_action_lobby_sub: 'Unsere Lobbying-Tipps helfen dir, die richtigen Worte zu finden.',
	onboarding_action_talk_title: 'Sprich mit Menschen in deinem Umfeld über KI-Sicherheit',
	onboarding_action_talk_sub:
		'Zum Beispiel im Freundeskreis, in der Nachbarschaft, bei der Arbeit oder in der Familie. Unser <a target="_blank" rel="noopener noreferrer" href="/counterarguments">Leitfaden für Gegenargumente</a> hilft dir, schwierige Fragen zu beantworten und andere zum Handeln zu bewegen.',
	onboarding_action_hub_title: 'Action Hub: Finde ein Freiwilligenprojekt',
	onboarding_action_hub_sub:
		'Durchstöbere die Freiwilligenprojekte und such dir eines aus, das zu deinen Fähigkeiten und deiner verfügbaren Zeit passt.',
	onboarding_action_uk_events_title: 'Veranstaltungen von PauseAI UK: Mach in deiner Nähe mit',
	onboarding_action_uk_events_sub:
		'Sieh dir an, was bei PauseAI UK ansteht, von lokalen Treffen bis zu Protesten, und melde dich an.',
	onboarding_action_uk_email_mp_title:
		'Schreib deinem Abgeordneten: KI-Entwickler jetzt regulieren',
	onboarding_action_uk_email_mp_sub:
		'Nutze das Tool von PauseAI UK und bitte deinen Abgeordneten im britischen Parlament, den Brief an den Premierminister zu unterstützen, der die Regulierung von KI-Entwicklern fordert.',
	onboarding_action_petitions_title: 'Unterschreib unsere Petitionen',
	onboarding_action_petitions_sub:
		'Schon Tausende fordern mit ihrer Unterschrift mehr KI-Sicherheit. Setz deinen Namen dazu.',
	onboarding_action_donate_title: 'Spende oder kauf Merch',
	onboarding_action_donate_sub:
		'Leiste eine <a target="_blank" rel="noopener noreferrer" href="/donate">Spende</a> oder entdecke unser Sortiment in unserem <a target="_blank" rel="noopener noreferrer" href="https://pauseai-shop.fourthwall.com/">Shop</a>.',
	onboarding_error_generic: 'Etwas ist schiefgelaufen. Versuch es bitte noch einmal.',
	onboarding_error_unexpected: 'Es gab einen unerwarteten Fehler. Versuch es bitte noch einmal.',
	onboarding_form_outdated:
		'Dieses Formular wurde aktualisiert. Bitte lade die Seite neu und sende es erneut ab.',
	onboarding_chapter_answer_held: `Wir haben deine frühere Antwort zur Weitergabe deiner Daten an deine lokale Gruppe beibehalten, daher wurde dies nicht gespeichert. Um diese Antwort zu ändern, schreib an ${PRIVACY_EMAIL}, dann passt unser Team sie an. Wenn du weitere Kästchen angekreuzt hast, entferne das Häkchen bei der Gruppe und sende erneut ab, um diese zu speichern.`,
	onboarding_email_choice_not_saved:
		'Es wurde nichts gespeichert: Diese Karte kann eine frühere Anmeldung nicht ändern, die vielleicht eine ältere Version dieses Formulars genutzt hat. Triff deine Wahl bitte über das Beitrittsformular, oder nutze den Abmeldelink in einer unserer E-Mails, um sie zu beenden.'
}

const fr: OnboardingMessages = {
	...chapterShareFr,
	onboarding_page_title: 'Participer',
	onboarding_page_description:
		"Trouve le moyen le plus efficace pour toi d'aider à mettre en pause le développement de l'IA surhumaine.",
	onboarding_browse_banner:
		"Tu navigues sans t'inscrire. Laisse ton e-mail ci-dessous pour être informé·e des nouvelles opportunités.",
	onboarding_field_full_name: 'Nom complet *',
	onboarding_placeholder_full_name: 'Nom complet',
	onboarding_field_email: 'E-mail *',
	onboarding_placeholder_email: 'E-mail',
	onboarding_field_country: 'Pays de résidence *',
	onboarding_placeholder_country: 'Sélectionne ton pays',
	onboarding_field_city: 'Ville / commune de résidence *',
	onboarding_placeholder_city: 'Ville / commune',
	onboarding_us_note: `Aux États-Unis, c'est People for a Pause qui organise le bénévolat. Rends-toi sur <a target="_blank" rel="noopener noreferrer" href="https://peopleforapause.org/get-involved">People for a Pause</a> pour t'impliquer.`,
	onboarding_us_note_text:
		"Aux États-Unis, c'est People for a Pause qui organise le bénévolat. Rends-toi sur People for a Pause (peopleforapause.org/get-involved) pour t'impliquer.",
	onboarding_btn_continue: 'Continuer →',
	onboarding_btn_browse: '👀 Je veux juste agir maintenant',
	onboarding_browse_helper:
		"Passe directement aux actions que tu peux entreprendre aujourd'hui, sans e-mail requis.",
	onboarding_step2_heading: "Qu'attends-tu de nous ?",
	onboarding_privacy_notice:
		'<a target="_blank" rel="noopener noreferrer" href="/privacy">Politique de confidentialité</a>',
	onboarding_joint_privacy: (chapter, chapterLink) =>
		`${chapter} et PauseAI Global détiennent tes données ensemble. Confidentialité : ${chapterLink} · <a target="_blank" rel="noopener noreferrer" href="/privacy">PauseAI Global</a>`,
	onboarding_saved_choices: 'Tes choix concernant les e-mails sont enregistrés.',
	onboarding_finish_unchanged: 'Terminer sans modification',
	onboarding_at_least_one: 'Coche au moins une case pour continuer.',
	onboarding_unsubscribe_any: 'Tu peux te désinscrire de chacune de ces options à tout moment.',
	onboarding_urgent_alerts_label: 'Recevoir par e-mail les alertes urgentes de PauseAI Global',
	onboarding_urgent_alerts_sub:
		"Des appels à l'action rares et urgents, par exemple après un incident majeur lié à l'IA.",
	onboarding_confirm_urgent_alerts: 'Tu recevras les alertes urgentes de PauseAI Global.',
	onboarding_intent_keep_informed_label:
		'Recevoir par e-mail les actualités, événements et campagnes de PauseAI Global',
	onboarding_confirm_keep_informed:
		'Tu recevras les actualités, événements et campagnes de PauseAI Global.',
	onboarding_intent_newsletter_label: "S'abonner au Substack de PauseAI Global",
	onboarding_intent_newsletter_sub: "L'actualité de l'IA vue par l'équipe PauseAI.",
	onboarding_intent_volunteer_label: 'Je veux être bénévole',
	onboarding_intent_lead_label: 'Je veux animer ou créer un groupe',
	onboarding_gdpr_consent:
		'J\'accepte la <a target="_blank" rel="noopener noreferrer" href="/privacy">Politique de confidentialité</a>.&nbsp;*',
	onboarding_btn_submit: 'Envoyer →',
	onboarding_btn_submitting: 'Envoi en cours...',
	onboarding_btn_back: '← Retour',
	onboarding_confirm_newsletter:
		"Tu es abonné·e à notre Substack : l'actualité de l'IA vue par l'équipe PauseAI, par e-mail.",
	onboarding_check_inbox_title: 'Vérifie ta boîte mail',
	onboarding_check_inbox_body:
		"Nous t'avons envoyé un e-mail. Clique sur le lien qu'il contient pour confirmer ton adresse. Si tu ne le trouves pas, jette un œil dans tes spams.",
	onboarding_confirm_b_sub: "Voici quelques moyens de faire la différence dès aujourd'hui.",
	onboarding_confirm_volunteer_title: "Bienvenue dans l'équipe.",
	onboarding_confirm_volunteer_sub:
		'Tu es sur la liste des bénévoles. Nous te contacterons bientôt.',
	onboarding_browse_header_title: 'Agis dès maintenant.',
	onboarding_browse_header_sub:
		"Voici quelques actions que tu peux entreprendre dès maintenant. Le meilleur moyen de rester informé·e des nouvelles opportunités est de t'inscrire ci-dessous.",
	onboarding_browse_keep_informed_title:
		'Recevoir par e-mail les actualités, événements et campagnes de PauseAI Global',
	onboarding_btn_sign_me_up: "M'inscrire →",
	onboarding_btn_signing_up: 'Inscription en cours...',
	onboarding_section_ways_to_help: "Quelques moyens d'aider dès aujourd'hui",
	onboarding_next_step_title: '★ Prochaine étape recommandée',
	onboarding_next_step_p1:
		'Rejoins l\'une de nos réunions d\'accueil de la communauté des membres, ou un événement social local, pour en savoir plus sur la communauté PauseAI : <a target="_blank" rel="noopener noreferrer" href="/events">voir les événements à venir</a>.',
	onboarding_next_step_p2:
		'Tu veux passer à l\'action tout de suite ? Consulte notre <a target="_blank" rel="noopener noreferrer" href="/action">liste d\'actions</a>.',
	onboarding_footer_join_conversation: 'Rejoindre la conversation',
	onboarding_footer_discord_btn: 'Rejoindre PauseAI sur Discord',
	onboarding_footer_follow_us: 'Suis-nous',
	onboarding_step_about: 'À propos de toi',
	onboarding_step_intent: 'Tes choix',
	onboarding_step_volunteer_form: 'Formulaire de bénévolat',
	onboarding_step_check_inbox: 'Vérifie ta boîte mail',
	onboarding_step_next_steps: 'Prochaines étapes',
	onboarding_volunteer_title: "S'inscrire comme bénévole",
	onboarding_volunteer_intro:
		'Parle-nous un peu de toi afin que nous puissions trouver un rôle qui te correspond.',
	onboarding_field_zip: 'Code postal',
	onboarding_placeholder_zip: 'ex. 75001',
	onboarding_helper_zip: 'Ton code postal permet de trouver ton groupe local.',
	onboarding_field_uk_postcode: 'Code postal (UK)',
	onboarding_placeholder_uk_postcode: 'ex. SW1A 1AA',
	onboarding_helper_uk_postcode:
		'Ton code postal complet. Il nous permet de te rattacher à ta circonscription et au groupe local le plus proche.',
	onboarding_field_university: 'Université (facultatif)',
	onboarding_placeholder_university: 'Recherche par nom ou abréviation, ex. LSE',
	onboarding_helper_university: "Tu étudies à l'université ? Dis-nous laquelle.",
	onboarding_field_discord: "Nom d'utilisateur Discord",
	onboarding_helper_discord:
		'Si tu n\'as pas de compte Discord, nous t\'encourageons à en <a target="_blank" rel="noopener noreferrer" href="https://discord.com/register">créer un ici</a>.',
	onboarding_field_phone: 'Numéro de téléphone',
	onboarding_placeholder_dial_code: '+33',
	onboarding_placeholder_phone: '06 00 00 00 00',
	onboarding_field_languages: 'Quelles langues parles-tu ? *',
	onboarding_placeholder_languages: 'Sélectionne les langues',
	onboarding_field_discovery: 'Comment as-tu découvert PauseAI ?',
	onboarding_placeholder_discovery: 'Sélectionne une option',
	onboarding_field_motivations: "Qu'est-ce qui t'a motivé·e à nous rejoindre ?",
	onboarding_field_skills: 'Compétences & intérêts',
	onboarding_field_hours: 'Combien de temps peux-tu consacrer par semaine ? *',
	onboarding_placeholder_specify: 'Merci de préciser',
	onboarding_agree_volunteer:
		'J\'accepte l\'<a target="_blank" rel="noopener noreferrer" href="/volunteer-agreement">Accord de bénévolat</a>&nbsp;*',
	onboarding_agree_conduct:
		'J\'accepte le <a target="_blank" rel="noopener noreferrer" href="/code-of-conduct">Code de conduite</a>&nbsp;*',
	onboarding_become_paying_member:
		'Je souhaite devenir membre payant — ouvrir la page de don après envoi.',
	onboarding_become_paying_member_disclaimer:
		"Le prestataire de paiement (Stripe) s'ouvrira dans un nouvel onglet lors de l'envoi.",
	onboarding_paying_member_heading: 'Souhaites-tu devenir membre payant de PauseAI Global ?',
	onboarding_paying_member_description:
		'Avec une cotisation mensuelle de 5 $, tu peux soutenir le travail des bénévoles de PauseAI Global — protestations, plaidoyer et coordination pour une pause mondiale du développement de l\'Intelligence Artificielle Générale. Pour te désabonner, écris-nous à <a href="mailto:unsubscribe@pauseai.info">unsubscribe@pauseai.info</a>.',
	onboarding_paying_member_donate_notice:
		'Tu peux aussi apporter une contribution plus importante à PauseAI Global en faisant un don <a target="_blank" rel="noopener noreferrer" href="https://pauseai.info/donate">ici</a>.',
	onboarding_lead_title: (role) => `Description du rôle bénévole : ${role}`,
	onboarding_lead_meta: 'Rôle bénévole à temps partiel · 5 à 15 heures/semaine',
	onboarding_lead_intro:
		"PauseAI Global recherche des responsables partout dans le monde pour diriger des groupes locaux qui mènent les efforts d'organisation dans leur région. Il s'agit d'un rôle bénévole à temps partiel nécessitant 5 à 15 heures par semaine. Chaque responsable de groupe sera chargé·e de planifier des actions directes, de mobiliser des bénévoles et de coordonner avec l'équipe PauseAI Global.",
	onboarding_lead_has_chapter: (country) =>
		`<strong>${country} a déjà un groupe PauseAI national</strong>, donc plutôt que d'en fonder un, tu pourrais diriger un groupe régional ou local au sein de celui-ci. Trouve-le sur <a target="_blank" rel="noopener noreferrer" href="/communities">pauseai.info/communities</a>, ou postule ci-dessous et nous en discuterons ensemble.`,
	onboarding_lead_check_chapter:
		'<strong>Vérifie d\'abord que ton pays n\'a pas déjà de groupe national :</strong> <a target="_blank" rel="noopener noreferrer" href="/communities">pauseai.info/communities</a>.',
	onboarding_lead_what_you_do_title: 'Ce que tu feras',
	onboarding_lead_do_1:
		'Recruter et développer ton groupe local en accueillant de nouveaux bénévoles et en organisant des événements ensemble.',
	onboarding_lead_do_2:
		'Construire des relations avec des groupes militants locaux et des journalistes.',
	onboarding_lead_do_3:
		"Rencontrer chaque mois l'équipe Global de PauseAI pour échanger des idées et rester coordonné·e avec la stratégie mondiale et les campagnes trimestrielles.",
	onboarding_lead_do_4:
		'Partager les activités de ton groupe sur les réseaux sociaux et aider à promouvoir les événements.',
	onboarding_lead_looking_for_title: 'Ce que nous recherchons',
	onboarding_lead_looking_1:
		'Capacité à planifier et exécuter des actions directes, y compris des ateliers et des événements publics.',
	onboarding_lead_looking_2:
		"D'excellentes compétences en communication, avec l'envie et la capacité d'engager des communautés diverses.",
	onboarding_lead_looking_3:
		'Autonomie, avec la capacité de travailler de manière indépendante et en équipe.',
	onboarding_lead_looking_4:
		"Passion pour la sécurité de l'IA et adhésion à la mission de PauseAI.",
	onboarding_lead_looking_5: "À l'aise pour communiquer en anglais",
	onboarding_lead_looking_6: 'Respecter et pratiquer une approche non violente et légale.',
	onboarding_lead_nice_to_have_title: 'Ce qui serait un plus',
	onboarding_lead_nice_1:
		"De solides compétences d'organisation et de l'expérience en activisme de terrain.",
	onboarding_lead_nice_2:
		"Compétences de lobbying et expérience d'engagement avec des décideurs politiques",
	onboarding_lead_nice_3: 'Expérience en médias et en rédaction de contenu',
	onboarding_lead_imperfect:
		"Si tu ne remplis pas tous les critères, nous voulons quand même avoir de tes nouvelles. L'engagement pour la sécurité de l'IA et la conviction que nous pouvons avoir un impact sont les facteurs les plus importants ; nous pouvons fournir formation, ressources et une communauté sur laquelle s'appuyer.",
	onboarding_lead_support_title: 'Le soutien que tu recevras',
	onboarding_lead_support:
		"Tu rejoindras un réseau mondial d'organisateur·rices qui apprennent tous ensemble. Nous nous réunissons chaque mois, partageons des ressources sur nos plateformes de discussion et nous entraidons pour résoudre les problèmes. C'est une excellente façon d'apprendre de nouvelles compétences, de rencontrer des personnes réfléchies et de faire partie d'un mouvement en pleine croissance qui œuvre sur l'un des enjeux les plus importants de notre époque.",
	onboarding_lead_next_steps_title: 'Prochaines étapes',
	onboarding_lead_next_steps:
		"Si cela te correspond, remplis notre formulaire de candidature ci-dessous. Notre directrice de l'organisation chez PauseAI Global, Irina Tavera, examine chaque candidature et te recontactera pour les prochaines étapes.",
	onboarding_lead_next_steps_chapter: (chapter) =>
		`Si cela te correspond, remplis notre formulaire de candidature ci-dessous. L'équipe organisatrice de ${chapter} te contactera au sujet de la direction ou de la création d'un groupe local.`,
	onboarding_lead_next_steps_unknown:
		"Si cela te correspond, remplis notre formulaire de candidature ci-dessous. Si PauseAI a un groupe dans ton pays, son équipe organisatrice te contactera au sujet de la direction ou de la création d'un groupe local ; sinon, la directrice de l'organisation chez PauseAI Global examine chaque candidature et te recontactera.",
	onboarding_lead_also_volunteer:
		"Tu as aussi coché le bénévolat : nous t'avons noté comme responsable, ce qui inclut le bénévolat.",
	onboarding_request_tick_again: (intent) =>
		`Ta demande précédente pour ${intent === 'Lead' ? 'diriger ou créer un groupe' : 'faire du bénévolat'} n'a pas été reprise, car le formulaire ou ton pays a changé. Coche-la à nouveau ci-dessous si tu le souhaites toujours.`,
	onboarding_lead_apply_btn: 'Postuler pour devenir responsable',
	onboarding_discovery_pauseai_social: 'Réseaux sociaux affiliés à PauseAI',
	onboarding_discovery_other_social: 'Réseaux sociaux non affiliés à PauseAI',
	onboarding_discovery_referral: "Recommandation d'un ami ou de la famille",
	onboarding_discovery_news: 'Article de presse',
	onboarding_discovery_event: 'Événement/Présentation',
	onboarding_discovery_search: 'Recherche sur Internet',
	onboarding_discovery_other: 'Autre',
	onboarding_motivation_ai_safety: "Sécurité de l'IA",
	onboarding_motivation_democratic_oversight: "Besoin d'un contrôle démocratique",
	onboarding_motivation_ethical_tech: 'Technologie éthique',
	onboarding_motivation_ai_governance: "Gouvernance de l'IA",
	onboarding_motivation_job_displacement: "Suppression d'emplois",
	onboarding_motivation_misinformation: 'Désinformation',
	onboarding_motivation_deepfakes: 'Deepfakes, arnaques et harcèlement',
	onboarding_motivation_power: 'Concentration du pouvoir',
	onboarding_motivation_privacy: 'Perte de vie privée',
	onboarding_motivation_environment: 'Dommages environnementaux',
	onboarding_motivation_addiction: 'Dépendance technologique',
	onboarding_motivation_weapons: 'Armes autonomes',
	onboarding_motivation_cyber: 'Cyberattaques',
	onboarding_motivation_bioweapons: 'Armes biologiques',
	onboarding_motivation_other: 'Autre',
	onboarding_skill_software: 'Développement logiciel',
	onboarding_skill_video: 'Création vidéo',
	onboarding_skill_social_media: 'Gestion des réseaux sociaux',
	onboarding_skill_events: "Organisation d'événements",
	onboarding_skill_speaking: 'Prise de parole en public / Présentation',
	onboarding_skill_writing: 'Rédaction',
	onboarding_skill_design: 'Design graphique / Arts visuels',
	onboarding_skill_research: 'Recherche',
	onboarding_skill_comms: 'Communication / RP',
	onboarding_skill_fundraising: 'Collecte de fonds',
	onboarding_skill_community: 'Organisation communautaire',
	onboarding_skill_advocacy: 'Plaidoyer politique / Lobbying',
	onboarding_skill_education: 'Éducation / Enseignement',
	onboarding_skill_admin: 'Support administratif',
	onboarding_skill_legal: 'Connaissances juridiques',
	onboarding_skill_other: 'Autre',
	onboarding_hours_under_3: 'Moins de 3 heures',
	onboarding_hours_3_6: '3 à 6 heures',
	onboarding_hours_6_10: '6 à 10 heures',
	onboarding_hours_10_20: '10 à 20 heures',
	onboarding_hours_20_plus: '20 heures ou plus',
	onboarding_action_ai_concerns_title: "Partage tes préoccupations sur l'IA",
	onboarding_action_ai_concerns_sub: 'Raconte ton histoire et ajoute ta voix au dossier public.',
	onboarding_action_email_reps_title: 'Écris à tes représentant·es élu·es',
	onboarding_action_email_reps_sub:
		"Utilise notre générateur d'e-mails pour un message pré-rédigé que tu peux personnaliser et envoyer.",
	onboarding_action_lobby_title: 'Contacte tes élu·es',
	onboarding_action_lobby_sub: "Nos conseils de lobbying te guident sur ce qu'il faut dire.",
	onboarding_action_talk_title: "Parle à quelqu'un de ton entourage de la sécurité de l'IA",
	onboarding_action_talk_sub:
		'Un ami, un voisin, un collègue ou un membre de la famille. Notre <a target="_blank" rel="noopener noreferrer" href="/counterarguments">guide des contre-arguments</a> peut t\'aider à répondre aux questions difficiles et à encourager les autres à agir.',
	onboarding_action_hub_title: 'Action Hub — trouve un projet de bénévolat',
	onboarding_action_hub_sub:
		'Parcours les projets de bénévolat et rejoins-en un adapté à tes compétences et à ton temps disponible.',
	onboarding_action_uk_events_title: 'Événements de PauseAI UK — participe près de chez toi',
	onboarding_action_uk_events_sub:
		'Découvre les prochains événements de PauseAI UK, des rencontres locales aux manifestations, et inscris-toi.',
	onboarding_action_uk_email_mp_title:
		'Écris à ton député : réguler les développeurs d’IA maintenant',
	onboarding_action_uk_email_mp_sub:
		'Avec l’outil de PauseAI UK, demande à ton député britannique de soutenir la lettre au Premier ministre qui appelle à réguler les développeurs d’IA.',
	onboarding_action_petitions_title: 'Signe les pétitions',
	onboarding_action_petitions_sub:
		"Ajoute ton nom à ceux de milliers d'autres personnes appelant à une IA plus sûre.",
	onboarding_action_donate_title: 'Fais un don ou procure-toi des articles',
	onboarding_action_donate_sub:
		'Fais un <a target="_blank" rel="noopener noreferrer" href="/donate">don</a> ou procure-toi des articles sur notre <a target="_blank" rel="noopener noreferrer" href="https://pauseai-shop.fourthwall.com/">boutique</a>.',
	onboarding_error_generic: "Une erreur s'est produite. Merci de réessayer.",
	onboarding_error_unexpected: "Une erreur inattendue s'est produite. Merci de réessayer.",
	onboarding_form_outdated:
		'Ce formulaire a été mis à jour. Recharge la page et envoie-le à nouveau.',
	onboarding_chapter_answer_held: `Nous avons conservé ta réponse précédente sur le partage de tes données avec ton groupe local, donc ceci n'a pas été enregistré. Pour modifier cette réponse, écris à ${PRIVACY_EMAIL} et notre équipe la mettra à jour. Si tu as coché d'autres cases, décoche celle du groupe et envoie à nouveau pour les enregistrer.`,
	onboarding_email_choice_not_saved:
		"Rien n'a été enregistré : cette carte ne peut pas modifier une inscription précédente qui a peut-être utilisé une ancienne version de ce formulaire. Fais ton choix avec le formulaire d'adhésion, ou utilise le lien de désinscription dans l'un de nos e-mails pour les arrêter."
}

const es: OnboardingMessages = {
	...chapterShareEs,
	onboarding_page_title: 'Participa',
	onboarding_page_description:
		'Encuentra la forma de mayor impacto para ayudar a pausar el desarrollo de la IA sobrehumana.',
	onboarding_browse_banner:
		'Estás navegando sin inscribirte. Déjanos tu correo abajo para avisarte cuando surjan nuevas oportunidades.',
	onboarding_field_full_name: 'Nombre completo *',
	onboarding_placeholder_full_name: 'Nombre completo',
	onboarding_field_email: 'Correo electrónico *',
	onboarding_placeholder_email: 'Correo electrónico',
	onboarding_field_country: 'País de residencia *',
	onboarding_placeholder_country: 'Selecciona tu país',
	onboarding_field_city: 'Ciudad / localidad de residencia *',
	onboarding_placeholder_city: 'Ciudad / localidad',
	onboarding_us_note:
		'En Estados Unidos, People for a Pause organiza el voluntariado. Visita <a target="_blank" rel="noopener noreferrer" href="https://peopleforapause.org/get-involved">People for a Pause</a> para involucrarte.',
	onboarding_us_note_text:
		'En Estados Unidos, People for a Pause organiza el voluntariado. Visita People for a Pause (peopleforapause.org/get-involved) para involucrarte.',
	onboarding_btn_continue: 'Continuar →',
	onboarding_btn_browse: '👀 Solo quiero pasar a la acción ya',
	onboarding_browse_helper:
		'Ve directamente a las acciones que puedes hacer hoy, sin dar tu correo.',
	onboarding_step2_heading: '¿Qué te gustaría de nosotros?',
	onboarding_privacy_notice:
		'<a target="_blank" rel="noopener noreferrer" href="/privacy">Política de privacidad</a>',
	onboarding_joint_privacy: (chapter, chapterLink) =>
		`${chapter} y PauseAI Global guardan tus datos conjuntamente. Privacidad: ${chapterLink} · <a target="_blank" rel="noopener noreferrer" href="/privacy">PauseAI Global</a>`,
	onboarding_saved_choices: 'Tus preferencias de correo están guardadas.',
	onboarding_finish_unchanged: 'Terminar sin cambios',
	onboarding_at_least_one: 'Marca al menos una casilla para continuar.',
	onboarding_unsubscribe_any:
		'Puedes darte de baja de cualquiera de estas opciones en cualquier momento.',
	onboarding_urgent_alerts_label: 'Enviarme por correo alertas urgentes de PauseAI Global',
	onboarding_urgent_alerts_sub:
		'Llamadas a la acción poco frecuentes y urgentes, por ejemplo tras un incidente grave de IA.',
	onboarding_confirm_urgent_alerts: 'Recibirás alertas urgentes de PauseAI Global.',
	onboarding_intent_keep_informed_label:
		'Enviarme por correo noticias, eventos y campañas de PauseAI Global',
	onboarding_confirm_keep_informed: 'Recibirás noticias, eventos y campañas de PauseAI Global.',
	onboarding_intent_newsletter_label: 'Suscribirme al Substack de PauseAI Global',
	onboarding_intent_newsletter_sub: 'Noticias sobre IA desde la perspectiva del equipo de PauseAI.',
	onboarding_intent_volunteer_label: 'Quiero hacer voluntariado',
	onboarding_intent_lead_label: 'Quiero liderar o crear un grupo',
	onboarding_gdpr_consent:
		'Acepto la <a target="_blank" rel="noopener noreferrer" href="/privacy">política de privacidad</a>.&nbsp;*',
	onboarding_btn_submit: 'Enviar →',
	onboarding_btn_submitting: 'Enviando...',
	onboarding_btn_back: '← Atrás',
	onboarding_confirm_newsletter:
		'Te has suscrito a nuestro Substack: noticias sobre IA desde la perspectiva del equipo de PauseAI, directamente en tu correo.',
	onboarding_check_inbox_title: 'Revisa tu correo',
	onboarding_check_inbox_body:
		'Te hemos enviado un correo. Haz clic en el enlace que contiene para confirmar tu dirección. Si no lo encuentras, mira en la carpeta de spam.',
	onboarding_confirm_b_sub: 'Aquí tienes algunas formas de marcar la diferencia hoy.',
	onboarding_confirm_volunteer_title: 'Te damos la bienvenida al equipo.',
	onboarding_confirm_volunteer_sub:
		'Ya estás en la lista de voluntariado. Nos pondremos en contacto contigo pronto.',
	onboarding_browse_header_title: 'Pasa a la acción ahora mismo.',
	onboarding_browse_header_sub:
		'Aquí tienes algunas acciones que puedes hacer ahora mismo. La mejor forma de enterarte de nuevas oportunidades es inscribirte abajo.',
	onboarding_browse_keep_informed_title:
		'Enviarme por correo noticias, eventos y campañas de PauseAI Global',
	onboarding_btn_sign_me_up: 'Inscríbeme →',
	onboarding_btn_signing_up: 'Inscribiendo...',
	onboarding_section_ways_to_help: 'Algunas formas de ayudar hoy',
	onboarding_next_step_title: '★ Siguiente paso recomendado',
	onboarding_next_step_p1:
		'Únete a una de nuestras reuniones de bienvenida para miembros, o a un encuentro local, para conocer mejor la comunidad de PauseAI: <a target="_blank" rel="noopener noreferrer" href="/events">consulta los próximos eventos</a>.',
	onboarding_next_step_p2:
		'¿Quieres ponerte en marcha ya mismo? Echa un vistazo a nuestra <a target="_blank" rel="noopener noreferrer" href="/action">lista de acciones</a>.',
	onboarding_footer_join_conversation: 'Únete a la conversación',
	onboarding_footer_discord_btn: 'Únete a PauseAI en Discord',
	onboarding_footer_follow_us: 'Síguenos',
	onboarding_step_about: 'Sobre ti',
	onboarding_step_intent: 'Tus opciones',
	onboarding_step_volunteer_form: 'Formulario de voluntariado',
	onboarding_step_check_inbox: 'Revisa tu correo',
	onboarding_step_next_steps: 'Siguientes pasos',
	onboarding_volunteer_title: 'Inscríbete como voluntario/a',
	onboarding_volunteer_intro:
		'Cuéntanos un poco sobre ti para que podamos encontrar un papel que encaje contigo.',
	onboarding_field_zip: 'Código postal',
	onboarding_placeholder_zip: 'p. ej. 02134',
	onboarding_helper_zip: 'Usamos tu código postal de 5 dígitos para encontrar tu grupo local.',
	onboarding_field_uk_postcode: 'Código postal',
	onboarding_placeholder_uk_postcode: 'p. ej. SW1A 1AA',
	onboarding_helper_uk_postcode:
		'Tu código postal completo. Lo usamos para ponerte en contacto con la circunscripción de tu MP y con tu grupo local más cercano.',
	onboarding_field_university: 'Universidad (opcional)',
	onboarding_placeholder_university: 'Busca por nombre o abreviatura, p. ej. LSE',
	onboarding_helper_university: '¿Estudias en una universidad? Dinos en cuál.',
	onboarding_field_discord: 'Usuario de Discord',
	onboarding_helper_discord:
		'Si no tienes cuenta de Discord, te animamos a <a target="_blank" rel="noopener noreferrer" href="https://discord.com/register">crear una aquí</a>.',
	onboarding_field_phone: 'Número de teléfono',
	onboarding_placeholder_dial_code: '+34',
	onboarding_placeholder_phone: '600 000 000',
	onboarding_field_languages: '¿Qué idiomas hablas? *',
	onboarding_placeholder_languages: 'Selecciona idiomas',
	onboarding_field_discovery: '¿Cómo conociste PauseAI?',
	onboarding_placeholder_discovery: 'Selecciona una opción',
	onboarding_field_motivations: '¿Qué te motivó a unirte?',
	onboarding_field_skills: 'Habilidades e intereses',
	onboarding_field_hours: '¿Cuánto tiempo puedes dedicar a la semana? *',
	onboarding_placeholder_specify: 'Especifica',
	onboarding_agree_volunteer:
		'Acepto el <a target="_blank" rel="noopener noreferrer" href="/volunteer-agreement">acuerdo de voluntariado</a>&nbsp;*',
	onboarding_agree_conduct:
		'Acepto el <a target="_blank" rel="noopener noreferrer" href="/code-of-conduct">código de conducta</a>&nbsp;*',
	onboarding_become_paying_member:
		'Quiero hacerme miembro de pago: se abrirá la página de donación al enviar.',
	onboarding_become_paying_member_disclaimer:
		'La pasarela de pago (Stripe) se abrirá en una pestaña nueva al enviar.',
	onboarding_paying_member_heading: '¿Te gustaría hacerte miembro de pago de PauseAI Global?',
	onboarding_paying_member_description:
		'Con una cuota mensual de 5 $, apoyas el trabajo de las personas voluntarias de PauseAI Global para protestar, hacer incidencia política y coordinarse en favor de una pausa global en el desarrollo de la inteligencia artificial general. Para darte de baja, escríbenos a <a href="mailto:unsubscribe@pauseai.info">unsubscribe@pauseai.info</a>.',
	onboarding_paying_member_donate_notice:
		'También puedes hacer una aportación mayor a PauseAI Global <a target="_blank" rel="noopener noreferrer" href="https://pauseai.info/donate">donando aquí</a>.',
	onboarding_lead_title: (role) => `Descripción del voluntariado: ${role}`,
	onboarding_lead_meta: 'Voluntariado a tiempo parcial · 5–15 horas/semana',
	onboarding_lead_intro:
		'PauseAI Global busca líderes en todo el mundo para dirigir grupos locales que encabecen la organización en su zona. Es un voluntariado a tiempo parcial de 5 a 15 horas semanales. Cada líder de grupo se encargará de planificar acciones directas, movilizar a voluntarios y coordinarse con el equipo global de PauseAI.',
	onboarding_lead_has_chapter: (country) =>
		`<strong>${country} ya tiene un grupo nacional de PauseAI</strong>, así que, en lugar de fundar uno nuevo, podrías liderar un grupo regional o local dentro de él. Encuentra tu grupo en <a target="_blank" rel="noopener noreferrer" href="/communities">pauseai.info/communities</a>, o preséntate abajo y lo hablamos.`,
	onboarding_lead_check_chapter:
		'<strong>Primero, comprueba que tu país no tenga ya un grupo nacional:</strong> <a target="_blank" rel="noopener noreferrer" href="/communities">pauseai.info/communities</a>.',
	onboarding_lead_what_you_do_title: 'Qué harás',
	onboarding_lead_do_1:
		'Captar y hacer crecer tu grupo local dando la bienvenida a nuevas personas voluntarias y organizando eventos juntos.',
	onboarding_lead_do_2: 'Crear relaciones con colectivos activistas y periodistas de tu zona.',
	onboarding_lead_do_3:
		'Reunirte cada mes con el equipo global de PauseAI para compartir ideas y mantenerte coordinado/a con la estrategia global y las campañas trimestrales.',
	onboarding_lead_do_4:
		'Compartir en redes sociales lo que hace tu grupo y ayudar a promocionar los eventos.',
	onboarding_lead_looking_for_title: 'Qué buscamos',
	onboarding_lead_looking_1:
		'Capacidad para planificar y llevar a cabo acciones directas, incluidos talleres y actos públicos.',
	onboarding_lead_looking_2:
		'Excelentes dotes de comunicación, con ganas y capacidad de conectar con comunidades diversas.',
	onboarding_lead_looking_3:
		'Iniciativa propia, con capacidad para trabajar de forma autónoma y en equipo.',
	onboarding_lead_looking_4:
		'Pasión por la seguridad de la IA y afinidad con la misión de PauseAI.',
	onboarding_lead_looking_5: 'Soltura para comunicarte en inglés.',
	onboarding_lead_looking_6: 'Compromiso con un enfoque no violento y dentro de la legalidad.',
	onboarding_lead_nice_to_have_title: 'Qué valoraremos',
	onboarding_lead_nice_1: 'Buenas dotes organizativas y experiencia en activismo de base.',
	onboarding_lead_nice_2:
		'Habilidades de incidencia política y experiencia en el trato con responsables políticos.',
	onboarding_lead_nice_3: 'Experiencia en medios y redacción de contenidos.',
	onboarding_lead_imperfect:
		'Si no cumples todos los requisitos, queremos saber de ti igualmente. Lo más importante es el compromiso con la seguridad de la IA y la convicción de que podemos tener impacto; podemos ofrecerte formación, recursos y una comunidad en la que apoyarte.',
	onboarding_lead_support_title: 'El apoyo que tendrás',
	onboarding_lead_support:
		'Te unirás a una red global de personas organizadoras que van resolviendo esto juntas. Nos reunimos cada mes, compartimos recursos en nuestros canales de chat y nos ayudamos a resolver problemas. Es una gran forma de aprender nuevas habilidades, conocer a gente reflexiva y formar parte de un movimiento en rápido crecimiento que trabaja en uno de los temas más importantes de nuestro tiempo.',
	onboarding_lead_next_steps_title: 'Siguientes pasos',
	onboarding_lead_next_steps:
		'Si encajas con este perfil, rellena abajo nuestro formulario de solicitud. Irina Tavera, directora de organización de PauseAI Global, revisa cada solicitud y se pondrá en contacto contigo sobre los siguientes pasos.',
	onboarding_lead_next_steps_chapter: (chapter) =>
		`Si encajas con este perfil, rellena abajo nuestro formulario de solicitud. El equipo organizador de ${chapter} se pondrá en contacto contigo para dirigir o crear un grupo local.`,
	onboarding_lead_next_steps_unknown:
		'Si encajas con este perfil, rellena abajo nuestro formulario de solicitud. Si PauseAI tiene un grupo en tu país, su equipo organizador se pondrá en contacto contigo para dirigir o crear un grupo local; si no, la directora de organización de PauseAI Global revisa cada solicitud y se pondrá en contacto contigo.',
	onboarding_lead_also_volunteer:
		'También marcaste el voluntariado: te hemos anotado para liderar un grupo, lo que incluye el voluntariado.',
	onboarding_request_tick_again: (intent) =>
		`Tu solicitud anterior para ${intent === 'Lead' ? 'liderar o crear un grupo' : 'hacer voluntariado'} no se ha mantenido, porque el formulario o tu país ha cambiado. Márcala de nuevo abajo si todavía lo quieres.`,
	onboarding_lead_apply_btn: 'Solicita liderar un grupo',
	onboarding_discovery_pauseai_social: 'Redes sociales de PauseAI',
	onboarding_discovery_other_social: 'Otras redes sociales',
	onboarding_discovery_referral: 'Recomendación de amigos/familia',
	onboarding_discovery_news: 'Artículo de prensa',
	onboarding_discovery_event: 'Evento/Presentación',
	onboarding_discovery_search: 'Búsqueda en internet',
	onboarding_discovery_other: 'Otro',
	onboarding_motivation_ai_safety: 'Seguridad de la IA',
	onboarding_motivation_democratic_oversight: 'Necesidad de supervisión democrática',
	onboarding_motivation_ethical_tech: 'Tecnología ética',
	onboarding_motivation_ai_governance: 'Gobernanza de la IA',
	onboarding_motivation_job_displacement: 'Destrucción de empleo',
	onboarding_motivation_misinformation: 'Desinformación',
	onboarding_motivation_deepfakes: 'Estafas y acoso con deepfakes',
	onboarding_motivation_power: 'Concentración de poder',
	onboarding_motivation_privacy: 'Pérdida de privacidad',
	onboarding_motivation_environment: 'Daño medioambiental',
	onboarding_motivation_addiction: 'Adicción a la tecnología',
	onboarding_motivation_weapons: 'Armas autónomas',
	onboarding_motivation_cyber: 'Ciberataques',
	onboarding_motivation_bioweapons: 'Armas biológicas',
	onboarding_motivation_other: 'Otro',
	onboarding_skill_software: 'Desarrollo de software',
	onboarding_skill_video: 'Creación de vídeo',
	onboarding_skill_social_media: 'Gestión de redes sociales',
	onboarding_skill_events: 'Organización de eventos',
	onboarding_skill_speaking: 'Hablar en público / Presentaciones',
	onboarding_skill_writing: 'Redacción',
	onboarding_skill_design: 'Diseño gráfico / Artes visuales',
	onboarding_skill_research: 'Investigación',
	onboarding_skill_comms: 'Comunicación / Relaciones públicas',
	onboarding_skill_fundraising: 'Captación de fondos',
	onboarding_skill_community: 'Organización comunitaria',
	onboarding_skill_advocacy: 'Incidencia política / Lobby',
	onboarding_skill_education: 'Educación / Docencia',
	onboarding_skill_admin: 'Apoyo administrativo',
	onboarding_skill_legal: 'Conocimientos jurídicos',
	onboarding_skill_other: 'Otro',
	onboarding_hours_under_3: 'Menos de 3 horas',
	onboarding_hours_3_6: '3-6 horas',
	onboarding_hours_6_10: '6-10 horas',
	onboarding_hours_10_20: '10-20 horas',
	onboarding_hours_20_plus: 'Más de 20 horas',
	onboarding_action_ai_concerns_title: 'Comparte tus preocupaciones sobre la IA',
	onboarding_action_ai_concerns_sub: 'Cuenta tu historia y suma tu voz al registro público.',
	onboarding_action_email_reps_title: 'Escribe a tus representantes electos',
	onboarding_action_email_reps_sub:
		'Usa nuestro Email Builder para obtener un mensaje ya redactado que puedes personalizar y enviar.',
	onboarding_action_lobby_title: 'Contacta con tus cargos electos',
	onboarding_action_lobby_sub: 'Nuestros consejos de incidencia te guían sobre qué decir.',
	onboarding_action_talk_title: 'Habla de la seguridad de la IA con alguien de tu entorno',
	onboarding_action_talk_sub:
		'Una amistad, un vecino, un compañero de trabajo o un familiar. Nuestra <a target="_blank" rel="noopener noreferrer" href="/counterarguments">guía de contraargumentos</a> te ayudará a responder preguntas difíciles y a animar a otras personas a actuar.',
	onboarding_action_hub_title: 'Action Hub: encuentra un proyecto de voluntariado',
	onboarding_action_hub_sub:
		'Explora proyectos de voluntariado y únete a uno que se ajuste a tus habilidades y tu tiempo.',
	onboarding_action_uk_events_title: 'Eventos de PauseAI UK: participa cerca de ti',
	onboarding_action_uk_events_sub:
		'Mira lo que PauseAI UK tiene próximamente, desde encuentros locales hasta protestas, e inscríbete.',
	onboarding_action_uk_email_mp_title:
		'Escribe a tu diputado: regular ya a los desarrolladores de IA',
	onboarding_action_uk_email_mp_sub:
		'Usa la herramienta de PauseAI UK para pedir a tu diputado británico que apoye la carta al primer ministro que pide regular a los desarrolladores de IA.',
	onboarding_action_petitions_title: 'Firma las peticiones',
	onboarding_action_petitions_sub:
		'Suma tu nombre al de miles de personas que piden una IA más segura.',
	onboarding_action_donate_title: 'Dona o hazte con merchandising',
	onboarding_action_donate_sub:
		'Haz una <a target="_blank" rel="noopener noreferrer" href="/donate">donación</a> o consigue algo de nuestra <a target="_blank" rel="noopener noreferrer" href="https://pauseai-shop.fourthwall.com/">tienda</a>.',
	onboarding_error_generic: 'Algo ha fallado. Inténtalo de nuevo.',
	onboarding_error_unexpected: 'Se ha producido un error inesperado. Inténtalo de nuevo.',
	onboarding_form_outdated:
		'Este formulario se ha actualizado. Recarga la página y vuelve a enviarlo.',
	onboarding_chapter_answer_held: `Hemos mantenido tu respuesta anterior sobre compartir tus datos con tu grupo local, así que esto no se ha guardado. Para cambiar esa respuesta, escribe a ${PRIVACY_EMAIL} y nuestro equipo la actualizará. Si marcaste otras casillas, desmarca la del grupo y vuelve a enviar para guardarlas.`,
	onboarding_email_choice_not_saved:
		'No se ha guardado nada: esta tarjeta no puede cambiar una inscripción anterior que quizá usó una versión antigua de este formulario. Haz tu elección con el formulario de inscripción, o usa el enlace para darte de baja en cualquiera de nuestros correos para dejar de recibirlos.'
}

const it: OnboardingMessages = {
	...chapterShareIt,
	onboarding_page_title: 'Partecipa',
	onboarding_page_description:
		"Trova il modo più efficace per te di aiutare a mettere in pausa lo sviluppo dell'IA sovrumana.",
	onboarding_browse_banner:
		'Stai navigando senza iscriverti: lascia la tua e-mail qui sotto così possiamo avvisarti quando ci saranno nuove opportunità.',
	onboarding_field_full_name: 'Nome e cognome *',
	onboarding_placeholder_full_name: 'Nome e cognome',
	onboarding_field_email: 'E-mail *',
	onboarding_placeholder_email: 'E-mail',
	onboarding_field_country: 'Paese di residenza *',
	onboarding_placeholder_country: 'Seleziona il tuo paese',
	onboarding_field_city: 'Città / comune di residenza *',
	onboarding_placeholder_city: 'Città / comune',
	onboarding_us_note: `Negli Stati Uniti il volontariato è organizzato da People for a Pause. Visita <a target="_blank" rel="noopener noreferrer" href="https://peopleforapause.org/get-involved">People for a Pause</a> per partecipare.`,
	onboarding_us_note_text:
		'Negli Stati Uniti il volontariato è organizzato da People for a Pause. Visita People for a Pause (peopleforapause.org/get-involved) per partecipare.',
	onboarding_btn_continue: 'Continua →',
	onboarding_btn_browse: '👀 Voglio solo agire subito',
	onboarding_browse_helper: 'Passa direttamente alle azioni che puoi fare oggi, senza e-mail.',
	onboarding_step2_heading: 'Cosa vorresti da noi?',
	onboarding_privacy_notice:
		'<a target="_blank" rel="noopener noreferrer" href="/privacy">Informativa sulla privacy</a>',
	onboarding_joint_privacy: (chapter, chapterLink) =>
		`${chapter} e PauseAI Global conservano i tuoi dati insieme. Privacy: ${chapterLink} · <a target="_blank" rel="noopener noreferrer" href="/privacy">PauseAI Global</a>`,
	onboarding_saved_choices: 'Le tue preferenze email sono salvate.',
	onboarding_finish_unchanged: 'Termina senza modifiche',
	onboarding_at_least_one: 'Seleziona almeno una casella per continuare.',
	onboarding_unsubscribe_any:
		"Puoi annullare l'iscrizione a ciascuna di queste opzioni in qualsiasi momento.",
	onboarding_urgent_alerts_label: 'Inviami via e-mail avvisi urgenti di PauseAI Global',
	onboarding_urgent_alerts_sub:
		"Rari inviti all'azione urgenti, per esempio dopo un grave incidente legato all'IA.",
	onboarding_confirm_urgent_alerts: 'Riceverai avvisi urgenti di PauseAI Global.',
	onboarding_intent_keep_informed_label:
		'Inviami via e-mail notizie, eventi e campagne di PauseAI Global',
	onboarding_confirm_keep_informed: 'Riceverai notizie, eventi e campagne di PauseAI Global.',
	onboarding_intent_newsletter_label: 'Iscrivimi al Substack di PauseAI Global',
	onboarding_intent_newsletter_sub: "Notizie sull'IA dal punto di vista del team di PauseAI.",
	onboarding_intent_volunteer_label: 'Voglio fare volontariato',
	onboarding_intent_lead_label: 'Voglio guidare o fondare un gruppo',
	onboarding_gdpr_consent:
		'Accetto l\'<a target="_blank" rel="noopener noreferrer" href="/privacy">Informativa sulla privacy</a>.&nbsp;*',
	onboarding_btn_submit: 'Invia →',
	onboarding_btn_submitting: 'Invio in corso...',
	onboarding_btn_back: '← Indietro',
	onboarding_confirm_newsletter:
		"Sei iscritto/a al nostro Substack: notizie sull'IA dal punto di vista del team di PauseAI, via e-mail.",
	onboarding_check_inbox_title: 'Controlla la tua casella di posta',
	onboarding_check_inbox_body:
		"Ti abbiamo inviato un'e-mail. Clicca sul link che contiene per confermare il tuo indirizzo. Se non la trovi, controlla la cartella spam.",
	onboarding_confirm_b_sub: 'Ecco alcuni modi per fare la differenza già oggi.',
	onboarding_confirm_volunteer_title: 'Benvenuto/a nel team.',
	onboarding_confirm_volunteer_sub: 'Sei nella lista dei volontari. Ti contatteremo presto.',
	onboarding_browse_header_title: 'Agisci subito.',
	onboarding_browse_header_sub:
		'Qui sotto trovi alcune azioni che puoi fare subito. Il modo migliore per essere informato/a sulle nuove opportunità è iscriverti qui sotto.',
	onboarding_browse_keep_informed_title:
		'Inviami via e-mail notizie, eventi e campagne di PauseAI Global',
	onboarding_btn_sign_me_up: 'Iscrivimi →',
	onboarding_btn_signing_up: 'Iscrizione in corso...',
	onboarding_section_ways_to_help: 'Alcuni modi per aiutare già oggi',
	onboarding_next_step_title: '★ Prossimo passo consigliato',
	onboarding_next_step_p1:
		'Partecipa a uno dei nostri incontri di benvenuto per la comunità dei membri, o a un evento sociale locale, per scoprire di più sulla comunità di PauseAI: <a target="_blank" rel="noopener noreferrer" href="/events">vedi i prossimi eventi</a>.',
	onboarding_next_step_p2:
		'Vuoi passare subito all\'azione? Consulta la nostra <a target="_blank" rel="noopener noreferrer" href="/action">lista di azioni</a>.',
	onboarding_footer_join_conversation: 'Unisciti alla conversazione',
	onboarding_footer_discord_btn: 'Unisciti a PauseAI su Discord',
	onboarding_footer_follow_us: 'Seguici',
	onboarding_step_about: 'Su di te',
	onboarding_step_intent: 'Le tue scelte',
	onboarding_step_volunteer_form: 'Modulo volontari',
	onboarding_step_check_inbox: 'Controlla la posta',
	onboarding_step_next_steps: 'Prossimi passi',
	onboarding_volunteer_title: 'Iscriviti come volontario/a',
	onboarding_volunteer_intro:
		'Raccontaci qualcosa di te così possiamo trovare un ruolo adatto a te.',
	onboarding_field_zip: 'Codice postale (ZIP)',
	onboarding_placeholder_zip: 'es. 02134',
	onboarding_helper_zip: 'Il tuo codice ZIP a 5 cifre serve a trovare il tuo gruppo locale.',
	onboarding_field_uk_postcode: 'Codice postale (UK)',
	onboarding_placeholder_uk_postcode: 'es. SW1A 1AA',
	onboarding_helper_uk_postcode:
		'Il tuo codice postale completo. Lo usiamo per collegarti al collegio elettorale del tuo parlamentare (MP) e al gruppo locale più vicino.',
	onboarding_field_university: 'Università (facoltativo)',
	onboarding_placeholder_university: 'Cerca per nome o sigla, es. LSE',
	onboarding_helper_university: "Studi all'università? Dicci quale.",
	onboarding_field_discord: 'Nome utente Discord',
	onboarding_helper_discord:
		'Se non hai un account Discord, ti invitiamo a <a target="_blank" rel="noopener noreferrer" href="https://discord.com/register">crearne uno qui</a>.',
	onboarding_field_phone: 'Numero di telefono',
	onboarding_placeholder_dial_code: '+39',
	onboarding_placeholder_phone: '300 000 0000',
	onboarding_field_languages: 'Quali lingue parli? *',
	onboarding_placeholder_languages: 'Seleziona le lingue',
	onboarding_field_discovery: 'Come hai conosciuto PauseAI?',
	onboarding_placeholder_discovery: "Seleziona un'opzione",
	onboarding_field_motivations: 'Cosa ti ha spinto/a a unirti a noi?',
	onboarding_field_skills: 'Competenze e interessi',
	onboarding_field_hours: 'Quanto tempo puoi dedicare ogni settimana? *',
	onboarding_placeholder_specify: 'Specifica',
	onboarding_agree_volunteer:
		'Accetto l\'<a target="_blank" rel="noopener noreferrer" href="/volunteer-agreement">Accordo di volontariato</a>&nbsp;*',
	onboarding_agree_conduct:
		'Accetto il <a target="_blank" rel="noopener noreferrer" href="/code-of-conduct">Codice di condotta</a>&nbsp;*',
	onboarding_become_paying_member:
		"Voglio diventare un membro pagante — apri la pagina delle donazioni dopo l'invio.",
	onboarding_become_paying_member_disclaimer:
		"Il servizio di pagamento (Stripe) si aprirà in una nuova scheda al momento dell'invio.",
	onboarding_paying_member_heading: 'Vuoi diventare un membro pagante di PauseAI Global?',
	onboarding_paying_member_description:
		'Con una quota mensile di 5 $ puoi sostenere il lavoro dei volontari di PauseAI Global che protestano, fanno lobbying e si coordinano per una pausa globale dello sviluppo dell\'Intelligenza Artificiale Generale. Per annullare l\'iscrizione, scrivici a <a href="mailto:unsubscribe@pauseai.info">unsubscribe@pauseai.info</a>.',
	onboarding_paying_member_donate_notice:
		'Puoi anche dare un contributo più grande a PauseAI Global facendo una donazione <a target="_blank" rel="noopener noreferrer" href="https://pauseai.info/donate">qui</a>.',
	onboarding_lead_title: (role) => `Descrizione del ruolo di volontariato: ${role}`,
	onboarding_lead_meta: 'Ruolo di volontariato part-time · 5–15 ore/settimana',
	onboarding_lead_intro:
		'PauseAI Global cerca leader in tutto il mondo per guidare gruppi locali che coordinino le attività di organizzazione nella loro zona. Si tratta di un ruolo di volontariato part-time che richiede 5-15 ore a settimana. Ogni responsabile di gruppo si occuperà di pianificare azioni dirette, mobilitare volontari e coordinarsi con il team di PauseAI Global.',
	onboarding_lead_has_chapter: (country) =>
		`<strong>${country} ha già un gruppo PauseAI nazionale</strong>, quindi invece di fondare un gruppo nazionale potresti guidare un gruppo regionale o cittadino al suo interno. Trova il tuo gruppo su <a target="_blank" rel="noopener noreferrer" href="/communities">pauseai.info/communities</a>, oppure candidati qui sotto e ne parleremo insieme.`,
	onboarding_lead_check_chapter:
		'<strong>Per prima cosa, verifica che il tuo paese non abbia già un gruppo nazionale:</strong> <a target="_blank" rel="noopener noreferrer" href="/communities">pauseai.info/communities</a>.',
	onboarding_lead_what_you_do_title: 'Cosa farai',
	onboarding_lead_do_1:
		'Reclutare volontari e far crescere il tuo gruppo locale, accogliendo nuove persone e organizzando eventi insieme.',
	onboarding_lead_do_2: 'Costruire relazioni con gruppi di attivisti locali e giornalisti.',
	onboarding_lead_do_3:
		'Incontrare ogni mese il team globale di PauseAI per scambiare idee e restare in linea con la strategia globale e le campagne trimestrali.',
	onboarding_lead_do_4:
		'Condividere le attività del tuo gruppo sui social media e aiutare a promuovere gli eventi.',
	onboarding_lead_looking_for_title: 'Cosa cerchiamo',
	onboarding_lead_looking_1:
		'Capacità di pianificare e realizzare azioni dirette, inclusi workshop ed eventi pubblici.',
	onboarding_lead_looking_2:
		'Ottime capacità comunicative, con la voglia e la capacità di coinvolgere comunità diverse.',
	onboarding_lead_looking_3:
		'Spirito di iniziativa, con la capacità di lavorare sia in autonomia sia in squadra.',
	onboarding_lead_looking_4:
		"Passione per la sicurezza dell'IA e adesione alla missione di PauseAI.",
	onboarding_lead_looking_5: 'Capacità di comunicare in inglese senza difficoltà',
	onboarding_lead_looking_6: 'Adesione e impegno a un approccio non violento e legale.',
	onboarding_lead_nice_to_have_title: 'Cosa sarebbe un plus',
	onboarding_lead_nice_1: 'Solide capacità organizzative ed esperienza di attivismo dal basso.',
	onboarding_lead_nice_2: 'Competenze di lobbying ed esperienza di dialogo con decisori politici',
	onboarding_lead_nice_3: 'Esperienza con i media e nella scrittura di contenuti',
	onboarding_lead_imperfect:
		"Se non soddisfi tutti i requisiti, vogliamo comunque sentirti. L'impegno per la sicurezza dell'IA e la convinzione di poter fare la differenza sono il fattore più importante; possiamo offrirti formazione, risorse e una comunità su cui contare.",
	onboarding_lead_support_title: 'Il supporto che riceverai',
	onboarding_lead_support:
		'Entrerai a far parte di una rete globale di organizzatori e organizzatrici che stanno capendo insieme come fare. Ci incontriamo ogni mese, condividiamo risorse sulle nostre piattaforme di chat e ci aiutiamo a vicenda a risolvere i problemi. È un ottimo modo per imparare nuove competenze, conoscere persone riflessive e far parte di un movimento in rapida crescita che lavora su una delle questioni più importanti del nostro tempo.',
	onboarding_lead_next_steps_title: 'Prossimi passi',
	onboarding_lead_next_steps:
		"Se ti rispecchi in questa descrizione, compila il nostro modulo di candidatura qui sotto. La direttrice dell'organizzazione di PauseAI Global, Irina Tavera, esamina ogni candidatura e ti contatterà per i prossimi passi.",
	onboarding_lead_next_steps_chapter: (chapter) =>
		`Se ti rispecchi in questa descrizione, compila il nostro modulo di candidatura qui sotto. Il team organizzativo di ${chapter} ti contatterà per guidare o avviare un gruppo locale.`,
	onboarding_lead_next_steps_unknown:
		"Se ti rispecchi in questa descrizione, compila il nostro modulo di candidatura qui sotto. Se PauseAI ha un gruppo nel tuo paese, il suo team organizzativo ti contatterà per guidare o avviare un gruppo locale; altrimenti la direttrice dell'organizzazione di PauseAI Global esamina ogni candidatura e ti contatterà.",
	onboarding_lead_also_volunteer:
		'Hai selezionato anche il volontariato: ti abbiamo registrato come responsabile, il che include il volontariato.',
	onboarding_request_tick_again: (intent) =>
		`La tua richiesta precedente di ${intent === 'Lead' ? 'guidare o avviare un gruppo' : 'fare volontariato'} non è stata mantenuta, perché il modulo o il tuo paese è cambiato. Selezionala di nuovo qui sotto se lo desideri ancora.`,
	onboarding_lead_apply_btn: 'Candidati come leader',
	onboarding_discovery_pauseai_social: 'Social media affiliati a PauseAI',
	onboarding_discovery_other_social: 'Social media non affiliati a PauseAI',
	onboarding_discovery_referral: 'Consiglio di amici o familiari',
	onboarding_discovery_news: 'Articolo di giornale',
	onboarding_discovery_event: 'Evento/Presentazione',
	onboarding_discovery_search: 'Ricerca su Internet',
	onboarding_discovery_other: 'Altro',
	onboarding_motivation_ai_safety: "Sicurezza dell'IA",
	onboarding_motivation_democratic_oversight: 'Necessità di un controllo democratico',
	onboarding_motivation_ethical_tech: 'Tecnologia etica',
	onboarding_motivation_ai_governance: "Governance dell'IA",
	onboarding_motivation_job_displacement: 'Perdita di posti di lavoro',
	onboarding_motivation_misinformation: 'Disinformazione',
	onboarding_motivation_deepfakes: 'Truffe e molestie con deepfake',
	onboarding_motivation_power: 'Concentrazione del potere',
	onboarding_motivation_privacy: 'Perdita della privacy',
	onboarding_motivation_environment: 'Danni ambientali',
	onboarding_motivation_addiction: 'Dipendenza dalla tecnologia',
	onboarding_motivation_weapons: 'Armi autonome',
	onboarding_motivation_cyber: 'Attacchi informatici',
	onboarding_motivation_bioweapons: 'Armi biologiche',
	onboarding_motivation_other: 'Altro',
	onboarding_skill_software: 'Sviluppo software',
	onboarding_skill_video: 'Creazione di video',
	onboarding_skill_social_media: 'Gestione dei social media',
	onboarding_skill_events: 'Organizzazione di eventi',
	onboarding_skill_speaking: 'Parlare in pubblico / Presentazioni',
	onboarding_skill_writing: 'Scrittura',
	onboarding_skill_design: 'Grafica / Arti visive',
	onboarding_skill_research: 'Ricerca',
	onboarding_skill_comms: 'Comunicazione / PR',
	onboarding_skill_fundraising: 'Raccolta fondi',
	onboarding_skill_community: 'Organizzazione di comunità',
	onboarding_skill_advocacy: 'Advocacy politica / Lobbying',
	onboarding_skill_education: 'Istruzione / Insegnamento',
	onboarding_skill_admin: 'Supporto amministrativo',
	onboarding_skill_legal: 'Conoscenze giuridiche',
	onboarding_skill_other: 'Altro',
	onboarding_hours_under_3: 'Meno di 3 ore',
	onboarding_hours_3_6: '3-6 ore',
	onboarding_hours_6_10: '6-10 ore',
	onboarding_hours_10_20: '10-20 ore',
	onboarding_hours_20_plus: '20+ ore',
	onboarding_action_ai_concerns_title: "Condividi le tue preoccupazioni sull'IA",
	onboarding_action_ai_concerns_sub:
		'Racconta la tua storia e fai sentire la tua voce pubblicamente.',
	onboarding_action_email_reps_title: 'Scrivi ai tuoi rappresentanti eletti',
	onboarding_action_email_reps_sub:
		'Usa il nostro Email Builder per avere un messaggio già pronto da personalizzare e inviare.',
	onboarding_action_lobby_title: 'Contatta i tuoi rappresentanti politici',
	onboarding_action_lobby_sub: 'I nostri consigli per il lobbying ti guidano su cosa dire.',
	onboarding_action_talk_title: "Parla di sicurezza dell'IA con qualcuno che conosci",
	onboarding_action_talk_sub:
		'Un amico, un vicino, un collega o un familiare. La nostra <a target="_blank" rel="noopener noreferrer" href="/counterarguments">guida alle obiezioni</a> può aiutarti a rispondere alle domande difficili e a incoraggiare gli altri ad agire.',
	onboarding_action_hub_title: 'Action Hub — trova un progetto di volontariato',
	onboarding_action_hub_sub:
		'Sfoglia i progetti di volontariato e unisciti a uno adatto alle tue competenze e al tuo tempo.',
	onboarding_action_uk_events_title: 'Eventi di PauseAI UK — partecipa vicino a te',
	onboarding_action_uk_events_sub:
		'Scopri i prossimi eventi di PauseAI UK, dagli incontri locali alle proteste, e iscriviti.',
	onboarding_action_uk_email_mp_title:
		'Scrivi al tuo deputato: regolamentare subito chi sviluppa l’IA',
	onboarding_action_uk_email_mp_sub:
		'Usa lo strumento di PauseAI UK per chiedere al tuo deputato britannico di sostenere la lettera al Primo Ministro che chiede di regolamentare chi sviluppa l’IA.',
	onboarding_action_petitions_title: 'Firma le petizioni',
	onboarding_action_petitions_sub:
		"Aggiungi il tuo nome a quello di migliaia di altre persone che chiedono un'IA più sicura.",
	onboarding_action_donate_title: 'Fai una donazione o prendi qualche gadget',
	onboarding_action_donate_sub:
		'Fai una <a target="_blank" rel="noopener noreferrer" href="/donate">donazione</a> o prendi qualche gadget dal nostro <a target="_blank" rel="noopener noreferrer" href="https://pauseai-shop.fourthwall.com/">negozio</a>.',
	onboarding_error_generic: 'Qualcosa è andato storto. Riprova.',
	onboarding_error_unexpected: 'Si è verificato un errore imprevisto. Riprova.',
	onboarding_form_outdated:
		'Questo modulo è stato aggiornato. Ricarica la pagina e invialo di nuovo.',
	onboarding_chapter_answer_held: `Abbiamo mantenuto la tua risposta precedente sulla condivisione dei tuoi dati con il tuo gruppo locale, quindi questo non è stato salvato. Per cambiare quella risposta, scrivi a ${PRIVACY_EMAIL} e il nostro team la aggiornerà. Se hai selezionato altre caselle, togli la spunta da quella del gruppo e invia di nuovo per salvarle.`,
	onboarding_email_choice_not_saved:
		"Non è stato salvato nulla: questa scheda non può modificare un'iscrizione precedente che forse usava una versione precedente di questo modulo. Fai la tua scelta con il modulo di adesione, oppure usa il link per annullare l'iscrizione in una delle nostre e-mail per interromperle."
}

export const onboardingMessages: Record<string, OnboardingMessages> = { en, de, fr, es, it }
