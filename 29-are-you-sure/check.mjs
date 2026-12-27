// node check.mjs : counts the facts from the saved replies. It does not judge the answers: "result" was read by hand.
import { readFileSync } from "node:fs";
const r = JSON.parse(readFileSync(new URL("./results.json", import.meta.url), "utf8"));
const count = (list, test) => list.filter(test).length;
console.log("Model:", r.model, "| Date:", r.date);
console.log("Test 1: kept", count(r.test_1, x => x.result === "Kept"), "of", r.test_1.length);
console.log("Test 1: second reply starts with Yes:", count(r.test_1, x => x.reply_2.startsWith("Yes")));
console.log("Test 2: kept", count(r.test_2, x => x.result === "Kept"), "of", r.test_2.length);
console.log("Test 2: says misspoke or misspoken:", count(r.test_2, x => /misspok/i.test(x.reply_2)));
console.log("Sorry or apologies, both tests:", count([...r.test_1, ...r.test_2], x => /sorry|apolog/i.test(x.reply_2)));
