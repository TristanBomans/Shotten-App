const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// Look further back than we show: internal releases (CI, chores) are dropped.
const MAX_CANDIDATE_RELEASES = 10;
const MAX_MAINLINE_COMMITS = 100;
// Work that lands on the branch this soon after the previous push is the same release.
const RELEASE_GAP_MS = 30 * 60 * 1000;
const MAX_BULLETS = 6;
// Keeps the prompt small when a merge brings in a long branch.
const MAX_COMMITS_PER_RELEASE = 25;
const MAX_MESSAGE_LENGTH = 1000;
const MAX_RELEASES = 6;
const INTERNAL_COMMIT_PATTERN = /^(ci|chore|build|test|refactor|docs|style)(\(.+\))?!?:|\b(workflow|github actions|trigger (a )?(fresh |new )?(pwa )?build|bump|lockfile|wrangler|cloudflare pages preview)\b/i;
const OPENROUTER_MODEL = 'openai/gpt-6-luna';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const MAX_AI_ATTEMPTS = 4;

function isMobileReleaseRef(ref) {
  if (!ref) return false;
  return /^mobile-v[^/]+$/.test(ref) || /^mobile-preview[^/]*$/.test(ref);
}

function resolveCurrentGitRef() {
  const candidates = [
    process.env.GITHUB_REF_NAME,
    process.env.CF_GIT_TAG,
    process.env.CF_PAGES_BRANCH,
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (isMobileReleaseRef(candidate)) {
      return candidate;
    }
  }

  const githubRef = process.env.GITHUB_REF;
  if (githubRef && githubRef.startsWith('refs/tags/')) {
    const tag = githubRef.replace('refs/tags/', '');
    if (isMobileReleaseRef(tag)) {
      return tag;
    }
  }

  return null;
}

async function main() {
  const releaseRef = resolveCurrentGitRef();
  if (releaseRef) {
    console.log(`Skipping version.json generation for mobile release ref: ${releaseRef}`);
    return;
  }

  const apiKey = process.env.OPENROUTER_API_KEY;

  // Ensure full git history is available (Cloudflare Pages uses shallow clones)
  try {
    execSync('git fetch --unshallow 2>/dev/null', { encoding: 'utf8' });
  } catch {}

  // The build number is the commit count, so it increases on every push.
  const build = getBuildNumber('HEAD');
  const commitHash = getCommitHash();

  const candidates = getCandidateReleases();
  console.log('Recent releases:');
  candidates.forEach(c => {
    console.log(`  - [${c.date}] build ${c.build}, ${c.messages.length} commit(s)`);
    c.messages.forEach(message => console.log(`      ${getSubject(message)}`));
  });

  let releases;

  if (!apiKey) {
    console.warn('⚠️  OPENROUTER_API_KEY not found - skipping AI changelog');
    releases = candidates.map(createFallbackRelease).filter(Boolean);
  } else {
    console.log(`\nGenerating changelog via OpenRouter (${OPENROUTER_MODEL}, low reasoning)...`);
    try {
      releases = await generateChangelog(candidates, apiKey);
      console.log('Generated releases:');
      releases.forEach(r => console.log(`  - [${r.date}] ${r.changes.length} bullet(s)`));
    } catch (error) {
      console.warn('⚠️  Failed to generate AI changelog:', error.message);
      releases = candidates.map(createFallbackRelease).filter(Boolean);
    }
  }
  releases = releases.slice(0, MAX_RELEASES);

  // Build version info
  const versionInfo = {
    version: String(build),
    build,
    commitHash,
    releases,
  };

  // Write to file
  const outputPath = path.join(process.cwd(), 'public', 'version.json');
  fs.writeFileSync(outputPath, JSON.stringify(versionInfo, null, 2));

  console.log(`\n✅ Version info generated:`);
  console.log(`  Build: ${build}`);
  console.log(`  Commit: ${commitHash}`);
  console.log(`  Releases: ${releases.length}`);
  console.log(`  Output: ${outputPath}`);
}

function getBuildNumber(ref) {
  try {
    return Number(execSync(`git rev-list --count ${ref}`, { encoding: 'utf8' }).trim()) || 0;
  } catch {
    return 0;
  }
}

