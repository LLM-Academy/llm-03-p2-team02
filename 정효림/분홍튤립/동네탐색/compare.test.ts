import test from "node:test";
import assert from "node:assert/strict";
import { compare, loadLocal, type Request } from "./compare.ts";

const data = await loadLocal();
const query: Request = { industry: "김밥/만두/분식", km: 3, priority: ["초등학생", "동종점포적음"] };

test("62개 동의 학교와 고령인구 연결 및 우선순위 변경", () => {
  assert.equal(new Set(data.rows.map(d => d.dong_code)).size, 62);
  assert.ok(data.rows.every(d => Number.isFinite(d.seniors) && Number.isFinite(d.elementary)));
  const first = compare(data, query);
  assert.equal(first.total, 5);
  assert.deepEqual(first.top.map(d => d.name), ["좌1동", "좌2동", "우3동"]);
  assert.deepEqual(compare(data, {...query, priority: ["동종점포적음","초등학생"]}).top.map(d=>d.name), ["좌3동","좌4동","우3동"]);
});

test("동점이면 점포 수로 비교하고, 미확인·겹침·출발동·누락을 제외한다", () => {
  const rows = Array.from({length:6}, (_,i) => ({
    ...data.rows[0], dong_code: i === 5 ? data.origin : String(i), dist_km: 1,
    elementary: 200, redev_overlap: i === 2 ? null : i === 3 ? true : false,
    sub_counts: i === 4 ? {} : { [query.industry]: i === 0 ? 10 : 0 }
  }));
  const r = compare({...data, rows}, query);
  assert.deepEqual(r.top.map(d=>d.code), ["1","0"]);
  assert.equal(r.missing,1);
  assert.ok(r.question);
});

test("반경을 자동으로 늘리지 않고 모순되는 조건은 거절한다", () => {
  assert.equal(compare(data,{...query,km:0.1}).total,0);
  assert.throws(()=>compare(data,{...query,priority:["동종점포많음","동종점포적음"]}), /우선순위/);
});
