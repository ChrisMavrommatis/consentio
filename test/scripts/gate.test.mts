import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';

const GATE = new URL('../../.github/scripts/gate.sh', import.meta.url).pathname;
const CI = new URL('../../.github/workflows/ci.yml', import.meta.url);

function gate(results: Record<string, string>) {
	const needs = Object.fromEntries(
		Object.entries(results).map(([job, result]) => [job, { result, outputs: {} }])
	);
	const summary = join(mkdtempSync(join(tmpdir(), 'consentio-gate-')), 'summary.md');
	writeFileSync(summary, '');
	const run = spawnSync('bash', [GATE, JSON.stringify(needs)], {
		encoding: 'utf8',
		env: { ...process.env, GITHUB_STEP_SUMMARY: summary }
	});
	return { passed: run.status === 0, output: run.stdout + run.stderr + readFileSync(summary, 'utf8') };
}

test('every job passed, so the gate passes', () => {
	const { passed, output } = gate({ check: 'success', dist: 'success' });
	assert.ok(passed, output);
	assert.match(output, /\| check \| success \|/);
});

for (const result of ['failure', 'cancelled', 'skipped']) {
	test(`one ${result} job fails the gate, wherever it is in the list`, () => {
		for (const results of [
			{ check: result, dist: 'success' },
			{ check: 'success', dist: result }
		]) {
			const { passed, output } = gate(results);
			assert.ok(!passed, output);
			assert.match(output, new RegExp(`\\| ${result} \\|`));
		}
	});
}

test('no jobs at all is not a pass', () => {
	const { passed, output } = gate({});
	assert.ok(!passed, output);
});

test('the gate waits for every other job in ci.yml', () => {
	const { jobs } = parse(readFileSync(CI, 'utf8'));
	const others = Object.keys(jobs).filter((job) => job !== 'gate');
	assert.deepEqual([...jobs.gate.needs].sort(), others.sort());
	assert.equal(jobs.gate.name, 'Gate');
	assert.match(jobs.gate.if, /always\(\)/);
});
