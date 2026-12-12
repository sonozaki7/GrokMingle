import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd()
const [mode, target, base] = process.argv.slice(2)
const bot = /\[bot\]|\b(claude|codex|copilot|chatgpt|grok|cursor|gemini|devin|dependabot|openai|anthropic|aider|windsurf|github-actions|bot|ai agent)\b|@x\.ai\b/i

function check(author, committer, message, ref) {
  const coauthors = message.split(/\r?\n/).filter(line => /^\s*co-authored-by\s*:/i.test(line))
  if ([author, committer, ...coauthors].some(identity => bot.test(identity))) {
    console.error(ref + ': human contributors only. Check the Git identity and co-author lines. See AGENTS.md.')
    process.exitCode = 1
  }
}

if (mode === 'install') {
  if (!process.env.CI && existsSync('.git')) {
    const hooks = git('rev-parse', '--git-path', 'hooks')
    if (hooks !== '.githooks') {
      if (hooks !== '.git/hooks' || (existsSync(hooks) && readdirSync(hooks).some(f => !f.endsWith('.sample')))) {
        console.warn('Custom Git hooks preserved. Chain .githooks/commit-msg and .githooks/pre-push manually.')
      } else git('config', '--local', 'core.hooksPath', '.githooks')
    }
  }
} else if (mode === 'message') {
  check(git('var', 'GIT_AUTHOR_IDENT'), git('var', 'GIT_COMMITTER_IDENT'), readFileSync(target, 'utf8'), 'Commit')
} else if (mode === 'history') {
  // A teammate may have pushed a commit we haven't fetched. Inspect the
  // full local history then let Git report any non-fast-forward normally.
  const known = base && !/^0+$/.test(base) &&
    spawnSync('git', ['cat-file', '-e', base + '^{commit}'], { stdio: 'ignore' }).status === 0
  const range = known ? base + '..' + target : target
  for (const sha of git('rev-list', range, '--').split('\n').filter(Boolean)) {
    const [author, committer, message] = git('show', '-s', '--format=%an <%ae>%x00%cn <%ce>%x00%B', sha).split('\0')
    check(author, committer, message, sha.slice(0, 8))
  }
} else throw Error('Expected install, message or history')
