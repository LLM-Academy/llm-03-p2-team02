import type { BoardText } from './board.ts'
export type Phase = 'field' | 'input' | 'analyzing' | 'result'
export interface SceneProps {
  phase: Phase
  board: BoardText
  /** 홈베이스에 마우스를 올렸거나 포커스가 있을 때 */
  hot: boolean
  /** 누를 때마다 1씩 늘어난다. 홈베이스가 짧게 눌리는 반응에 쓴다. */
  presses: number
  still: boolean
  /** 화면에서 홈베이스와 전광판의 위치(px). HTML 버튼과 데이터 궤적이 이 자리를 따라간다. */
  onAnchors: (a: Anchors) => void
}
export interface Anchors { home: { x: number; y: number; r: number }; board: { x: number; y: number } }
