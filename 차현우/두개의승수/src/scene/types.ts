/** 전광판에 쓰는 글 */
export interface BoardText { top: string; main: string; step?: number; steps?: number }
export type Phase = 'field' | 'input' | 'analyzing' | 'result'
/** 구장에서 누를 수 있는 곳: 홈베이스, 3루 더그아웃, 전광판 */
export type Spot = 'home' | 'dug' | 'board'
export interface SceneProps {
  phase: Phase
  board: BoardText
  /** 마우스를 올렸거나 포커스가 있는 곳 */
  hot: Spot | ''
  /** 누를 때마다 1씩 늘어난다. 홈베이스가 짧게 눌리는 반응에 쓴다. */
  presses: number
  still: boolean
  /** 화면에서 세 곳의 위치(px). HTML 버튼과 데이터 궤적이 이 자리를 따라간다. */
  onAnchors: (a: Anchors) => void
}
export interface Anchors { home: { x: number; y: number; r: number }; dug: { x: number; y: number; r: number }; board: { x: number; y: number; w: number; h: number } }
