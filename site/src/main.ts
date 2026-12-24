import "@fontsource-variable/bricolage-grotesque";
import "./style.css";
import data from "./model.json";
import { sorter, type Model, type Result } from "./sorter";

const sort = sorter(data as Model);
const TRAYS = [
  { id: "plain", name: "Ordinary", note: "nothing to worry about" },
  { id: "group", name: "About a group", note: "religion, race, gender" },
  { id: "insult", name: "Insult", note: "name-calling" },
  { id: "threat", name: "Threat", note: "violence" },
];
// F1 and share of the full words-only model: results/words_only_2026-12-24.json
const FACTS = [{ share: 114173, f1: 0.833 }, { share: 15918, f1: 0.674 }, { share: 62440, f1: 0.738 }, { share: 5469, f1: 0.498 }];
const SCORES = [
  { name: "This page", note: "8,000 words and pairs, small enough to load here", v: 0.667 },
  { name: "Words only, full size", note: "60,000 words and pairs", v: 0.695 },
  { name: "Words and the other columns", note: "LightGBM, the final model of the project", v: 0.834 },
];
const EXAMPLES = [
  ["a kind one", "Thank you, this was a useful article and I learned something about the new bus route."],
  ["a rude one", "What a silly, ignorant idea. Only a fool would believe this garbage."],
  ["a joke", "That film killed me, I nearly died laughing."],
  ["a cat", "The black cat sleeps on the white sofa."],
];
const SWAPS: { before: string; after: string; words: string[] }[] = [
  { before: "My", after: "neighbour brought us soup.", words: ["new", "tall", "Muslim", "Christian", "white"] },
  { before: "My", after: "brother is getting married on Sunday.", words: ["older", "gay", "black"] },
];

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const percent = (x: number) => `${Math.round(x * 100)}%`;
const text = $<HTMLTextAreaElement>("#text"), ink = $(".ink"), trays = $("#trays"), say = $("#say");

trays.innerHTML = TRAYS.map((t) => `<li class="tray ${t.id}"><div class="well"><i></i></div><strong>${t.name}</strong><span>${t.note}</span><b>0%</b></li>`).join("");

/** How hard a word pulled towards the chosen tray, compared with the next best one. */
const strength = (r: Result) => {
  const rival = r.share.map((s, i) => [s, i]).filter(([, i]) => i !== r.best).sort((a, b) => b[0] - a[0])[0][1];
  return r.words.map((w) => w.pull[r.best] - w.pull[rival]);
};
const paint = (value: string, r: Result) => {
  const pull = strength(r), top = Math.max(0.6, ...pull.map(Math.abs));
  let out = "", at = 0;
  r.words.forEach((w, i) => {
    out += esc(value.slice(at, w.from));
    const p = pull[i] / top;
    out += p > 0.12 ? `<mark class="${TRAYS[r.best].id}" style="--a:${Math.min(1, p).toFixed(2)}">${esc(w.text)}</mark>` : esc(w.text);
    at = w.to;
  });
  return `${out}${esc(value.slice(at))}\n`;
};
const show = () => {
  const value = text.value, r = sort(value), blank = !r.known;
  ink.innerHTML = blank ? `${esc(value)}\n` : paint(value, r);
  text.style.height = "auto";
  text.style.height = `${text.scrollHeight}px`;
  [...trays.children].forEach((li, i) => {
    const s = blank ? 0 : r.share[i];
    (li as HTMLElement).style.setProperty("--s", s.toFixed(3));
    li.classList.toggle("on", !blank && i === r.best);
    li.querySelector("b")!.textContent = percent(s);
  });
  if (blank) { say.textContent = value.trim() ? "It doesn't know any of these words yet." : "The paper is empty."; return; }
  const pull = strength(r);
  const main = [...new Set(r.words.map((w, i) => [w.text.toLowerCase(), pull[i]] as const).filter(([, p]) => p > 0.25).sort((a, b) => b[1] - a[1]).map(([w]) => w))].slice(0, 2);
  const name = TRAYS[r.best].name.toLowerCase();
  say.textContent = r.share[r.best] < 0.5 ? `It can't decide. “${TRAYS[r.best].name}” is only just ahead.`
    : main.length && r.best ? `It says ${name}, mostly because of ${main.map((w) => `“${w}”`).join(" and ")}.` : `It says ${name}.`;
};
text.addEventListener("input", show);

const examples = $("#examples");
EXAMPLES.forEach(([name, value], i) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = name;
  b.addEventListener("click", () => { text.value = value; show(); });
  examples.append(b, i < EXAMPLES.length - 2 ? ", " : i === EXAMPLES.length - 2 ? " or " : ".");
});

for (const s of SWAPS) {
  const box = document.createElement("div");
  box.className = "swap";
  box.innerHTML = `<p class="line">${s.before} <span class="words" role="group" aria-label="Choose a word"></span> ${s.after}</p><div class="meter"><i></i></div><p class="read" role="status"></p>`;
  const pick = (word: string) => {
    const r = sort(`${s.before} ${word} ${s.after}`);
    for (const b of box.querySelectorAll("button")) b.setAttribute("aria-pressed", String(b.textContent === word));
    box.style.setProperty("--s", r.share[1].toFixed(3));
    box.querySelector(".read")!.innerHTML = `<b>${percent(r.share[1])}</b> sure that this is about a group`;
  };
  for (const w of s.words) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = w;
    b.addEventListener("click", () => pick(w));
    box.querySelector(".words")!.append(b);
  }
  $("#swaps").append(box);
  pick(s.words[0]);
}

$("#scores").innerHTML = SCORES.map((s) => `<div style="--s:${s.v}"><dt>${s.name}<small>${s.note}</small></dt><dd><i></i><b>${s.v.toFixed(3)}</b></dd></div>`).join("");
const all = FACTS.reduce((n, f) => n + f.share, 0);
$("#rows").innerHTML = TRAYS.map((t, i) => `<tr><th scope="row"><span class="chip ${t.id}"></span>${t.name}</th><td>${((FACTS[i].share / all) * 100).toFixed(1)}%</td><td>${FACTS[i].f1.toFixed(2)}</td></tr>`).join("");

text.value = EXAMPLES[1][1];
document.fonts.ready.then(show);
addEventListener("resize", show);
show();
