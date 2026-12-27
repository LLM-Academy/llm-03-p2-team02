import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { ground, question } from "../lib/ai/ground.ts";
import { factProblems, koreanAmounts, priceProblems } from "../lib/ai/guard.ts";
import { countAiUse, STORE_DAILY_LIMIT } from "../lib/ai/limit.ts";
import { readByRules } from "../lib/ai/rules.ts";
import type { Reading } from "../lib/ai/schema.ts";
import { sign, verify } from "../lib/auth/link.ts";
import { one, query } from "../lib/db/index.ts";
import { purge } from "../lib/db/purge.ts";
import { DEMO } from "../lib/db/seed.ts";
import { DEFAULT_FORM } from "../lib/fields.ts";
import { getSheet } from "../lib/inquiry.ts";
import { runIntake } from "../lib/intake.ts";
import { fieldStates, quoteProblems, toCm, type Entry, type Intake, type Sheet } from "../lib/sheet.ts";

test("한국어 금액 읽기", () => {
  assert.ok(koreanAmounts("35만 원이에요").has(350000));
  assert.ok(koreanAmounts("3만 5천원").has(35000));
  assert.ok(koreanAmounts("3만5000원").has(35000));
  assert.ok(koreanAmounts("350,000원").has(350000));
  assert.ok(koreanAmounts("5천원").has(5000));
  assert.ok(!koreanAmounts("키 160").has(160));
});

test("상인이 말한 가격은 통과", () => {
  assert.deepEqual(priceProblems("It is 350,000 won.", "35만 원이에요"), []);
  assert.deepEqual(priceProblems("The price is KRW 350,000.", "35만원"), []);
  assert.deepEqual(priceProblems("It is ₩350,000 and takes 6 weeks.", "350,000원, 6주 걸려요"), []);
  assert.deepEqual(priceProblems("She is 160 cm tall. It takes 6 weeks.", "6주 걸려요"), []);
  assert.deepEqual(priceProblems("You get 10% off.", "10% 깎아 드려요"), []);
  assert.deepEqual(priceProblems("It is $300.", "300달러입니다"), []);
});

test("지어낸 가격은 잠금", () => {
  for (const [en, ko] of [
    ["It is 450,000 won.", "35만 원이에요"],
    ["It costs $250.", "만들 수 있어요"],
    ["It is $350,000.", "35만 원이에요"],
    ["About 350k won or USD 260.", "35만 원이에요"],
    ["It is 160 won.", "키 160이면 돼요"],
    ["It is three hundred thousand won.", "30만 원이에요"],
    ["You get 20% off.", "120% 만족하실 거예요"],
    ["The price is 300,000.", "됩니다"],
    ["We will make it free of charge.", "됩니다"],
  ]) assert.notDeepEqual(priceProblems(en, ko), [], en);
});

test("근거 없는 치수, 기간, 날짜는 잠금", () => {
  for (const [en, source] of [
    ["It takes six weeks and is 165 cm.", "6주 걸려요 165cm"], ["Ready by March 15.", "3월 15일까지 돼요"], ["Ready by 15 March.", "due 2027-03-15"],
    ["It takes one week.", "일주일 걸려요"], ["Ready by 3/15.", "3월 15일"], ["Feel free to ask. Thank you for the 2027 order.", ""], ["It takes two weeks.", "두 주 걸려요"], ["Your mother's chest in cm?", ""],
  ]) assert.deepEqual(factProblems(en, source), [], en);
  for (const [en, source] of [
    ["It takes 8 weeks.", "6주 걸려요"], ["Her chest is about 90 cm.", "키 165cm"], ["Ready by March 20.", "3월 15일까지 돼요"], ["Ready by April 15.", "3월 15일까지 돼요"], ["Within five days.", "됩니다"], ["Fifteen days.", "됩니다"], ["It takes a week.", "됩니다"], ["20 business days.", "됩니다"], ["Ready by 3/20.", "3월 15일"], ["Ready 2027-03-20.", "3월 15일"],
  ]) assert.notDeepEqual(factProblems(en, source), [], en);
});

