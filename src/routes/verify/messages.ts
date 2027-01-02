/**
 * What /verify shows for a member link. `[link]…[/link]` marks a link (TextWithLinks.svelte), in the
 * same order in every language. The languages are those CiviCRM sends the welcome email in. Spanish,
 * Swedish and German are machine translations awaiting a native speaker's check.
 */
const en = {
	processing: 'Processing your request...',
	confirmHeading: 'Confirm your email address',
	confirmText:
		"Please confirm that you signed up with PauseAI using this email address. After you confirm, we'll start sending any emails you chose when you signed up.",
	confirmButton: 'Confirm my email address',
	confirmNotYou: "Didn't sign up? Just close this page, and nothing will change.",
	confirmedHeading: "You're signed up",
	confirmedText:
		"Your email is confirmed. You can go back to our welcome email, or read [link]what we're calling for[/link].",
	expiredHeading: 'This link has expired',
	expiredText:
		'Verification links work for 90 days, and only for the email address they were sent to. This one is older than that, or the address on your signup has changed since.',
	expiredNewLink:
		'To get a new link, [link]email us at info@pauseai.info[/link] from the address you signed up with, and we will send you one.',
	expiredData:
		'Questions about your data? See our [link]privacy policy[/link] or write to [link]privacy@pauseai.info[/link].',
	missingHeading: 'No verification link found',
	missingText:
		'This page was opened without a verification link. That happens when you reload it or come back to it after verifying, or when only part of the link was copied. If you already confirmed, there is nothing more to do.',
	invalidHeading: 'This link is not valid',
	invalidText:
		'We could not match this link to a signup. Only part of it may have been copied, or the signup may no longer exist.',
	tryAgain:
		'If you still need to confirm, open the link from your email again, or [link]email us at info@pauseai.info[/link].',
	errorHeading: 'Error',
	failedText:
		'Verification failed. Check your connection, then open the link from your email again.'
}

export type VerifyMessages = Record<keyof typeof en, string>

const es: VerifyMessages = {
	processing: 'Procesando tu solicitud...',
	confirmHeading: 'Confirma tu dirección de correo',
	confirmText:
		'Confirma que te has inscrito en PauseAI con esta dirección de correo. Cuando lo hagas, empezaremos a enviarte los correos que has elegido al inscribirte, si has elegido alguno.',
	confirmButton: 'Confirmar mi dirección de correo',
	confirmNotYou: '¿No te has inscrito? Cierra esta página y no cambiará nada.',
	confirmedHeading: 'Tu inscripción está completa',
	confirmedText:
		'Hemos confirmado tu dirección de correo. Puedes volver a nuestro correo de bienvenida o leer [link]lo que pedimos[/link] (en inglés).',
	expiredHeading: 'Este enlace ha caducado',
	expiredText:
		'Los enlaces de confirmación funcionan durante 90 días y solo para la dirección de correo a la que se enviaron. Este tiene más de 90 días, o la dirección de tu inscripción ha cambiado desde entonces.',
	expiredNewLink:
		'Para recibir un enlace nuevo, [link]escríbenos a info@pauseai.info[/link] desde la dirección con la que te has inscrito y te enviaremos uno.',
	expiredData:
		'¿Tienes preguntas sobre tus datos? Consulta nuestra [link]política de privacidad[/link] (en inglés). También puedes escribir a [link]privacy@pauseai.info[/link].',
	missingHeading: 'No hemos encontrado ningún enlace de confirmación',
	missingText:
		'Esta página se ha abierto sin un enlace de confirmación. Pasa cuando la recargas o vuelves a ella después de confirmar, o cuando solo se ha copiado una parte del enlace. Si ya has confirmado tu dirección, no tienes que hacer nada más.',
	invalidHeading: 'Este enlace no es válido',
	invalidText:
		'No hemos podido asociar este enlace a ninguna inscripción. Puede que solo se haya copiado una parte, o que la inscripción ya no exista.',
	tryAgain:
		'Si todavía necesitas confirmar tu dirección, vuelve a abrir el enlace de nuestro correo o [link]escríbenos a info@pauseai.info[/link].',
	errorHeading: 'Error',
	failedText:
		'No hemos podido confirmar tu dirección. Comprueba tu conexión y vuelve a abrir el enlace de nuestro correo.'
}

