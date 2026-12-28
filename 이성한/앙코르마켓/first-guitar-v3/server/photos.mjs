// 화면에서 넣은 사진(data: 주소)을 data/photos의 파일로 바꾼다
import { mkdir, writeFile } from 'node:fs/promises'
const EXT = { webp: 'webp', jpeg: 'jpg', png: 'png' }
export async function toFiles(photos, dir) {
  await mkdir(dir, { recursive: true })
  return Promise.all(photos.map(async p => {
    const m = /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(p.file ?? ''); if (!m) return p
    const file = `${p.id.replace(/[^\w-]/g, '-')}.${EXT[m[1]]}`
    await writeFile(new URL(file, dir), Buffer.from(m[2], 'base64')); return { ...p, file }
  }))
}
