import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import test, { after } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const directory = mkdtempSync(join(root, "node_modules", "mailbox-notification-test-"));
after(() => rmSync(directory, { recursive: true, force: true }));

await build({
	stdin: {
		contents: `
			export { SqliteDatabase } from "./server/runtime/sqlite-database.ts";
			export { applyMigrations } from "./server/runtime/migrate.ts";
			export { getDb } from "./src/db/index.ts";
			export { getMailboxNotificationUserIds } from "./src/lib/realtime/utils.ts";
		`,
		resolveDir: root,
		sourcefile: "mailbox-notification-test-entry.ts",
	},
	outfile: join(directory, "entry.mjs"),
	bundle: true,
	platform: "node",
	format: "esm",
	target: "node24",
	tsconfig: join(root, "tsconfig.json"),
	packages: "external",
	alias: { "next/headers": "next/headers.js", "next/server": "next/server.js", "cloudflare:workers": "./server/runtime/cloudflare-workers.ts" },
	logLevel: "silent",
});

const { SqliteDatabase, applyMigrations, getDb, getMailboxNotificationUserIds } =
	await import(pathToFileURL(join(directory, "entry.mjs")).href);

async function fixture(t, plan = "team") {
	const database = new SqliteDatabase(":memory:");
	t.after(() => database.db.close());
	await applyMigrations(database, join(root, "drizzle/migrations"));
	const sql = database.db;
	const addUser = sql.prepare(`INSERT INTO users
		(id, email, password_hash, name, role, is_primary_admin, can_manage_users, can_manage_mailboxes, created_by_user_id, deleted_at, created_at)
		VALUES (?, ?, 'hash', ?, ?, ?, ?, ?, ?, ?, 1)`);
	for (const row of [
		// `root` added the domain; `lijing` is a separate account that owns one
		// mailbox on it. Neither may read the other's mail.
		["root", "root@qimago.test", "Root", "admin", 1, 1, 0, null, null],
		["lijing", "lijing@qimago.test", "Li Jing", "user", 0, 0, 0, "root", null],
		["sam", "sam@qimago.test", "Sam", "user", 0, 0, 0, "root", null],
	]) addUser.run(...row);
	await database.db.exec(`
		INSERT INTO domains (id, user_id, hostname, zone_id, status, created_at)
			VALUES ('qimago', 'root', 'qimago.test', 'zone-qimago', 'active', 1);
		INSERT INTO mailboxes (id, user_id, domain_id, local_part, display_name, type, use_all_domains, disabled, created_at) VALUES
			('m-root', 'root', 'qimago', 'root', 'Root', 'personal', 0, 0, 1),
			('m-lijing', 'lijing', 'qimago', 'lijing', 'Li Jing', 'personal', 0, 0, 1),
			('m-support', 'root', 'qimago', 'support', 'Support', 'shared', 0, 0, 1);
		INSERT INTO mailbox_access (id, mailbox_id, user_id, permission, created_by_user_id, created_at)
			VALUES ('grant-sam', 'm-support', 'sam', 'read_only', 'root', 1);
		INSERT INTO license_settings (id, instance_id, plan, state, features, updated_at)
			VALUES ('default', 'notification-test', '${plan}', 'active', '[]', 1);
	`);
	const env = { DB: database, QIMAIL_RUNTIME: "node", CF_TOKEN: "test-only" };
	globalThis.__qimailNodeEnv = env;
	t.after(() => { delete globalThis.__qimailNodeEnv; });
	return { sql, env, db: getDb(env) };
}

test("a mailbox only notifies its owner, not the owner of the domain it sits on", async t => {
	const f = await fixture(t);
	const userIds = await getMailboxNotificationUserIds(f.env, "m-lijing", "lijing");
	assert.deepEqual(userIds, ["lijing"]);
});

test("a shared inbox notifies its owner and everyone it was granted to", async t => {
	const f = await fixture(t);
	const userIds = await getMailboxNotificationUserIds(f.env, "m-support", "root");
	assert.deepEqual(userIds.sort(), ["root", "sam"]);
});

test("shared grants are ignored without a Team license, and never duplicate the owner", async t => {
	const f = await fixture(t, "community");
	assert.deepEqual(await getMailboxNotificationUserIds(f.env, "m-support", "root"), ["root"]);
	assert.deepEqual(await getMailboxNotificationUserIds(f.env, "m-root", "root"), ["root"]);
});
