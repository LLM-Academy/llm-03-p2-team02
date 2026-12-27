// 앱을 켜 둔 채 실행하는 전체 흐름 시험입니다: npm run dev 다음 다른 창에서 npm run test:flow
// 예시 데이터에 시험 문의가 추가됩니다. 공개 서버에는 실행하지 마세요. AI 키가 없는 연습 상태를 기준으로 합니다.
import assert from "node:assert/strict";
import { sign } from "../lib/auth/link.ts";
import { DEMO } from "../lib/db/seed.ts";

const base = process.env.BASE ?? "http://localhost:3000";
assert.match(base, /^http:\/\/(localhost|127\.0\.0\.1):/, "내 컴퓨터에서만 실행하세요.");
const shop = { cookie: `store=${sign("store", DEMO.store, 1)}` };
const other = { cookie: `store=${sign("store", DEMO.otherStore, 1)}` };

async function call(path, body, headers = {}, method = "POST") {
  const r = await fetch(base + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json() };
}
/** 화면의 글자만. React가 글자 사이에 넣는 표시와 태그를 뺀다. */
const page = async (path, headers = {}) => {
  const r = await fetch(base + path, { headers, redirect: "manual" });
  const html = await r.text();
  return { status: r.status, html, text: html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<!--.*?-->/g, "").replace(/<[^>]+>/g, "|").replace(/\|+/g, "|").replaceAll("&#x27;", "'") };
};
const ok = (r) => { assert.equal(r.status, 200, JSON.stringify(r.body)); return r.body; };
const has = (text, ...parts) => parts.forEach((p) => assert.ok(text.includes(p), `없음: ${p}\n${text.slice(0, 3000)}`));
async function until(path, headers, part) {
  for (let i = 0; i < 40; i++) {
    const p = await page(path, headers);
    if (p.text.includes(part)) return p;
    await new Promise((r) => setTimeout(r, 250));
  }
  assert.fail(`기다려도 나오지 않음: ${part}`);
}
const person = { "x-forwarded-for": `test-${Date.now()}` };
const step = (s) => console.log("✔", s);

// 1. 기획안 2쪽의 문의를 그대로 보낸다.
const ask = { store_id: DEMO.store, email: "test@example.com", item: "Custom hanbok", needed_by: "", question: "I'd like a pale pink hanbok for my mother. She's 165 cm tall and lives abroad. Could I pick it up in Busan by March 15?", consent: true };
assert.equal((await call("/api/inquiries", { ...ask, consent: false }, person)).status, 400);
assert.equal((await call("/api/inquiries", { ...ask, email: "x" }, person)).status, 400);
const { link } = ok(await call("/api/inquiries", ask, person));
const buyer = link.split("/q/")[1];
const id = buyer.split(".")[0];
const wearer = sign("wearer", id);
const api = (what) => `/api/inquiries/${id}${what}`;
const desk = `/merchant/inquiries/${id}`;
const first = await until(link, {}, "Pale pink");
has(first.text, "In consultation", "Wearer|착용자|Mother|어머니|Provided", "Color|희망 색상|Pale pink|연분홍|Fabric pending", "Height|키|165 cm|Provided|고객 입력", "Chest|가슴둘레|Ask wearer|가족에게 입력 요청|Missing|값 없음",
  "Arm length|팔 길이|Ask wearer|가족에게 입력 요청|Missing", "Pickup|수령|By ", "Busan", "Requested|희망일", "Price and date|가격과 납기|Shop review|상인이 검토 후 입력|Pending|미확정");
step("기획안의 문의가 두 언어 주문서 일곱 줄로 정리됨");

// 2. AI 질문은 상인이 승인해야 나간다.
const QUESTION = "Could you share your mother’s chest and arm length in cm or inches?";
assert.ok(!first.text.includes(QUESTION));
const board = await page(desk, shop);
has(board.text, QUESTION, "빠진 것을 물어봐 주세요");
const draftId = async () => (await page(desk, shop)).html.match(/message_id\\?":\\?"([0-9a-f-]{36})/)?.[1];
const q1 = await draftId();
assert.equal((await call(api("/approve"), { message_id: q1 })).status, 401);
assert.equal((await call(api("/approve"), { message_id: q1 }, other)).status, 404);
ok(await call(api("/approve"), { message_id: q1 }, shop));
has((await page(link)).text, QUESTION);
step("빠진 치수를 묻는 질문은 상인이 승인한 뒤에만 보임");

const draft = { answer_ko: "네, 35만 원이에요" };
for (const reply_en of ["It is $999.", "It takes 8 weeks.", "Ready by March 20."]) {
  const { message_id } = ok(await call(api("/draft"), { ...draft, reply_en: `BADFACT ${reply_en}` }, shop));
  assert.equal((await call(api("/approve"), { message_id }, shop)).status, 409, reply_en);
}
assert.ok(!(await page(link)).text.includes("BADFACT"));
const help = ok(await call(api("/draft"), { answer_ko: "팔을 내리고 재 주세요", reply_en: "SHOPHELP Keep your arm down.", for_wearer: true }, shop)).message_id;
assert.ok(!(await page(`/w/${wearer}`)).text.includes("SHOPHELP"));
ok(await call(api("/approve"), { message_id: help }, shop));
ok(await call(api("/answer"), { token: buyer, text: "BUYERHELP Ask Uncle Joe to help.", for_wearer: true }));
step("지어낸 가격, 기간, 날짜는 승인이 막히고, 재는 법 설명은 승인한 뒤 보임");

