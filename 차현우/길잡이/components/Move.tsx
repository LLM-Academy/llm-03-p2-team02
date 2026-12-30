"use client";
import tableJson from "@/data/dong_table.json";
import { canUseVisitors, recommend, type Priority, type Table } from "@/lib/recommend";
import { landUrl } from "@/lib/land";
import { isHomeZone } from "@/lib/state";
import industries from "@/data/industries.json";
import { Alt, Btn, Go, Screen } from "./ui";
import type { Nav } from "./Found";

export const MOVE_SCREENS = ["find", "problem", "zones", "ranks", "dong", "compare", "budget", "listing"];
const table = tableJson as unknown as Table & { meta: { sample?: boolean; school_year: number; school_radius_km: number } };
const PRIORITY: { value: Priority; label: string }[] = [
  { value: "few_competitors", label: "경쟁 점포가 적은 곳" },
  { value: "clustered", label: "같은 업종이 모여 있는 곳" },
  { value: "near", label: "단골이 따라올 수 있게 가까운 곳" },
  { value: "students", label: "주변에 학생이 많은 곳" },
  { value: "visitors", label: "오가는 사람이 많은 곳" },
];
const RECO_ERROR: Record<string, string> = {
  TOO_FEW_CANDIDATES: "이 거리 안에는 비교할 동네가 세 곳이 안 됩니다. 거리를 넓혀 보세요.",
  ZERO_STDDEV: "이 조건으로는 동네끼리 차이가 없습니다. 다른 조건을 골라 보세요.",
  ZERO_TOTAL_STORES: "점포 자료가 비어 있는 동네가 있어 계산하지 못했습니다.",
  VISIT_POP_UNAVAILABLE: "이 거리 안에는 오가는 사람 수를 모르는 동네가 있습니다. 거리를 5km 안으로 줄이거나 다른 조건을 골라 보세요.",
  UNKNOWN_INDUSTRY: "이 업종은 동네 자료에 없습니다. 다른 업종을 골라 보세요.",
};
// 업종마다 먼저 볼 조건은 합본 기획안 7장의 가설입니다. 인터뷰로 확인되지 않았습니다.
const suggest = (industry: string): Priority => (industry === "김밥/만두/분식" ? "students" : industry === "카페" ? "visitors" : "few_competitors");
const pct = (x: number) => (x * 100).toFixed(1) + "%";
const people = (x: number) => Math.round(x).toLocaleString() + "명";
const METRIC: Record<Priority, { name: string; order: string; show: (x: number) => string }> = {
  few_competitors: { name: "같은 업종 비중", order: "낮을수록", show: pct },
  clustered: { name: "같은 업종 비중", order: "높을수록", show: pct },
  near: { name: "중동5구역에서 거리", order: "가까울수록", show: (x) => x.toFixed(2) + "km" },
  students: { name: `${table.meta.school_radius_km}km 안 초·중·고 학생`, order: "많을수록", show: people },
  visitors: { name: "하루 평균 방문인구", order: "많을수록", show: people },
};

export type MoveState = { industry: string; maxKm: number; priority: Priority; exclude: boolean; extra: string[]; pick: string; deposit: string; rent: string };
export const startMove = (industry: string): MoveState => ({ industry: industry || "백반/한정식", maxKm: 5, priority: suggest(industry), exclude: false, extra: [], pick: "", deposit: "", rent: "" });

/** exclude를 켜면 재개발 구역이 있는 동네를 빼고 같은 계산을 다시 합니다. */
export function run(m: MoveState) {
  const dongs = m.exclude ? table.dongs.filter((d) => d.redev_overlap !== true || d.dong_code === table.meta.origin.dong_code) : table.dongs;
  try {
    return { reco: recommend({ ...table, dongs }, m), error: "" };
  } catch (e) {
    return { reco: null, error: RECO_ERROR[(e as Error).message] ?? "계산하지 못했습니다. 조건을 바꿔 보세요." };
  }
}

