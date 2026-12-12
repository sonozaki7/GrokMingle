import { z } from 'zod'

// Only accept a small square JPEG. Drop APP segments (including embedded
// colour profiles that mobile canvas encoders add), comments and EXIF.
const prefix = 'data:image/jpeg;base64,'
function thumbnail(value: string) {
  if (!value) return ''
  if (value.length > 24576 || !value.startsWith(prefix)) return null
  const encoded = value.slice(prefix.length)
  const jpeg = Buffer.from(encoded, 'base64')
  if (
    jpeg.toString('base64') !== encoded ||
    jpeg.length < 30 ||
    jpeg.readUInt16BE(0) !== 0xffd8 ||
    jpeg.readUInt16BE(jpeg.length - 2) !== 0xffd9
  )
    return null
  const parts = [jpeg.subarray(0, 2)]
  let square = false
  for (let i = 2; i + 4 < jpeg.length;) {
    const start = i
    if (jpeg[i++] !== 255) return null
    const marker = jpeg[i++]
    const length = jpeg.readUInt16BE(i)
    if (length < 2 || i + length > jpeg.length) return null
    if (marker === 0xda) {
      if (!square) return null
      parts.push(jpeg.subarray(start))
      return prefix + Buffer.concat(parts).toString('base64')
    }
    if (marker === 0xc0 || marker === 0xc2) {
      if (square || length < 8) return null
      const side = jpeg.readUInt16BE(i + 3)
      if (!side || side > 128 || jpeg.readUInt16BE(i + 5) !== side) return null
      square = true
    } else if ((marker >= 0xe0 && marker <= 0xef) || marker === 0xfe) {
      i += length
      continue
    } else if (![0xc4, 0xdb, 0xdd].includes(marker)) return null
    i += length
    parts.push(jpeg.subarray(start, i))
  }
  return null
}

export const selfie = z.string().max(24576).transform(thumbnail).pipe(z.string())
