// 지어낸 값입니다. 실제 응답이 아닙니다.
import { expect, it } from "vitest";
import { sumVisitPop, type PopRow } from "../src/visit_pop";

const dongs = [
  { dong_code: "11111111", dong_name: "가1동", gu: "가상구" },
  { dong_code: "22222222", dong_name: "나동", gu: "가상구" },
];
const row = (hname: string, hcode: string, ages: string, vpopAvg: string): PopRow => ({ stdYm: "202611", hname, hcode, ages, vpopAvg });
const good = [
  row("가상구 가1동", "1111111100", "10", "100.5"), row("가상구 가1동", "1111111100", "20", "200"),
  row("가상구 나동", "2222222200", "10", "1"), row("가상구 나동", "2222222200", "20", "2"),
];

it("연령별 방문인구를 동마다 더함", () => {
  const { values, problems } = sumVisitPop(good, dongs);
  expect([...values]).toEqual([["11111111", 300.5], ["22222222", 3]]);
  expect(problems).toEqual([]);
});
it("빠진 동, 빠진 연령, 빈 값, 다른 코드는 0이 아니라 null", () => {
  for (const rows of [good.slice(0, 2), good.slice(0, 3), [...good.slice(0, 3), row("가상구 나동", "2222222200", "20", "")],
    [...good.slice(0, 2), row("가상구 나동", "9999999900", "10", "1"), row("가상구 나동", "9999999900", "20", "2")]]) {
    const { values, problems } = sumVisitPop(rows, dongs);
    expect(values.get("22222222")).toBeNull();
    expect(problems).toHaveLength(1);
  }
});
it("똑같은 줄은 한 번만 세고, 같은 연령인데 값이 다르면 null", () => {
  const twice = sumVisitPop([...good, ...good], dongs);
  expect([...twice.values.values()]).toEqual([300.5, 3]);
  expect(twice.duplicates).toBe(4);
  const conflict = sumVisitPop([...good, row("가상구 나동", "2222222200", "20", "5")], dongs);
  expect(conflict.values.get("22222222")).toBeNull();
});
it("동 이름이 비어 있는 줄이 있어도 멈추지 않음", () => {
  const { values } = sumVisitPop([...good, { ...row("", "3333333300", "10", "1"), hname: null }], dongs);
  expect(values.get("11111111")).toBe(300.5);
});
it("합계 줄이 섞이면 두 번 세지 않게 멈춤", () => {
  expect(() => sumVisitPop([...good, row("가상구 나동", "2222222200", "전체", "3")], dongs)).toThrow("합계");
});