export default function Move({ id, nav, move, setMove }: { id: string; nav: Nav; move: MoveState; setMove: (m: MoveState) => void }) {
  const { s, go, back } = nav;
  const { industry, maxKm, priority, extra, deposit, rent } = move;
  const set = (p: Partial<MoveState>) => setMove({ ...move, ...p });
  const { reco, error } = run(move);
  const mid = table.meta.categories.find((c) => c.sub_name === industry)?.mid_name ?? "";
  const home = table.dongs.find((d) => d.dong_code === table.meta.origin.dong_code)!;
  const ranked = reco ? [home, ...reco.results.map((r) => table.dongs.find((d) => d.dong_code === r.dong_code)!)] : [home];
  const cols = [...ranked, ...table.dongs.filter((d) => extra.includes(d.dong_code) && !ranked.includes(d))];
  const spot = cols.slice(1).find((d) => d.dong_code === move.pick) ?? cols[1];
  const budget = [deposit && `보증금 ${Number(deposit).toLocaleString()}만 원 이하`, rent && `월세 ${Number(rent).toLocaleString()}만 원 이하`].filter(Boolean).join(", ");
  const overlap = reco?.results.filter((r) => r.redev_overlap) ?? [];
  const sample = table.meta.sample && <p className="banner"><strong>동네 이름과 숫자는 모두 가상입니다.</strong> 실제 점포 자료를 넣기 전에 화면을 확인하는 용도입니다.</p>;
  const credit = (
    <details><summary>자료와 계산 방법</summary>
      <p className="notice">이 순서는 고른 조건에 가까운 정도일 뿐이고 매출이나 성공을 뜻하지 않습니다. 임대료와 매출은 순위에 들어 있지 않습니다. 꼭 직접 가 보고 정하세요. 자료: 소상공인시장진흥공단 상가(상권)정보, {table.meta.store_data_asof} 기준. 거리는 중동5구역 가운데에서 그 동네 점포들의 가운데까지 직선으로 쟀습니다. 방문인구: 부산광역시 일평균 생활인구수(통신사 자료), {table.meta.visit_pop_asof} 기준. 해운대구와 수영구만 있습니다. 학교 자료: 한국교육학술정보원 학교알리미, {table.meta.school_year}년 공시. 동네 가운데에서 직선 {table.meta.school_radius_km}km 안을 센 값이라 같은 학교가 여러 동네에 들어갈 수 있습니다. 재개발 구역은 대표 번지가 있는 동네 기준이라 실제 경계와 다를 수 있습니다.</p>
    </details>
  );
  const fail = <Screen title="동네를 고르지 못했어요" lead={error} acts={<Btn onClick={() => { set({ exclude: false }); go("find"); }}>조건 바꾸기</Btn>} />;

  if (id === "find") return (
    <Screen title="조건을 골라 주세요"
      acts={<Btn onClick={() => { const m = { ...move, exclude: false }; setMove(m); go(run(m).reco?.results.some((r) => r.redev_overlap) ? "problem" : "ranks"); }}>동네 찾기</Btn>}>
      {(s.side === "out" || (s.zoneName && !nav.o.isSample && !isHomeZone(s.zoneName))) && <p className="banner"><strong>거리는 중동5구역에서 잰 값입니다.</strong> 다른 곳의 가게라면 거리와 순서가 맞지 않습니다.</p>}
      {sample}
      <div className="field"><label className="label" htmlFor="ri">업종</label>
        <select id="ri" value={industry} onChange={(e) => set({ industry: e.target.value, priority: suggest(e.target.value), extra: [] })}>{table.meta.categories.map((c) => <option key={c.sub_name}>{c.sub_name}</option>)}</select></div>
      <div className="field"><label className="label" htmlFor="rk">지금 가게에서 거리</label>
        <select id="rk" value={maxKm} onChange={(e) => set({ maxKm: Number(e.target.value), extra: [] })}>{[2, 3, 5, 8].map((k) => <option key={k} value={k}>{k}km 안</option>)}</select></div>
      <div className="field"><label className="label" htmlFor="rp">가장 중요한 것</label>
        <select id="rp" value={priority} onChange={(e) => set({ priority: e.target.value as Priority, extra: [] })}>{PRIORITY.map((p) => <option key={p.value} value={p.value} disabled={p.value === "visitors" && !canUseVisitors(table, maxKm)}>{p.label}{p.value === "visitors" && !canUseVisitors(table, maxKm) ? " (이 거리에는 자료 없음)" : ""}</option>)}</select>
        {suggest(industry) === "students" && <p className="small">분식은 학생 손님이 중요할 수 있어 학교 조건을 먼저 제안합니다. 팀의 짐작이니 바꿔도 됩니다.</p>}
        {suggest(industry) === "visitors" && <p className="small">카페는 오가는 사람이 중요할 수 있어 이 조건을 먼저 제안합니다. 팀의 짐작이니 바꿔도 됩니다.</p>}</div>
    </Screen>
  );

  if (!reco || !spot) return fail;
  const m = METRIC[priority];

  if (id === "problem" && overlap.length) return (
    <Screen warn tag="발견했어요" title={`${overlap.map((r) => r.rank + "위").join(", ")} 동네에도 재개발 구역이 있어요`} lead={`${overlap.map((r) => r.dong_name).join(", ")}이에요. 또 옮겨야 할 수도 있어요.`}
      acts={<><Btn onClick={() => { set({ exclude: true, pick: "" }); go("ranks"); }}>빼고 다시 찾기</Btn><Alt onClick={() => go("ranks")}>그대로 보기</Alt></>}
      links={<Go onClick={() => go("zones")}>어떤 구역인지 보기</Go>} />
  );

  if (id === "zones") return (
    <Screen title="이런 구역이 있어요" acts={<Btn onClick={back}>알겠어요</Btn>}>
      <ul className="rows">{overlap.map((r) => <li key={r.dong_code}><span>{r.dong_name}</span><strong>{r.redev_names.join(", ")}</strong></li>)}</ul>
      <p className="notice">동네 안에 구역이 있다는 뜻이에요. 동네 전체가 재개발되는 건 아니에요. 대표 번지가 있는 동네 기준이라 실제 경계와 다를 수 있어요.</p>
    </Screen>
  );

  if (id === "ranks" || id === "problem") return (
    <Screen title={move.exclude ? "다시 찾았어요" : "고른 조건에 가까운 순서예요"} lead={`${m.name}: ${m.order} 앞에 나와요. 거리도 함께 봐요.`}
      acts={<><Btn onClick={() => go("compare")}>나란히 비교하기</Btn><Alt onClick={() => { set({ exclude: false }); go("find"); }}>조건 바꾸기</Alt></>}>
      {sample}
      <ul className="rows">{reco.results.map((r) => <li key={r.dong_code}><button className="row" onClick={() => { set({ pick: r.dong_code }); go("dong"); }}><span><b>{r.rank}</b> {r.dong_name}{r.redev_overlap && <small className="no">재개발 구역 있음</small>}</span><strong>{m.show(r.reason.priority_value)} ›</strong></button></li>)}</ul>
      {move.exclude && <p>재개발 구역이 있는 동네를 빼고 다시 계산했어요.</p>}
      <p className="small">비교한 {reco.candidates_count}개 동의 평균은 {m.show(reco.results[0].reason.candidates_mean)}이에요. 계약하기 전에 가게 주소가 구역 안인지 꼭 확인하세요.</p>
      {credit}
    </Screen>
  );

  if (id === "dong") {
    const r = reco.results.find((x) => x.dong_code === spot.dong_code);
    return (
      <Screen title={`${spot.dong_name}은 이래요`}
        acts={<><Btn onClick={() => go("budget")}>이 동네 매물 보기</Btn><Alt onClick={back}>다른 동네 보기</Alt></>}>
        <ul className="rows">
          {([["거리", spot.dist_km + "km"], ["같은 업종", (spot.sub_counts[industry] ?? 0) + "곳"], ["전체 점포", spot.total_stores.toLocaleString() + "곳"], ["재개발 구역", spot.redev_overlap === null ? "미확인" : spot.redev_overlap ? spot.redev_names.join(", ") : "없음"]] as const).map(([k, v]) => <li key={k}><span>{k}</span><strong>{v}</strong></li>)}
        </ul>
        {r?.widened_to_mid && <p className="small">같은 업종이 5곳이 안 됩니다. {r.mid_name} 전체로 넓히면 {r.mid_count}곳입니다.</p>}
        {r && <p className="small">조건 점수 {r.t_score.toFixed(1)} (평균이 50)</p>}
        <p className="small">직선으로 잰 거리예요. 꼭 직접 가 보고 정하세요.</p>
      </Screen>
    );
  }

  if (id === "compare") return (
    <Screen title="동네를 비교해요" acts={<Btn onClick={() => go("budget")}>매물 보러 가기</Btn>} links={<Go onClick={back}>더 자세히 보기</Go>}>
              <h2>나란히 비교</h2>
              <div className="scroll" tabIndex={0} role="region" aria-label="동네 비교표">
                <table>
                  <thead><tr><th scope="col">항목</th>{cols.map((d, k) => <th scope="col" key={d.dong_code}>{d.dong_name}{k === 0 && <small>지금 동네</small>}</th>)}</tr></thead>
                  <tbody>
                    <tr><th scope="row">거리</th>{cols.map((d) => <td key={d.dong_code}>{d.dist_km}km</td>)}</tr>
                    <tr><th scope="row">같은 업종</th>{cols.map((d) => <td key={d.dong_code}>{d.sub_counts[industry] ?? 0}곳</td>)}</tr>
                    <tr><th scope="row">같은 업종 비중</th>{cols.map((d) => <td key={d.dong_code}>{pct((d.sub_counts[industry] ?? 0) / d.total_stores)}</td>)}</tr>
                    <tr><th scope="row">{mid} 전체</th>{cols.map((d) => <td key={d.dong_code}>{d.mid_counts[mid] ?? 0}곳</td>)}</tr>
                    <tr><th scope="row">전체 점포</th>{cols.map((d) => <td key={d.dong_code}>{d.total_stores.toLocaleString()}곳</td>)}</tr>
                    <tr><th scope="row">{table.meta.school_radius_km}km 안 학교</th>{cols.map((d) => <td key={d.dong_code}>{d.schools.count}곳</td>)}</tr>
                    <tr><th scope="row">{table.meta.school_radius_km}km 안 학생</th>{cols.map((d) => <td key={d.dong_code}>{d.schools.students.toLocaleString()}명</td>)}</tr>
                    <tr><th scope="row">하루 방문인구</th>{cols.map((d) => <td key={d.dong_code}>{d.visit_pop === null ? "모름" : Math.round(d.visit_pop).toLocaleString() + "명"}</td>)}</tr>
                    <tr><th scope="row">재개발 구역</th>{cols.map((d) => <td key={d.dong_code}>{d.redev_overlap === null ? "미확인" : d.redev_overlap ? "있음" : "없음"}</td>)}</tr>
                  </tbody>
                </table>
              </div>
              <p className="small">학교와 가까운 곳에는 열 수 없는 업종이 있을 수 있습니다. 계약하기 전에 교육지원청에 확인하세요.</p>
              <div className="field"><label className="label" htmlFor="ex">생각해 둔 동네 넣어 보기 (세 곳까지)</label>
                <select id="ex" value="" disabled={extra.length >= 3} onChange={(e) => set({ extra: [...extra, e.target.value] })}><option value="">고르기</option>{table.dongs.filter((d) => d.dong_code !== home.dong_code && !cols.includes(d)).map((d) => <option key={d.dong_code} value={d.dong_code}>{d.gu} {d.dong_name}</option>)}</select>
                <p className="small" aria-live="polite">{extra.length > 0 && `위 비교표 오른쪽에 ${extra.length}곳을 넣었습니다.`}</p>
                {extra.length > 0 && <button className="plain" onClick={() => set({ extra: [] })}>넣은 동네 빼기</button>}</div>
      {credit}
    </Screen>
  );

  if (id === "budget") return (
    <Screen title="예산을 적어 주세요" lead="지도에서 맞출 조건을 알려 드려요."
      acts={<Btn onClick={() => go("listing")}>다음</Btn>} links={<Go onClick={() => { set({ deposit: "", rent: "" }); go("listing"); }}>건너뛰기</Go>}>
      <div className="field"><label className="label" htmlFor="ld">매물을 볼 동네</label>
        <select id="ld" value={spot.dong_code} onChange={(e) => set({ pick: e.target.value })}>{cols.slice(1).map((d) => <option key={d.dong_code} value={d.dong_code}>{d.gu} {d.dong_name}</option>)}</select></div>
      <div className="field"><label className="label" htmlFor="dp">보증금 한도 (만 원)</label>
        <input id="dp" type="text" inputMode="numeric" maxLength={7} value={deposit} onChange={(e) => set({ deposit: e.target.value.replace(/\D/g, "") })} placeholder="예: 3000" /></div>
      <div className="field"><label className="label" htmlFor="rt">월세 한도 (만 원)</label>
        <input id="rt" type="text" inputMode="numeric" maxLength={5} value={rent} onChange={(e) => set({ rent: e.target.value.replace(/\D/g, "") })} placeholder="예: 150" /></div>
    </Screen>
  );

  return (
    <Screen title={`${spot.dong_name} 상가를 볼까요?`} lead="네이버부동산이 새 창으로 열려요."
      acts={<><a className="primary" href={landUrl(spot.lat, spot.lng)} target="_blank" rel="noreferrer">네이버부동산에서 보기 (새 창)</a><Alt onClick={back}>다른 동네 보기</Alt></>}
      links={<Go onClick={() => go("start")}>처음으로</Go>}>
      {spot.redev_overlap && <p className="error">이 동네에도 재개발 구역이 있습니다: {spot.redev_names.join(", ")}. 가게 주소가 구역 안인지 먼저 확인하세요.</p>}
      <p className="notice">상가와 월세는 맞춰 두었어요. {budget ? <>열린 지도에서 &ldquo;가격&rdquo;을 눌러 <strong>{budget}</strong>로 맞춰 보세요.</> : "예산을 적으면 지도에서 맞출 조건을 알려 드려요."}</p>
      <p className="small">매물 정보는 네이버부동산에서 제공합니다. 이미 나간 매물일 수 있으니 중개사에게 확인하세요.</p>
    </Screen>
  );
}
