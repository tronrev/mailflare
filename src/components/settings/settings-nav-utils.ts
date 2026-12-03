import type { SettingsNavSection } from "./settings-nav-types";

export const settingsNavSections: SettingsNavSection[] = [
	{
		labelKey: "settings.nav.settings",
		items: [
			{
				href: "/settings/account",
				labelKey: "settings.nav.account",
			},
			{
				href: "/settings/inbox",
				labelKey: "settings.nav.inbox",
			},
			{
				href: "/settings/security",
				labelKey: "settings.nav.security",
			},
			{
				href: "/settings/api-keys",
				labelKey: "settings.nav.apiKeys",
			},
			{
				href: "/settings/app-passwords",
				labelKey: "settings.nav.appPasswords",
			},
			{
				href: "/settings/sending",
				labelKey: "settings.nav.sending",
				// Never metered, never sold anything: see `sending-settings.tsx`,
				// which sends an administrator to the first section instead.
				adminHidden: true,
			},
			{
				href: "/settings/rules",
				labelKey: "settings.nav.rules",
			},
		],
	},
	{
		labelKey: "settings.nav.mailbox",
		items: [
			{
				href: "/settings/mailboxes",
				labelKey: "admin.nav.mailboxes",
				requiresMailboxAccess: true,
			},
			{
				href: "/settings/import",
				labelKey: "settings.nav.import",
			},
			{
				href: "/settings/export",
				labelKey: "settings.nav.export",
			},
		],
	},
];

export function isActiveSettingsPath(pathname: string, href: string): boolean {
	return pathname === href || pathname.startsWith(`${href}/`);
}

/** The only part of a mailbox the navigation cares about. */
export type MailboxPermissionLevel = "read_only" | "send_as" | "send_on_behalf" | "full_access";

/**
 * Whether the Mailboxes settings section applies to this account.
 *
 * `canManageMailboxes` means "may manage mailboxes that are not my own", and an
 * account created by an administrator starts with it off. Gating the section on
 * it alone hid alias management from the people who actually own a mailbox: the
 * only thing their account menu offered was "Add another account", which signs
 * in a second account instead of adding a second address.
 *
 * Owning a mailbox is enough. A delegated shared inbox needs `full_access` too —
 * `read_only` / `send_as` must not reach the settings of someone else's inbox.
 */
export function canOpenMailboxSettings(
	canManageMailboxes: boolean,
	mailboxes: readonly { permission?: MailboxPermissionLevel }[],
): boolean {
	return canManageMailboxes || mailboxes.some((mailbox) => mailbox.permission === "full_access");
}
