export type Color = '검정' | '흰색' | '회색' | '은색' | '베이지' | '갈색' | '빨강' | '분홍' | '노랑' | '파랑' | '초록'
export type Style = '캐주얼' | '스트리트' | '빈티지' | '단정'
export type Kind = 'shoulder' | 'tote' | 'cross' | 'cap' | 'beanie' | 'bucket' | 'scarf' | 'necklace' | 'belt' | 'sunglasses' | 'badge' | 'keyring'
/** on: 판매 중, out: 품절, check: 재고 확인 필요 */
export type Status = 'on' | 'out' | 'check'
/** demo: 시연용 가상 상품, real: 매장이 제공한 실제 상품. 두 종류는 한 화면에 섞지 않는다 */
export type Source = 'demo' | 'real'
export type ThemeId = 'rock' | 'indie' | 'city'
/** A: 일반 상품 목록, B: 음악 테마별 소품 조합 */
export type Group = 'A' | 'B'
/** demo: 시연, preview: 실제 상품 미리보기, trial: 시험. trial만 시험 결과에 넣는다 */
export type Mode = 'demo' | 'preview' | 'trial'

export interface Product {
  id: string
  storeId: string
  source: Source
  name: string
  kind: Kind
  price: number
  color: Color
  material: string
  size: string
  use: string
  styles: Style[]
  themes: ThemeId[]
  status: Status
  /** 재고를 마지막으로 확인한 날. 모르면 빈 값 */
  checkedAt: string
  buyUrl: string
  photo?: string
  /** 판매 촉진 대상 여부. 추천 순서에는 쓰지 않는다 */
  promo: boolean
  promoReason: string
  /** 아래 값은 모르면 빈 값이나 null로 둔다 */
  trialStart: string
  startQty: number | null
  nowQty: number | null
  receivedAt: string
  /** 손님에게 보이는 소개글. 사장님이 승인한 글만 넣는다. 없으면 빈 값 */
  story: string
}
export interface Store { id: string; name: string; address: string; intro: string; buyUrl: string; contact: string }
export interface Theme { id: ThemeId; name: string; word: string; intro: string; basis: string }

export interface Conditions { theme: ThemeId; color: Color; style: Style; budget: number }
/** 조합은 상품 번호만 갖는다. 가격과 판매 상태는 항상 최신 상품에서 읽는다 */
export interface Look { ids: string[]; locked: string | null }

export type EventType = 'screen_view' | 'impression' | 'detail_view' | 'like' | 'unlike' | 'combo_swap' | 'combo_remove' | 'buy_click'
export interface LogEvent {
  id: string
  /** 브라우저 단위의 익명 값. 실제 사람 수와 다를 수 있다 */
  visitorId: string
  sessionId: string
  at: string
  mode: Mode
  trialId: string | null
  group: Group
  type: EventType
  screen: string
  /** 교체는 [원래 상품, 새 상품] 순서. 빼기는 뺀 상품 하나 */
  productIds: string[]
  /** 기록할 때의 상품명. 이 항목이 생기기 전 기록에는 없다 */
  productNames?: string[]
  lookId: string | null
  /** 고르지 않은 조건은 null */
  theme: ThemeId | null
  color: Color | null
  style: Style | null
  budget: number | null
  /** 교체 뒤 이유를 물었을 때의 질문 버전. 묻지 않은 교체와 예전 기록에는 없다 */
  askVersion?: string
  /** 교체할 때 이전 상품을 살 수 있었는지. 예전 기록에는 없다 */
  fromSellable?: boolean
  /** 아래 넷은 상품을 뺀 기록(combo_remove)에만 있다. 가격을 모르는 상품이 섞이면 총액은 null */
  beforeIds?: string[]
  afterIds?: string[]
  beforeTotal?: number | null
  afterTotal?: number | null
}
export type Reason = 'price' | 'design' | 'own' | 'hard' | 'prefer' | 'other'
/** 교체 이유. 나머지 정보는 eventId로 교체 기록에서 찾는다 */
export interface SwapReason { eventId: string; reason: Reason; at: string }
/** 운영자가 직접 쓰는 「다음 기획전에서 시험할 변경」. 상품과 시험 조건에 넣지 않는다 */
export interface Plan { productId: string; productName: string; source: Source; text: string; updatedAt: string }
export interface TrialProduct { id: string; name: string; price: number; kind: Kind; color: Color; material: string; size: string; use: string; styles: Style[]; themes: ThemeId[]; promo: boolean; promoReason: string; status: Status; nowQty: number | null; sellable: boolean; /** 소개글이 생기기 전의 시험에는 없다 */ story?: string }
export interface TrialConditions { ruleVersion: string; startBudget: number; products: TrialProduct[]; /** 교체 이유 질문의 버전. 이 기능이 생기기 전의 시험에는 없다 */ askVersion?: string; /** 상품 빼기의 버전. 이 기능이 생기기 전의 시험에는 없다 */ removeVersion?: string }
/** conditions는 시작할 때 한 번만 쓴다. 이 구조가 생기기 전의 시험에는 없다 */
export interface Trial { readonly id: string; readonly startedAt: string; readonly endedAt: string | null; readonly conditions?: TrialConditions }
/** 시험 중 재고 변경 이력. 덧붙이기만 한다 */
export interface StockChange { id: string; trialId: string; productId: string; productName: string; field: 'status' | 'nowQty' | 'checkedAt'; from: string | number | null; to: string | number | null; at: string }
/** 매장이 확인한 판매. 클릭 기록과 연결하지 않는다 */
export interface Sale { id: string; code: string; productId: string; productName: string; qty: number; soldAt: string; amount: number; state: 'ok' | 'cancel' | 'refund'; recordedAt: string }

