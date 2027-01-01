// Publishes the app to GitHub Pages with one command: npm run deploy ["what changed"]
// The first run signs in to GitHub, creates the repository and turns Pages on. Later runs only send what changed.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';

const WORKFLOW = 'pages.yml';
const LOGIN = ['auth', 'login', '--hostname', 'github.com', '--git-protocol', 'https', '--web', '--scopes', 'workflow'];
/** Things that must never reach a public repository. */
const SECRETS = /AIza[\w-]{35}|gh[opsu]_\w{36}|github_pat_\w{20}|-----BEGIN [A-Z ]*PRIVATE KEY/;

const say = (text) => console.log(`\n> ${text}`);
const stop = (text) => {
  console.error(`\nStopped: ${text}`);
  process.exit(1);
};
const read = (program, ...args) => execFileSync(program, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const attempt = (program, ...args) => {
  try {
    return read(program, ...args);
  } catch {
    return undefined;
  }
};
const run = (program, ...args) => {
  if (spawnSync(program, args, { stdio: 'inherit' }).status !== 0) stop(`"${program} ${args[0]} ${args[1] ?? ''}" failed.`);
};

if (!attempt('gh', '--version')) stop('GitHub CLI is missing. Install it from https://cli.github.com and run this again.');
if (!attempt('gh', 'auth', 'token')) {
  say('Sign in to GitHub in the browser window that opens');
  run('gh', ...LOGIN);
}
const user = JSON.parse(read('gh', 'api', 'user'));

if (!existsSync('.git')) {
  say('Starting a git repository');
  run('git', 'init', '--quiet', '--initial-branch', 'main');
  // The repository is public, so commits carry GitHub's private address instead of a real one.
  run('git', 'config', 'user.name', user.login);
  run('git', 'config', 'user.email', `${user.id}+${user.login}@users.noreply.github.com`);
}

const branch = read('git', 'branch', '--show-current');
if (branch !== 'main') stop(`you are on the branch "${branch}", and the site is published from "main". Merge it into main first.`);

run('git', 'add', '--all');
const changed = read('git', 'diff', '--cached', '--name-only', '--diff-filter=d').split('\n').filter(Boolean);
const leaking = changed.filter((file) => SECRETS.test(readFileSync(file, 'latin1')));
if (leaking.length) stop(`these files look like they hold a secret key: ${leaking.join(', ')}`);
if (attempt('git', 'diff', '--cached', '--quiet') === undefined) {
  say('Saving the changes');
  run('git', 'commit', '--quiet', '--message', process.argv[2] ?? 'Update ScrollWise');
}

let origin = attempt('git', 'remote', 'get-url', 'origin');
if (!origin) {
  const { name } = JSON.parse(readFileSync('package.json', 'utf8'));
  // Never push over a repository that this project did not create.
  if (attempt('gh', 'repo', 'view', `${user.login}/${name}`)) stop(`you already have a repository called ${name}.`);
  say(`Creating the public repository ${user.login}/${name}`);
  run('gh', 'repo', 'create', name, '--public', '--source', '.', '--remote', 'origin', '--description', 'A personal learning feed of short videos');
  origin = read('git', 'remote', 'get-url', 'origin');
}
const repo = origin.match(/github\.com[/:]([^/]+\/[^/]+?)(?:\.git)?$/)?.[1] ?? stop(`origin is not on GitHub: ${origin}`);

say('Sending the code');
// Signs in through gh for this push only, without touching the computer's git settings.
run('git', '-c', 'credential.helper=', '-c', 'credential.helper=!gh auth git-credential', 'push', '--set-upstream', 'origin', 'main');

if (!attempt('gh', 'api', `repos/${repo}/pages`)) {
  say('Turning GitHub Pages on');
  run('gh', 'api', '--silent', '--method', 'POST', `repos/${repo}/pages`, '--field', 'build_type=workflow');
}

const commit = read('git', 'rev-parse', 'HEAD');
const runs = () =>
  JSON.parse(attempt('gh', 'run', 'list', '--repo', repo, '--workflow', WORKFLOW, '--commit', commit, '--json', 'databaseId') ?? '[]');
const earlier = new Set(runs().map((r) => r.databaseId));
say('Building and publishing. This takes a minute or two');
// GitHub needs a moment to notice the workflow file after the first push.
let started = false;
for (let n = 0; n < 12 && !started; n++) {
  started = attempt('gh', 'workflow', 'run', WORKFLOW, '--repo', repo, '--ref', 'main') !== undefined;
  if (!started) await sleep(5000);
}
if (!started) stop('GitHub did not start the workflow.');
let job;
for (let n = 0; n < 20 && !job; n++) {
  await sleep(3000);
  job = runs().find((r) => !earlier.has(r.databaseId));
}
if (!job) stop('the workflow started, but its run did not show up. Look at the Actions tab.');
run('gh', 'run', 'watch', String(job.databaseId), '--repo', repo, '--exit-status', '--compact', '--interval', '5');

say(`Live at ${JSON.parse(read('gh', 'api', `repos/${repo}/pages`)).html_url}`);
