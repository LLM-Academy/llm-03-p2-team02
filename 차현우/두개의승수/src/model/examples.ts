import { PLAYERS, type Player } from '../data/players.ts'
import type { Draft } from './types.ts'
/** 자료의 선수를 입력란에 넣는 모양으로 */
export const draftOf = (p: Player): Draft => ({ name: p.name, pa: String(p.pa), per600: p.per600.toFixed(2) })
/** 입력란이 자료에서 고른 그대로면 그 선수 */
export const fromData = (d: Draft) => PLAYERS.find(p => p.name === d.name.trim() && draftOf(p).pa === d.pa.trim() && draftOf(p).per600 === d.per600.trim())
