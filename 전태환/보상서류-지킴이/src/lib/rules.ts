import { DOCS, KINDS, type DocKind, type Fields } from "./docs";

export type Level = "fix" | "check" | "ok";
export interface Finding { id: string; level: Level; title: string; body: string; quotes: { doc: DocKind; key: string; text: string }[]; ask?: string; /** 개인정보를 뺀 문장 */ askSafe?: string }
export type All = Record<DocKind, Fields>;

const LAW = {
  date: { label: "영업손실 기준일: 도시정비법 시행령 제54조 제3항 (생활법령정보)", url: "https://www.easylaw.go.kr/CSA/template/hwp/csm/1168/3-2-3-6/parsed/content.view.html" },
};
export const SOURCES = [LAW.date, { label: "토지보상법 시행규칙 제45조 (국토교통부 안내)", url: "https://www.molit.go.kr/wrocm/USR/WPGE0201/m_24311/DTL.jsp" },
  { label: "촉진지구 기준일: 법제처 법령해석", url: "https://opinion.lawmaking.go.kr/nl4li/lsItptEmp/450377?mode=all" },
  { label: "2012년 8월 2일 전 공고: 판례 해설", url: "http://www.arunews.com/news/articleView.html?idxno=23659" }];
/** 이날 전에 공람공고를 한 구역은 사업시행인가 고시일을 기준으로 본 판례가 있다. */
const OLD_NOTICE = "2012-08-02";
export type Answer = "yes" | "no" | "unknown";
export interface Answers { permit: Answer; illegal: Answer }
const isRoad = (s: string) => /(로|길)\s*\d/.test(s);
const yearBefore = (d: string) => `${+d.slice(0, 4) - 1}${d.slice(4)}`;

const squash = (s: string) => s.replace(/부산광역시|부산시/g, "부산").replace(/[\s,.()]/g, "");
const ko = (d: string) => { const [y, m, dd] = d.split("-"); return `${y}년 ${+m}월 ${+dd}일`; };

