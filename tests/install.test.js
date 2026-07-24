const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const bin = path.join(root, 'bin', 'job-search-ai.js');
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'job-search-ai-install-'));
const home = path.join(sandbox, 'home');
const project = path.join(sandbox, 'project');
fs.mkdirSync(home, { recursive: true });
fs.mkdirSync(project, { recursive: true });

function run(args, cwd = project) {
  return spawnSync(process.execPath, [bin, ...args], {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, HOME: home, USERPROFILE: home },
  });
}

try {
  let result = run(['--agent', 'all', '--scope', 'user', '--yes']);
  assert.equal(result.status, 0, result.stderr);
  const targets = [
    path.join(home, '.agents', 'skills', 'job-search-ai', 'SKILL.md'),
    path.join(home, '.claude', 'skills', 'job-search-ai', 'SKILL.md'),
    path.join(home, '.config', 'opencode', 'skills', 'job-search-ai', 'SKILL.md'),
    path.join(home, '.hermes', 'skills', 'job-search', 'job-search-ai', 'SKILL.md'),
    path.join(home, '.workbuddy', 'skills', 'job-search-ai', 'SKILL.md'),
  ];
  targets.forEach(file => assert(fs.existsSync(file), file));
  assert(fs.existsSync(path.join(path.dirname(targets[0]), 'scripts', 'setup-browser.js')));
  assert(!fs.existsSync(path.join(path.dirname(targets[0]), 'scripts', 'setup-browser.ps1')));

  result = run(['--agent', 'all', '--scope', 'user', '--yes']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /up-to-date/);

  const codexSkill = targets[0];
  fs.appendFileSync(codexSkill, '\nlocal edit\n');
  result = run(['--agent', 'codex', '--scope', 'user', '--update', '--yes']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /updated/);
  assert(!fs.readFileSync(codexSkill, 'utf8').includes('local edit'));
  const backups = fs.readdirSync(path.dirname(path.dirname(codexSkill)))
    .filter(name => name.startsWith('job-search-ai.backup-'));
  assert.equal(backups.length, 1);

  result = run(['--agent', 'claude', '--scope', 'project', '--yes']);
  assert.equal(result.status, 0, result.stderr);
  assert(fs.existsSync(path.join(project, '.claude', 'skills', 'job-search-ai', 'SKILL.md')));

  result = run(['--help']);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /npx github:explore-ai-dev\/job-search-ai/);

  const setup = spawnSync(process.execPath, [path.join(root, 'skill', 'job-search-ai', 'scripts', 'setup.js'), '--help'], {
    cwd: project,
    env: { ...process.env, HOME: home, USERPROFILE: home },
    encoding: 'utf8',
  });
  assert.equal(setup.status, 0, setup.stderr);
  assert.match(setup.stdout, /without creating files/);
  assert.equal(fs.existsSync(path.join(home, '.job-search-ai')), false, 'setup --help must not create a workspace');

  console.log('INSTALL_TEST_OK all agents + idempotency + backup update + project scope');
} finally {
  fs.rmSync(sandbox, { recursive: true, force: true });
}
