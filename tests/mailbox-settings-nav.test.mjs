import assert from "node:assert/strict";
import test from "node:test";
import { canOpenMailboxSettings } from "../src/components/settings/settings-nav-utils.ts";

const owned = { permission: "full_access" };
const delegatedRead = { permission: "read_only" };
const delegatedSendAs = { permission: "send_as" };

test("an administrator who may manage other people's mailboxes always sees the section", () => {
	assert.equal(canOpenMailboxSettings(true, []), true);
	assert.equal(canOpenMailboxSettings(true, [delegatedRead]), true);
});

test("owning a mailbox is enough, even without the manage-mailboxes permission", () => {
	// The case this exists for: an account created by an administrator starts with
	// `canManageMailboxes = false`, yet it owns exactly one mailbox — and that
	// mailbox has aliases to add.
	assert.equal(canOpenMailboxSettings(false, [owned]), true);
});

test("a shared inbox someone else owns only counts with full access", () => {
	assert.equal(canOpenMailboxSettings(false, [delegatedRead]), false);
	assert.equal(canOpenMailboxSettings(false, [delegatedSendAs]), false);
	assert.equal(canOpenMailboxSettings(false, [delegatedRead, delegatedSendAs]), false);
	assert.equal(canOpenMailboxSettings(false, [delegatedRead, owned]), true);
});

test("an account with no mailbox and no permission sees nothing to configure", () => {
	assert.equal(canOpenMailboxSettings(false, []), false);
	// `permission` is filled in for every row the API returns; a row missing it
	// must not be read as "owner".
	assert.equal(canOpenMailboxSettings(false, [{}]), false);
});
