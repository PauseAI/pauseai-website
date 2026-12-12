// The CRM's addr-spec (ChapterMailConfig::parseAddrSpec): plain ASCII, dot-atom local part, and
// a domain of letters, digits and hyphens with a TLD of two or more letters.
export const ADDR_SPEC =
	/^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/
export const NON_ASCII = /\P{ASCII}/u
