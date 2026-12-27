/** 노랑 저고리에 자주 회장. 손님이 볼 때 오른쪽 자락이 왼쪽을 덮는 것이 한복의 바른 여밈이다. */
export function Jeogori() {
  return (
    <svg className="jeogori" viewBox="0 0 600 470" aria-hidden="true">
      <defs>
        <clipPath id="jacket"><path d="M246 60 34 92Q26 94 26 102V196Q28 208 40 214 126 262 204 206L192 288Q300 330 408 288L396 206Q474 262 560 214 572 208 574 196V102Q574 94 566 92L354 60Z" /></clipPath>
      </defs>
      <g clipPath="url(#jacket)">
        <path d="M0 40H600V340H0Z" fill="#f6c876" />
        <path d="M0 40H74V300H0ZM526 40H600V300H526Z" fill="#8c2f56" />
        <path d="M246 60H354L330 120 296 150 262 116Z" fill="#44233d" />
        <path d="M246 60Q300 42 354 60L340 84Q300 66 260 84Z" fill="#8c2f56" />
      </g>
      <path d="M250 58Q264 112 304 152" fill="none" stroke="#8c2f56" strokeWidth="26" />
      <path d="M261 62Q276 108 310 142" fill="none" stroke="#fff" strokeWidth="8" />
      <path d="M352 56Q356 120 312 158 280 184 236 200L222 250Q300 262 392 236L396 200Q380 110 366 62Z" fill="#f6c876" />
      <path clipPath="url(#jacket)" d="M228 190 130 244 186 284ZM372 190 470 244 414 284Z" fill="#8c2f56" />
      <path d="M352 58Q340 124 300 154 268 178 228 190" fill="none" stroke="#8c2f56" strokeWidth="28" />
      <path d="M341 58Q330 112 292 141 268 158 243 166" fill="none" stroke="#fff" strokeWidth="9" />
      <path d="M300 306V214" stroke="#d9a650" strokeWidth="2" />
      <g className="goreum">
        <path d="M250 200Q262 320 240 470H272Q292 330 274 200Z" fill="#a63d69" />
        <path d="M262 200Q316 300 300 430H334Q348 300 286 194Z" fill="#8c2f56" />
      </g>
      <path d="M262 184Q330 150 384 186 398 198 380 208 330 224 266 212Z" fill="#a63d69" />
      <path d="M282 194Q332 176 366 194 334 208 282 202Z" fill="#8c2f56" />
      <path d="M246 182Q262 172 280 180L286 214Q268 224 250 216Z" fill="#74244a" />
    </svg>
  );
}