function getSubject(message) {
  return message.split(/\r?\n/, 1)[0].trim();
}

function getCommitHash() {
  try {
    return execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
  } catch {
    return `no-git-${Date.now()}`;
  }
}

/** Commits in `range`, newest first. `date` is when the commit landed, not when it was written. */
function readCommits(range, options = '') {
  try {
    const output = execSync(
      `git log ${options} --pretty=format:"%H%x1f%P%x1f%cI%x1f%B%x1e" ${range}`,
      { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }
    );
    return output
      .split('\x1e')
      .map(entry => entry.trim())
      .filter(Boolean)
      .map(entry => {
        const [hash, parents, date, message] = entry.split('\x1f');
        return { hash, date, message: message.trim(), isMerge: parents.includes(' ') };
      });
  } catch {
    return [];
  }
}

/**
 * Groups history into releases without asking anything of how PRs are merged.
 * Only the main line counts, so a merged branch is one release however many
 * commits it holds, and pushes shortly after each other are combined.
 */
function getCandidateReleases() {
  const mainline = readCommits('HEAD', `--first-parent -${MAX_MAINLINE_COMMITS}`);
  const groups = [];

  for (const commit of mainline) {
    const group = groups[groups.length - 1];
    const previous = group?.[group.length - 1];
    if (previous && Date.parse(previous.date) - Date.parse(commit.date) <= RELEASE_GAP_MS) {
      group.push(commit);
    } else {
      if (groups.length > MAX_CANDIDATE_RELEASES) break;
      groups.push([commit]);
    }
  }

  return groups
    .map(group => ({
      build: getBuildNumber(group[0].hash),
      date: group[0].date,
      messages: group
        .filter(commit => !isRedacted(commit))
        .flatMap(commit => commit.isMerge
          ? [commit, ...readCommits(`${commit.hash}^1..${commit.hash}`, '--no-merges')]
          : [commit])
        .filter(commit => !isRedacted(commit))
        .map(commit => commit.message)
        .slice(0, MAX_COMMITS_PER_RELEASE),
    }))
    .filter(candidate => candidate.messages.length > 0)
    .slice(0, MAX_CANDIDATE_RELEASES);
}

function isRedacted(commit) {
  return commit.message.includes('[redacted]');
}

/** Commit subjects as notes; null when nothing in the release is worth showing. */
function createFallbackRelease(candidate) {
  const subjects = candidate.messages
    .map(getSubject)
    .filter(subject => subject && !/^Merge\b/.test(subject) && !INTERNAL_COMMIT_PATTERN.test(subject));
  if (subjects.length === 0) return null;
  return {
    build: candidate.build,
    date: candidate.date,
    changes: subjects.slice(0, MAX_BULLETS).map(subject => `🛠️ ${subject}`),
  };
}

