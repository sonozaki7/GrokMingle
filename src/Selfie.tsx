import { useEffect, useId, useRef, useState } from 'react'
import { Camera, X } from 'lucide-react'
import './selfie.css'

const MAX_EDGE = 128
const MAX_CHARS = 24576

function safeJpeg(value: string) {
  return value.length <= MAX_CHARS && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
    ? value
    : ''
}

function message(kind: string) {
  if (kind === 'unsupported') return 'This browser cannot prepare a selfie here.'
  if (kind === 'oversize') return 'That photo is too large to share. Try another.'
  return 'That file is not a photo we can use.'
}

function loadImage(url: string, stale: () => boolean) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    let settled = false
    const timer = window.setTimeout(() => finish(() => reject(new Error('invalid'))), 15000)
    function finish(done: () => void) {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      img.onload = null
      img.onerror = null
      done()
    }
    img.onload = () =>
      finish(() => {
        if (stale()) reject(new Error('stale'))
        else if (!img.naturalWidth || !img.naturalHeight) reject(new Error('invalid'))
        else resolve(img)
      })
    img.onerror = () => finish(() => reject(new Error(stale() ? 'stale' : 'invalid')))
    img.src = url
  })
}

const KEPT = new Set([0xe0, 0xc4, 0xdb, 0xdd, 0xee, 0xc0, 0xc2])

