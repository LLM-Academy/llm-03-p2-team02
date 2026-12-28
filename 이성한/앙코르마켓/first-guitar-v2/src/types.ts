export type Kind = 'amp' | 'headphoneAmp' | 'headphones' | 'interface' | 'cable' | 'tuner' | 'pick' | 'bag'
export type GuitarType = 'electric' | 'acoustic'
export type Hand = 'right' | 'left'
export type Play = 'strum' | 'finger' | 'clean' | 'drive' | 'lead'
export type Env = 'quiet' | 'normal' | 'studio'
/** 일렉을 고를 때의 연습 경로. store는 아직 정하지 않고 매장에서 상담 */
export type Route = 'amp' | 'headphone' | 'interface' | 'store'
/** user는 손님이 옮겨 적은 답. 화면에서만 쓰고 자료 파일에는 넣지 못한다 */
export type Via = 'online' | 'store' | 'maker' | 'user'
/** 뮤지션의 무엇이 좋은지. 이름만으로 모델을 정하지 않으려고 묻는다 */
export type Liked = 'sound' | 'playing' | 'look'
/** 항목 하나의 근거. quote는 원문에 적힌 글 그대로이고, 옮기지 못했으면 null */
export interface Proof { src: string; quote: string | null; at: string; by: string }

/** 누가 언제 무엇을 보고 확인했는지 */
export interface Check { at: string; by: string; via: Via; src?: string | null }
/** seen은 사람이 원문에서 짚어 본 항목과 그때의 값. 값이 바뀌면 대조가 풀린다 */
export interface Review { by: string; at: string; seen: Record<string, string> }
export interface Fact { value: 'yes' | 'no' | null; check: Check | null }

/** 제조사 사양. 판매 조건은 여기에 넣지 않는다 */
export interface Model {
  id: string; brand: string; name: string; type: GuitarType; hand: Hand
  shape: 'dreadnought' | 'concert' | 'electric'; pickups: 'SSS' | 'HSS' | 'HH' | null; year: string | null
  spec: { id: string; label: string; value: string }[]; check: Check | null; note: string; review: Review | null; proof: Record<string, Proof>
}
export interface Include { name: string; kind: Kind | null; maybe: Kind[] }
export type StateKey = 'onSale' | 'storeStock' | 'onDisplay' | 'demoReady'
/** 매장의 판매 조건. 색상, 옵션, 연식이 다르면 따로 둔다 */
export interface Offer {
  /** sku와 pageName은 판매 페이지의 상품 번호와 이름. 제조사 모델과 따로 둔다 */
  id: string; modelId: string; storeId: string; sku: string; pageName: string; proof: Record<string, Proof>; title: string; url: string; color: string; year: string | null; options: string[]; pack: boolean
  price: { amount: number | null; check: Check | null }; includes: Include[]; note: string; states: Record<StateKey, Fact>
  /** 판매 페이지의 출고 안내. wait는 「판매 중」이어도 재고가 들어온 뒤 보낸다는 뜻 */
  ship: { value: 'now' | 'wait' | null; check: Check | null }; review: Review | null
}
export interface Gear { id: string; kind: Kind; for: GuitarType | 'any'; name: string; url: string | null; price: { amount: number | null; check: Check | null }; review: Review | null; proof: Record<string, Proof> }
export interface Service {
  id: string; label: string
  /** 상품 페이지 머리에 적힌 값. 0원은 자리만 채운 값일 수 있어 계산에 쓰지 않는다 */
  headerPrice: number | null
  /** start는 "얼마부터"인 시작 공임, fixed는 매장이 확정한 값 */
  fee: { kind: 'unknown' | 'start' | 'fixed'; amount: number | null }; text: string; check: Check | null
}
export interface Store {
  id: string; name: string; area: AreaId; district: string; station: string; address: string; way: string; hours: string
  channels: { kind: 'tel' | 'chat' | 'map' | 'source'; label: string; url: string }[]; check: Check | null; services: Service[]
  demo: { text: string | null; check: Check | null }; review: Review | null; proof: Record<string, Proof>
}
export interface Settings { version: string; ttlDays: Record<'price' | StateKey | 'ship' | 'storeInfo' | 'service', number>; core: { models: string[]; offers: string[] } }
export interface Data { models: Model[]; offers: Offer[]; gear: Gear[]; stores: Store[]; settings: Settings }

export type AreaId = 'east' | 'seomyeon' | 'haeundae' | 'dongnae' | 'west' | 'outside'
export interface Cond {
  music: string[]; artists: string; liked: Liked[]; play: Play[]; type: GuitarType | 'any'; hand: Hand | null; budget: number | null
  /** buy는 함께 사기로 한 선택 장비 */
  owned: Kind[]; buy: Kind[]; env: Env | null; route: Route; areas: AreaId[]; setup: boolean
}
/** 손님이 매장에서 듣고 옮겨 적은 비용. 공식 확인이 아니다 */
export interface Quote { kind: 'setup' | 'other'; label: string; amount: number; by: string; at: string }
