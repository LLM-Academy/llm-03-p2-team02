import { useState } from 'react'
import type { Data, Photo } from '../types.ts'
import { HAND, PERMIT } from '../logic/words.ts'
import { Cards } from '../bits.tsx'

/** 사진을 긴 쪽 1000px로 줄여 담는다 */
async function shrink(f: File): Promise<string> {
  const i = await createImageBitmap(f), k = Math.min(1, 1000 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * k); c.height = Math.round(i.height * k)
  c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/webp', .82)
}
/** 허락받은 사진을 색상 옵션 하나에 잇는다. 여기에 적어도 대조가 끝난 것으로 치지 않는다 */
export function AddPhoto({ data, by, off, add }: { data: Data; by: string; off: boolean; add: (p: Photo) => Promise<boolean> }) {
  const [id, setId] = useState(''), [how, setHow] = useState<'file' | 'url'>('file'), [file, setFile] = useState(''), [url, setUrl] = useState(''), [x, setX] = useState({ page: '', author: '', license: '', licenseUrl: '', basis: '' }), [may, setMay] = useState<Photo['permission']>('unknown'), [same, setSame] = useState<string[]>([]), [err, setErr] = useState('')
  const o = data.options.find(i => i.id === id), m = data.models.find(i => i.id === o?.modelId), yes = may === 'allowed', src = how === 'file' ? file : url.trim(), web = (u: string) => /^https:\/\/\S+$/.test(u.trim())
  const why = !by ? '위에 이름을 적어 주세요.' : !o ? '색상 옵션을 골라 주세요.' : !web(x.page) ? '출처 페이지는 https 주소로 적어 주세요.' : !x.author.trim() ? '권리자를 적어 주세요.' : yes && (!x.license.trim() || !x.basis.trim()) ? '허락의 조건과 근거를 적어 주세요.' : yes && !src ? '사진 파일이나 이미지 주소를 넣어 주세요.' : yes && how === 'url' && !web(url) ? '이미지 주소는 https로 시작해야 합니다.' : ''
  const field = (k: keyof typeof x, label: string, hint?: string) => <label className="field full">{label}{hint && <small>{hint}</small>}<input type="text" maxLength={300} value={x[k]} onChange={e => setX({ ...x, [k]: e.target.value })} /></label>
  const go = async () => {
    const at = new Date().toISOString(), proof = (quote: string | null) => ({ src: x.page.trim(), quote, at, by }), v = (k: string) => (same.includes(k) ? 'yes' as const : null), said = (k: string) => proof(same.includes(k) ? `${by}: 사진과 원문을 보고 같다고 적음` : null)
    const ok = await add({ id: `${id}-${Date.now().toString(36)}`, optionId: id, hand: m!.hand, file: yes && how === 'file' ? file : null, image: yes && how === 'url' ? url.trim() : null, page: x.page.trim(), author: x.author.trim(), permission: may, license: x.license.trim() || null, licenseUrl: web(x.licenseUrl) ? x.licenseUrl.trim() : null, match: { model: v('model'), color: v('color'), hand: v('hand') }, note: '', check: { at, by, via: 'online', src: x.page.trim() }, proof: { permission: proof(x.basis.trim() || null), model: said('model'), color: said('color'), hand: said('hand') }, review: null })
    if (ok) { setId(''); setFile(''); setUrl(''); setX({ page: '', author: '', license: '', licenseUrl: '', basis: '' }); setMay('unknown'); setSame([]) }
  }
  return <details className="addphoto"><summary>사진 더하기</summary><div className="stack">
    <p className="hint">제조사나 매장이 허락한 사진, 이용 조건이 분명한 사진만 넣습니다. 정확히 그 모델, 그 색, 그 방향이어야 합니다. 허락 전이면 출처만 적어 둘 수 있습니다.</p>
    <label className="field full">색상 옵션<select value={id} onChange={e => setId(e.target.value)}><option value="">고르기</option>{data.models.map(k => <optgroup key={k.id} label={`${k.brand} ${k.name} (${HAND[k.hand]})`}>{data.options.filter(i => i.modelId === k.id).map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</optgroup>)}</select></label>
    {field('page', '출처 페이지', '사진이나 상품이 있는 페이지. 직접 찍었으면 그 상품의 판매 페이지')}{field('author', '권리자', '찍은 사람이나 회사')}
    <fieldset className="full"><legend>사용 허락</legend><Cards<Photo['permission']> name="may" one all={Object.entries(PERMIT) as [Photo['permission'], string][]} on={[may]} pick={([v]) => setMay(v!)} /></fieldset>
    {yes && <>{field('license', '허락의 조건', '예: 매장 서면 허락, 이 서비스 화면에만 사용')}{field('licenseUrl', '이용 조건 주소 (있으면)')}{field('basis', '허락의 근거', '받은 답의 글과 날짜. 개인 연락처는 적지 마세요')}
      <fieldset className="full"><legend>사진</legend><Cards<'file' | 'url'> name="how" one all={[['file', '파일 고르기'], ['url', '이미지 주소']]} on={[how]} pick={([v]) => setHow(v!)} /></fieldset>
      {how === 'file' ? <label className="btn line file">사진 파일 고르기<input type="file" accept="image/webp,image/jpeg,image/png" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void shrink(f).then(d => { setFile(d); setErr('') }, () => setErr('읽을 수 없는 그림 파일입니다.')) }} /></label> : <label className="field full">이미지 주소<small>주소가 바뀌거나 막히면 「사진 준비 중」으로 보입니다. 파일로 넣는 쪽이 안전합니다</small><input type="text" maxLength={500} value={url} onChange={e => setUrl(e.target.value)} /></label>}
      {src && <img className="peek" src={src} alt="넣으려는 사진 미리보기" onError={() => setErr('이 주소의 그림을 불러오지 못했습니다.')} onLoad={() => setErr('')} />}</>}
    <fieldset className="full"><legend>눈으로 보고 같은 것</legend><Cards<string> name="same" all={[['model', '모델이 같음'], ['color', '색상이 같음'], ['hand', `방향이 같음${m ? ` (${HAND[m.hand]})` : ''}`]]} on={same} pick={setSame} /></fieldset>
    <p className={err ? 'bad' : 'hint'}>{err || why || '저장한 뒤 아래 사진 목록에서 원문과 한 번 더 맞춰야 정식으로 보입니다.'}</p>
    <button type="button" className="btn small" disabled={off || !!why || !!err} onClick={() => void go()}>사진 기록 저장</button></div></details>
}