const sv: VerifyMessages = {
	processing: 'Vi behandlar din begäran...',
	confirmHeading: 'Bekräfta din e-postadress',
	confirmText:
		'Bekräfta att du har anmält dig till PauseAI med den här e-postadressen. När du har bekräftat börjar vi skicka de mejl du valde när du anmälde dig, om du valde några.',
	confirmButton: 'Bekräfta min e-postadress',
	confirmNotYou: 'Har du inte anmält dig? Stäng bara den här sidan, så ändras ingenting.',
	confirmedHeading: 'Du är anmäld',
	confirmedText:
		'Din e-postadress är bekräftad. Du kan gå tillbaka till vårt välkomstmejl eller läsa [link]vad vi kräver[/link] (på engelska).',
	expiredHeading: 'Länken har gått ut',
	expiredText:
		'Bekräftelselänkar gäller i 90 dagar och bara för den e-postadress de skickades till. Den här är äldre än så, eller så har adressen i din anmälan ändrats sedan dess.',
	expiredNewLink:
		'Vill du ha en ny länk? [link]Mejla oss på info@pauseai.info[/link] från adressen du anmälde dig med, så skickar vi en.',
	expiredData:
		'Har du frågor om dina uppgifter? Läs vår [link]integritetspolicy[/link] (på engelska). Du kan också skriva till [link]privacy@pauseai.info[/link].',
	missingHeading: 'Ingen bekräftelselänk hittades',
	missingText:
		'Den här sidan öppnades utan en bekräftelselänk. Det händer om du laddar om sidan eller kommer tillbaka till den efter att du har bekräftat, eller om bara en del av länken kopierades. Om du redan har bekräftat din adress behöver du inte göra något mer.',
	invalidHeading: 'Länken är inte giltig',
	invalidText:
		'Vi kunde inte koppla den här länken till någon anmälan. Kanske kopierades bara en del av den, eller så finns anmälan inte kvar.',
	tryAgain:
		'Om du fortfarande behöver bekräfta din adress, öppna länken i vårt mejl igen eller [link]mejla oss på info@pauseai.info[/link].',
	errorHeading: 'Fel',
	failedText:
		'Det gick inte att bekräfta din adress. Kontrollera din anslutning och öppna sedan länken i vårt mejl igen.'
}

const de: VerifyMessages = {
	processing: 'Deine Anfrage wird bearbeitet …',
	confirmHeading: 'Bestätige Deine E-Mail-Adresse',
	confirmText:
		'Bitte bestätige, dass Du Dich mit dieser E-Mail-Adresse bei PauseAI angemeldet hast. Danach schicken wir Dir die E-Mails, die Du bei der Anmeldung ausgewählt hast, sofern Du welche ausgewählt hast.',
	confirmButton: 'Meine E-Mail-Adresse bestätigen',
	confirmNotYou:
		'Du hast Dich gar nicht angemeldet? Schließ einfach diese Seite, dann ändert sich nichts.',
	confirmedHeading: 'Deine Anmeldung ist abgeschlossen',
	confirmedText:
		'Deine E-Mail-Adresse ist bestätigt. Du kannst jetzt zu unserer Willkommens-E-Mail zurückkehren oder nachlesen, [link]was wir fordern[/link] (auf Englisch).',
	expiredHeading: 'Dieser Link ist abgelaufen',
	expiredText:
		'Bestätigungslinks gelten 90 Tage und nur für die E-Mail-Adresse, an die sie geschickt wurden. Dieser Link ist älter, oder die Adresse Deiner Anmeldung hat sich inzwischen geändert.',
	expiredNewLink:
		'Du brauchst einen neuen Link? [link]Schreib uns an info@pauseai.info[/link], und zwar von der Adresse, mit der Du Dich angemeldet hast. Dann schicken wir Dir einen.',
	expiredData:
		'Fragen zu Deinen Daten? Antworten findest Du in unserer [link]Datenschutzerklärung[/link] (auf Englisch). Du kannst auch an [link]privacy@pauseai.info[/link] schreiben.',
	missingHeading: 'Kein Bestätigungslink gefunden',
	missingText:
		'Diese Seite wurde ohne Bestätigungslink geöffnet. Das passiert, wenn Du sie neu lädst oder nach dem Bestätigen noch einmal aufrufst, oder wenn nur ein Teil des Links kopiert wurde. Wenn Du Deine Adresse schon bestätigt hast, musst Du nichts weiter tun.',
	invalidHeading: 'Dieser Link ist ungültig',
	invalidText:
		'Wir konnten diesen Link keiner Anmeldung zuordnen. Vielleicht wurde nur ein Teil davon kopiert, oder die Anmeldung gibt es nicht mehr.',
	tryAgain:
		'Wenn Du Deine Adresse noch bestätigen musst, öffne den Link aus unserer E-Mail noch einmal oder [link]schreib uns an info@pauseai.info[/link].',
	errorHeading: 'Fehler',
	failedText:
		'Die Bestätigung hat nicht geklappt. Prüf Deine Internetverbindung und öffne dann den Link aus unserer E-Mail noch einmal.'
}

export const verifyMessages = { en, es, sv, de } satisfies Record<string, VerifyMessages>

export type VerifyLocale = keyof typeof verifyMessages

/**
 * The first of the browser's languages that the page has, whatever its region, else English. It must not
 * throw: by then the link is gone from the address, and nothing has been posted.
 */
export function preferredVerifyLocale(languages: readonly string[] = []): VerifyLocale {
	const known = languages
		.map((language) => language.toLowerCase().split('-')[0])
		.find((language) => Object.keys(verifyMessages).includes(language))
	return (known as VerifyLocale | undefined) ?? 'en'
}
