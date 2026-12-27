import cap from '../photos/P003.webp'
import chain from '../photos/P004.webp'
import bandana from '../photos/P005.webp'
import beanie from '../photos/P007.webp'
import tote from '../photos/P010.webp'
import blueCap from '../photos/P016.webp'
import glasses from '../photos/P019.webp'
import styleBandana from '../photos/style-bandana.webp'
import type { Product } from '../types'
import { seedProducts } from './seed'

/** 사용 조건을 원본 페이지에서 확인한 사진. 상품 데이터에는 넣지 않고 화면에서만 붙인다 */
export interface Shot { src: string; by: string; lic: string; licUrl: string; page: string; edit: string }
const UN = { lic: 'Unsplash 라이선스', licUrl: 'https://unsplash.com/license' }, WM = 'https://commons.wikimedia.org/wiki/File:'
export const shots: Record<string, Shot> = {
  P003: { src: cap, by: 'Giorgio Trovato', ...UN, page: 'https://unsplash.com/photos/a6PIHHL7d4I', edit: '배경을 잘라 냄' },
  P004: { src: chain, by: 'Pogodin-vlad', lic: '퍼블릭 도메인', licUrl: '', page: WM + 'Silver_necklace_875.JPG', edit: '배경을 잘라 냄' },
  P005: { src: bandana, by: 'Cnssbb', lic: 'CC BY-SA 3.0', licUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: WM + 'ZM1-02.JPG', edit: '배경을 잘라 냄' },
  P007: { src: beanie, by: 'happyskrappy', lic: 'CC BY 2.0', licUrl: 'https://creativecommons.org/licenses/by/2.0', page: WM + 'Lost_and_found_black_traveling_cables_hat.jpg', edit: '배경을 잘라 냄' },
  P010: { src: tote, by: 'Brando Makes Branding', ...UN, page: 'https://unsplash.com/photos/smTDI-z1rlY', edit: '배경을 잘라 냄' },
  P016: { src: blueCap, by: 'Will Daan', lic: 'CC BY-SA 3.0', licUrl: 'https://creativecommons.org/licenses/by-sa/3.0', page: WM + 'Blue_baseball_cap_on_wooden_table.jpg', edit: '배경을 잘라 냄' },
  P019: { src: glasses, by: 'Roman', ...UN, page: 'https://unsplash.com/photos/JP2ExFD0diw', edit: '배경을 자르고 배경 그림 일부를 흐리게 함' },
}
/** 다른 상품을 착용한 사진. 추천 상품의 착용 사진으로 쓰지 않는다 */
export const styleRef = { id: 'P005', shot: { src: styleBandana, by: 'Leman', ...UN, page: 'https://unsplash.com/photos/TVUYxF73mIU', edit: '배경을 잘라 냄' } as Shot }

const seeds = new Map(seedProducts().map(p => [p.id, p]))
/** 시연 상품의 이름·종류·색이 처음 그대로일 때만 샘플 사진을 쓴다. 고친 상품에 다른 물건 사진이 붙지 않게 한다 */
export const shotOf = (p: Product): Shot | undefined => {
  const s = seeds.get(p.id)
  return p.source === 'demo' && !p.photo && s && s.name === p.name && s.kind === p.kind && s.color === p.color ? shots[p.id] : undefined
}
