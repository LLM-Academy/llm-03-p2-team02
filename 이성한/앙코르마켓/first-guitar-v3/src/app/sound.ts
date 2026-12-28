/** 줄 소리는 모두 여기서 계산해 만든다. 녹음한 소리나 남의 음원이 아니고, 후보 기타의 소리도 아니다 */
const OPEN = [82.41, 110, 146.83, 196, 246.94, 329.63], cache = new Map<string, AudioBuffer>()
let ctx: AudioContext | null = null, off = false
try { off = localStorage.getItem('guitar.app.mute') === '1' } catch { /* 저장이 막힘 */ }
export const muted = () => off
export function mute(v: boolean) { off = v; try { localStorage.setItem('guitar.app.mute', v ? '1' : '0') } catch { /* 저장이 막힘 */ } }
type Bridge = { tick(): void; share(text: string): boolean; copy(text: string): boolean }
export const phone = (window as { GuitarApp?: Bridge }).GuitarApp
export const tick = () => phone?.tick()

/** 줄을 튕긴 떨림을 흉내 낸다(카플러스-스트롱). drive면 찌그러뜨린다 */
function make(c: AudioContext, i: number, drive: boolean, flat: boolean) {
  const f = OPEN[i]! * (flat ? .965 : 1), n = Math.round(c.sampleRate / f), len = Math.round(c.sampleRate * (drive ? 2.4 : 2)), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0)
  let p = 0; for (let k = 0; k < n; k++) { p = p * .45 + (Math.random() * 2 - 1) * .55; d[k] = p }
  for (let k = n; k < len; k++) d[k] = ((d[k - n]! + d[k - n + 1]!) / 2) * .9965
  let low = 0; for (let k = 0; k < len; k++) { const fade = Math.min(1, (len - k) / 6000); if (drive) { low += (Math.tanh(d[k]! * 9) - low) * .22; d[k] = low * .42 * fade } else d[k] = d[k]! * 1.1 * fade }
  return b
}
/** i는 0이 6번 줄(가장 굵은 줄), 5가 1번 줄 */
export function pluck(i: number, { drive = false, flat = false, wait = 0 } = {}) {
  tick(); if (off) return
  try {
    ctx ??= new AudioContext(); if (ctx.state === 'suspended') void ctx.resume()
    const key = `${i}${drive}${flat}`; let b = cache.get(key); if (!b) cache.set(key, b = make(ctx, i, drive, flat))
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = .5; s.connect(g).connect(ctx.destination); s.start(ctx.currentTime + wait)
  } catch { /* 소리를 못 내도 화면은 그대로 쓴다 */ }
}
export const strum = (o: { drive?: boolean } = {}) => { for (let i = 0; i < 6; i++) pluck(i, { ...o, wait: i * .045 }) }
export const quiet = () => { if (ctx?.state === 'running') void ctx.suspend() }
