// 锁文件必须自足：每条依赖都要带 resolved + integrity。
//
// 缺这两个字段时 npm ci 没法按锁文件直连 tarball，只能临时去 registry 查元数据；
// 而构建机上只要有缓存损坏，就会变成
//   Invalid response body while trying to fetch https://registry.npmjs.org/xxx
//   ENOENT ... _cacache/content-v2/...
// 整个 build 直接挂在 "installing dependencies" 这一步。这类字段通常是被
// `--omit-lockfile-registry-resolved` 之类的配置（常见于镜像源）重写锁文件时丢的。
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lock = JSON.parse(fs.readFileSync(path.join(root, "package-lock.json"), "utf8"));
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

test("lockfile is v3", () => {
	assert.equal(lock.lockfileVersion, 3);
});

test("every dependency entry pins resolved and integrity", () => {
	const incomplete = [];
	for (const [key, entry] of Object.entries(lock.packages ?? {})) {
		if (!key || entry.link) continue;
		if (!entry.version) continue;
		if (!entry.resolved || !entry.integrity) {
			incomplete.push(`${key}@${entry.version}`);
		}
	}
	assert.deepEqual(incomplete, [], `锁文件里有 ${incomplete.length} 条缺少 resolved/integrity`);
});

test("integrity values are sha512", () => {
	const suspicious = Object.entries(lock.packages ?? {})
		.filter(([key, entry]) => key && !entry.link && entry.integrity && !entry.integrity.startsWith("sha512-"))
		.map(([key]) => key);
	assert.deepEqual(suspicious, []);
});

test("lock root matches package.json dependencies", () => {
	const rootEntry = lock.packages?.[""] ?? {};
	for (const field of ["dependencies", "devDependencies", "optionalDependencies"]) {
		assert.deepEqual(
			Object.keys(rootEntry[field] ?? {}).sort(),
			Object.keys(pkg[field] ?? {}).sort(),
			`package-lock 与 package.json 的 ${field} 不一致`,
		);
	}
});
