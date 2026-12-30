import { sayDate } from "./1-read";
import { NAME, say } from "./3-check";
import type { Answers } from "./4-ask";
import type { Biz, Change, Diff, Lease, Msg } from "./types";
/* 5단계 초안: 확인이 끝난 값만 정해진 글에 넣는다. AI가 새 숫자를 써넣을 자리가 없다. */
export type ActionId = "message" | "paper" | "report";
export interface Draft { id: ActionId; title: string; why: string; does: string; text: string; from: number[] }
const line = (c: Change) => `${NAME[c.item]}: ${say(c.item, c.before)} → ${say(c.item, c.after)}${c.start ? ` (${sayDate(c.start)}부터${c.until ? c.until === c.start ? " 한 달" : ` ${sayDate(c.until)}까지` : ""})` : ""}`;
const said = (cs: Change[], ms: Msg[]) => [...new Set(ms.filter((m) => cs.some((c) => c.ids.includes(m.id))).map((m) => m.date))].map((d) => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`).join(", ");
export function drafts(cs: Change[], ds: Diff[], a: Answers, lease: Lease, biz: Biz, ms: Msg[], today: string): Draft[] {
  const out: Draft[] = [], ids = [...new Set(cs.flatMap((c) => c.ids))], shop = biz.shop || "가게 이름", addr = ds.some((d) => d.id === "address") ? (a.right === "lease" ? lease.address : a.right === "biz" ? biz.address : "(맞는 주소를 확인한 뒤 적기)") : lease.address || biz.address || "(가게 주소)";
  if (cs.length) {
    out.push({ id: "message", title: "집주인에게 보낼 확인 문자", why: "대화 속 약속을 한 번 더 분명하게 남겨요.", does: "글이 복사돼요. 보내는 건 직접 해요.", from: ids,
      text: `안녕하세요. ${shop}입니다.\n${said(cs, ms)}에 카톡으로 이야기한 내용을 한 번 더 확인하고 싶어 연락드려요.\n\n${cs.map((c) => `- ${line(c)}`).join("\n")}\n\n맞으면 "맞습니다"라고 답장 부탁드려요.\n나중에 헷갈리지 않게 변경 계약서도 한 장 쓰고 싶은데, 언제가 편하세요?` });
    out.push({ id: "paper", title: "변경 계약서 초안", why: "세무서에 정정 신고를 할 때 바뀐 계약서가 필요할 수 있어요.", does: "글이 복사돼요. 인쇄해서 두 분이 서명해야 해요.", from: ids,
      text: `상가 임대차 변경 계약서 (초안)\n\n가게 주소: ${addr}\n임대인: ${lease.landlord || "(집주인 이름)"}\n임차인: ${lease.tenant || biz.owner || "(사장님 이름)"}\n${lease.startDate ? `처음 계약: ${sayDate(lease.startDate)} 시작\n` : ""}\n두 사람은 처음 계약에서 아래 내용을 바꾸기로 한다.\n\n${cs.map((c, i) => `${i + 1}. ${line(c)}`).join("\n")}\n\n그 밖의 내용은 처음 계약과 같다.\n\n작성일:        년    월    일\n임대인:                    (서명)\n임차인:                    (서명)` });
  }
  const fix = ds.some((d) => d.id === "address") && a.right === "lease", rep = cs.length > 0 && a.reported !== "yes";
  if (fix || rep) out.push({ id: "report", title: "정정 신고에 적을 내용", why: rep ? "보증금, 월세, 계약기간이 바뀌면 사업자등록 정정 신고를 해야 해요." : "사업자등록증 주소가 실제 가게 주소와 달라요.", does: "글이 복사돼요. 신고는 홈택스나 세무서에서 직접 해요.", from: rep ? ids : [],
    text: `사업자등록 정정 신고 준비 (${sayDate(today)})\n\n신고하는 곳: 홈택스 > 사업자등록 신청·정정·휴폐업 > 개인 사업자등록 정정 신고, 또는 세무서\n\n바꿀 내용\n${[...(fix ? [`- 사업장 주소: ${biz.address} → ${lease.address}`] : []), ...(rep ? cs.map((c) => `- ${line(c)}`) : [])].join("\n")}\n\n챙길 것\n- 사업자등록증\n${rep ? "- 두 사람이 서명한 변경 계약서\n" : "- 임대차계약서\n"}- 신분증\n${rep ? "\n물어볼 것\n- 보증금이 바뀌면 확정일자를 다시 받아야 하나요?\n- 신고한 뒤 '임대차 현황서'에 바뀐 내용이 보이나요?" : ""}`.trim() });
  return out;
}
