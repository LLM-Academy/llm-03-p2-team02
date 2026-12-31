// 코드에서 그래프 그림(mermaid)을 뽑습니다: npm run graph
import { buildGraph } from "../src/graph.ts";
const none = async () => { throw new Error(); };
const g = await buildGraph({ readPaper: none, rulings: none, moves: none }).getGraphAsync();
const name = (id: string) => (id === "__start__" ? "S([누른 것 + 사건표])" : id === "__end__" ? "E([화면 하나 + 새 사건표])" : id);
console.log(["flowchart TD", ...g.edges.map((e) => `  ${name(e.source)} ${e.conditional ? "-.->" : "-->"} ${name(e.target)}`)].join("\n"));
