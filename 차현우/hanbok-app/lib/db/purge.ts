/** 삭제 예정일이 지난 개인정보를 지운다. 문의(주문서)를 지우면 그 답장도 함께 지워진다. */
export async function purge(query: (sql: string) => Promise<unknown[]>): Promise<Record<string, number>> {
  const deleted: Record<string, number> = {};
  for (const table of ["cards", "inquiries"]) {
    deleted[table] = (await query(`delete from ${table} where delete_after < current_date returning id`)).length;
  }
  await query("delete from usage where day < current_date");
  return deleted;
}