// Drop ICC, EXIF, and other segments canvas may add. The thumbnail stays a square baseline JPEG.
function cleanJpeg(url: string) {
  const prefix = 'data:image/jpeg;base64,'
  const raw = atob(url.slice(prefix.length))
  const jpeg = new Uint8Array(raw.length)
  for (let n = 0; n < raw.length; n++) jpeg[n] = raw.charCodeAt(n)
  if (jpeg.length < 30 || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('invalid')
  const kept = [0xff, 0xd8]
  let i = 2
  let square = false
  while (i + 4 < jpeg.length) {
    if (jpeg[i++] !== 0xff) throw new Error('invalid')
    const marker = jpeg[i++]
    const length = (jpeg[i] << 8) | jpeg[i + 1]
    if (length < 2 || i + length > jpeg.length) throw new Error('invalid')
    if (marker === 0xda) {
      if (!square) throw new Error('invalid')
      for (let n = i - 2; n < jpeg.length; n++) kept.push(jpeg[n])
      break
    }
    if (marker === 0xc0 || marker === 0xc2) {
      if (square || length < 8) throw new Error('invalid')
      const side = (jpeg[i + 3] << 8) | jpeg[i + 4]
      const other = (jpeg[i + 5] << 8) | jpeg[i + 6]
      if (!side || side > MAX_EDGE || other !== side) throw new Error('invalid')
      square = true
    } else if (!KEPT.has(marker)) {
      i += length
      continue
    }
    kept.push(0xff, marker)
    for (let n = 0; n < length; n++) kept.push(jpeg[i + n])
    i += length
  }
  if (kept.length < 30 || kept[kept.length - 2] !== 0xff || kept[kept.length - 1] !== 0xd9) {
    throw new Error('invalid')
  }
  let binary = ''
  for (const byte of kept) binary += String.fromCharCode(byte)
  const cleaned = prefix + btoa(binary)
  return cleaned.length <= MAX_CHARS && safeJpeg(cleaned) ? cleaned : ''
}

// Center-crop the decoded bitmap, then re-encode a JPEG so EXIF and other metadata are gone.
function centerJpeg(img: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('unsupported')
  const side = Math.min(img.naturalWidth, img.naturalHeight)
  const sx = (img.naturalWidth - side) / 2
  const sy = (img.naturalHeight - side) / 2
  let edge = Math.min(MAX_EDGE, side)
  const floor = Math.min(16, edge)
  while (edge >= floor) {
    canvas.width = edge
    canvas.height = edge
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.fillStyle = '#fffdfb'
    ctx.fillRect(0, 0, edge, edge)
    try {
      ctx.drawImage(img, sx, sy, side, side, 0, 0, edge, edge)
    } catch {
      throw new Error('invalid')
    }
    for (const quality of [0.82, 0.64, 0.46]) {
      let url = ''
      try {
        url = canvas.toDataURL('image/jpeg', quality)
      } catch {
        throw new Error('invalid')
      }
      if (!url.startsWith('data:image/jpeg;base64,')) throw new Error('unsupported')
      if (url.length <= MAX_CHARS) {
        const cleaned = cleanJpeg(url)
        if (cleaned) return cleaned
      }
    }
    if (edge === floor) break
    const next = Math.max(floor, Math.round(edge * 0.75))
    if (next === edge) break
    edge = next
  }
  throw new Error('oversize')
}

async function prepare(file: File, stale: () => boolean) {
  if (stale()) throw new Error('stale')
  if (!file.size || (file.type && !file.type.startsWith('image/'))) throw new Error('invalid')
  if (typeof URL.createObjectURL !== 'function') throw new Error('unsupported')
  let url: string
  try {
    url = URL.createObjectURL(file)
  } catch {
    throw new Error('unsupported')
  }
  try {
    const img = await loadImage(url, stale)
    if (stale()) throw new Error('stale')
    return centerJpeg(img)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export default function Selfie({
  value,
  onChange,
}: {
  value: string
  onChange: (data: string) => void
}) {
  const copyId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const onChangeRef = useRef(onChange)
  const job = useRef(0)
  const live = useRef(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  onChangeRef.current = onChange

  useEffect(() => {
    live.current = true
    const input = inputRef.current
    const onCancel = () => buttonRef.current?.focus()
    input?.addEventListener('cancel', onCancel)
    return () => {
      live.current = false
      job.current += 1
      input?.removeEventListener('cancel', onCancel)
    }
  }, [])

  function stale(id: number) {
    return !live.current || id !== job.current
  }

  function openPicker() {
    const input = inputRef.current
    if (!input || busy) return
    input.value = ''
    input.click()
  }

  function clear() {
    job.current += 1
    setBusy(false)
    setError('')
    if (inputRef.current) inputRef.current.value = ''
    onChangeRef.current('')
    buttonRef.current?.focus()
  }

  async function chosen(file: File) {
    const id = ++job.current
    setBusy(true)
    setError('')
    try {
      const data = await prepare(file, () => stale(id))
      if (stale(id)) return
      onChangeRef.current(data)
    } catch (err) {
      if (stale(id)) return
      const kind = err instanceof Error ? err.message : ''
      if (kind === 'stale') return
      setError(message(kind))
    } finally {
      if (!stale(id)) setBusy(false)
    }
  }

  const preview = safeJpeg(value)

  return (
    <div className="selfie" role="group" aria-labelledby={copyId}>
      <p id={copyId} className="hint">
        Optional · Only visible in chat after you both connect.
      </p>
      <button
        ref={buttonRef}
        type="button"
        className="soft"
        aria-disabled={busy || undefined}
        aria-busy={busy || undefined}
        aria-describedby={copyId}
        onClick={openPicker}
      >
        <Camera size={18} aria-hidden="true" />
        {preview ? 'Retake' : 'Take selfie'}
      </button>
      <input
        ref={inputRef}
        className="selfie-file"
        type="file"
        accept="image/*"
        capture="user"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          if (!file) {
            buttonRef.current?.focus()
            return
          }
          void chosen(file)
        }}
      />
      {busy && (
        <p role="status" className="hint">
          Preparing your selfie on this device.
        </p>
      )}
      {value && (
        <div className="selfie-preview">
          {preview && <img src={preview} alt="Your selfie" width={64} height={64} />}
          <button type="button" className="quiet selfie-remove" onClick={clear}>
            <X size={16} aria-hidden="true" />
            Remove
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {value && !preview && !error && (
        <p role="alert">This selfie cannot be shown. Remove it to try again.</p>
      )}
    </div>
  )
}