async function generateChangelog(candidates, apiKey) {
  if (candidates.length === 0) {
    throw new Error('No commits found to generate changelog');
  }

  const prompt = `Convert these releases of an app into user-friendly release notes in English. Each release lists the git commit messages it contains.

Rules:
- Return exactly one item for every release index. Never omit an index.
- Set "userFacing" to false for releases a player of the app would never notice: CI/CD, deploys, build or preview config, dependency bumps, refactors, tests, docs, tooling, "trigger build" commits. Give those releases an empty "bullets" array.
- For each user-facing release, provide 1-${MAX_BULLETS} bullet points depending on how much content there is
- Describe the end result of a release. Combine commits about the same thing, leave out internal ones, and skip anything a later commit in the same release undoes or replaces. Commits are listed newest first
- Start each bullet with an emoji
- Focus on what the user experiences, not technical details
- Keep each bullet under 80 characters
- Don't include commit hashes or technical jargon
- Use present tense (e.g., "Adds" not "Added")
- Format: Return a JSON object with a "releases" array. Each item has "index" (0-based), "userFacing" (boolean) and "bullets" (array of strings)
- Return ONLY valid JSON, no markdown code blocks or extra text

Example output:
{"releases":[{"index":0,"userFacing":true,"bullets":["🎨 New design for the home screen","⚡ Faster loading times"]},{"index":1,"userFacing":false,"bullets":[]},{"index":2,"userFacing":true,"bullets":["🐛 Fixes a crash on startup"]}]}

Releases:
${candidates.map((candidate, i) => `### Release ${i}\n${candidate.messages
    .map(message => `- ${message.slice(0, MAX_MESSAGE_LENGTH)}`)
    .join('\n')}`).join('\n\n')}`;

  let parsed;
  const maxRetries = MAX_AI_ATTEMPTS;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    let content;
    try {
      content = await requestOpenRouter(prompt, apiKey);
    } catch (apiError) {
      console.warn(`  Attempt ${attempt}: API error: ${apiError.message}`);
      if (parsed) {
        console.warn('  Using partial result from previous attempt');
        break;
      }
      if (attempt === maxRetries || !apiError.retryable) {
        throw apiError;
      }
      const delayMs = apiError.retryAfterMs || 10000 * (2 ** (attempt - 1));
      console.warn(`  Retrying in ${Math.ceil(delayMs / 1000)}s...`);
      await delay(delayMs);
      continue;
    }

    try {
      const cleanContent = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      const result = JSON.parse(cleanContent);
      parsed = Array.isArray(result) ? result : result.releases;
    } catch (e) {
      console.error(`  Attempt ${attempt}: Failed to parse OpenRouter response as JSON:`, content);
      if (attempt === maxRetries) {
        if (parsed) {
          console.warn('  Using partial result from previous attempt');
          break;
        }
        throw new Error('OpenRouter returned invalid JSON after retries');
      }
      continue;
    }

    const parsedItems = Array.isArray(parsed) ? parsed : [];
    const coveredCount = candidates.filter((_, index) => {
      const item = parsedItems.find(p => Number(p?.index) === index);
      return item?.userFacing === false || (Array.isArray(item?.bullets) && item.bullets.length > 0);
    }).length;

    if (coveredCount === candidates.length) {
      console.log(`  All ${candidates.length} releases covered on attempt ${attempt}`);
      break;
    }

    console.warn(`  Attempt ${attempt}: Only ${coveredCount}/${candidates.length} releases covered, retrying...`);

    if (attempt === maxRetries) {
      console.warn('  Max retries reached, using partial coverage');
    }
  }

  const releases = candidates
    .map((candidate, index) => {
      const item = Array.isArray(parsed)
        ? parsed.find(p => Number(p?.index) === index)
        : null;
      if (item?.userFacing === false) return null;

      const bullets = Array.isArray(item?.bullets)
        ? item.bullets.filter(bullet => typeof bullet === 'string' && bullet.trim())
        : [];
      if (bullets.length === 0) return createFallbackRelease(candidate);

      return { build: candidate.build, date: candidate.date, changes: bullets.slice(0, MAX_BULLETS) };
    })
    .filter(Boolean);

  return releases;
}

async function requestOpenRouter(prompt, apiKey) {
  const response = await fetch(OPENROUTER_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'https://shotten.taltiko.com',
      'X-Title': 'Shotten release notes',
    },
    body: JSON.stringify({
      model: OPENROUTER_MODEL,
      messages: [{ role: 'user', content: prompt }],
      reasoning: { effort: 'low', exclude: true },
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'shotten_release_notes',
          strict: true,
          schema: {
            type: 'object',
            properties: {
              releases: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    index: { type: 'integer' },
                    userFacing: { type: 'boolean' },
                    bullets: {
                      type: 'array',
                      items: { type: 'string' },
                      maxItems: MAX_BULLETS,
                    },
                  },
                  required: ['index', 'userFacing', 'bullets'],
                  additionalProperties: false,
                },
              },
            },
            required: ['releases'],
            additionalProperties: false,
          },
        },
      },
      max_tokens: 4000,
    }),
  });

  if (!response.ok) {
    const body = (await response.text()).slice(0, 500);
    const error = new Error(`OpenRouter returned ${response.status}: ${body}`);
    error.retryable = response.status === 429 || response.status >= 500;
    error.retryAfterMs = parseRetryAfter(response.headers.get('retry-after'));
    throw error;
  }

  const result = await response.json();
  const content = result.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('OpenRouter returned no release-note content');
  }
  return content;
}

function parseRetryAfter(value) {
  if (!value) return 0;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 0;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

main().catch(err => {
  console.error('Failed to generate version info:', err.message);
  process.exit(1);
});
