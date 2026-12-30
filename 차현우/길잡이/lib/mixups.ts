import data from "../data/mixups.json" with { type: "json" };
import industries from "../data/industries.json" with { type: "json" };
import type { Input } from "./rules";

export type Mixup = { n: number; only?: string; priority: string; where: string; wrong: string; right: string; todo: string; law: string; plain?: { quote: string; easy: string; link: string }[] };

/** 그 화면에 보여 줄 "헷갈리기 쉬운 절차". where는 자료에 적힌 화면 이름입니다. */
export const mixupsFor = (where: string, i: Input) => (data.items as Mixup[]).filter((m) => m.where === where && (
  !m.only
  || (m.only === "음식" && industries.items.find((x) => x.small === i.industry)?.big === "음식")
  || (m.only === "신고" && i.permitNeed === "필요")));