/** 판정은 AI가 아니라 정해진 규칙이 한다. 보상 여부는 단정하지 않는다. */
export function check(all: All, quotes: All, today: string, ans: Answers = { permit: "unknown", illegal: "unknown" }, skipped: DocKind[] = []): Finding[] {
  const out: Finding[] = [];
  const q = (doc: DocKind, key: string) => ({ doc, key, text: quotes[doc][key] || all[doc][key] || "(읽지 못함)" });
  const { notice: n, biz: b, lease: l } = all;

  const missing = KINDS.filter((k) => !skipped.includes(k)).flatMap((k) => DOCS[k].fields.filter(([f]) => !all[k][f]?.trim()).map(([, name]) => `${DOCS[k].name}의 ${name}`));
  for (const k of skipped) out.push({ id: `no-${k}`, level: "fix", title: `${DOCS[k].name}${k === "notice" ? "이" : k === "biz" ? "이" : "가"} 없어요`,
    body: { notice: "조합이나 구청에 다시 달라고 하세요. 기준일과 마감일이 적혀 있어요.", biz: "세무서나 홈택스에서 다시 발급받을 수 있어요.", lease: "집주인이나 계약한 부동산에 사본이 있는지 물어보세요." }[k], quotes: [],
    ask: { notice: "영업보상 안내문을 다시 받을 수 있는지, 기준일과 제출 마감일은 언제인지 알려 주세요.", biz: "사업자등록증을 다시 발급받아 내면 되는지 알려 주세요.", lease: "임대차계약서를 찾지 못했습니다. 대신 낼 수 있는 자료가 있는지 알려 주세요." }[k] });
  if (missing.length) out.push({ id: "missing", level: "fix", title: "비어 있는 내용이 있어요", body: missing.join(", "), quotes: [],
    ask: `${missing.join(", ")}이(가) 확인되지 않습니다. 어떤 서류로 확인하면 되는지 알려 주세요.` });

  const p = squash(n.project ?? "");
  if (p) {
    if (/재건축/.test(p)) out.push({ id: "project", level: "check", title: "재건축은 영업보상 의무가 원칙적으로 없어요",
      body: "조합이 따로 정한 보상이나 이전 지원이 있는지 물어보세요.",
      quotes: [q("notice", "project")], ask: "상가 세입자에게 별도로 정한 보상이나 이전 지원이 있는지 알려 주세요." });
    else if (/가로주택|소규모|자율주택/.test(p)) out.push({ id: "project", level: "check", title: "소규모 사업은 보상 기준이 달라요",
      body: "사업 방식에 따라 보상 의무와 기준일이 달라질 수 있어요.",
      quotes: [q("notice", "project")], ask: "이 사업에서 상가 세입자 영업보상을 하는지, 기준일은 언제인지 알려 주세요." });
    else if (/재개발/.test(p)) out.push({ id: "project", level: "ok", title: "재개발 사업이에요", body: "영업보상을 확인해 볼 수 있는 사업이에요.", quotes: [q("notice", "project")] });
    else out.push({ id: "project", level: "check", title: "사업 종류를 확인하세요", body: "재개발인지 아닌지에 따라 보상이 달라져요.", quotes: [q("notice", "project")], ask: "이 사업이 재개발사업인지 확인해 주세요." });
  }

  if (/촉진/.test((n.project ?? "") + (n.zone ?? ""))) out.push({ id: "promo", level: "check", title: "촉진지구는 기준일을 한 번 더 확인하세요",
    body: "촉진지구 재개발은 '재정비촉진계획'을 주민에게 알린 공람공고일이 기준이에요.", quotes: [q("notice", "baseDate")],
    ask: "안내문의 기준일이 재정비촉진계획 수립을 위한 주민공람 공고일이 맞는지 확인해 주세요." });
  const old = !!n.baseDate && n.baseDate < OLD_NOTICE;
  if (old) out.push({ id: "old", level: "check", title: "오래된 구역이라 기준일이 다를 수 있어요",
    body: "2012년 8월 2일 전에 공람공고를 한 구역은 사업시행인가 고시일을 기준으로 본 판례가 있어요.", quotes: [q("notice", "baseDate")],
    ask: `공람공고일이 ${ko(n.baseDate)}인데, 보상 기준일을 공람공고일과 사업시행인가 고시일 중 어느 날로 보는지 알려 주세요.` });
  if (!old && b.openDate && n.baseDate) out.push(b.openDate < n.baseDate
    ? { id: "open", level: "ok", title: "기준일보다 먼저 문을 열었어요", body: `${ko(b.openDate)}에 개업했고, 기준일은 ${ko(n.baseDate)}이에요. 계속 영업했는지는 따로 확인해야 해요.`, quotes: [q("biz", "openDate"), q("notice", "baseDate")] }
    : { id: "open", level: "check", title: "개업일이 기준일보다 앞서지 않아요", body: "보상 대상인지 꼭 확인해야 해요. 그 전부터 영업했다면 증명할 자료를 찾아보세요.", quotes: [q("biz", "openDate"), q("notice", "baseDate")],
        ask: `개업일(${ko(b.openDate)})과 공람공고일(${ko(n.baseDate)})을 기준으로 보상 대상에 해당하는지 확인해 주세요.` });

  if (b.address && l.address) {
    const same = squash(b.address) === squash(l.address);
    const mixed = !same && isRoad(b.address) !== isRoad(l.address);
    out.push(mixed ? { id: "address", level: "check", title: "주소를 적은 방식이 달라요", body: "도로명과 지번은 같은 곳이어도 다르게 적혀요. 같은 곳인지 확인하세요.", quotes: [q("biz", "address"), q("lease", "address")],
          ask: `사업자등록증 주소(${b.address})와 계약서 주소(${l.address})가 도로명과 지번으로 다르게 적혀 있습니다. 같은 곳임을 보여 줄 서류가 필요한지 알려 주세요.`,
          askSafe: "사업자등록증과 계약서의 주소가 도로명과 지번으로 다르게 적혀 있습니다. 같은 곳임을 보여 줄 서류가 필요한지 알려 주세요." }
      : same ? { id: "address", level: "ok", title: "두 서류의 주소가 같아요", body: b.address, quotes: [q("biz", "address"), q("lease", "address")] }
      : { id: "address", level: "fix", title: "두 서류의 주소가 달라요", body: "같은 가게인지 증명하기 어려울 수 있어요. 어느 쪽이 맞는지 먼저 확인하세요.", quotes: [q("biz", "address"), q("lease", "address")],
          ask: `사업자등록증 주소(${b.address})와 임대차계약서 주소(${l.address})가 다릅니다. 어떤 서류로 바로잡으면 되는지 알려 주세요.`,
          askSafe: "사업자등록증과 임대차계약서의 가게 주소가 서로 다릅니다. 어떤 서류로 바로잡으면 되는지 알려 주세요." });
  }

  if (b.owner && l.tenant) out.push(squash(b.owner) === squash(l.tenant)
    ? { id: "name", level: "ok", title: "사장님 이름이 같아요", body: b.owner, quotes: [q("biz", "owner"), q("lease", "tenant")] }
    : { id: "name", level: "fix", title: "사장님 이름이 달라요", body: "가족 이름으로 계약했거나 명의가 바뀌었는지 확인하세요.", quotes: [q("biz", "owner"), q("lease", "tenant")],
        ask: `사업자등록증 대표자(${b.owner})와 임차인(${l.tenant})이 다릅니다. 추가로 필요한 서류가 있는지 알려 주세요.`,
        askSafe: "사업자등록증 대표자와 계약서의 임차인 이름이 다릅니다. 추가로 필요한 서류가 있는지 알려 주세요." });

  if (!old && l.startDate && n.baseDate && l.startDate >= n.baseDate) out.push({ id: "lease", level: "check", title: "예전 계약서도 찾아보세요",
    body: `지금 계약은 기준일 이후(${ko(l.startDate)})에 시작했어요. 기준일 전부터 장사했다면 그때 계약서가 필요할 수 있어요.`, quotes: [q("lease", "startDate"), q("notice", "baseDate")],
    ask: `현재 계약은 ${ko(l.startDate)}에 시작했습니다. 공람공고일 이전 계약서도 내야 하는지 알려 주세요.` });

  if (ans.permit !== "no") out.push({ id: "permit", level: "check", title: ans.permit === "yes" ? "영업신고증이나 허가증도 챙기세요" : "허가나 신고가 필요한 업종인지 확인하세요",
    body: "필요한 업종이면 기준일 전에 받았고, 그 내용대로 영업했어야 해요.", quotes: [], ask: ans.permit === "yes" ? "영업신고증이나 허가증도 함께 내야 하는지 알려 주세요." : undefined });
  if (ans.illegal !== "no") {
    const early = !!b.openDate && !!n.baseDate && b.openDate <= yearBefore(n.baseDate);
    out.push({ id: "illegal", level: "check", title: ans.illegal === "yes" ? "무허가 건물은 조건이 더 까다로워요" : "건물이 무허가인지 확인하세요",
      body: ans.illegal === "yes" ? `기준일 1년 전부터 사업자등록을 하고 영업했어야 해요. 적힌 개업일은 ${early ? "그보다 앞서지만, 사업자등록을 한 날도 확인하세요" : "그 조건을 채우지 못한 것으로 보여요"}.` : "건축물대장에서 볼 수 있어요. 무허가라면 조건이 달라져요.",
      quotes: ans.illegal === "yes" ? [q("biz", "openDate"), q("notice", "baseDate")] : [], ask: ans.illegal === "yes" ? "무허가 건물 세입자의 보상 조건과 필요한 자료를 알려 주세요." : undefined });
  }
  if (n.dueDate) {
    const left = Math.round((Date.parse(n.dueDate) - Date.parse(today)) / 864e5);
    out.push({ id: "due", level: left < 0 ? "fix" : left <= 7 ? "check" : "ok", title: left < 0 ? "제출 마감일이 지났어요" : left === 0 ? "오늘이 제출 마감일이에요" : `제출 마감까지 ${left}일 남았어요`, body: ko(n.dueDate), quotes: [q("notice", "dueDate")],
      ask: left < 0 ? "제출 기한이 지났는데 지금 내도 되는지 알려 주세요." : undefined });
  }
  const order: Level[] = ["fix", "check", "ok"];
  return out.sort((x, y) => order.indexOf(x.level) - order.indexOf(y.level));
}

