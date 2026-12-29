import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { drawBoard } from './board.ts'
import { buildStadium } from './stadium.ts'
import type { SceneProps } from './types.ts'

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
interface Shot { pos: THREE.Vector3; look: THREE.Vector3; fov: number }
/** 카메라 자리 [높이, 뒤로 물러난 거리, 바라보는 높이, 화각]. 좁은 화면과 넓은 화면 사이는 이어서 섞는다. */
const TALL = { far: [50, 70, 9.6, 70], near: [44, 62, 8, 66] }, WIDE = { far: [38, 66, 12.3, 58], near: [31, 52, 6, 45] }
function shot(near: boolean, aspect: number): Shot {
  const t = Math.min(1, Math.max(0, (aspect - .55) / .95)), key = near ? 'near' : 'far'
  const [y, z, ly, fov] = TALL[key].map((n, i) => n + (WIDE[key][i]! - n) * t) as [number, number, number, number]
  return { pos: V(0, y, z), look: V(0, ly, -50), fov }
}

export default function StadiumView(props: SceneProps & { onFail: () => void }) {
  const host = useRef<HTMLDivElement>(null), live = useRef(props); live.current = props
  const repaint = useRef<() => void>(() => {})

  useEffect(() => {
    const el = host.current!, canvas = document.createElement('canvas')
    let gl: THREE.WebGLRenderer
    try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }) } catch { live.current.onFail(); return }
    el.append(canvas)
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.12
    const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#cfe7f5', 260, 900)
    const bc = document.createElement('canvas'); bc.width = 1024; bc.height = 448
    const S = buildStadium(bc); scene.add(S.root)
    scene.add(new THREE.HemisphereLight('#d9efff', '#8a9a62', 1.55))
    const sun = new THREE.DirectionalLight('#fff0d2', 3.5); sun.position.set(-130, 150, 60); sun.target.position.set(0, 0, -50); sun.castShadow = true
    const small = Math.min(innerWidth, innerHeight) < 600; sun.shadow.mapSize.setScalar(small ? 2048 : 4096)
    Object.assign(sun.shadow.camera, { left: -175, right: 175, top: 160, bottom: -160, near: 10, far: 480 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .12
    scene.add(sun, sun.target)
    const cam = new THREE.PerspectiveCamera(45, 1, 1, 1600), look = V(0, 0, 0), aim = { x: 0, y: 0 }, sway = { x: 0, y: 0 }
    let W = 1, H = 1, raf = 0, last = 0, clock = 0, first = true, seen = -1, pressAt = -9, dirty = true
    const paint = () => { drawBoard(bc, live.current.board); S.boardTexture.needsUpdate = true; dirty = true }
    repaint.current = paint; paint()
    const fonts = document.fonts
    fonts?.load('400 40px "Black Han Sans"', '두 개의 승수').then(() => { S.paintSign(); paint() }).catch(() => {})
    const size = () => { W = el.clientWidth || 1; H = el.clientHeight || 1; gl.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75)); gl.setSize(W, H, false); cam.aspect = W / H; dirty = true; first = true }
    const ro = new ResizeObserver(size); ro.observe(el); size(); gl.shadowMap.needsUpdate = true
    const p3 = V(0, 0, 0), at = (x: number, y: number, z: number) => { p3.set(x, y, z).project(cam); return { x: (p3.x + 1) / 2 * W, y: (1 - p3.y) / 2 * H } }
    const move = (e: PointerEvent) => { if (e.pointerType === 'mouse') { aim.x = e.clientX / innerWidth * 2 - 1; aim.y = e.clientY / innerHeight * 2 - 1 } }
    addEventListener('pointermove', move)

    const pos = V(0, 0, 0); let anchors = ''
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame)
      const dt = Math.min(.05, (t - last) / 1000 || 0); last = t
      const { phase, hot, still, presses, onAnchors } = live.current, field = phase === 'field', to = shot(!field, cam.aspect)
      if (seen < 0) seen = presses; if (presses !== seen) { seen = presses; pressAt = clock }
      clock += dt
      const k = first || still ? 1 : 1 - Math.exp(-dt * 4.2)
      const moving = pos.distanceTo(to.pos) > .01 || Math.abs(cam.fov - to.fov) > .01
      // 입력과 결과 화면에서는 시점이 마우스를 따라가지 않는다
      const sx = field && !still ? aim.x * 2.6 : 0, sy = field && !still ? -aim.y * 1.1 : 0, ks = still ? 1 : 1 - Math.exp(-dt * 3)
      sway.x += (sx - sway.x) * ks; sway.y += (sy - sway.y) * ks
      if (still && !dirty && !moving && !first) return
      pos.lerp(to.pos, k); look.lerp(to.look, k); cam.fov += (to.fov - cam.fov) * k; first = false
      cam.position.set(pos.x + sway.x, pos.y + sway.y, pos.z); cam.lookAt(look); cam.updateProjectionMatrix(); cam.updateMatrixWorld()
      if (!still) S.clouds.children.forEach((c, i) => { c.position.x += dt * (1.5 + i * .25); if (c.position.x > 560) c.position.x = -560 })
      const since = clock - pressAt, dip = still || since > .4 ? 0 : Math.sin(since / .4 * Math.PI)
      S.plate.position.y = -.22 * dip; S.plate.scale.setScalar(1 + (hot && field ? .08 : 0) - .06 * dip)
      S.plateMat.emissiveIntensity = field ? (hot ? .8 : .4) : phase === 'analyzing' ? .8 : .25
      S.rings.forEach((r, i) => {
        const u = still ? .35 + i * .3 : (clock * .42 + i * .5) % 1, on = field || phase === 'analyzing'
        r.scale.setScalar(2.5 + u * 4.2); (r.material as THREE.MeshBasicMaterial).opacity = on ? (1 - u * u) * (hot ? 1 : .85) : 0
      })
      gl.render(scene, cam); dirty = false
      const h = at(0, .3, .2), e = at(2.4, .3, .2), b = at(0, 21, -131), key = [h.x, h.y, e.x, b.x, b.y].map(n => n.toFixed(1)).join()
      if (key !== anchors) { anchors = key; onAnchors({ home: { ...h, r: e.x - h.x }, board: b }) }
    }
    raf = requestAnimationFrame(frame)
    const lost = (e: Event) => { e.preventDefault(); live.current.onFail() }
    canvas.addEventListener('webglcontextlost', lost)
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('pointermove', move); canvas.removeEventListener('webglcontextlost', lost)
      scene.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) { m.map?.dispose(); m.dispose() } } })
      gl.dispose(); canvas.remove()
    }
  }, [])
  const { top, main, step } = props.board
  useEffect(() => repaint.current(), [top, main, step, props.hot, props.phase])
  return <div className="scene" ref={host} aria-hidden="true" />
}
