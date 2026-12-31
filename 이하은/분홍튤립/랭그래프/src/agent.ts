// ① 옮길 동네 상담. AI는 무엇을 물을지, 어떤 조건으로 찾을지, 어떻게 설명할지를 정합니다.
// 순위 계산, 재개발 동 제외, 경고 문구, 설명 검사는 코드가 합니다.
import { MOVE_WARNING } from "./content.ts";
import { merge, type Turn } from "./core.ts";
import { move, moveNote, neighborhoods, type AnyScreen, type Deps, type GuideStep, type Moves, type Pick, type ToolResult } from "./steps.ts";

export const MAX_CALLS = 3;
const BY = ["사람 많음", "가까움", "카페 적음", "카페 모임"] as const;
export type AgentState = { results: ToolResult[]; call?: Extract<GuideStep, { find: unknown }>["find"]; list: Pick[]; industry?: string; data?: Moves };
type Out = { turn?: Turn; agent?: AgentState; screen?: AnyScreen; notice?: string };

/** AI 없이 지금의 단추 화면을 보여 줍니다. */
const buttons = async (turn: Turn, d: Deps, notice: string): Promise<Out> => ({ agent: { results: [], list: [] }, screen: await move(turn, d, 2, "사람 많음"), notice });

// 네이버부동산 주소의 위치 값: (좌표 + 200) × 1천만을 62진법으로 적습니다. (차현우 land.ts와 같은 방식)
const code = (x: number) => {
  const digits = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let s = "";
  for (let n = Math.round((x + 200) * 1e7); n > 0; n = Math.floor(n / 62)) s = digits[n % 62] + s;
  return s;
};
const mapUrl = (lat: number, lng: number) => `https://fin.land.naver.com/map?center=${code(lng)}-${code(lat)}&zoom=15&tradeTypes=B2&realEstateTypes=D02`;

const numbers = (text: string) => (text.replace(/(\d),(?=\d{3})/g, "$1").match(/\d+(\.\d+)?/g) ?? []).map(Number);

/** 이번 상담에서 사장님이 한 말 */
const spoken = (turn: Turn) => {
  const e = turn.event as Extract<Turn["event"], { type: "동네 상담" }>;
  return [e.text, ...e.history.filter((h) => h.who === "사장님").map((h) => h.text)];
};

/** AI의 설명이 도구 결과를 벗어나면 false. 동네의 값은 그 동네 하나만 말한 문장에서만 씁니다. */
function faithful(say: string, turn: Turn, a: AgentState): boolean {
  if (/보상|매출|수익|장사가 잘|잘\s?될|비우|비워|재개발/.test(say)) return false;
  const stores = a.results.flatMap((r) => r.dongs ?? []);
  const common = [...spoken(turn).flatMap(numbers), ...a.results.map((r) => r.args.km), a.list.length];
  // 긴 이름부터 지워야 "구서1동"을 "서1동"으로 읽지 않습니다.
  const names = [...new Set([...(a.data?.dongs ?? []).map((d) => d.dong_name), ...stores.map((d) => d.name)])].sort((x, y) => y.length - x.length);
  let about: string[] = []; // 동 이름 없이 이어지는 문장은 바로 앞의 동네 이야기로 봅니다.
  return say.split(/(?<=[.!?])\s+|\n/).every((sentence) => {
    let rest = sentence;
    const named = names.filter((n) => rest.includes(n) && ((rest = rest.replaceAll(n, " ")), true));
    if (named.some((n) => !a.list.some((d) => d.dong_name === n))) return false;
    if (named.length) about = named;
    const d = about.length === 1 ? [...stores].reverse().find((x) => x.name === about[0]) : undefined;
    const own = d ? [d.km, d.stores, ...(d.visit_pop === null ? [] : [d.visit_pop])] : [];
    const ranks = named.length ? [] : a.list.map((_, i) => i + 1);
    const allowed = new Set([...common, ...own, ...ranks]);
    return numbers(rest).every((n) => allowed.has(n));
  });
}