export interface Show { name: boolean; shop: boolean; address: boolean }
export function letter(all: All, found: Finding[], off: string[] = [], show: Show = { name: true, shop: true, address: true }): string {
  const asks = found.filter((f) => f.ask && !off.includes(f.id)).map((f, i) => `${i + 1}. ${(f.id === "address" && !show.address) || (f.id === "name" && !show.name) ? f.askSafe ?? f.ask : f.ask}`);
  const who = `${all.notice.zone || "정비구역"} 상가 세입자${show.name && all.biz.owner ? ` ${all.biz.owner}` : ""}입니다.${show.shop && all.biz.shop ? ` (가게 이름: ${all.biz.shop})` : ""}`;
  return `안녕하세요. ${who}\n\n영업보상 서류를 준비하다가 ${asks.length ? "아래 내용을 확인하고 싶어 연락드립니다" : "더 필요한 서류가 있는지 여쭤봅니다"}.\n\n${asks.length ? asks.join("\n") + "\n\n" : ""}필요한 서류와 제출 방법을 알려 주시면 준비하겠습니다. 감사합니다.`;
}

/** 실제로 서로 다른 것, 아직 모르는 것, 챙길 것을 나눈다. */
export type Kind = "diff" | "unknown" | "prep";
export const kindOf = (f: Finding): Kind => (f.id === "due" || (f.level === "fix" && f.quotes.length === 2)) ? "diff" : f.id === "lease" || (f.id === "permit" && f.ask) ? "prep" : "unknown";

