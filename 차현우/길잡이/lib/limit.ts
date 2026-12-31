// AI를 부르는 횟수 제한. 글로 시작하기와 고시문 읽기가 같은 Gemini 한도를 써서 함께 셉니다.
// shortcut: 서버 한 대의 메모리에만 세므로 서버가 여러 대로 늘면 그만큼 더 허용됩니다. 이용자가 늘면 Vercel 방화벽의 횟수 제한으로 바꿉니다.
const HOUR = 3_600_000, MINUTE = 60_000;
/** 같은 인터넷 주소에서 1시간에 10번, 모두 합쳐 1분에 10번 */
export const PER_PERSON = 10, PER_MINUTE = 10;
let used: { ip: string; at: number }[] = [];

/** 써도 되면 한 번으로 세고 빈 문자열을, 넘었으면 안내 문구를 돌려줍니다. 주소는 1시간 뒤 지우고 기록하지 않습니다. */
export function overLimit(req: Request, now = Date.now()): string {
  const ip = req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
  used = used.filter((u) => now - u.at < HOUR);
  if (used.filter((u) => u.ip === ip).length >= PER_PERSON) return "AI를 많이 쓰셔서 잠시 쉬어야 해요. 1시간 뒤에 다시 하거나 직접 답해 주세요.";
  if (used.filter((u) => now - u.at < MINUTE).length >= PER_MINUTE) return "지금 AI를 쓰는 분이 많아요. 1분 뒤에 다시 하거나 직접 답해 주세요.";
  used.push({ ip, at: now });
  return "";
}
