// The two questions a merge to main is asked before it is tagged: is this a new version, and
// is its dist/ the one the source builds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PENDING = new URL('../../.github/scripts/release-pending.sh', import.meta.url).pathname;
const MATCHES = new URL('../../.github/scripts/dist-matches.sh', import.meta.url).pathname;

function run(script: string, cwd: string) {
	const { status, stdout, stderr } = spawnSync('bash', [script], {
		cwd,
		encoding: 'utf8',
		env: { ...process.env, GITHUB_OUTPUT: '/dev/null' }
	});
	return { passed: status === 0, output: stdout + stderr };
}

function checkout(version: string, tags: string[]) {
	const root = mkdtempSync(join(tmpdir(), 'consentio-pending-'));
	const dir = join(root, 'work');
	const origin = join(root, 'origin.git');
	execFileSync('git', ['init', '-q', '--bare', origin]);
	execFileSync('git', ['init', '-q', '-b', 'main', dir]);
	const git = (...args: string[]) => execFileSync('git', args, { cwd: dir });
	git('config', 'user.name', 'A Person');
	git('config', 'user.email', 'person@example.test');
	git('remote', 'add', 'origin', origin);
	writeFileSync(join(dir, 'package.json'), JSON.stringify({ version }));
	git('add', '-A');
	git('commit', '-q', '-m', 'root');
	for (const tag of tags) {
		git('tag', '-a', tag, '-m', tag);
		git('push', '-q', 'origin', `refs/tags/${tag}`);
		git('tag', '-d', tag);
	}
	return { dir, origin };
}

test('a version origin has a tag for is not a release', () => {
	const { passed, output } = run(PENDING, checkout('1.0.2', ['1.0.2']).dir);
	assert.ok(passed, output);
	assert.match(output, /^version=1\.0\.2$/m);
	assert.match(output, /^pending=false$/m);
});

test('a version with no tag is a release, and a longer tag does not hide it', () => {
	const { passed, output } = run(PENDING, checkout('1.0.3', ['1.0.2', '1.0.3-rc.1', '1.0.30']).dir);
	assert.ok(passed, output);
	assert.match(output, /^pending=true$/m);
});

test('an origin that cannot be read fails, rather than reading as untagged', () => {
	const { dir, origin } = checkout('1.0.2', ['1.0.2']);
	rmSync(origin, { recursive: true });
	const { passed, output } = run(PENDING, dir);
	assert.ok(!passed, output);
	assert.doesNotMatch(output, /pending=/);
});

function outputs(build: Record<string, string>, dist: Record<string, string>) {
	const dir = mkdtempSync(join(tmpdir(), 'consentio-matches-'));
	for (const [folder, files] of Object.entries({ build, dist })) {
		mkdirSync(join(dir, folder));
		for (const [name, text] of Object.entries(files)) {
			writeFileSync(join(dir, folder, name), text);
		}
	}
	return dir;
}

test('a dist/ the source builds passes', () => {
	const { passed, output } = run(MATCHES, outputs({ 'a.js': '1' }, { 'a.js': '1' }));
	assert.ok(passed, output);
});

test('a stale, missing or left-over file in dist/ fails', () => {
	for (const dist of [{ 'a.js': '0' }, {}, { 'a.js': '1', 'b.js': '1' }]) {
		const { passed, output } = run(MATCHES, outputs({ 'a.js': '1' }, dist as Record<string, string>));
		assert.ok(!passed, output);
		assert.match(output, /Run the Release workflow/);
	}
});