// 3. 착용자 화면과 입력
const w = await page(`/w/${wearer}`);
has(w.text, "SHOPHELP", "BUYERHELP", "Wrap the tape around the fullest part", "165 cm");
for (const secret of ["test@example.com", "350,000", QUESTION, buyer]) assert.ok(!w.html.includes(secret), secret);
const enter = (values, more = {}) => call(api("/measure"), { token: wearer, values, note: "", consent: true, ...more });
assert.equal((await enter({ chest: { value: 88, unit: "cm" } }, { consent: false })).status, 400);
assert.equal((await enter({ chest: { value: 88 } })).status, 400);
assert.equal((await enter({ chest: { value: 880, unit: "cm" } })).status, 400);
assert.equal((await enter({ chest: { value: 88, unit: "cm" } }, { token: buyer })).status, 403);
assert.equal((await enter({ chest: { value: 88, unit: "cm" } }, { token: sign("wearer", DEMO.conflict) })).status, 403);
assert.equal(ok(await enter({ height: { value: 160, unit: "cm" }, chest: { value: 34.5, unit: "in" }, arm: { cannot: true } })).open, 2);
has((await page(link)).text, "165 cm / 160 cm|Check again|재확인 필요", "34.5 in|Provided", "Hard to measure|재기 어려움|On hold|보류");
has((await page(`/w/${wearer}`)).text, "please check again");
has((await page(desk, shop)).text, "We read 165 cm and 160 cm for the height. Which one is right?");
step("착용자 화면에 이메일·가격 없음, 단위 없으면 거절, 다른 값은 재확인, 못 재면 보류");

// 4. 견적
const version = async () => Number((await page(desk, shop)).html.match(/\\"version\\":(\d+)/)[1]);
const quote = { can_make: true, fabric_ko: "연분홍 비단", price_krw: 350000, due_date: "2027-03-10", note_ko: "", waived: [] };
assert.equal((await call(api(""), { ...quote, version: await version() }, undefined, "PATCH")).status, 401);
assert.equal((await call(api(""), { ...quote, version: await version() }, other, "PATCH")).status, 404);
assert.equal((await call(api(""), { ...quote, can_make: undefined, version: await version() }, shop, "PATCH")).status, 400);
assert.equal((await call(api(""), { ...quote, version: 999 }, shop, "PATCH")).status, 409);
let v = ok(await call(api(""), { ...quote, version: await version() }, shop, "PATCH")).version;
assert.equal((await call(api("/confirm"), { version: v }, shop)).status, 409);
v = ok(await call(api(""), { ...quote, waived: ["arm"], version: v }, shop, "PATCH")).version;
assert.equal((await call(api("/confirm"), { version: v }, shop)).status, 409);
assert.equal(ok(await enter({ height: { value: 160, unit: "cm", again: true }, chest: { value: 34.5, unit: "in" }, arm: { cannot: true } })).open, 0); // 팔 길이는 상인이 없이 진행하기로 함
v = await version();
const hidden = await page(link);
assert.ok(!hidden.html.includes("350,000") && !hidden.html.includes("350000") && hidden.text.includes("Pending"));
assert.equal((await call(api("/confirm"), { version: v, token: buyer })).status, 409);
ok(await call(api("/confirm"), { version: v }, shop));
has((await page(link)).text, "350,000", "Set by shop", "In consultation", "Shop confirmed", "Buyer not yet");
step("치수가 확실하지 않으면 견적을 못 보내고, 상인 확인 전에는 가격이 손님에게 안 감");

// 견적을 받은 구매자가 고쳐 달라고 쓰면, 상인이 읽고 다시 보내기 전에는 확정되지 않는다.
ok(await call(api("/answer"), { token: buyer, text: "Please make the sleeves looser.", for_wearer: false }));
const fresh = (await page(desk, shop)).text;
has(fresh, "손님 글을 읽고 견적을 다시 확인해 주세요");
assert.ok(fresh.indexOf("Please make the sleeves looser.") < fresh.indexOf("맞아요, 견적 보내기"));
assert.equal((await call(api("/confirm"), { version: v, token: buyer })).status, 409);
assert.equal((await call(api("/confirm"), { version: await version(), token: buyer })).status, 409);
assert.ok(!(await page(link)).html.includes("350,000"));
v = await version();
ok(await call(api("/confirm"), { version: v }, shop));
step("견적 뒤에 온 구매자의 글은 확인을 풀고, 상인이 다시 보내야 확정할 수 있음");

