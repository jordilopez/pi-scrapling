import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const repoRoot = resolve(import.meta.dirname, '..');
const cli = join(repoRoot, 'scripts', 'cli.mjs');

function runCli(args, cwd) {
	return spawnSync(process.execPath, [cli, ...args], {
		cwd,
		encoding: 'utf8',
		env: { ...process.env, PATH: join(cwd, 'empty-bin') },
	});
}

function temporaryDirectory() {
	return mkdtempSync(join(tmpdir(), 'pi-scrapling-test-'));
}

test('resolves relative --venv-dir before purging it', () => {
	const cwd = temporaryDirectory();
	const venv = join(cwd, 'venv');
	mkdirSync(venv);
	writeFileSync(join(venv, 'pyvenv.cfg'), 'home = /usr/bin\n');

	try {
		const result = runCli(['remove', '--purge-venv', '--yes', '--venv-dir', './venv'], cwd);

		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, /venv:\s+\/[^\n]+\/venv \(will be deleted\)/);
		assert.equal(existsSync(venv), false);
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
});

test('refuses to purge the filesystem root', () => {
	const cwd = temporaryDirectory();

	try {
		const result = runCli(['remove', '--purge-venv', '--yes', '--venv-dir', '/'], cwd);

		assert.notEqual(result.status, 0);
		assert.match(result.stderr, /unsafe venv path/);
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
});

test('refuses to purge an existing non-venv directory', () => {
	const cwd = temporaryDirectory();
	const target = join(cwd, 'not-a-venv');
	mkdirSync(target);
	writeFileSync(join(target, 'important.txt'), 'keep me\n');

	try {
		const result = runCli(['remove', '--purge-venv', '--yes', '--venv-dir', target], cwd);

		assert.notEqual(result.status, 0);
		assert.match(result.stderr, /not a Python virtual environment/);
		assert.equal(existsSync(join(target, 'important.txt')), true);
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
});
