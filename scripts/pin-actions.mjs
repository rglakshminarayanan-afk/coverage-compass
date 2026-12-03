#!/usr/bin/env node
// Pins every third-party GitHub Action under .github/ to a full commit SHA,
// keeping the tag as a trailing comment. Also fills in the Checkmarx placeholder
// with its latest release (override with CX_TAG=x.y.z).
// Needs the GitHub CLI, signed in: gh auth login
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const gh = (...args) => execFileSync('gh', ['api', ...args], { encoding: 'utf8' }).trim()
const shaFor = (repo, ref) => gh(`repos/${repo}/commits/${ref}`, '--jq', '.sha')

const files = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.ya?ml$/.test(name)) files.push(p)
  }
}
walk('.github')

let cxTag
const cache = new Map()
const USES = /uses: ([\w.-]+\/[\w.-]+)((?:\/[\w.-]+)*)@(\S+)(?:[ \t]*#.*)?$/gm

for (const file of files) {
  const before = readFileSync(file, 'utf8')
  const after = before
    .replace(/^[ \t]*# TODO before production use: pin.*\n/gm, '')
    .replace(USES, (line, repo, path, ref) => {
      if (/^[0-9a-f]{40}$/.test(ref)) return line // already pinned
      let tag = ref
      if (ref.startsWith('<REPLACE')) {
        cxTag ??= process.env.CX_TAG || gh(`repos/${repo}/releases/latest`, '--jq', '.tag_name')
        tag = cxTag
      }
      const key = `${repo}@${tag}`
      if (!cache.has(key)) cache.set(key, shaFor(repo, tag))
      return `uses: ${repo}${path}@${cache.get(key)} # ${tag}`
    })
  if (after !== before) {
    writeFileSync(file, after)
    console.log(`pinned  ${file}`)
  }
}

console.log('\nResolved (check each against the action’s releases page):')
for (const [k, v] of cache) console.log(`  ${k.padEnd(48)} ${v}`)
