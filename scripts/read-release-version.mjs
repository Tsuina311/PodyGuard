import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { parseReleaseTags, releaseTagPrefix } from './release-version.mjs';

const renderCommit = process.env.RENDER_GIT_COMMIT;
const commit = process.argv[2] || renderCommit || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
// Render's build source can have no configured Git remote.
const repository = renderCommit ? 'https://github.com/Tsuina311/PodyGuard.git' : 'origin';
const timeout = Date.now() + 180_000;
const withDate = process.argv.includes('--with-date');

function readTagDate(ref, refs) {
  if (!refs.split('\n').includes(`${commit}	${ref}^{}`)) return '';
  const temp = mkdtempSync(join(tmpdir(), 'podyguard-release-'));
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', timeout: 30_000 }).trim();
  try {
    // Resolve origin before changing repositories. Render provides an explicit URL.
    const remote = renderCommit ? repository : git('remote', 'get-url', repository);
    git('init', '--bare', '--quiet', temp);
    git('--git-dir', temp, 'fetch', '--depth=1', '--no-tags', remote, `${ref}:${ref}`);
    if (git('--git-dir', temp, 'rev-parse', `${ref}^{}`) !== commit) {
      throw new Error(`Release tag ${ref} changed during lookup.`);
    }
    const date = git('--git-dir', temp, 'for-each-ref', '--format=%(taggerdate:iso-strict)', ref);
    return new Date(date).toISOString();
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

function readTags() {
  try {
    return execFileSync(
      'git',
      ['ls-remote', '--tags', repository, `refs/tags/${releaseTagPrefix}*`],
      { encoding: 'utf8', timeout: 10_000 },
    );
  } catch (error) {
    console.error(`Release tag lookup will retry: ${error.message}`);
    return '';
  }
}

do {
  const refs = readTags();
  const version = parseReleaseTags(refs).get(commit);
  if (version) {
    const date = withDate ? readTagDate(`refs/tags/${releaseTagPrefix}${version}`, refs) : '';
    console.log(withDate ? `${version} ${date}` : version);
    process.exit(0);
  }
  await wait(5000);
} while (Date.now() < timeout);

throw new Error(`Release version for ${commit} has not been published yet. Check the Release version workflow.`);