const PROPOSAL = "I'd like a pale pink hanbok for my mother. She's 165 cm tall and lives abroad. Could I pick it up in Busan by March 15?";
const read = (text: string, more: Partial<Reading> = {}) => {
  const q = { item: "Hanbok", texts: [text], fields: DEFAULT_FORM, today: "2026-12-27", needed_by: null };
  return ground({ ...readByRules(q), ...more }, q);
};
const states = (intake: Intake, measured: Record<string, Entry> = {}, waived: string[] = []) =>
  Object.fromEntries(fieldStates({ fields: DEFAULT_FORM, intake, measured, waived }).map((f) => [f.field.key, f.status]));

test("기획안의 시연 문의: 읽은 값, 빠진 값, 질문", () => {
  const { intake } = read(PROPOSAL);
  assert.deepEqual([intake.wearer?.ko, intake.color?.ko, intake.pickup_dates, intake.said], ["어머니", "연분홍", ["2027-03-15"], [{ key: "height", value: 165, unit: "cm" }]]);
  assert.deepEqual(states(intake), { height: "provided", chest: "missing", arm: "missing" });
  assert.equal(question({ fields: DEFAULT_FORM, intake, measured: {}, waived: [] })!.reply_en, "Could you share your mother’s chest and arm length in cm or inches?");
});

test("AI가 원문에 없는 값을 내면 버림", () => {
  const { intake, dropped } = read(PROPOSAL, {
    color: { en: "ivory", ko: "상아색" }, wearer: { en: "grandmother", ko: "할머니" }, pickup_dates: [{ date: "2027-03-20", quote: "by March 15" }],
    measurements: [{ key: "chest", value: 88, unit: "cm", quote: "165 cm tall" }, { key: "arm", value: 55, unit: "cm", quote: "arm is 55 cm" }, { key: "height", value: 165, unit: "in", quote: "165 cm tall" }],
  });
  assert.equal(dropped.length, 5);
  assert.deepEqual([intake.color, intake.wearer, intake.pickup_dates, intake.said], [null, null, [], [{ key: "height", value: 165, unit: null }]]);
  for (const date of ["2027-04-15", "2027-03-32", "2030-03-15"]) assert.deepEqual(read(PROPOSAL, { pickup_dates: [{ date, quote: "by March 15" }] }).intake.pickup_dates, [], date);
  const waist = "My mother's height is 70 in Busan style. She measured it by February 30.";
  const odd = read(waist, { color: { en: "red", ko: "빨강" }, pickup_dates: [{ date: "2027-02-30", quote: "by February 30" }], measurements: [{ key: "height", value: 70, unit: "in", quote: "mother's height is 70 in Busan" }] }).intake;
  assert.deepEqual([odd.color, odd.pickup_dates, odd.said[0].unit], [null, [], null]);
});

test("AI 질문이 빠진 항목을 빼먹거나 숫자를 지어내면 정해진 문장을 씀", () => {
  const { intake } = read(PROPOSAL);
  const s = { fields: DEFAULT_FORM, intake, measured: {}, waived: [] };
  const good = { question_en: "Could you share your mother's chest and arm measurements in cm?", question_ko: "어머니의 가슴둘레와 팔 길이를 cm로 알려 주시겠어요?" };
  assert.equal(question(s, good, PROPOSAL)!.reply_en, good.question_en);
  for (const question_en of ["Could you share her chest in cm?", "Is her chest 88 cm and her arm 55 cm?", "It costs $300. Could you share chest and arm?"])
    assert.match(question(s, { ...good, question_en }, PROPOSAL)!.reply_en, /^Could you share your mother’s chest and arm length/);
});

test("단위 없음, 서로 다른 값, 인치, 보류, 없이 진행", () => {
  assert.equal(states(read("Her height is 165").intake).height, "unit");
  assert.equal(states(read("Her height is 165 cm. Sorry, height 170 cm").intake).height, "conflict");
  assert.equal(states(read("Her height is 165. Her height is 165 cm.").intake).height, "provided"); // 단위를 묻는 글에 답한 경우
  assert.equal(states(read("She is 5'5 tall").intake).height, "provided");
  const { intake } = read(PROPOSAL);
  assert.equal(states(intake, { height: { value: 65, unit: "in" } }).height, "provided"); // 165.1cm
  assert.equal(states(intake, { height: { value: 160, unit: "cm" } }).height, "conflict");
  assert.equal(states(intake, { height: { value: 160, unit: "cm", again: true } }).height, "provided");
  assert.equal(states(intake, { arm: { cannot: true } }).arm, "held");
  assert.equal(states(intake, { arm: { cannot: true } }, ["arm"]).arm, "waived");
  assert.equal(toCm(34.5, "in"), 87.6);
});

