import { useState } from 'react'
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }

export function Csv({ name, make, n }: { name: string; make: () => string; n: number }) {
  const [said, say] = useState('')
  // 휴대폰 앱에서는 앱이 대신 내려받기 폴더에 저장한다
  const phone = (window as { EncoreApp?: { save(name: string, text: string): boolean } }).EncoreApp, file = `앙코르마켓_${name}_${today()}.csv`
  const save = () => { if (phone) return say(phone.save(file, make()) ? '내려받기 폴더에 저장했습니다' : '저장하지 못했습니다'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([make()], { type: 'text/csv;charset=utf-8' })); a.download = file; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000) }
  const copy = async () => { try { await navigator.clipboard.writeText(make().slice(1)); say('복사했습니다') } catch { say('복사하지 못했습니다') } }
  return <div className="row"><button type="button" className="btn line" disabled={!n} onClick={save}>{name} CSV 내려받기</button><button type="button" className="btn line" disabled={!n} aria-label={`${name} CSV 복사`} onClick={copy}>복사</button><span role="status">{said || `${n}줄`}</span></div>
}
