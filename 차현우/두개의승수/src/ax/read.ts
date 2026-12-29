import type { Player } from '../data/players.ts'

/**
 * 말로 묻는 입력 (개발기획서 5.7). 언어모델은 입구만 맡는다: 문장에서 선수 이름을 골라 줄 뿐이고,
 * 승수·확률 같은 숫자는 계산기만 만든다. 모델의 답은 믿지 않고 check()가 다시 확인한다.
 */
export interface Reading { a?: Player; b?: Player; ok: boolean; say: string }
/** 언어모델에 보내는 것은 질문 문장과 선수의 이름·구단뿐이다. 성적은 보내지 않는다. */
export type Model = (question: string, roster: { name: string; team: string }[]) => Promise<string[]>

/**
 * ★ 언어모델 연결 위치. 지금은 연결 전이라 비어 있고, 그동안은 findNames()가 문장에서 이름을 찾는다.
 * 키를 브라우저 코드에 넣으면 누구나 볼 수 있으므로, 키는 서버에 두고 여기서는 그 서버 주소만 부른다.
 */
export const MODEL: Model | undefined = undefined

/** 연결 전 대체: 자료에 있는 이름이 문장에 나온 순서대로 */
export const findNames = (question: string, roster: Player[]) =>
  roster.map(p => ({ name: p.name, at: question.indexOf(p.name) })).filter(x => x.at >= 0).sort((x, y) => x.at - y.at).map(x => x.name)

/** 코드 검사: 자료에 없는 이름, 문장에 없는 이름(모델이 지어낸 선수)은 버린다. 두 명이 아니면 되묻는다. */
export function check(question: string, names: string[], roster: Player[]): Reading {
  const found = [...new Set(names)].filter(n => question.includes(n)).map(n => roster.find(p => p.name === n)).filter((p): p is Player => !!p)
  const [a, b] = found
  if (!a) return { ok: false, say: '자료에 있는 선수 이름을 찾지 못했습니다. 이름을 명단에 적힌 그대로 써 주세요. 예: 황성빈 빼고 전민재 넣으면' }
  if (!b) return { a, ok: false, say: `${a.name} 한 명만 찾았습니다. 비교할 선수를 한 명 더 적거나 아래 B 칸에서 골라 주세요.` }
  if (found.length > 2) return { ok: false, say: `선수 ${found.length}명을 찾았습니다(${found.map(p => p.name).join(', ')}). 두 명만 적어 주세요.` }
  return { a, b, ok: true, say: `A에 ${a.name}, B에 ${b.name}의 자료를 채웠습니다. 칸을 확인한 뒤 분석을 눌러 주세요.` }
}

export async function read(question: string, roster: Player[]): Promise<Reading> {
  const q = question.trim(); if (!q) return { ok: false, say: '비교할 두 선수를 문장으로 적어 주세요.' }
  let names: string[]
  try { names = MODEL ? await MODEL(q, roster.map(({ name, team }) => ({ name, team }))) : findNames(q, roster) }
  catch { names = findNames(q, roster) }   // 모델이 꺼져도 폼은 그대로 쓸 수 있어야 한다
  return check(q, Array.isArray(names) ? names.filter(n => typeof n === 'string') : [], roster)
}