test("치수가 덜 찼거나 번역이 없으면 견적을 보낼 수 없음", () => {
  const { intake } = read(PROPOSAL);
  const s = { fields: DEFAULT_FORM, intake, measured: {}, waived: [], can_make: true, fabric_ko: "연분홍 비단", note_ko: "", price_krw: 450000, due_date: "2027-03-10", translation: { fabric_en: "Pale pink silk", note_en: "", back_ko: "" } } as unknown as Sheet;
  assert.equal(quoteProblems(s).length, 2);
  const full = { ...s, waived: ["chest", "arm"] };
  assert.deepEqual(quoteProblems(full), []);
  assert.equal(quoteProblems({ ...full, translation: null }).length, 1);
  assert.equal(quoteProblems({ ...full, translation: { fabric_en: "Silk, $300", note_en: "Ready by March 20.", back_ko: "" } }).length, 2);
});

test("전용 링크는 종류와 번호가 모두 맞아야 열림", () => {
  const token = sign("wearer", "abc");
  assert.equal(verify("wearer", token), "abc");
  assert.equal(verify("inquiry", token), null);
  assert.equal(verify("wearer", token.replace("abc", "abd")), null);
  assert.equal(verify("wearer", "abc."), null);
  assert.equal(verify("wearer", undefined), null);
});

test("정리하는 사이 다른 정리가 끝나면 덮어쓰지 않고, 새 글을 다시 읽음", async () => {
  process.env.LOCAL_DB_DIR = "memory://";
  await query("insert into messages (inquiry_id, answer_ko, reply_en, approved_at, from_customer) values ($1, '', 'Sorry, his chest is 110 cm.', now(), true)", [DEMO.quoted]);
  const before = (await getSheet(DEMO.quoted))!;
  await runIntake(DEMO.quoted);
  const after = (await getSheet(DEMO.quoted))!;
  assert.deepEqual([after.version, after.merchant_confirmed_at], [before.version + 1, null]);
  assert.equal(fieldStates(after).find((f) => f.field.key === "chest")!.status, "conflict");
  await runIntake(DEMO.quoted);
  assert.equal((await getSheet(DEMO.quoted))!.version, after.version);
});

test("찾는 날에서 14일이 지나야 지우고, 기한이 지나면 지우기 전에도 안 열림", async () => {
  process.env.LOCAL_DB_DIR = "memory://";
  const demo = (await getSheet(DEMO.inquiry))!;
  assert.equal(new Date(demo.delete_after).getTime() - new Date(demo.intake!.pickup_dates[0]).getTime(), 14 * 86400_000);
  assert.deepEqual(await purge(query), { cards: 0, inquiries: 0 });
  await query("update inquiries set delete_after = current_date - 1 where id = $1", [DEMO.inquiry]);
  assert.equal(await getSheet(DEMO.inquiry), undefined);
  assert.deepEqual(await purge(query), { cards: 0, inquiries: 1 });
  assert.equal(await one("select 1 as ok from messages where inquiry_id = $1", [DEMO.inquiry]), undefined);
});

test("schema.sql은 두 번 실행해도 되고, 옛 주문서가 있으면 지우지 않고 멈춤", async () => {
  const db = new PGlite();
  const sql = await readFile("supabase/schema.sql", "utf8");
  await db.exec(sql); await db.exec(sql);
  await db.exec("create table orders (id int); insert into orders values (1)");
  await assert.rejects(db.exec(sql), /옛 주문서/);
  await db.close();
});

test("가게마다 하루 AI 횟수를 막음", async () => {
  await query("insert into usage (key, count) values ($1, $2)", [`ai:${DEMO.store}`, STORE_DAILY_LIMIT - 1]);
  await countAiUse(DEMO.store);
  await assert.rejects(countAiUse(DEMO.store), /모두 썼습니다/);
  await countAiUse(DEMO.otherStore);
});

test("가게 링크 숫자를 올리면 옛 링크만 막힘", () => {
  const old = sign("store", DEMO.store, 1);
  assert.equal(verify("store", old, 1), DEMO.store);
  assert.equal(verify("store", old, 2), null);
  assert.equal(verify("store", sign("store", DEMO.store, 2), 2), DEMO.store);
});
