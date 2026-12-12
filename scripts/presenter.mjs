// Provisioning helper: password arrives on stdin, never through command arguments.
import { randomBytes, scryptSync } from 'node:crypto'
import { readFileSync } from 'node:fs'

if (process.stdin.isTTY) throw Error('Use private, redirected input for the presenter password.')
const pw = readFileSync(0, 'utf8').replace(/\r?\n$/, '')
if (pw.trim().length < 12 || pw.length > 256 || /[\r\n]/.test(pw))
  throw Error('Use 12–256 characters on a single line.')
const salt = randomBytes(16)
const hash = scryptSync(pw, salt, 32, { N: 131072, r: 8, p: 1, maxmem: 180 * 1024 * 1024 })
process.stdout.write(salt.toString('hex') + ':' + hash.toString('hex') + '\n')
