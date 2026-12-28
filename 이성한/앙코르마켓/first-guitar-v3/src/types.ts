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
/** seen은 사람이 원문에서 짚어 본 항목과 그때의 값. 값이 바뀌면 대조가 풀린다. ticks는 항목마다 짚은 시각, wrong은 원문과 다르다고 적은 내용, lack은 원문만으로 정할 수 없던 까닭 */
export interface Review { by: string; at: string; seen: Record<string, string>; ticks?: Record<string, string>; wrong?: Record<string, string>; lack?: Record<string, string> }
export interface Fact { value: 'yes' | 'no' | null; check: Check | null }

/** 색 계열. 우리가 찾기 쉽게 나눈 것이고 제조사의 이름이 아니다 */
export type Hue = 'black' | 'white' | 'blue' | 'red' | 'natural' | 'sunburst' | 'other'
/** 브랜드. listing은 어디에 이름이 나오는지일 뿐, 판매나 부산 재고를 뜻하지 않는다 */
export interface Brand { id: string; name: string; ko: string; note: string; listing: string; check: Check | null; proof: Record<string, Proof>; review: Review | null }
/** 쇼핑몰의 브랜드 분류를 옮긴 원자료. raw는 원문 표기, name은 확실한 것만 맞춘 이름. 판매나 재고의 근거가 아니고 추천에 쓰지 않는다 */
export type CatalogKind = 'guitar' | 'bass' | 'strings' | 'amp' | 'effect' | 'parts' | 'accessory' | 'book' | 'unknown'
export interface CatalogRow { raw: string; name: string; ko: string; pages: string[]; kind: CatalogKind; kindBy: string; note: string; brandId: string | null }
export interface Catalog { source: { name: string; url: string; pages: string[]; at: string; by: string; note: string }; rows: CatalogRow[] }
/** 모델의 색상 옵션 하나. name은 제조사나 판매 페이지의 이름 그대로, finish와 tone은 그 이름을 마감과 색으로 나눈 것. maker는 제조사 색상 목록에 있는지(모르면 null). 판매 여부는 Offer에만 있다 */
export interface Option { id: string; modelId: string; name: string; code: string | null; finish: string | null; tone: string | null; hues: Hue[]; maker: 'yes' | 'no' | null; note: string; check: Check | null; proof: Record<string, Proof>; review: Review | null }
/** 사진 기록. file은 data/photos의 파일 이름이나 data: 주소, image는 바깥 이미지 주소. 둘 다 허락이 확인되기 전에는 null. author는 권리자 */
export interface Photo {
  id: string; optionId: string; hand: Hand; file: string | null; image: string | null; page: string; author: string; permission: 'allowed' | 'asked' | 'unknown' | 'denied'; license: string | null; licenseUrl: string | null
  match: Record<'model' | 'color' | 'hand', 'yes' | 'no' | null>; note: string; check: Check | null; proof: Record<string, Proof>; review: Review | null
}
/** 제조사 사양. 판매 조건과 색상은 여기에 넣지 않는다 */
export interface Model {
  id: string; brandId: string; brand: string; name: string; type: GuitarType; hand: Hand
  shape: 'dreadnought' | 'concert' | 'electric'; pickups: 'SSS' | 'HSS' | 'HH' | null; year: string | null
  spec: { id: string; label: string; value: string }[]; check: Check | null; note: string; review: Review | null; proof: Record<string, Proof>
}
export interface Include { name: string; kind: Kind | null; maybe: Kind[] }
export type StateKey = 'onSale' | 'storeStock' | 'onDisplay' | 'demoReady'
/** 정해진 시간에만 받는 할인가. until이 지나면 쓰지 않는다 */
export interface Deal { amount: number; until: string }
/** 매장의 판매 조건. 색상 옵션 하나에 하나씩 두고, 다른 색의 가격과 상태를 옮겨 쓰지 않는다 */
export interface Offer {
  /** sku와 pageName은 판매 페이지의 상품 번호와 이름. 제조사 모델과 따로 둔다 */
  id: string; modelId: string; optionId: string; storeId: string; sku: string; barcode: string | null; pageName: string; proof: Record<string, Proof>; title: string; url: string;
  /** 판매 페이지에 적힌 옵션 이름 그대로 */
  color: string; year: string | null; options: string[]; pack: boolean
  price: { amount: number | null; check: Check | null; deal?: Deal | null }; includes: Include[]; note: string; states: Record<StateKey, Fact>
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
export interface Data { catalog: Catalog; brands: Brand[]; models: Model[]; options: Option[]; photos: Photo[]; offers: Offer[]; gear: Gear[]; stores: Store[]; settings: Settings }

export type AreaId = 'east' | 'seomyeon' | 'haeundae' | 'dongnae' | 'west' | 'outside'
export interface Cond {
  music: string[]; artists: string; liked: Liked[]; play: Play[]; type: GuitarType | 'any'; hand: Hand | null; budget: number | null
  /** buy는 함께 사기로 한 선택 장비 */
  owned: Kind[]; buy: Kind[]; env: Env | null; route: Route; areas: AreaId[]; setup: boolean
  /** 선호 브랜드와 색 계열. colorOnly면 그 색이 아닌 판매 옵션은 후보에서 뺀다 */
  brands: string[]; colors: Hue[]; colorOnly: boolean
}
/** 손님이 매장에서 듣고 옮겨 적은 비용. 공식 확인이 아니다 */
export interface Quote { kind: 'setup' | 'other'; label: string; amount: number; by: string; at: string }
