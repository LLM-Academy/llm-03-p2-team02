import * as THREE from 'three'

/**
 * 기본 도형만으로 만든 사직야구장 모형. 단위는 미터, 홈플레이트가 원점이고 외야가 -z 방향이다.
 * 실측 도면이 아니라 공개 사진을 보고 만든 모형이며, 홈플레이트·베이스·사람은 잘 보이게 크게 만들었다.
 */
type V2 = THREE.Vector2
const v = (x: number, z: number) => new THREE.Vector2(x, z)
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()   // 늘 같은 모양이 나오게 고정한 난수
const mat = (color: string, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: .9, ...o })
export const BASE = 27.4, D = BASE / Math.SQRT2

const COLORS = { grass: '#5fa544', dirt: '#b8703f', track: '#b5482f', line: '#fffdf4', concrete: '#e9e2d0', navy: '#1c3157', wall: '#1f4d3f' }

function fenceLoop() {
  const p: V2[] = []
  for (let a = -45; a <= 45; a += 9) { const t = a * Math.PI / 180, r = 96 + 24.5 * Math.cos(2 * t); p.push(v(Math.sin(t) * r, -Math.cos(t) * r)) }
  const foul = [[62, -50], [48, -31], [35, -13], [24, 5], [13, 17]] as const
  foul.forEach(([x, z]) => p.push(v(x, z))); p.push(v(0, 21)); [...foul].reverse().forEach(([x, z]) => p.push(v(-x, z)))
  const c = new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q.x, 0, q.y)), true, 'centripetal')
  const N = 320, s = c.getSpacedPoints(N).slice(0, N).map(q => v(q.x, q.z))
  const pts = s.map((q, i) => { const a = s[(i + N - 1) % N]!, b = s[(i + 1) % N]!, n = v(b.y - a.y, a.x - b.x).normalize(); if (n.dot(v(q.x, q.y + 50)) < 0) n.negate(); return { p: q, n, fair: Math.abs(Math.atan2(q.x, -q.y)) <= Math.PI / 4 } })
  const start = pts.findIndex((q, i) => !q.fair && pts[(i + N - 1) % N]!.fair)
  const turn = [...pts.slice(start), ...pts.slice(0, start)], cut = turn.findIndex(q => q.fair)
  return { all: [...turn, turn[0]!], foul: turn.slice(0, cut + 1), fair: [...turn.slice(cut), turn[0]!] }
}
type Edge = ReturnType<typeof fenceLoop>['all']

/** 가장자리를 따라 단면을 밀어 낸 면. profile은 [바깥으로 나간 거리, 높이] */
function loft(e: Edge, profile: [number, number][], m: THREE.Material, shadow = true) {
  const pos: number[] = [], idx: number[] = [], K = profile.length
  for (const { p, n } of e) for (const [d, h] of profile) pos.push(p.x + n.x * d, h, p.y + n.y * d)
  for (let i = 0; i < e.length - 1; i++) for (let k = 0; k < K - 1; k++) { const a = i * K + k, b = a + K; idx.push(a, a + 1, b, b, a + 1, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  const flat = g.toNonIndexed(); flat.computeVertexNormals()
  m.side = THREE.DoubleSide
  const o = new THREE.Mesh(flat, m); o.receiveShadow = true; o.castShadow = shadow; return o
}
const steps = (rows: number, d0: number, h0: number, dr: number, hr: number) => Array.from({ length: rows }, (_, k) => [[d0 + k * dr, h0 + k * hr], [d0 + (k + 1) * dr, h0 + k * hr]] as [number, number][]).flat()

function flat(points: V2[], m: THREE.Material, y: number, holes: V2[][] = []) {
  const s = new THREE.Shape(points.map(p => v(p.x, -p.y))); s.holes.push(...holes.map(h => new THREE.Path(h.map(p => v(p.x, -p.y)))))
  const g = new THREE.ShapeGeometry(s, 24); g.rotateX(-Math.PI / 2)
  const o = new THREE.Mesh(g, m); o.position.y = y; o.receiveShadow = true; return o
}
const arc = (cx: number, cz: number, r: number, a0 = 0, a1 = 360, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const t = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return v(cx + Math.sin(t) * r, cz - Math.cos(t) * r) })
const line = (x0: number, z0: number, x1: number, z1: number, w: number, m: THREE.Material, y = .1) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, Math.hypot(x1 - x0, z1 - z0)).rotateX(-Math.PI / 2), m); o.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); o.rotation.y = Math.atan2(x1 - x0, z1 - z0); o.receiveShadow = true; return o }

function grassTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!
  // 홈에서 퍼지는 잔디 깎은 결 대신 외야와 나란한 줄무늬
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#dbe8cf'; g.fillRect(0, i * 64, 1024, 64) }
  for (let i = 0; i < 26000; i++) { g.fillStyle = rnd() > .5 ? 'rgba(255,255,220,.13)' : 'rgba(30,70,20,.10)'; g.fillRect(rnd() * 1024, rnd() * 1024, 2, 2 + rnd() * 3) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 130, 1 / 130); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
function dirtTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 9000; i++) { g.fillStyle = rnd() > .5 ? 'rgba(255,240,220,.3)' : 'rgba(90,45,20,.12)'; g.fillRect(rnd() * 512, rnd() * 512, 2, 2) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 18, 1 / 18); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
function windowTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 128)
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 3 ? '#9db4c8' : '#8aa3ba'; g.fillRect(3 + x * 16, 4 + y * 16, 10, 8) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t
}

/** 같은 도형 여러 개를 한 번에 그린다 */
function many(g: THREE.BufferGeometry, m: THREE.Material, list: { p: [number, number, number]; r?: number; s?: [number, number, number]; c?: string }[], shadow = true) {
  const o = new THREE.InstancedMesh(g, m, list.length), t = new THREE.Object3D(), c = new THREE.Color()
  list.forEach((q, i) => { t.position.set(...q.p); t.rotation.set(0, q.r ?? 0, 0); t.scale.set(...(q.s ?? [1, 1, 1])); t.updateMatrix(); o.setMatrixAt(i, t.matrix); if (q.c) o.setColorAt(i, c.set(q.c)) })
  o.castShadow = shadow; o.receiveShadow = true; return o
}

