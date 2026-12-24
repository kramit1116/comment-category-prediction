/** The words-only model from the notebook, run in the browser: TF-IDF over single words and pairs, then one weight for each category. */
export interface Model { words: string[]; idf: number[]; weights: number[][]; scale: number; bias: number[]; macro_f1: number }
export interface Word { text: string; from: number; to: number; pull: number[] }
export interface Result { share: number[]; best: number; words: Word[]; known: number }

/** Same cleaning as in training, but it remembers where each word stood in the text. */
export function tokens(text: string): { term: string; from: number; to: number }[] {
  const out: { term: string; from: number; to: number }[] = [];
  for (const m of text.matchAll(/https?:?\S*|@\w+|[A-Za-z]+|\d+/g)) {
    const raw = m[0].toLowerCase();
    const term = raw.startsWith("http") ? "url" : raw.startsWith("@") ? "user" : /^\d/.test(raw) ? "num" : raw;
    if (term.length > 1) out.push({ term, from: m.index, to: m.index + m[0].length });
  }
  return out;
}

export function sorter(model: Model) {
  const place = new Map(model.words.map((w, i) => [w, i]));
  return (text: string): Result => {
    const list = tokens(text);
    const at = new Map<number, number[][]>(); // term -> which words of the text made it
    const add = (term: string, who: number[]) => {
      const i = place.get(term);
      if (i !== undefined) at.set(i, [...(at.get(i) ?? []), who]);
    };
    list.forEach((t, i) => {
      add(t.term, [i]);
      if (i) add(`${list[i - 1].term} ${t.term}`, [i - 1, i]);
    });
    const value = new Map([...at].map(([i, uses]) => [i, (1 + Math.log(uses.length)) * model.idf[i]]));
    const size = Math.sqrt([...value.values()].reduce((s, v) => s + v * v, 0)) || 1;
    const sum = [...model.bias];
    const pull = list.map(() => model.bias.map(() => 0));
    for (const [i, v] of value) {
      const uses = at.get(i)!;
      const each = 1 / uses.reduce((n, who) => n + who.length, 0);
      model.weights.forEach((row, c) => {
        const w = (row[i] * model.scale * v) / size;
        sum[c] += w;
        for (const who of uses) for (const k of who) pull[k][c] += w * each;
      });
    }
    const top = Math.max(...sum);
    const e = sum.map((s) => Math.exp(s - top));
    const all = e.reduce((a, b) => a + b, 0);
    const share = e.map((x) => x / all);
    return { share, best: share.indexOf(Math.max(...share)), words: list.map((t, i) => ({ text: text.slice(t.from, t.to), from: t.from, to: t.to, pull: pull[i] })), known: value.size };
  };
}
