import type { Shot } from '../data/shots'

const Out = ({ to, children }: { to: string; children: string }) => <a href={to} target="_blank" rel="noopener noreferrer">{children}</a>
/** 저작자, 원본, 사용 조건, 고친 점 */
export const Credit = ({ s }: { s: Shot }) =>
  <>{s.by}, <Out to={s.page}>원본</Out>, {s.licUrl ? <Out to={s.licUrl}>{s.lic}</Out> : s.lic}, {s.edit}</>