export function buildStadium(boardCanvas: HTMLCanvasElement) {
  const root = new THREE.Group(), add = (...o: THREE.Object3D[]) => root.add(...o)
  const E = fenceLoop()
  const dirtT = dirtTexture(), grass = mat(COLORS.grass, { map: grassTexture() }), dirt = mat(COLORS.dirt, { map: dirtT }), track = mat(COLORS.track, { map: dirtT }), white = mat(COLORS.line, { roughness: .6 })

  // 바닥: 워닝트랙 → 외야 잔디 → 내야 흙 → 내야 잔디
  const edge = (d: number) => E.all.slice(0, -1).map(q => v(q.p.x + q.n.x * d, q.p.y + q.n.y * d))
  add(flat(edge(.5), track, 0), flat(edge(-5), grass, .03))
  const moundZ = -18.44, skin = arc(0, moundZ, 29.5, -78, 78)
  add(flat([v(-3, 5), ...skin.filter(p => Math.abs(p.x) <= -p.y + 5), v(3, 5)], dirt, .05))
  const inner = (k: number) => [v(0, -5 - k), v(D - 3.2 - k, -D + .0), v(0, -2 * D + 4.6 + k), v(-(D - 3.2 - k), -D)]
  add(flat(inner(0), grass, .07), flat(arc(0, 0, 8.2), dirt, .08), flat(arc(0, moundZ, 4.2), dirt, .09))
  for (const s of [-1, 1]) add(flat(arc(s * 11.5, 7.5, 2.1), dirt, .08), line(s * 1.7, -1.7, s * 67.2, -67.2, .55, white, .11))
  const mound = new THREE.Mesh(new THREE.SphereGeometry(7.5, 40, 12, 0, 7, 0, .5), dirt); mound.position.set(0, -6.55, moundZ); mound.receiveShadow = true; add(mound)
  const rubber = new THREE.Mesh(new THREE.BoxGeometry(1.7, .16, .5), white); rubber.position.set(0, 1, moundZ); add(rubber)
  // 타석과 포수석 선
  for (const s of [-1, 1]) { const x0 = s * 2.5, x1 = s * 5.2; add(line(x0, -3, x0, 3, .22, white), line(x1, -3, x1, 3, .22, white), line(x0, -3, x1, -3, .22, white), line(x0, 3, x1, 3, .22, white)) }
  for (const [x, z] of [[D, -D], [0, -2 * D], [-D, -D]] as const) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, .4, 1.7), white); b.position.set(x, .25, z); b.rotation.y = Math.PI / 4; b.castShadow = true; add(b) }

  // 홈플레이트: 누르는 곳
  const home = new THREE.Group(), pent = new THREE.Shape([v(-1.55, 1.3), v(1.55, 1.3), v(1.55, -.35), v(0, -1.85), v(-1.55, -.35)])
  const plateMat = mat('#ffffff', { roughness: .45, emissive: '#fff1de', emissiveIntensity: .3 })
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(pent, { depth: .3, bevelEnabled: true, bevelSize: .1, bevelThickness: .08, bevelSegments: 3 }).rotateX(-Math.PI / 2), plateMat); plate.castShadow = plate.receiveShadow = true
  const ringMat = () => new THREE.MeshBasicMaterial({ color: '#fff4d2', transparent: true, opacity: 0, depthWrite: false })
  const rings = [0, 1].map(() => { const r = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 64).rotateX(-Math.PI / 2), ringMat()); r.position.y = .16; home.add(r); return r })
  home.add(plate); home.position.y = .1; add(home)

  // 담장과 관중석
  const wall = mat(COLORS.wall), conc = mat(COLORS.concrete), navy = mat(COLORS.navy, { roughness: .7 })
  add(loft(E.foul, [[0, 0], [0, 1.5], [.4, 1.5]], navy), loft(E.fair, [[0, 0], [0, 4.2], [.5, 4.2]], wall))
  add(loft(E.fair, [[-.06, 4.05], [-.06, 4.45], [.56, 4.45]], mat('#f3b13f'), false))
  const tiers = [{ e: E.foul, rows: 15, d0: .4, h0: 1.4, dr: 1, hr: .46 }, { e: E.foul, rows: 17, d0: 18.6, h0: 11.6, dr: 1, hr: .66 }, { e: E.fair, rows: 11, d0: 4, h0: 4.4, dr: 1.05, hr: .56 }]
  const seats: Parameters<typeof many>[2] = [], fans: typeof seats = []
  const shirts = ['#fffaf0', '#fffaf0', '#f6efe0', '#1c3157', '#e8622a', '#8fc3e6', '#f3c44f', '#d9dfe6']
  tiers.forEach((t, ti) => {
    add(loft(t.e, steps(t.rows, t.d0, t.h0, t.dr, t.hr), conc))
    for (let k = 0; k < t.rows; k++) {
      const d = t.d0 + (k + .62) * t.dr, h = t.h0 + k * t.hr; let left = .7
      for (let i = 0; i < t.e.length - 1; i++) {
        const a = t.e[i]!, b = t.e[i + 1]!, ax = a.p.x + a.n.x * d, az = a.p.y + a.n.y * d, bx = b.p.x + b.n.x * d, bz = b.p.y + b.n.y * d, L = Math.hypot(bx - ax, bz - az)
        while (left < L) {
          const f = left / L, x = ax + (bx - ax) * f, z = az + (bz - az) * f, q = (i + f) / 9.5, sec = Math.floor(q); left += 1.12
          if (q - sec < .1 || (ti === 2 && Math.abs(x) < 27)) continue
          const r = Math.atan2(a.n.x, a.n.y), c = ti === 2 ? (sec % 2 ? '#2f7f86' : '#276d74') : ti === 1 ? (sec % 4 === 1 ? '#d9652f' : '#29497e') : (sec % 2 ? '#2c5590' : '#3566a6')
          seats.push({ p: [x, h + .3, z], r, c })
          if (rnd() < (ti === 0 ? .4 : .24)) fans.push({ p: [x - a.n.x * .12, h + .95, z - a.n.y * .12], r, s: [1, .85 + rnd() * .35, 1], c: shirts[Math.floor(rnd() * shirts.length)] })
        }
        left -= L
      }
    }
  })
  add(many(new THREE.BoxGeometry(.86, .62, .5), mat('#fff', { roughness: .6 }), seats, false))
  add(many(new THREE.CapsuleGeometry(.27, .42, 2, 6), mat('#fff'), fans, false), many(new THREE.SphereGeometry(.23, 6, 5), mat('#e9b98f'), fans.map(f => ({ p: [f.p[0], f.p[1] + .66, f.p[2]] })), false))
  // 층 사이 띠, 뒷벽, 지붕 테두리
  add(loft(E.foul, [[15.4, 7.8], [18.2, 7.8], [18.2, 10.2]], conc), loft(E.foul, [[18.15, 9.4], [18.15, 12.3], [18.6, 12.3]], navy))
  add(loft(E.foul, [[35.6, 22.1], [35.6, 25], [36.6, 25], [39, 0]], conc), loft(E.foul, [[35.55, 24.2], [35.55, 25.3], [36.8, 25.3], [36.8, 24]], navy))
  add(loft(E.fair, [[15.6, 10], [15.6, 11.8], [16.3, 11.8], [17, 0]], conc))
  // 사직구장 바깥의 비스듬한 기둥
  add(many(new THREE.BoxGeometry(1, 25, 3), conc, E.foul.filter((_, i) => i % 5 === 0).map(q => ({ p: [q.p.x + q.n.x * 38.6, 12, q.p.y + q.n.y * 38.6], r: Math.atan2(q.n.x, q.n.y) }))))
  // 포수 뒤 그물 기둥과 더그아웃
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(17, 2.3, 3), navy); o.position.set(s * 29.6, 1.15, -4.2); o.rotation.y = s * 1.03; o.castShadow = true; add(o) }
  // 파울 폴
  for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 19), mat('#f6c12d')); o.position.set(s * 68, 9.5, -68); o.castShadow = true; add(o) }

  // 전광판
  const bt = new THREE.CanvasTexture(boardCanvas); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8
  const board = new THREE.Group(), frame = new THREE.Mesh(new THREE.BoxGeometry(51, 25, 4), navy); frame.position.y = 21; frame.castShadow = true
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(48, 21), new THREE.MeshBasicMaterial({ map: bt, toneMapped: false })); screen.position.set(0, 21, 2.05)
  const sign = new THREE.Mesh(new THREE.BoxGeometry(24, 3, 1.4), mat('#fffaf0')); sign.position.set(0, 36, 0)
  const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 128; const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace
  const paintSign = () => { const g = sc.getContext('2d')!; g.fillStyle = '#fffaf0'; g.fillRect(0, 0, 1024, 128); g.fillStyle = COLORS.navy; g.font = '400 100px "Black Han Sans","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('부산 사직야구장', 512, 68); st.needsUpdate = true }
  paintSign()
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(24, 3), new THREE.MeshBasicMaterial({ map: st, toneMapped: false })); signFace.position.set(0, 36, .75)
  board.add(frame, screen, sign, signFace); for (const x of [-18, -8, 8, 18]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.6, x * x > 100 ? 12 : 36, 1.6), conc); l.position.set(x, x * x > 100 ? 5 : 18, -2.4); board.add(l) }
  board.position.set(0, 0, -133); add(board)

  // 조명탑: 둥근 등판
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fffdf2', emissive: '#fff6d8', emissiveIntensity: .5 }), steel = mat('#d9dde0', { roughness: .5, metalness: .2 })
  for (const [x, z, h] of [[-54, -126, 47], [54, -126, 47], [-112, -62, 50], [112, -62, 50], [-76, 20, 50], [76, 20, 50]] as const) {
    const t = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1.5, h, 10), steel); pole.position.y = h / 2; pole.castShadow = z < 0
    const head = new THREE.Group(), disc = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, .8, 40).rotateX(Math.PI / 2).scale(1.18, .82, 1), steel); disc.castShadow = z < 0
    const lamps: Parameters<typeof many>[2] = []; for (let r = -3; r <= 3; r++) for (let c = -4; c <= 4; c++) if ((c / 5) ** 2 + (r / 3.8) ** 2 < 1) lamps.push({ p: [c * 1.35, r * 1.3, .55] })
    head.add(disc, many(new THREE.SphereGeometry(.52, 10, 8), lampMat, lamps, false)); head.position.y = h; head.lookAt(new THREE.Vector3(-x, h - 26, -40 - z)); t.add(pole, head); t.position.set(x, 0, z); add(t)
  }

  // 선수 모형 (특정 구단 표시 없음)
  const men = [[0, moundZ, 1], [D + 1, -D - 5, 0], [9, -2 * D - 1, 0], [-10, -2 * D - 1, 0], [-D - 1, -D - 5, 0], [-44, -72, 0], [0, -94, 0], [44, -72, 0]].map(([x, z, y]) => ({ x: x!, z: z!, y: y! })), S = 1.5
  const part = (g: THREE.BufferGeometry, c: string, y: number, dx = 0) => add(many(g, mat(c), men.map(m => ({ p: [m.x + dx, m.y + y * S, m.z] }))))
  part(new THREE.CapsuleGeometry(.36 * S, .6 * S, 4, 10), '#fffaf0', 1.25); part(new THREE.CylinderGeometry(.15 * S, .13 * S, .8 * S, 8), '#fffaf0', .4, -.26); part(new THREE.CylinderGeometry(.15 * S, .13 * S, .8 * S, 8), '#fffaf0', .4, .26)
  part(new THREE.SphereGeometry(.25 * S, 14, 10), '#e9b98f', 2.12); part(new THREE.SphereGeometry(.27 * S, 14, 8, 0, 7, 0, 1.5), COLORS.navy, 2.16); part(new THREE.SphereGeometry(.2 * S, 10, 8), '#9a5a2c', 1.35, .72)

  // 도시: 받침, 길, 나무, 아파트, 산
  const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 64).rotateX(-Math.PI / 2), mat('#a9c48b')); ground.position.y = -.35; ground.receiveShadow = true; add(ground)
  add(flat(edge(54), mat('#ddd5c3'), -.2)); add(line(-420, -212, 420, -212, 20, mat('#8d959c'), -.12)); for (let x = -400; x < 400; x += 16) add(line(x, -212, x + 7, -212, .6, white, -.05))
  const trees: Parameters<typeof many>[2] = [], tone = ['#4c8b3b', '#5d9c45', '#3f7a38', '#79ab4b']
  for (let i = 0; i < 900 && trees.length < 260; i++) { const x = (rnd() - .5) * 460, z = -185 - rnd() * 80 + (rnd() < .4 ? 160 * rnd() : 0), far = Math.hypot(x, z + 45); if (far < 145 || Math.abs(z + 212) < 14) continue; const s = 3.2 + rnd() * 2.8; trees.push({ p: [x, s * 1.25, z], s: [s, s * 1.12, s], r: rnd() * 6, c: tone[Math.floor(rnd() * 4)] }) }
  add(many(new THREE.IcosahedronGeometry(1, 1), mat('#fff', { flatShading: true }), trees), many(new THREE.CylinderGeometry(.5, .6, 4, 6), mat('#7a5a3e'), trees.map(t => ({ p: [t.p[0], 1.6, t.p[2]] })), false))
  const wt = windowTexture(), apt = ['#f3ead9', '#e6e4de', '#f0dcc6', '#dfe6ea']
  for (let i = 0; i < 34; i++) {
    const x = -330 + i * 20 + (rnd() - .5) * 8, z = -262 - rnd() * 70; if (Math.abs(x) < 30 && i % 2) continue
    const w = 13 + rnd() * 6, h = 20 + rnd() * 30 + Math.min(8, Math.abs(x) * .04), m = mat(apt[i % 4]!, { map: wt.clone() }); m.map!.repeat.set(w / 13, h / 26); m.map!.needsUpdate = true
    const top = mat('#c9cfd2'), o = new THREE.Mesh(new THREE.BoxGeometry(w, h, 12), [m, m, top, top, m, m]); o.position.set(x, h / 2, z); o.rotation.y = (rnd() - .5) * .5; o.castShadow = o.receiveShadow = true; add(o)
  }
  const hill = [mat('#7fa877'), mat('#94b796'), mat('#a8c5b0')]
  ;[[-300, -470, 210, 50, 0], [-80, -520, 240, 46, 1], [170, -490, 230, 44, 0], [390, -520, 230, 66, 1], [-470, -560, 270, 82, 2], [40, -640, 360, 62, 2]].forEach(([x, z, r, h, m]) => { const o = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, 7, 0, 1.6), hill[m!]!); o.scale.set(r!, h!, 90); o.position.set(x!, -4, z!); add(o) })

  // 솜 같은 구름
  const clouds = new THREE.Group(), cm = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#dcecf8', emissiveIntensity: .42, fog: false }), puff = new THREE.IcosahedronGeometry(1, 4)
  ;[[-330, 118, -560, 1.15], [-120, 172, -620, .8], [165, 122, -560, .9], [390, 160, -600, 1.3], [40, 232, -640, 1.1], [-270, 226, -640, 1]].forEach(([x, y, z, s]) => {
    const g = new THREE.Group(); const n = 7
    g.add(many(puff, cm, Array.from({ length: n }, (_, i) => { const u = i / (n - 1) * 2 - 1, r = 21 * (1 - u * u * .62) * (.8 + rnd() * .35); return { p: [u * 46, r * .42 + rnd() * 3, (rnd() - .5) * 16], s: [r * 1.15, r * .8, r] } }), false))
    g.position.set(x!, y!, z!); g.scale.setScalar(s!); clouds.add(g)
  })
  add(clouds)
  return { root, home, plate, plateMat, rings, screen, clouds, boardTexture: bt, paintSign, counts: { seats: seats.length, fans: fans.length } }
}
