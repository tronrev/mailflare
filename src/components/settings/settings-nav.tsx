"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/components/language-provider";
import { useSelectedMailbox } from "@/components/mailbox-provider";
import { useCurrentUser } from "@/hooks/use-current-user";
import { cn } from "@/lib/utils";
import { SectionNavSheet } from "../section-nav-sheet";
import { canOpenMailboxSettings, isActiveSettingsPath, settingsNavSections } from "./settings-nav-utils";

export function SettingsNav() {
	const { t } = useLanguage();
	const pathname = usePathname();
	const user = useCurrentUser();
	const { mailboxes, isLoading: mailboxesLoading } = useSelectedMailbox();
	const canManageMailboxes = user?.canManageMailboxes === true;
	// Owning a mailbox is enough to configure it (aliases, display name); the
	// "manage mailboxes" permission is only needed for other people's. Unknown
	// session or a mailbox list still loading keeps the link visible, for the
	// same reason as `isAdmin` below: no nav that rearranges itself mid-load.
	const canOpenMailboxes = user === null || mailboxesLoading
		? true
		: canOpenMailboxSettings(canManageMailboxes, mailboxes);
	// Unknown role (null) keeps everything visible: a nav that rearranges itself
	// while the session loads is worse than one link that redirects.
	const isAdmin = user?.role === "admin";
	const sections = settingsNavSections.map((section) => ({
		...section,
		items: section.items.filter(
			(item) => (!item.requiresMailboxAccess || canOpenMailboxes) && !(item.adminHidden && isAdmin),
		),
	}));
	const currentItem = sections.flatMap((section) => section.items).find((item) => isActiveSettingsPath(pathname, item.href));
	const currentLabel = t(currentItem?.labelKey ?? "settings.nav.settings");

	return (
		<SectionNavSheet title={t("settings.nav.menu")} label={currentLabel} className="w-full px-4 py-4 md:min-h-full md:w-64 md:border-r md:border-blue-100/70 md:py-10">
			<div className="sticky top-6 space-y-7">
				{sections.map((section) => (
					<div key={section.labelKey} className="space-y-3">
						<h2 className="px-4 text-xs font-semibold uppercase tracking-wide text-neutral-500">
							{t(section.labelKey)}
						</h2>
						<nav aria-label={t(section.labelKey)} className="space-y-px">
							{section.items.map((item) => {
								const active = isActiveSettingsPath(pathname, item.href);
								return (
									<Link
										key={item.href}
										href={item.href}
										className={cn(
											"block rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
											active
												? "bg-blue-100 text-blue-900"
												: "text-neutral-600 hover:bg-white/70 hover:text-neutral-900",
										)}
									>
										{t(item.labelKey)}
									</Link>
								);
							})}
						</nav>
					</div>
				))}
			</div>
		</SectionNavSheet>
	);
}
