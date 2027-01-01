// 차현우 님 길잡이 앱의 랭그래프(이하은 님 설계)를 화면 초안에서 그대로 부르는 연결부입니다.
// 팀 코드는 복사하지 않고 경로로 읽습니다. 팀 코드가 바뀌면 `npm run build`로 graph.js만 다시 만듭니다.
import people from "../../../../../차현우/길잡이/data/dong_people.json";
import table from "../../../../../차현우/길잡이/data/dong_table.json";
import { CHECK_HINTS, OPTIONS, QUESTION_TEXT, QUESTION_WHY } from "../../../../../차현우/길잡이/lib/graph/content.ts";
import { fitsThen, fromSpeech, INDUSTRIES, pending, SORTS } from "../../../../../차현우/길잡이/lib/graph/core.ts";
import { createRunTurn } from "../../../../../차현우/길잡이/lib/graph/graph.ts";
import type { Deps, Dong } from "../../../../../차현우/길잡이/lib/graph/steps.ts";
import { landUrl } from "../../../../../차현우/길잡이/lib/land.ts";
import cases from "virtual:cases";

const { meta } = table;
const count = people.dongs as Record<string, { kids: number; old: number }>;
const dongs = table.dongs.map((d) => ({ ...d, ...count[d.dong_code] })) as unknown as Dong[];
const moves = { dongs, industries: meta.categories.map((c) => c.sub_name), origin: meta.origin.dong_code, asof: { store: meta.store_data_asof, visit: meta.visit_pop_asof } };

/** ai: 듣기, 동네듣기, 읽기를 맡는 함수. 초안은 흉내를 넣고, 앱은 Gemini를 넣습니다. */
const create = (ai: Pick<Deps, "listen" | "wish" | "readPaper"> & Partial<Deps>) => createRunTurn({ rulings: async () => cases, moves: async () => moves, ...ai });

export { CHECK_HINTS, OPTIONS, QUESTION_TEXT, QUESTION_WHY, INDUSTRIES, SORTS, create, dongs, fitsThen, fromSpeech, landUrl, pending };
export const origin = meta.origin;
export const caseCount = cases.length;
