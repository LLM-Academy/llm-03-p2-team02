/** 전광판에 쓰는 글. 3D 장면과 SVG 대체 장면이 같이 쓴다. */
export interface BoardText { top: string; main: string; /** 양옆에 카드가 있어 가운데만 보일 때 */ narrow?: boolean; step?: number; steps?: number }

export function drawBoard(c: HTMLCanvasElement, t: BoardText) {
  const g = c.getContext('2d')!, W = c.width, H = c.height
  g.fillStyle = '#0d1a30'; g.fillRect(0, 0, W, H)
  g.fillStyle = 'rgba(255,255,255,.045)'
  for (let y = 0; y < H; y += 8) g.fillRect(0, y, W, 2)
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillStyle = '#ffb37a'; g.font = `600 ${H * .13}px "IBM Plex Sans KR","Malgun Gothic",sans-serif`; g.fillText(t.top, W / 2, H * .2)
  g.fillStyle = '#fffbea'
  let s = H * .3; const font = () => `400 ${s}px "Black Han Sans","Malgun Gothic",sans-serif`
  g.font = font(); while (g.measureText(t.main).width > W * (t.narrow ? .54 : .9)) { s *= .94; g.font = font() }
  g.fillText(t.main, W / 2, H * .52)
  if (t.steps) for (let i = 0; i < t.steps; i++) {
    g.fillStyle = i < (t.step ?? 0) ? '#ff9a52' : '#2b3d5f'
    g.beginPath(); g.arc(W / 2 + (i - (t.steps - 1) / 2) * H * .15, H * .82, H * .038, 0, 7); g.fill()
  }
}