export const agentNodes = (d: Deps) => ({
  async think({ turn, agent }: { turn: Turn; agent?: AgentState }): Promise<Out> {
    const e = turn.event;
    if (e.type !== "동네 상담") return {};
    if (!turn.consent.words) return buttons(turn, d, "동의하지 않으셔서 말을 AI에 보내지 않았어요. 단추로 골라 주세요.");
    if (!d.guide) return buttons(turn, d, "지금은 상담을 할 수 없어요. 단추로 골라 주세요.");
    try {
      const data = agent?.data ?? (await d.moves(turn.sheet["업종"]?.v ?? ""));
      const a: AgentState = agent ?? { results: [], list: [], data };
      const step = await d.guide({ text: e.text, history: e.history, industry: a.industry ?? turn.sheet["업종"]?.v ?? "", industries: data.industries, results: a.results });
      if ("find" in step && a.results.length < MAX_CALLS) return { agent: { ...a, call: step.find } };
      const known = a.industry ?? turn.sheet["업종"]?.v;
      const fallback = a.list.length ? "고른 조건에 가까운 순서로 찾았어요. 아래에서 확인해 주세요."
        : a.industry ? "조건에 맞는 동네를 찾지 못했어요. 거리를 넓혀 말씀해 주세요."
        : known ? "원하는 거리와 순서를 말씀해 주세요. 가까운 곳이나 사람 많은 곳을 고를 수 있어요."
        : "어떤 가게를 하시는지 말씀해 주세요.";
      const message = "say" in step && step.say.trim() && faithful(step.say, turn, a) ? step.say : fallback;
      const extra = a.industry ? { industry: a.industry, warning: MOVE_WARNING, note: moveNote(data) } : {};
      // 네이버부동산 조건은 사장님이 말한 글자만 남깁니다.
      const terms = Object.entries(("say" in step && step.terms) || {}).filter(([, v]) => v && spoken(turn).some((t) => t.includes(v)));
      const conditions = terms.length ? { conditions: Object.fromEntries(terms) } : {};
      return { agent: { ...a, call: undefined }, screen: { kind: "동네 상담", message, list: a.list, ...extra, ...conditions } };
    } catch {
      return buttons(turn, d, "지금은 상담이 잘 안 돼요. 단추로 골라 주세요.");
    }
  },

  async search({ turn, agent }: { turn: Turn; agent?: AgentState }): Promise<Out> {
    const a = agent!;
    const args = a.call!;
    const answer = (r: Omit<ToolResult, "args">, more: Partial<AgentState> = {}): AgentState => ({ ...a, ...more, call: undefined, results: [...a.results, { args, ...r }] });
    // 사장님이 말하지 않은 업종을 AI가 짐작해 적지 않게 합니다.
    if (turn.sheet["업종"]?.v !== args.industry && !(args.quote && spoken(turn).some((t) => t.includes(args.quote))))
      return { agent: answer({ error: "사장님이 말하지 않은 업종입니다. 먼저 업종을 물어보세요." }) };
    if (!a.data!.industries.includes(args.industry)) return { agent: answer({ error: "업종은 목록에 있는 이름만 됩니다." }) };
    if (!(args.km > 0 && args.km <= 10)) return { agent: answer({ error: "거리는 0보다 크고 10km 이하여야 합니다." }) };
    if (!BY.includes(args.by)) return { agent: answer({ error: `순서는 ${BY.join(", ")} 중 하나입니다.` }) };
    try {
      const data = await d.moves(args.industry);
      const list: Pick[] = neighborhoods(data.dongs, { ...args, origin: data.origin }).map((x) => ({ ...x, map: x.lat != null && x.lng != null ? mapUrl(x.lat, x.lng) : undefined }));
      const dongs = list.map((x) => ({ name: x.dong_name, km: x.dist_km, visit_pop: x.visit_pop, stores: x.sub_counts[args.industry] ?? 0 }));
      return {
        agent: answer({ dongs }, { list, industry: args.industry, data }),
        turn: { ...turn, sheet: merge(turn.sheet, { 업종: { v: args.industry, s: "들음" } }) },
      };
    } catch {
      return { agent: answer({ error: "동네 자료를 읽지 못했습니다." }) };
    }
  },
});
