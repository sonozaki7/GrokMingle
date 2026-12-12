import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import {
  closeSync,
  fchmodSync,
  fsyncSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  statSync,
  unlinkSync,
  writeSync,
} from 'node:fs'
import { dirname, join } from 'node:path'

const max = 4 * 1024 * 1024
const ivLen = 12
const tagLen = 16
const safe = new Set([
  'Invalid recovery key',
  'Recovery snapshot too large',
  'Recovery snapshot unreadable',
])

function bail(message: string): never {
  throw Error(message)
}

function rethrow(error: unknown, fallback: string): never {
  if (error instanceof Error && safe.has(error.message)) throw error
  bail(fallback)
}

function pack(value: unknown): Buffer {
  try {
    const json = JSON.stringify(value)
    if (typeof json !== 'string') bail('Recovery snapshot unreadable')
    const plain = Buffer.from(json)
    if (plain.length > max) bail('Recovery snapshot too large')
    return plain
  } catch (error) {
    rethrow(error, 'Recovery snapshot unreadable')
  }
}

// Ciphertext only. A same-directory rename publishes each snapshot.
export class Recovery {
  private readonly key: Buffer

  constructor(
    private readonly path: string,
    keyFile: string,
  ) {
    try {
      const fd = openSync(keyFile, 'r')
      const raw = Buffer.alloc(66)
      let n = 0
      try {
        n = readSync(fd, raw, 0, raw.length, 0)
      } finally {
        closeSync(fd)
      }
      let text = raw.subarray(0, n).toString('utf8')
      if (text.endsWith('\n')) text = text.slice(0, -1)
      if (n > 65 || !/^[a-f0-9]{64}$/.test(text)) bail('Invalid recovery key')
      this.key = Buffer.from(text, 'hex')
    } catch (error) {
      rethrow(error, 'Invalid recovery key')
    }
  }

  load(): unknown {
    let blob: Buffer
    try {
      const size = statSync(this.path).size
      if (size > max + ivLen + tagLen) bail('Recovery snapshot too large')
      if (size < ivLen + tagLen) bail('Recovery snapshot unreadable')
      blob = readFileSync(this.path)
      if (blob.length !== size) bail('Recovery snapshot unreadable')
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined
      rethrow(error, 'Recovery snapshot unreadable')
    }
    try {
      const decipher = createDecipheriv('aes-256-gcm', this.key, blob.subarray(0, ivLen))
      decipher.setAuthTag(blob.subarray(ivLen, ivLen + tagLen))
      const plain = Buffer.concat([
        decipher.update(blob.subarray(ivLen + tagLen)),
        decipher.final(),
      ])
      return JSON.parse(plain.toString())
    } catch {
      bail('Recovery snapshot unreadable')
    }
  }

  save(value: unknown) {
    const plain = pack(value)
    const iv = randomBytes(ivLen)
    const cipher = createCipheriv('aes-256-gcm', this.key, iv)
    const body = Buffer.concat([cipher.update(plain), cipher.final()])
    const blob = Buffer.concat([iv, cipher.getAuthTag(), body])
    const tmp = join(dirname(this.path), '.' + randomBytes(9).toString('hex'))
    let fd: number
    try {
      fd = openSync(tmp, 'wx', 0o600)
    } catch {
      bail('Recovery snapshot unreadable')
    }
    try {
      fchmodSync(fd, 0o600)
      for (let offset = 0; offset < blob.length; ) offset += writeSync(fd, blob, offset)
      fsyncSync(fd)
      closeSync(fd)
    } catch (error) {
      try {
        closeSync(fd)
      } catch {
        /* already closed */
      }
      try {
        unlinkSync(tmp)
      } catch {
        /* already removed */
      }
      rethrow(error, 'Recovery snapshot unreadable')
    }
    try {
      renameSync(tmp, this.path)
    } catch (error) {
      try {
        unlinkSync(tmp)
      } catch {
        /* published or already removed */
      }
      rethrow(error, 'Recovery snapshot unreadable')
    }
  }

  clear() {
    try {
      unlinkSync(this.path)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') bail('Recovery snapshot unreadable')
    }
  }
}