// 5. 바뀌면 다시 확인
ok(await enter({ height: { value: 160, unit: "cm" }, chest: { value: 36, unit: "in" }, arm: { value: 54, unit: "cm" } })); // 이미 다시 잰 키는 그대로 인정
assert.equal((await call(api("/confirm"), { version: v, token: buyer })).status, 409);
assert.ok(!(await page(link)).html.includes("350,000"));
v = await version();
ok(await call(api("/confirm"), { version: v }, shop));
assert.equal((await call(api("/confirm"), { version: v, token: wearer })).status, 403);
ok(await call(api("/confirm"), { version: v, token: buyer }));
const done = await page(link);
has(done.text, "|Confirmed|", "Buyer confirmed", "350,000");
assert.ok(!done.text.includes("In consultation"));
assert.equal((await enter({ chest: { value: 90, unit: "cm" } })).status, 409);
step("치수를 고치면 확인이 풀리고, 양쪽이 확인해야 확정되며, 확정 뒤에는 치수가 잠김");

v = ok(await call(api(""), { ...quote, price_krw: 360000, version: v }, shop, "PATCH")).version;
has((await page(link)).text, "In consultation");
ok(await call(api(""), { can_make: false, version: v }, shop, "PATCH"));
has((await page(link)).text, "Cannot be made");
ok(await call(api("/answer"), { token: buyer, text: "Could you use another fabric?", for_wearer: false }));
has((await page(link)).text, "In consultation");
step("상인이 확정한 주문을 고치면 상담 중으로 돌아가고, 거절 뒤 온 글은 상담을 다시 엶");

// 6. 가게마다 다른 양식
const guide = { fields: [{ key: "height", ko: "키", how_ko: "버선을 신고 잽니다." }, { ko: "저고리 길이", how_ko: "목 뒤 뼈부터 허리까지 잽니다." }] };
assert.equal((await call("/api/form", guide, undefined, "PUT")).status, 401);
assert.equal((await call("/api/form", { fields: [] }, shop, "PUT")).status, 400);
assert.equal(ok(await call("/api/form", guide, other, "PUT")).count, 2);
has((await page("/merchant/form", other)).text, "저고리 길이", "목 뒤 뼈부터 허리까지 잽니다.");
assert.ok(!(await page("/merchant/form", shop)).text.includes("저고리 길이"));
has((await page(`/w/${sign("wearer", DEMO.otherInquiry)}`)).text, "Waist", "Skirt length");
const mine = ok(await call("/api/inquiries", { ...ask, store_id: DEMO.otherStore }, person)).link;
has((await until(mine, {}, "Pale pink")).text, "저고리 길이");
step("양식은 가게마다 다르고, 고쳐도 이미 온 주문의 양식은 그대로");

const burst = await Promise.all(Array.from({ length: 12 }, () => call("/api/inquiries", ask, person)));
assert.equal(burst.filter((r) => r.status === 200).length, 3);
step("12건을 한꺼번에 보내도 한 사람은 1시간에 5건까지만 저장");

// 7. 지우기
assert.equal((await call(api(""), {}, undefined, "DELETE")).status, 401);
assert.equal((await call(api(""), {}, other, "DELETE")).status, 404);
assert.equal((await call(api(""), {}, shop, "DELETE")).status, 200);
for (const p of [link, `/w/${wearer}`]) assert.equal((await page(p)).status, 404, p);
assert.equal((await call(api("/answer"), { token: buyer, text: "hello", for_wearer: false })).status, 404);
assert.equal((await page("/api/cron/purge")).status, 401);
assert.equal((await page("/api/cron/purge", { authorization: "Bearer undefined" })).status, 401);
if (process.env.CRON_SECRET) assert.equal((await page("/api/cron/purge", { authorization: `Bearer ${process.env.CRON_SECRET}` })).status, 200);
step("지우면 두 링크가 모두 닫히고, 자동 삭제는 비밀값이 맞아야 실행");

// 8. 접근 제한과 후속 단계
for (const p of ["/merchant", "/merchant/inquiries", `/merchant/inquiries/${DEMO.inquiry}`, "/merchant/form"]) assert.ok(!(await page(p)).html.includes("guest1@example.com"), p);
for (const p of [`/q/${DEMO.inquiry}`, `/q/${sign("wearer", DEMO.inquiry)}`, `/w/${sign("inquiry", DEMO.inquiry)}`]) assert.equal((await page(p)).status, 404, p);
assert.equal((await page(`/merchant/inquiries/${DEMO.inquiry}`, other)).status, 404);
assert.equal((await call("/api/inquiries/not-an-id/confirm", { version: 1 }, shop)).status, 404);
for (const p of ["/merchant/listings", "/merchant/cards", `/c/${sign("card", DEMO.card)}`]) assert.equal((await page(p, shop)).status, 404, p);
for (const p of ["/api/listings", "/api/cards"]) assert.equal((await call(p, {}, shop)).status, 404, p);
step("링크 없는 사람, 틀린 링크, 다른 가게 차단. 후속 단계(글, 한복 카드)는 닫혀 있음");
console.log("모두 통과");
