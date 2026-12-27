import { ActionButton } from "@/components/ActionButton";
import { CopyButton } from "@/components/CopyButton";
import { DeleteButton } from "@/components/DeleteButton";
import { ErrorText } from "@/components/ErrorText";
import { listingProblems } from "@/lib/ai/guard";
import type { Listing } from "@/lib/ai/schema";
import { requireStore } from "@/lib/auth";
import { query } from "@/lib/db";
import { EditDescription, NewListing } from "./forms";

type Row = { id: string; description_ko: string; result: Listing | null; approved_at: Date | null; minutes: number | null; photos: string[] };

export default async function Listings() {
  const store = await requireStore();
  const rows = await query<Row>(
    `select id, description_ko, result, approved_at, round(extract(epoch from approved_at - started_at) / 60)::int as minutes,
       array(select p.id::text from photos p where p.listing_id = l.id order by p.position) as photos
     from listings l where store_id = $1 order by created_at desc limit 50`,
    [store.id],
  );
  return (
    <>
      <h1>영어 글 만들기</h1>
      <NewListing />
      <h2>만든 글 <span className="count">{rows.length}</span></h2>
      {rows.length === 0 && <p>아직 만든 글이 없습니다.</p>}
      {rows.map((l) => {
        const r = l.result;
        const problems = r ? listingProblems(r, l.description_ko) : [];
        const texts: [string, string][] = r ? [["구글 지도", r.maps_en], ["인스타그램", r.instagram_en], ["엣시 제목", r.etsy_title_en], ["엣시 설명", r.etsy_description_en], ["엣시 태그", r.etsy_tags.join(", ")]] : [];
        return (
          <article className="item" key={l.id}>
            <p><span className={l.approved_at ? "tag ok" : "tag"}>{l.approved_at ? `승인함, ${l.minutes}분 걸림` : "승인 전"}</span></p>
            <div className="photos">{l.photos.map((p) => <img key={p} src={`/api/photos/${p}`} alt="올린 한복 사진" width={112} height={112} loading="lazy" />)}</div>
            {r ? (
              <>
                <h3>영어 글의 뜻</h3>
                <p className="text">{r.back_ko}</p>
                {r.questions_ko.length > 0 && <><h3>사장님께 물어볼 것</h3><ul>{r.questions_ko.map((q) => <li key={q}>{q}</li>)}</ul></>}
                <details open={!!l.approved_at}>
                  <summary>영어 글 보기</summary>
                  {texts.map(([name, text]) => (
                    <div key={name}><h3>{name}</h3><p className="text" lang="en">{text}</p>{l.approved_at && <CopyButton text={text} label={`${name} 복사`} done={`${name} 글을 복사했습니다.`} failed="복사하지 못했습니다. 다시 눌러 주세요." />}</div>
                  ))}
                </details>
                {problems.map((p) => <ErrorText key={p}>{p}</ErrorText>)}
                {!l.approved_at && <ActionButton url={`/api/listings/${l.id}/approve`} label="뜻이 맞아요, 승인" busyLabel="승인하는 중…" done="승인했습니다. 손님 첫 화면에 나오고, 글을 복사할 수 있습니다." disabled={problems.length > 0} />}
              </>
            ) : <ErrorText>영어 글을 만들지 못했습니다. 아래에서 다시 만들어 주세요.</ErrorText>}
            <EditDescription id={l.id} description={l.description_ko} />
            <DeleteButton url={`/api/listings/${l.id}`} warning="이 글과 사진을 지울까요? 손님 첫 화면에서도 사라집니다." />
          </article>
        );
      })}
    </>
  );
}
