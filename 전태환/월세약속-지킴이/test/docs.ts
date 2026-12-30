import fs from "node:fs";
import { BIZ, LEASE, readDoc } from "../src/pipeline/1-read";
const r = JSON.parse(fs.readFileSync("/tmp/raw.json", "utf8"));
const one = (k: "lease" | "biz") => { const got = readDoc(k === "lease" ? LEASE : BIZ, r[k].rawText, r[k].secondText), q = Object.values(got.quotes).map((x) => x.replace(/\s/g, "")); return { got, lines: r[k].lines.filter((l: { text: string }) => q.includes(l.text.replace(/\s/g, ""))) }; };
const out = { lease: one("lease"), biz: one("biz") }; fs.writeFileSync("public/samples/docs.json", JSON.stringify(out)); console.log(out.lease.got, out.biz.got);
