/** 단계 사이에 오가는 값. 단계마다 결과를 따로 남겨서 어디서 틀렸는지 볼 수 있게 한다. */
export interface Msg { id: number; date: string; time: string; who: string; text: string }
export type Item = "rent" | "deposit" | "end";
/** set: 얼마로, cut/raise: 얼마만큼, free: 안 받음, extend: 몇 달 연장 */
export type Mode = "set" | "cut" | "raise" | "free" | "extend";
export type Status = "agreed" | "waiting" | "refused";
/** AI(또는 규칙)가 대화에서 찾은 것. 계산은 하지 않는다. */
export interface Raw { item: Item; mode: Mode; amount: number; /** 원, 퍼센트, 달 수 */ unit: "won" | "%" | "month"; /** 끝나는 날을 바로 말했을 때 */ date: string; start: string; until: string; status: Status; ids: number[] }
/** 코드가 원문과 맞춰 보고 계산까지 끝낸 것 */
export interface Change extends Raw { key: string; before: string; after: string; /** 두 방법(AI와 규칙)이 같은 답을 냈는지 */ sure: boolean; /** 정해진 달까지만 */ temp: boolean }
export interface Lease { landlord: string; tenant: string; address: string; deposit: string; rent: string; startDate: string; endDate: string }
export interface Biz { shop: string; owner: string; address: string }
export interface Diff { id: "address" | "name"; title: string; lease: string; biz: string }
/** 다음에 할 일. 우승작 ITSM의 세 갈래(끝냄, 멈추고 묻기, 제안)를 그대로 썼다. */
export type Outcome = "none" | "ask" | "propose";
