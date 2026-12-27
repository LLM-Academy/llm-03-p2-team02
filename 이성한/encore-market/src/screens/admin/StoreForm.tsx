import { useState } from 'react'
import { safeUrl } from '../../logic/recommend'
import type { Store } from '../../types'
import type { Encore } from '../../useEncore'

export function StoreForm({ e }: { e: Encore }) {
  const [v, set] = useState<Store>(e.realStore), [msg, say] = useState<{ bad: boolean; t: string } | null>(null)
  const f = (k: keyof Store, label: string, hint: string, type = 'text') => <label>{label}<input id={'s-' + k} type={type} value={v[k]} placeholder={hint} onChange={x => { set({ ...v, [k]: x.target.value }); say(null) }} /></label>
  return <form className="edit" noValidate onSubmit={x => { x.preventDefault()
    const n = Object.fromEntries(Object.entries(v).map(([k, t]) => [k, t.trim()])) as unknown as Store
    if (!n.name) return say({ bad: true, t: '매장명을 적어 주세요.' })
    if (n.buyUrl && !safeUrl(n.buyUrl)) return say({ bad: true, t: '구매 채널은 http로 시작하는 주소로 적어 주세요.' })
    e.put('store', n); set(n); say({ bad: false, t: '저장했습니다. 실제 상품 화면에 바로 반영됩니다.' }) }}>
    <h2>참여 매장 정보</h2><p className="hint">첫 시험은 매장 한 곳으로 합니다. 시연 화면의 가상 매장은 바뀌지 않습니다. 모르는 칸은 비워 두세요.</p>
    {f('name', '매장명', '')}{f('address', '주소', '부산')}<label>소개<textarea id="s-intro" rows={3} value={v.intro} onChange={x => set({ ...v, intro: x.target.value })} /></label>
    {f('buyUrl', '구매 채널 주소', 'https://', 'url')}{f('contact', '문의 채널', '전화번호, 인스타그램 계정 등')}
    <p className="hint">상품에 구매 주소가 없으면 이 구매 채널로 연결합니다. 문의 채널은 구매 화면에 글로 보이니 공개해도 되는 것만 적어 주세요.</p>
    {msg && <p className={msg.bad ? 'alert' : 'ok'} role={msg.bad ? 'alert' : 'status'}>{msg.t}</p>}<button className="btn wide">매장 정보 저장</button></form>
}
