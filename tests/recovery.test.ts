import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { chmodSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { Recovery } from '../server/recovery'

const max = 4 * 1024 * 1024

test('encrypted snapshots round-trip, reject tampering, and stay private', () => {
  const dir = mkdtempSync(join(tmpdir(), 'gm-recovery-'))
  chmodSync(dir, 0o700)
  const keyFile = join(dir, 'key')
  const snap = join(dir, 'snap')
  const hex = randomBytes(32).toString('hex')
  writeFileSync(keyFile, hex + '\n', { mode: 0o600 })
  try {
    const bad = join(dir, 'bad')
    writeFileSync(bad, hex.toUpperCase(), { mode: 0o600 })
    assert.throws(() => new Recovery(snap, bad), { message: 'Invalid recovery key' })
    writeFileSync(bad, hex + '\n\n', { mode: 0o600 })
    assert.throws(() => new Recovery(snap, bad), { message: 'Invalid recovery key' })
    assert.throws(() => new Recovery(snap, join(dir, 'missing')), { message: 'Invalid recovery key' })

    const recovery = new Recovery(snap, keyFile)
    assert.equal(recovery.load(), undefined)
    recovery.clear()
    const payload = { room: 'lantern', n: 2, tags: ['a'] }
    const mask = process.umask(0o777)
    try {
      recovery.save(payload)
    } finally {
      process.umask(mask)
    }
    assert.equal(statSync(snap).mode & 0o777, 0o600)
    assert.deepEqual(recovery.load(), payload)
    const first = readFileSync(snap)
    assert.equal(first.includes(Buffer.from('lantern')), false)
    assert.throws(() => JSON.parse(first.toString()))
    recovery.save(payload)
    const second = readFileSync(snap)
    assert.equal(first.subarray(0, 12).equals(second.subarray(0, 12)), false)
    assert.deepEqual(readdirSync(dir).filter((name) => name.startsWith('.')), [])

    writeFileSync(keyFile, hex, { mode: 0o600 })
    assert.deepEqual(new Recovery(snap, keyFile).load(), payload)

    second[second.length - 1] ^= 0xff
    writeFileSync(snap, second, { mode: 0o600 })
    assert.throws(() => recovery.load(), { message: 'Recovery snapshot unreadable' })

    const other = join(dir, 'other')
    writeFileSync(other, randomBytes(32).toString('hex'), { mode: 0o600 })
    recovery.save({ ok: true })
    assert.throws(() => new Recovery(snap, other).load(), { message: 'Recovery snapshot unreadable' })
    assert.deepEqual(recovery.load(), { ok: true })

    recovery.clear()
    recovery.clear()
    assert.equal(recovery.load(), undefined)
    assert.throws(() => recovery.save('x'.repeat(max - 1)), { message: 'Recovery snapshot too large' })
    const fitted = 'x'.repeat(max - 2)
    recovery.save(fitted)
    assert.equal(recovery.load(), fitted)
    recovery.clear()
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
