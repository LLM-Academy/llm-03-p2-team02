import type { AreaId, CatalogKind, Env, GuitarType, Hand, Hue, Kind, Liked, Play, Route, StateKey } from '../types.ts'
export const KIND: Record<Kind, string> = { amp: '앰프', headphoneAmp: '헤드폰 앰프', headphones: '헤드폰', interface: '오디오 인터페이스', cable: '기타 케이블', tuner: '튜너', pick: '피크', bag: '기타 가방' }
export const PLAY: Record<Play, string> = { strum: '코드 치며 노래 반주', finger: '손가락으로 잔잔하게', clean: '맑은 소리로 리듬', drive: '거칠고 강한 리프', lead: '솔로와 멜로디' }
export const LIKED: Record<Liked, string> = { sound: '소리', playing: '연주하는 방식', look: '기타의 생김새' }
export const TYPE: Record<GuitarType | 'any', string> = { electric: '일렉', acoustic: '어쿠스틱(통기타)', any: '아직 모르겠어요' }
export const HAND: Record<Hand, string> = { right: '오른손용', left: '왼손용' }
export const ENV: Record<Env, string> = { quiet: '소리를 내기 어려움 (밤, 공동주택)', normal: '낮에는 소리를 내도 됨', studio: '연습실에서 칠 예정' }
export const ROUTE: Record<Route, string> = { amp: '앰프로 연습', headphone: '헤드폰 앰프로 조용히', interface: '컴퓨터에 연결', store: '매장에서 상담하고 정하기' }
export const AREA: Record<AreaId, string> = { east: '중구 · 동구 · 서구 · 영도 (남포, 부산역)', seomyeon: '부산진구 · 남구 (서면)', haeundae: '해운대 · 수영 · 기장', dongnae: '동래 · 연제 · 금정', west: '사상 · 사하 · 북구 · 강서', outside: '부산 밖' }
export const MUSIC = ['인디 · 포크', '밴드 록', '하드록 · 메탈', '블루스', '팝 · 가요', '시티팝 · 펑크(funk)'] as const
/** 연주 성격을 고르지 않았을 때만 음악에서 짐작한다. 취향을 맞힌다는 뜻이 아니라 상담의 출발점 */
export const GUESS: Record<string, Play[]> = { '인디 · 포크': ['strum', 'finger'], '밴드 록': ['drive'], '하드록 · 메탈': ['drive'], '블루스': ['lead', 'clean'], '팝 · 가요': ['strum'], '시티팝 · 펑크(funk)': ['clean'] }
export const HUE: Record<Hue, string> = { black: '검정', white: '흰색', blue: '파랑', red: '빨강', natural: '내추럴', sunburst: '선버스트', other: '그 밖의 색' }
export const CATALOG: Record<CatalogKind, string> = { guitar: '기타', bass: '베이스', strings: '줄', amp: '앰프', effect: '이펙터', parts: '부품과 픽업', accessory: '액세서리', book: '책과 악보', unknown: '종류 확인 안 됨' }
export const PERMIT: Record<'allowed' | 'asked' | 'unknown' | 'denied', string> = { allowed: '사용 허용 확인', asked: '허락을 물어보는 중', unknown: '허락 확인 안 됨', denied: '사용할 수 없음' }
export const STATE: Record<StateKey, string> = { onSale: '온라인 판매', storeStock: '부산 매장 재고', onDisplay: '매장 전시', demoReady: '시연 준비' }
export const won = (n: number) => n.toLocaleString('ko-KR') + '원'
