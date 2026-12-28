import { useEffect, useRef } from 'react'
import es from './art/es.webp'
import jz from './art/jz.webp'
import lp from './art/lp.webp'
/** 그림은 여기서 한 번만 담고, CSS는 이 변수를 쓴다 */
for (const [k, v] of Object.entries({ es, jz, lp })) document.documentElement.style.setProperty('--' + k, `url("${v}")`)
const ART = [es, jz, lp], TURN = 6400
export const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches
const VS = `attribute vec2 p,c;attribute vec3 r,b;uniform mediump float h;uniform float t;uniform vec2 s;varying vec2 u;varying vec3 n,e;
void main(){float k=1.-h;vec2 a=vec2(sin(t*.42+r.y*6.28),cos(t*.35+r.x*6.28))*(.35+r.z*.75)*k;n=normalize(vec3(a,1.));vec2 d=(p-c)*mix(vec2(1.),cos(a),k);
vec2 q=c+d+(c-.5)*.16*k+(r.xy-.5)*.085*k;u=p;e=b;q=(q-.5)*vec2(s.x,-s.y)*2.;float w=.16+sin(t*.23)*.025*k;float asp=s.y/s.x*${(820 / 1426).toFixed(4)};q.x*=asp;q=mat2(cos(w),-sin(w),sin(w),cos(w))*q;q.x/=asp;gl_Position=vec4(q+vec2(0.,s.y*.02),0.,1.);}`
const FS = `precision mediump float;uniform sampler2D x;uniform float h,f;uniform vec2 l;varying vec2 u;varying vec3 n,e;
float g(vec4 c){return clamp((c.r*.42+c.g*.62)*1.18/max(c.a,.01)-.06,0.,1.);}
void main(){float k=1.-h;vec2 o=u+n.xy*.055*k,z=n.xy*.016*k;vec4 A=texture2D(x,o-z),B=texture2D(x,o),C=texture2D(x,o+z);vec3 m=vec3(g(A)*A.a,g(B)*B.a,g(C)*C.a);
float s=pow(max(dot(n,normalize(vec3(l,1.15))),0.),16.);float a=max(max(A.a,B.a),C.a);vec3 c=mix(m*(.42+s*1.5),B.rgb*mix(1.,1.06,h),smoothstep(.45,1.,h));
float w=min(min(e.x,e.y),e.z);float edge=(1.-smoothstep(.0,.03,w))*k;c+=edge*(.05+s*.35)*(a+.12);c+=s*s*.10*k*(1.-a);float q=dot(c,vec3(.33));q=q*q*(3.-2.*min(q,1.))*.55+q*.5;
gl_FragColor=vec4(vec3(q),max(a*(.9+.1*min(h,1.)),min(q,1.)))*f;}`
const build = (gl: WebGLRenderingContext, pr: WebGLProgram) => { for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]] as const) { const o = gl.createShader(k)!; gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o) } gl.linkProgram(pr); gl.useProgram(pr); return !!gl.getProgramParameter(pr, gl.LINK_STATUS) }
/** 깎은 유리 조각 너머로 보이는 흑백 기타 세 대. 조각이 흩어질 때 다음 기타로 바뀐다. hold가 켜져 있으면 조각이 맞춰지고, 다 맞으면 done을 부른다 */
export function Glass({ hold, done, level, turn }: { hold: React.RefObject<boolean>; done: () => void; level: (h: number) => void; turn: (i: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null), fn = useRef({ done, level, turn }); fn.current = { done, level, turn }
  useEffect(() => {
    const cv = ref.current!, gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true }), still = calm()
    let raf = 0, h = 0, last = 0, on = true, fired = false, ready = false, clock = TURN * .12, now = 0; const tex: WebGLTexture[] = []; const L = { x: -.5, y: .5, tx: -.5, ty: .5 }
    let draw = (_t: number) => {}
    const pr = gl?.createProgram()
    if (gl && pr && build(gl, pr)) {
      // 흔들어 놓은 격자를 삼각형으로 자른다. 늘 같은 모양이 나오도록 씨앗을 고정한다
      let sd = 65; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, X = 6, Y = 9, P: number[][] = [], V: number[] = []
      for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) P.push([(i + (i > 0 && i < X ? (rnd() - .5) * .85 : 0)) / X, (j + (j > 0 && j < Y ? (rnd() - .5) * .85 : 0)) / Y])
      const tri = (a: number[], b: number[], c: number[]) => { const cx = (a[0]! + b[0]! + c[0]!) / 3, cy = (a[1]! + b[1]! + c[1]!) / 3, r = [rnd(), rnd(), rnd()];[a, b, c].forEach((v, i) => V.push(v[0]!, v[1]!, cx, cy, ...r, +(i === 0), +(i === 1), +(i === 2))) }
      for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const a = P[j * (X + 1) + i]!, b = P[j * (X + 1) + i + 1]!, c = P[(j + 1) * (X + 1) + i]!, d = P[(j + 1) * (X + 1) + i + 1]!; if (rnd() > .5) { tri(a, b, c); tri(b, d, c) } else { tri(a, b, d); tri(a, d, c) } }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW)
      let off = 0; for (const [n, z] of [['p', 2], ['c', 2], ['r', 3], ['b', 3]] as const) { const l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, z, gl.FLOAT, false, 40, off); off += z * 4 }
      const U = Object.fromEntries(['t', 'h', 's', 'l', 'f'].map(n => [n, gl.getUniformLocation(pr, n)])); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      ART.forEach((src, i) => { const im = new Image(); im.onload = () => { gl.bindTexture(gl.TEXTURE_2D, tex[i] = gl.createTexture()!); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); if (i === 0) { ready = true; cv.dataset.ready = '1'; go() } }; im.src = src })
      draw = t => {
        if (!ready) return
        const d = Math.min(devicePixelRatio, 1.75), w = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d); if (cv.width !== w || cv.height !== H) { cv.width = w; cv.height = H; gl.viewport(0, 0, w, H) }
        const sy = Math.max(.98, Math.min(1.14, w / H * 1.95)), sx = sy * (820 / 1426) * H / w, ph = clock % TURN / TURN, far = still ? 0 : Math.max(0, 1 - Math.min(ph, 1 - ph) / .075) * (1 - h), b = still ? 0 : .8 * Math.sin(Math.PI * ph) ** 2, m = Math.max(h, b), e = m * m * (3 - 2 * m) - far * far * 1.6   // 모였다 흩어지고, 가장 멀리 흩어졌을 때 다음 기타로 바뀐다
        const i = Math.floor(clock / TURN) % ART.length; if (tex[i] && i !== now) { now = i; fn.current.turn(i) } gl.bindTexture(gl.TEXTURE_2D, tex[now]!); gl.uniform1f(U.f!, 1 - far * .92)
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(U.t!, still ? 9 : t / 1000); gl.uniform1f(U.h!, still && !h ? .62 : e); gl.uniform2f(U.s!, sx, sy); gl.uniform2f(U.l!, L.x, L.y); gl.drawArrays(gl.TRIANGLES, 0, V.length / 10)
      }
    } else cv.parentElement?.classList.add('nogl')
    const go = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick) }
    const tick = (t: number) => {
      const dt = Math.min(50, t - (last || t)); last = t; if (!hold.current && h === 0 && !still) clock += dt; h = Math.max(0, Math.min(1, h + (hold.current ? dt / 900 : -dt / 500))); L.x += (L.tx - L.x) * .06; L.y += (L.ty - L.y) * .06
      fn.current.level(h); draw(t); if (h >= 1 && !fired) { fired = true; fn.current.done(); return }
      if (on && !document.hidden) raf = requestAnimationFrame(tick)
    }
    const mv = (e: PointerEvent) => { L.tx = (e.clientX / innerWidth - .5) * 1.7; L.ty = (.5 - e.clientY / innerHeight) * 1.7 }, vis = () => { last = 0; if (!document.hidden) go() }
    const io = new IntersectionObserver(([x]) => { on = !!x?.isIntersecting; last = 0; if (on) go() }); io.observe(cv); addEventListener('pointermove', mv, { passive: true }); document.addEventListener('visibilitychange', vis); go()
    return () => { cancelAnimationFrame(raf); io.disconnect(); removeEventListener('pointermove', mv); document.removeEventListener('visibilitychange', vis) }
  }, [])
  return <canvas ref={ref} className="glass" aria-hidden="true" />
}
