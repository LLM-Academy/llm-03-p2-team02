import type { Data, Hand, Photo } from '../types.ts'
/** 화면에 내도 되는 사진인지. 허락과 모델, 색상, 방향이 모두 확인된 것만 쓴다 */
export const showable = (p: Photo) => p.permission === 'allowed' && !!(p.file || p.image) && !!p.author && (['model', 'color', 'hand'] as const).every(k => p.match[k] === 'yes')
/** 정확히 그 색상 옵션의 사진만 찾는다. 없으면 다른 색이나 모델로 대신하지 않고 null */
export function photoOf(d: Data, optionId: string, hand: Hand): { photo: Photo | null; asked: Photo | null } {
  const all = d.photos.filter(p => p.optionId === optionId && p.hand === hand)
  return { photo: all.find(showable) ?? null, asked: all.find(p => !showable(p)) ?? null }
}
