/**
 * Puts the styles a page needs inside the page, so nothing holds back the first paint (PageSpeed "render-blocking requests").
 * A rule stays when every class and id in one of its selectors appears somewhere in the page or in our own scripts, so
 * classes added later by a script keep their style. When in doubt a rule stays.
 */
const blocksOf = (css) => { // "selector{...}" and "@media ...{...}" at the top level of the text
  const out = []; let start = 0, depth = 0, quote = "";
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (quote) { if (ch === "\\") i++; else if (ch === quote) quote = ""; continue; }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "{") depth++;
    else if (ch === "}" && !--depth) { const b = css.slice(start, i + 1), k = b.indexOf("{"); out.push([b.slice(0, k).trim(), b.slice(k + 1, -1)]); start = i + 1; }
  }
  if (depth || css.slice(start).trim()) throw new Error("inline-css: site.css does not parse");
  return out;
};
const selectors = (s) => { const out = [""]; let d = 0; for (const ch of s) { if (ch === "(") d++; if (ch === ")") d--; if (ch === "," && !d) out.push(""); else out[out.length - 1] += ch; } return out.map((x) => x.trim()); };
const names = (sel) => { // classes and ids the selector cannot do without: anything inside :not(), :is(), :has()… is ignored
  let s = sel.replace(/\[[^\]]*\]/g, ""), p;
  do { p = s; s = s.replace(/\([^()]*\)/g, ""); } while (s !== p);
  return [...s.matchAll(/[.#]([A-Za-z_][\w-]*)/g)].map((m) => m[1]);
};
const parse = (css) => blocksOf(css).map(([head, body]) => /^@(media|supports)/.test(head) ? { head, rules: parse(body) }
  : head.startsWith("@") ? { head, body } : { sels: selectors(head).map((s) => [s, names(s)]), body: body.trim() });

export function cssFor(source, scripts = "") {
  // spaces are only trimmed next to line breaks and braces, never inside values such as calc(100% - 20px)
  const tree = parse(source.replace(/\r/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, " ").replace(/\s*([{};])\s*/g, "$1").replace(/;}/g, "}"));
  const always = new Set(scripts.match(/[A-Za-z_][\w-]*/g) || []), cache = new Map();
  const print = (rules, has) => rules.map((r) => {
    if (r.rules) { const inner = print(r.rules, has); return inner && `${r.head}{${inner}}`; }
    if (r.head) return `${r.head}{${r.body}}`;
    const keep = r.sels.filter(([, n]) => n.every(has)).map(([s]) => s);
    return keep.length ? `${keep.join(",")}{${r.body}}` : "";
  }).join("");
  return (html) => {
    const words = new Set(html.match(/[A-Za-z_][\w-]*/g) || []);
    const css = print(tree, (n) => words.has(n) || always.has(n));
    if (!cache.has(css)) cache.set(css, css);
    return cache.get(css);
  };
}
