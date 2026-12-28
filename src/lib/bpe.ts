// A tiny byte-pair-encoding tokenizer, trained on the text it will tokenize.
export type Token = { text: string; first: boolean; last: boolean } // first/last: starts/ends a word

export const MAX_TOK = 6    // longest token (chars); the background sizes its narrowest run from this
export const MERGES = 1000  // merge cap; a short text runs out of pairs well before this

const isWordy = (t: string) => /[\p{L}\p{N}']/u.test(t)

// Learn up to `merges` merges over the words of `text`, most frequent adjacent pair first.
// A merge is skipped when it would make a token longer than `maxLen` chars, so every token
// (plus a hyphen) fits the narrowest run, or when it would join a letter or digit to punctuation
// (as GPT-style tokenizers do). Then cut every word into its learned tokens.
export function tokenize(text: string, merges: number, maxLen: number): Token[] {
  const words = text.split(/\s+/).filter(Boolean)
  const counts = new Map<string, number>()
  for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1)
  const pieces = new Map([...counts.keys()].map(w => [w, [...w]]))

  for (let m = 0; m < merges; m++) {
    const pairs = new Map<string, { a: string; b: string; n: number }>()
    for (const [w, ps] of pieces) {
      for (let k = 0; k + 1 < ps.length; k++) {
        const a = ps[k], b = ps[k + 1]
        if (a.length + b.length > maxLen || isWordy(a) !== isWordy(b)) continue
        const key = a + "\u0000" + b
        const p = pairs.get(key) ?? { a, b, n: 0 }
        p.n += counts.get(w)!
        pairs.set(key, p)
      }
    }
    let best: { a: string; b: string; n: number } | undefined
    for (const p of pairs.values()) if (!best || p.n > best.n) best = p
    if (!best) break
    for (const [w, ps] of pieces) {
      const out: string[] = []
      for (let k = 0; k < ps.length; k++) {
        if (ps[k] === best.a && ps[k + 1] === best.b) { out.push(best.a + best.b); k++ } else out.push(ps[k])
      }
      pieces.set(w, out)
    }
  }

  return words.flatMap(w => {
    const ps = pieces.get(w)!
    return ps.map((t, k) => ({ text: t, first: k === 0, last: k === ps.length - 1 }))
  })
}

// Compact text form for the page: tokens of a word joined by "|", words by " ".
// About the size of the text itself, where JSON of the tokens is ten times that.
export const pack = (tokens: Token[]) =>
  tokens.map(t => (t.first ? "" : "|") + t.text + (t.last ? " " : "")).join("").trimEnd()

export const unpack = (s: string): Token[] =>
  s.split(" ").filter(Boolean).flatMap(w => {
    const ps = w.split("|")
    return ps.map((text, k) => ({ text, first: k === 0, last: k === ps.length - 1 }))
  })
