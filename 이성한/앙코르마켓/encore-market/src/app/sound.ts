import type { ThemeId } from '../types'

/** 앱에서 나는 소리는 모두 여기서 계산해 만든다. 녹음한 곡이나 남의 음원을 쓰지 않는다 */
const RATE = 44100
let ctx: AudioContext | null = null, out: GainNode | null = null, ana: AnalyserNode | null = null, src: AudioBufferSourceNode | null = null, now: ThemeId | null = null, muted = false, want = 0
const cache = new Map<ThemeId, Promise<AudioBuffer>>()
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12)

function noise(c: BaseAudioContext, sec: number) {
  const b = c.createBuffer(1, Math.ceil(RATE * sec), RATE), d = b.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return b
}
/** 정해진 시각에 한 음. 바로 커졌다가 len초 동안 사라진다 */
function tone(c: BaseAudioContext, to: AudioNode, type: OscillatorType, note: number, at: number, len: number, vol: number) {
  const o = c.createOscillator(), g = c.createGain()
  o.type = type; o.frequency.value = hz(note)
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + .008); g.gain.exponentialRampToValueAtTime(.001, at + len)
  o.connect(g).connect(to); o.start(at); o.stop(at + len + .02)
}
function kick(c: BaseAudioContext, to: AudioNode, at: number, vol: number) {
  const o = c.createOscillator(), g = c.createGain()
  o.frequency.setValueAtTime(130, at); o.frequency.exponentialRampToValueAtTime(45, at + .12)
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + .22); o.connect(g).connect(to); o.start(at); o.stop(at + .25)
}
function hit(c: BaseAudioContext, to: AudioNode, n: AudioBuffer, at: number, len: number, vol: number, hp: number) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
  s.buffer = n; f.type = 'highpass'; f.frequency.value = hp
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.001, at + len); s.connect(f).connect(g).connect(to); s.start(at, 0, len)
}
const BPM: Record<ThemeId, number> = { rock: 126, indie: 92, city: 106 }
/** 네 마디를 미리 만들어 두고 이어 튼다 */
async function render(t: ThemeId): Promise<AudioBuffer> {
  const beat = 60 / BPM[t], c = new OfflineAudioContext(1, Math.round(RATE * beat * 16), RATE), n = noise(c, .4), all = c.createGain()
  all.connect(c.destination)
  // 판이 돌 때 나는 잔잔한 지직거림
  for (let i = 0; i < 26; i++) hit(c, all, n, Math.random() * beat * 15.8, .012, .05 + Math.random() * .06, 2500)
  if (t === 'rock') {
    const drive = c.createWaveShaper(), low = c.createBiquadFilter(), g = c.createGain(), curve = new Float32Array(1024)
    for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 512 - 1) * 5)
    drive.curve = curve; low.frequency.value = 2300; g.gain.value = .2; drive.connect(low).connect(g).connect(all)
    ;[40, 45, 43, 38].forEach((r, bar) => [0, .5, 1.5, 2, 2.5, 3.5].forEach((b, k) => { const len = beat * (k % 3 === 1 ? .9 : .42); for (const x of [0, 7, 12]) tone(c, drive, 'sawtooth', r + x, (bar * 4 + b) * beat, len, .3) }))
    for (let b = 0; b < 16; b++) { if (b % 2) hit(c, all, n, b * beat, .16, .32, 900); else kick(c, all, b * beat, .6); hit(c, all, n, b * beat, .04, .1, 7000); hit(c, all, n, (b + .5) * beat, .04, .08, 7000) }
  }
  if (t === 'indie') {
    ;[[48, 55, 60, 64], [45, 52, 60, 64], [41, 48, 57, 60], [43, 50, 59, 62]].forEach((ch, bar) => {
      for (let i = 0; i < 8; i++) tone(c, all, 'triangle', ch[[0, 2, 1, 3, 2, 1, 3, 2][i]!]! + 12, (bar * 4 + i / 2) * beat, beat * 1.5, .15)
      tone(c, all, 'sine', ch[0]!, bar * 4 * beat, beat * 3.6, .3)
    })
    for (let b = 0; b < 16; b++) { if (b % 4 === 0) kick(c, all, b * beat, .35); hit(c, all, n, (b + .5) * beat, .06, .06, 5000) }
  }
  if (t === 'city') {
    ;[[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [55, 59, 62, 65]].forEach((ch, bar) => {
      for (const b of [0, 1.5, 3]) for (const x of ch) { tone(c, all, 'sine', x + 12, (bar * 4 + b) * beat, beat * 1.1, .09); tone(c, all, 'triangle', x, (bar * 4 + b) * beat, beat * .8, .05) }
      ;[0, .75, 1.5, 2.5, 3.25].forEach((b, k) => tone(c, all, 'triangle', ch[0]! - 12 + (k === 2 ? 12 : 0), (bar * 4 + b) * beat, beat * .5, .32))
    })
    for (let b = 0; b < 16; b++) { kick(c, all, b * beat, .38); if (b % 2) hit(c, all, n, b * beat, .1, .16, 1800); hit(c, all, n, (b + .5) * beat, .05, .08, 7500) }
  }
  return c.startRendering()
}
/** 사용자가 버튼을 누른 순간에만 부른다. 소리를 낼 수 없는 기기에서는 조용히 넘어간다 */
function open(): AudioContext | null {
  try {
    if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = muted ? 0 : .5; out.connect(ctx.destination); ana = ctx.createAnalyser(); ana.fftSize = 256; ana.smoothingTimeConstant = .75; ana.connect(out) }
    void ctx.resume(); return ctx
  } catch { return null }
}
export function mute(on: boolean) { muted = on; if (out && ctx) out.gain.setTargetAtTime(on ? 0 : .5, ctx.currentTime, .03) }
export function stop() { want++; now = null; try { src?.stop() } catch { /* 이미 멈춤 */ } src = null }
export async function play(t: ThemeId) {
  const c = open(); if (!c || !out || now === t) return
  stop(); now = t; const my = want
  fx('needle')
  try {
    if (!cache.has(t)) cache.set(t, render(t))
    const b = await cache.get(t)!
    if (my !== want) return
    src = c.createBufferSource(); src.buffer = b; src.loop = true; src.connect(ana!); src.start(c.currentTime + .25)
  } catch { now = null }
}
/** 지금 나는 소리의 높낮이별 크기(0~1). 파형 막대가 소리에 맞춰 움직이는 데 쓴다 */
const bins = new Uint8Array(128)
export function level(i: number) { return bins[i]! / 255 }
export function listen() { if (!ana || !now) return false; ana.getByteFrequencyData(bins); return true }
/** needle: 바늘 내려놓는 소리, scratch: 판을 긁는 소리 */
export function fx(kind: 'needle' | 'scratch') {
  const c = open(); if (!c || !out) return
  const at = c.currentTime + .01
  if (kind === 'needle') { kick(c, out, at, .3); hit(c, out, noise(c, .3), at + .03, .2, .1, 1500); return }
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain()
  s.buffer = noise(c, .3); f.type = 'bandpass'; f.Q.value = 5; f.frequency.setValueAtTime(700, at); f.frequency.linearRampToValueAtTime(3200, at + .1); f.frequency.linearRampToValueAtTime(500, at + .24)
  g.gain.setValueAtTime(.5, at); g.gain.exponentialRampToValueAtTime(.001, at + .27); s.connect(f).connect(g).connect(out); s.start(at)
}
/** 앱이 뒤로 가면 소리도 멈춘다 */
document.addEventListener('visibilitychange', () => { if (document.hidden) void ctx?.suspend(); else if (now) void ctx?.resume() })
