/** 발표 표지의 그림: 음반이 담긴 장바구니와 가격표. 음반은 돌고 가격표는 흔들린다 */
export const Disc = ({ className = '' }: { className?: string }) => <span className={'disc ' + className} aria-hidden="true"><svg viewBox="0 0 200 200">
  <circle cx="100" cy="100" r="99" fill="#1c1914" /><g fill="none" stroke="#f6e7c8">
    {[93, 88, 83, 78, 73, 68, 63, 58, 53, 48].map((r, i) => <circle key={r} cx="100" cy="100" r={r} strokeOpacity=".2" strokeWidth={i % 3 ? .7 : 1.3} />)}
    {[90, 80.5, 70, 60.5, 51].map((r, i) => <circle key={r} cx="100" cy="100" r={r} strokeOpacity=".75" strokeWidth="1.1" pathLength="100" strokeDasharray={`${7 + i * 2} ${31 - i} 4 ${58 - i}`} strokeDashoffset={i * 23} />)}</g>
  <circle cx="100" cy="100" r="39" fill="var(--label,#e8532a)" /><text fontSize="10.5" fontWeight="800" fill="#1c1914" letterSpacing=".6"><textPath href="#ring">ENCORE MARKET · 앙코르 마켓 ·</textPath></text>
  <circle cx="100" cy="100" r="15" fill="none" stroke="#1c1914" strokeWidth="1.2" /><circle cx="100" cy="100" r="4.5" fill="#1c1914" /></svg></span>

export const Bag = () => <div className="bag" aria-hidden="true"><i className="back" /><Disc className="in" /><i className="front" /><Disc className="out" />
  <svg className="tag" viewBox="0 0 100 190"><path d="M50 2Q42 22 50 42Q58 22 50 2" fill="none" stroke="#2a2118" strokeWidth="2.4" /><path d="M28 32H72L94 56V182H6V56Z" fill="#e8532a" stroke="#2a2118" strokeWidth="2" /><circle cx="50" cy="46" r="7" fill="#f8e6c0" stroke="#2a2118" strokeWidth="2.4" /><text x="50" y="112" textAnchor="middle">한 번</text><text x="50" y="154" textAnchor="middle">더!</text></svg></div>
