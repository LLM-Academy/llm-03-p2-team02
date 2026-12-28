const COLOR: [RegExp, RegExp][] = [[/검정|검은색|블랙|black/i, /검정|검은|블랙|까만|black/i], [/흰색|하얀|화이트|white/i, /흰|하얀|화이트|white/i], [/빨강|빨간|레드|\bred\b/i, /빨|레드|red|체리/i], [/파랑|파란|블루|blue/i, /파랑|파란|블루|blue/i], [/초록|녹색|그린|green/i, /초록|녹색|그린|green/i], [/노랑|노란|옐로|yellow/i, /노랑|노란|옐로|yellow/i], [/핑크|분홍|pink/i, /핑크|분홍|pink/i], [/보라|퍼플|purple/i, /보라|퍼플|purple/i], [/선버스트|sunburst/i, /선버스트|burst/i], [/갈색|브라운|brown/i, /갈색|브라운|brown|walnut/i], [/민트|은색|금색|회색/, /민트|은색|금색|회색/]]
/** AI가 쓴 문장을 보여 주기 전에 본다. 걸리면 이유를, 괜찮으면 null을 돌려준다 */
export function check(text: string, source: string): string | null {
  if (!text.trim() || text.length > 300) return '빈 글이거나 너무 긴 글'
  if (/%|퍼센트|프로\s*(이상|정도)?\s*일치|매칭/.test(text)) return '근거 없는 비율'
  if (/(똑같|동일한|같은)\s*(소리|톤|사운드|음색)/.test(text) && !/(않|아니|못|어렵|없)/.test(text)) return '같은 소리를 보장하는 말'
  if (/(재고가|실물이|매장에)\s*(있습니다|있어요|있으니)|시연(할 수 있습니다|이 가능합니다|\s*가능합니다)/.test(text)) return '확인되지 않은 재고나 시연'
  if (/예산\s*(안|이내)(에|입니다|이에요|으로)/.test(text)) return '예산 판단'
  if (/보장|무조건|최고의|완벽/.test(text)) return '단정하는 말'
  if (/https?:|www\.|\.(com|kr|jpg|png|webp)/i.test(text)) return '주소'
  if (/사진/.test(text) && /(허락|허용|저작권|써도|사용)/.test(text)) return '사진 사용 허락'
  // 자료에 없는 색 이름을 지어내지 못하게 한다
  for (const [word, also] of COLOR) if (word.test(text) && !also.test(source)) return '자료에 없는 색상'
  // 원문에 없는 수는 지어낸 값으로 본다. 한 자리 수(1개, 2가지)는 넘어간다
  const plain = source.replace(/,/g, ''), nums = text.replace(/,/g, '').match(/\d+(?:\.\d+)?(?=\s*만\s*원?)|\d+(?:\.\d+)?/g) ?? []
  if (nums.some(n => (n.length > 1 || /\d\s*(만|원|mm|인치|년)/.test(text)) && !new RegExp(`(?<![\\d.])${n.replace('.', '\\.')}(?![\\d]|\\.\\d)`).test(plain))) return '자료에 없는 수'
  return null
}