/** 사장님이 고치는 값. AI가 모르는 것은 빈 값이나 null */
export interface DraftValues { name: string; kind: Kind | null; color: Color | null; material: string; size: string; use: string; styles: Style[]; themes: ThemeId[]; story: string }
type SuggestField = 'name' | 'kind' | 'color' | 'material' | 'use' | 'styles' | 'themes' | 'story'
/** AI가 사진을 보고 한 제안. 가격과 크기는 제안하지 않는다 */
export interface Suggestion { photo: 'ok' | 'blurry' | 'many' | 'other'; name: string; kind: Kind | null; color: Color | null; material: string | null; use: string; styles: Style[]; themes: ThemeId[]; story: string; why: string; unsure: SuggestField[] }
export interface AiCall { id: string; at: string; model: string; mock: boolean }
/** 승인 전의 상품. 손님 화면과 상품 목록에는 나오지 않는다. productId가 있으면 이미 등록한 상품을 다시 소개하는 것 */
export interface Draft { id: string; source: Source; photo: string; productId: string | null; price: number; promo: boolean; v: DraftValues; state: 'new' | 'ready'; /** ai: 실제 AI의 답, mock: 점검용 가짜 응답 서버의 답, sample: 팀이 써 둔 예시, null: 직접 입력 */ by: 'ai' | 'mock' | 'sample' | null; /** AI 서버의 호출 기록과 맞춰 볼 값. 예시와 직접 입력에는 없다 */ call?: AiCall; suggestion: Suggestion | null; checked: SuggestField[]; error: string; addedAt: string }
/** 사장님이 승인하거나 쓰지 않은 기록. seconds는 사진을 올린 뒤 흐른 시간이라 쉬는 시간도 들어간다 */
export interface AiLog { id: string; at: string; source: Source; productId: string | null; productName: string; by: Draft['by']; result: 'approved' | 'held'; changed: SuggestField[]; seconds: number; version: string; /** 아래 값은 제안과 사람의 결정을 비교하는 값. 이 항목이 생기기 전 기록에는 없다 */ /** 이미 등록한 상품을 다시 소개한 기록 */ again?: true; call?: AiCall; proposed?: Suggestion; final?: DraftValues }

export interface Visitor { id: string; group: Group | null }
export interface Session { source: Source; preview: Group; cond: Conditions; /** looks를 만든 조건. 예전에 저장한 화면에는 없다 */ made?: string; looks: Look[]; picked: number | null; single: string | null; likes: string[] }