/** 사장님이 바로 할 수 있는 일과 준비물 */
export const TODO: Record<string, { act: string; bring?: string }> = {
  address: { act: "가게가 실제로 있는 주소가 어느 쪽인지 먼저 보세요. 틀린 서류는 고친 뒤 내는 게 좋아요.", bring: "주소를 바로잡은 서류" },
  name: { act: "명의가 바뀐 적이 있는지, 가족 이름으로 계약했는지 떠올려 보세요.", bring: "명의가 다른 이유를 보여 줄 서류" },
  lease: { act: "기준일 전에 쓴 계약서를 찾아보세요. 없으면 집주인이나 부동산에 물어보세요.", bring: "기준일 전에 쓴 옛 계약서" },
  permit: { act: "가게에 걸어 둔 영업신고증이나 허가증이 있는지 보세요.", bring: "영업신고증이나 허가증" },
  illegal: { act: "건축물대장에서 확인할 수 있어요. 정부24나 구청에 문의하세요.", bring: "건축물대장" },
  open: { act: "더 일찍 장사했다는 자료가 있는지 찾아보세요.", bring: "실제로 장사를 시작한 날을 보여 줄 자료" },
  missing: { act: "앞 단계로 돌아가 직접 적거나, 더 선명한 사진으로 다시 올려 주세요." },
  "no-notice": { act: "조합이나 구청에 안내문을 다시 달라고 하세요.", bring: "보상 안내문" },
  "no-biz": { act: "홈택스나 세무서에서 다시 발급받으세요.", bring: "사업자등록증" },
  "no-lease": { act: "집주인이나 계약한 부동산에 사본이 있는지 물어보세요.", bring: "임대차계약서" },
  project: { act: "조합에 어떤 사업인지, 상가 보상이 있는지 물어보세요." },
  promo: { act: "조합에 기준일이 맞는지 물어보세요." }, old: { act: "조합에 어느 날을 기준으로 보는지 물어보세요." },
  due: { act: "늦게 내도 되는지 조합에 바로 물어보세요." },
};
