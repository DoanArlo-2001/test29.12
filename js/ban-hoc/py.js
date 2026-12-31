// Trình chạy Python thu nhỏ cho bài học: đọc mã, chạy từng dòng bằng generator, báo lỗi bằng tiếng Việt.
export class PyErr extends Error { constructor(m, line) { super(m); this.line = line; } }
const KW = new Set('if elif else while for in def return break continue pass and or not True False None global import from as class try except with lambda is del'.split(' '));

// ---------- tách từ
function lex(s, ln) {
  const t = []; let i = 0; const err = m => { throw new PyErr(m, ln); };
  while (i < s.length) {
    const c = s[i]; if (c === ' ' || c === '\t') { i++; continue; } if (c === '#') break;
    if (/[“”‘’]/.test(c)) err('Dấu nháy bị cong (“ ”). Hãy gõ dấu nháy thẳng: "');
    let m = /^(\d+\.\d*|\.\d+|\d+)([A-Za-z_]?)/.exec(s.slice(i)); if (m) { if (m[2]) err('Tên không được bắt đầu bằng chữ số'); t.push({ k: 'num', v: +m[1] }); i += m[1].length; continue; }
    m = /^[\p{L}_][\p{L}\p{N}_]*/u.exec(s.slice(i)); if (m) { t.push({ k: KW.has(m[0]) ? 'kw' : 'id', v: m[0] }); i += m[0].length; continue; }
    if (c === '"' || c === "'") { let j = i + 1, v = ''; for (; j < s.length && s[j] !== c; j++) if (s[j] === '\\') { j++; v += { n: '\n', t: '\t' }[s[j]] ?? s[j]; } else v += s[j]; if (j >= s.length) err('Thiếu dấu nháy đóng ' + c); t.push({ k: 'str', v }); i = j + 1; continue; }
    m = /^(\*\*=|\/\/=|\*\*|\/\/|[<>=!+\-*/%]=|[-+*/%<>=()[\],.:])/.exec(s.slice(i)); if (!m) err(c === '!' ? 'Python dùng chữ not, không dùng dấu !' : c === '&' ? 'Python dùng chữ and, không dùng &&' : c === '|' ? 'Python dùng chữ or, không dùng ||' : `Không hiểu ký tự ${c}`);
    t.push({ k: 'op', v: m[0] }); i += m[0].length;
  }
  return t;
}

// ---------- dựng cây lệnh
export function parse(src) {
  const raw = src.replace(/\r/g, '').split('\n'), L = [];
  for (let i = 0; i < raw.length; i++) {
    let s = raw[i]; const ln = i + 1; if (!s.trim() || s.trim()[0] === '#') continue;
    const ind = /^[ \t]*/.exec(s)[0].replace(/\t/g, '    ').length; const t = lex(s, ln); let d = 0; const bal = a => a.forEach(q => { if (q.k === 'op') '(['.includes(q.v) ? d++ : ')]'.includes(q.v) && d--; }); bal(t); if (d < 0) throw new PyErr('Thừa dấu đóng ngoặc )', ln);
    while (d > 0 && i + 1 < raw.length) { const q = lex(raw[++i], i + 1); bal(q); t.push(...q); } if (d > 0) throw new PyErr('Thiếu dấu đóng ngoặc )', ln); if (t.length) L.push({ ln, ind, t });
  }
  let p = 0;
  function block(ind) { const out = []; while (p < L.length) { const l = L[p]; if (l.ind < ind) break; if (l.ind > ind) throw new PyErr('Dòng này thụt vào sâu hơn các dòng cùng khối', l.ln); out.push(stmt(l)); } return out; }
  function body(l) { const n = L[p]; if (!n || n.ind <= l.ind) throw new PyErr('Sau dấu : phải có ít nhất một dòng thụt vào 4 dấu cách', l.ln); return block(n.ind); }
  function stmt(l) {
    const t = l.t; let i = 0; const ln = l.ln, err = m => { throw new PyErr(m, ln); }, pk = v => t[i] && t[i].v === v && t[i].k !== 'str', eat = v => pk(v) ? (i++, true) : false, need = (v, m) => { if (!eat(v)) err(m || `Thiếu ${v}`); };
    const show = () => t[i] ? `"${t[i].v}"` : 'cuối dòng';
    // biểu thức
    const lvl = [['or'], ['and']];
    const expr = (n = 0) => { if (n === 2) { if (eat('not')) return { k: 'not', a: expr(2) }; return cmp(); } let a = expr(n + 1); while (lvl[n].some(pk)) { const o = t[i++].v; a = { k: 'log', o, a, b: expr(n + 1) }; } if (n === 0 && pk('if') && i > 0) { const j = i; i++; const c = expr(1); if (!eat('else')) { i = j; return a; } return { k: 'tern', c, a, b: expr() }; } return a; };
    const cmp = () => { const a = sum(), ops = []; for (;;) { let o = null; if (t[i]?.k === 'op' && ['<', '>', '<=', '>=', '==', '!='].includes(t[i].v)) o = t[i++].v; else if (pk('in')) { i++; o = 'in'; } else if (pk('not') && t[i + 1]?.v === 'in') { i += 2; o = 'not in'; } else if (pk('is')) { i++; o = eat('not') ? '!=' : '=='; } else break; ops.push([o, sum()]); } return ops.length ? { k: 'cmp', a, ops } : a; };
    const bin = (ops, sub) => { let a = sub(); while (t[i]?.k === 'op' && ops.includes(t[i].v)) { const o = t[i++].v; a = { k: 'bin', o, a, b: sub() }; } return a; };
    const sum = () => bin(['+', '-'], mul), mul = () => bin(['*', '/', '//', '%'], un);
    const un = () => eat('-') ? { k: 'neg', a: un() } : eat('+') ? un() : pow(), pow = () => { const a = post(); return eat('**') ? { k: 'bin', o: '**', a, b: un() } : a; };
    const post = () => { let a = atom(); for (;;) { if (eat('.')) { const n = t[i++]; if (!n || n.k === 'op') err('Sau dấu chấm phải có tên lệnh'); a = { k: 'attr', a, n: n.v }; } else if (eat('(')) { const args = [], kw = {}; while (!pk(')')) { if (t[i]?.k === 'id' && t[i + 1]?.v === '=') { const n = t[i].v; i += 2; kw[n] = expr(); } else args.push(expr()); if (!eat(',') && !pk(')')) err(`Thiếu dấu phẩy hoặc dấu ) trước ${show()}`); } i++; a = { k: 'call', f: a, args, kw }; } else if (eat('[')) { const x = expr(); need(']'); a = { k: 'idx', a, x }; } else return a; } };
    const atom = () => { const q = t[i++]; if (!q) err('Lệnh chưa viết xong'); if (q.k === 'num' || q.k === 'str') return { k: 'lit', v: q.v }; if (q.k === 'id') return { k: 'name', n: q.v }; if (q.v === 'True') return { k: 'lit', v: true }; if (q.v === 'False') return { k: 'lit', v: false }; if (q.v === 'None') return { k: 'lit', v: null };
      if (q.v === '(') { const e = expr(); need(')'); return e; } if (q.v === '[') { const a = []; while (!pk(']')) { a.push(expr()); if (!eat(',') && !pk(']')) err('Thiếu dấu ] trong danh sách'); } i++; return { k: 'list', a }; } err(`Không hiểu ${'"' + q.v + '"'} ở chỗ này`); };
    const colon = w => { if (!eat(':')) err(pk('=') ? 'So sánh bằng phải dùng hai dấu ==' : `Thiếu dấu : ở cuối dòng ${w}`); if (i < t.length) err('Hãy xuống dòng sau dấu :'); };
    const end = () => { if (i < t.length) err(`Thừa ${show()} ở cuối lệnh`); }; const S = (o) => ({ ln, ...o });
    p++;
    if (t[0].k === 'kw') {
      const w = t[0].v; i = 1;
      if (w === 'if') { const c = expr(); colon('if'); const n = S({ k: 'if', arms: [[c, body(l), ln]], els: null }); while (p < L.length && L[p].ind === l.ind && ['elif', 'else'].includes(L[p].t[0].v)) { const m = L[p]; const r = arm(m); if (m.t[0].v === 'else') { n.els = r[1]; break; } n.arms.push(r); } return n; }
      if (w === 'while') { const c = expr(); colon('while'); return S({ k: 'while', c, b: body(l) }); }
      if (w === 'for') { const v = t[i++]; if (v?.k !== 'id') err('Viết: for i in range(4):'); need('in', 'Thiếu chữ in. Viết: for i in range(4):'); const e = expr(); colon('for'); return S({ k: 'for', v: v.v, e, b: body(l) }); }
      if (w === 'def') { const n = t[i++]; if (n?.k !== 'id') err('Thiếu tên hàm sau def'); need('(', 'Thiếu () sau tên hàm'); const a = [], df = {}; while (!pk(')')) { const q = t[i++]; if (q?.k !== 'id') err('Tên tham số chưa đúng'); a.push(q.v); if (eat('=')) df[q.v] = expr(); if (!eat(',') && !pk(')')) err('Thiếu dấu )'); } i++; colon('def'); return S({ k: 'def', n: n.v, a, df, b: body(l) }); }
      if (w === 'return') { const e = i < t.length ? expr() : null; end(); return S({ k: 'ret', e }); }
      if (w === 'break' || w === 'continue' || w === 'pass') { end(); return S({ k: w }); }
      if (w === 'global') { const v = []; while (i < t.length) { if (t[i].k === 'id') v.push(t[i].v); i++; } return S({ k: 'global', v }); }
      if (w === 'import' || w === 'from') return S({ k: 'pass' });
      if (w === 'elif' || w === 'else') err(`${w} phải đứng thẳng cột với một lệnh if ở ngay phía trên`);
      if (!['not', 'True', 'False', 'None'].includes(w)) err(`Trang này chưa hỗ trợ lệnh ${w}`);
    }
    i = 0; const a = expr();
    if (t[i]?.k === 'op' && /^(\+|-|\*|\/|%|\/\/|\*\*)=$/.test(t[i].v)) { const o = t[i++].v.slice(0, -1); const b = expr(); end(); if (a.k !== 'name' && a.k !== 'idx') err('Bên trái dấu = phải là tên biến'); return S({ k: 'set', to: a, e: { k: 'bin', o, a, b } }); }
    if (eat('=')) { const e = expr(); end(); if (a.k !== 'name' && a.k !== 'idx') err('Bên trái dấu = phải là tên biến'); return S({ k: 'set', to: a, e }); }
    if (t[i]?.v === ':') err('Thừa dấu : hoặc thiếu if, while, for ở đầu dòng'); end();
    if (a.k !== 'call') err(a.k === 'attr' || a.k === 'name' ? 'Thiếu dấu ngoặc () sau tên lệnh' : 'Dòng này không phải là một lệnh'); return S({ k: 'expr', e: a });
  }
  function arm(m) { // đọc lại dòng elif / else như một if riêng
    if (m.t[0].v === 'else') { if (m.t[1]?.v !== ':') throw new PyErr(m.t.length > 1 ? 'else không có điều kiện. Muốn thêm điều kiện hãy dùng elif' : 'Thiếu dấu : sau else', m.ln); if (m.t.length > 2) throw new PyErr('Hãy xuống dòng sau dấu :', m.ln); p++; return [null, body(m), m.ln]; }
    const q = L[p]; q.t = [{ k: 'kw', v: 'if' }, ...q.t.slice(1)]; return stmtIf(q);
  }
  function stmtIf(q) { const n = L[p].ind; let e = p + 1; while (e < L.length && L[e].ind > n) e++; const cut = L.splice(e); const r = stmt(q); L.push(...cut); return r.arms[0]; }
  if (L.length && L[0].ind) throw new PyErr('Dòng đầu tiên không được thụt vào', L[0].ln);
  return block(0);
}

// ---------- chạy
const near = (n, list) => { let b = null, d = 3; for (const s of list) { const a = [...Array(s.length + 1).keys()]; for (let i = 1; i <= n.length; i++) { let q = a[0]; a[0] = i; for (let j = 1; j <= s.length; j++) { const r = a[j]; a[j] = Math.min(a[j] + 1, a[j - 1] + 1, q + (n[i - 1].toLowerCase() === s[j - 1].toLowerCase() ? 0 : 1)); q = r; } } if (a[s.length] < d) { d = a[s.length]; b = s; } } return b; };
export const str = (v, prec) => v === true ? 'True' : v === false ? 'False' : v == null ? 'None' : typeof v === 'number' ? prec != null ? v.toFixed(prec) : Number.isInteger(v) ? '' + v : '' + +v.toFixed(2) : Array.isArray(v) ? '[' + v.map(x => typeof x === 'string' ? `'${x}'` : str(x)).join(', ') + ']' : v.e ? v.e + '.' + v.n : v.fn ? `<hàm ${v.name}>` : '' + v;
const truth = v => Array.isArray(v) ? v.length > 0 : !!v, eq = (a, b) => a === b || (a?.e && b?.e && a.e === b.e && a.n === b.n) || (Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => eq(x, b[i])));
const BRK = {}, CNT = {};
// host: {globals, line(n)}; hàm có sẵn là {call(args, kw) → giá trị hoặc generator, name}
export function machine(ast, host) {
  const G = Object.create(null); let ln = 0; const err = m => { throw new PyErr(m, ln); };
  const num = v => typeof v === 'boolean' ? +v : typeof v === 'number' ? v : err(`Cần một số, nhưng nhận được ${typeof v === 'string' ? `chữ "${v}"` : str(v)}`);
  const look = (n, env) => { if (env.v && n in env.v) return env.v[n]; if (n in G) return G[n]; if (n in host.globals) return host.globals[n]; if (n in BI) return BI[n]; const w = host.unknown?.(n); if (w) err(w); const s = near(n, [...Object.keys(G), ...Object.keys(host.globals), ...Object.keys(BI), ...(env.v ? Object.keys(env.v) : [])]); err(`Không biết tên "${n}"` + (s ? `. Có phải bạn muốn viết ${s}?` : '')); };
  const BI = { print: { name: 'print', call: a => { host.print?.(a.map(x => str(x)).join(' ')); return null; } }, range: { name: 'range', call: a => { const [s, e, d] = a.length > 1 ? [num(a[0]), num(a[1]), num(a[2] ?? 1)] : [0, num(a[0] ?? err('range cần một số')), 1]; if (!d) err('Bước nhảy của range phải khác 0'); const o = []; for (let i = s; d > 0 ? i < e : i > e; i += d) { o.push(i); if (o.length > 1e5) err('range quá dài'); } return o; } },
    str: { name: 'str', call: a => str(a[0]) }, int: { name: 'int', call: a => { const v = Math.trunc(+a[0]); return Number.isNaN(v) ? err('int cần một số') : v; } }, float: { name: 'float', call: a => +a[0] }, abs: { name: 'abs', call: a => Math.abs(num(a[0])) }, round: { name: 'round', call: a => +num(a[0]).toFixed(a[1] || 0) }, len: { name: 'len', call: a => a[0]?.length ?? err('len cần một danh sách hoặc chuỗi') }, min: { name: 'min', call: a => Math.min(...(Array.isArray(a[0]) ? a[0] : a).map(num)) }, max: { name: 'max', call: a => Math.max(...(Array.isArray(a[0]) ? a[0] : a).map(num)) } };
  const arith = (o, a, b) => { if (o === '+' && typeof a === 'string' && typeof b === 'string') return a + b; if (o === '+' && (typeof a === 'string' || typeof b === 'string')) err('Không cộng được chữ với số. Hãy đổi số thành chữ bằng str(...)'); if (o === '+' && Array.isArray(a) && Array.isArray(b)) return [...a, ...b]; if (o === '*' && typeof a === 'string') return a.repeat(Math.max(0, num(b))); a = num(a); b = num(b); if ('/ // %'.split(' ').includes(o) && !b) err('Không chia được cho 0'); return o === '+' ? a + b : o === '-' ? a - b : o === '*' ? a * b : o === '/' ? a / b : o === '//' ? Math.floor(a / b) : o === '%' ? ((a % b) + b) % b : a ** b; };
  function* ev(e, env) {
    switch (e.k) {
      case 'lit': return e.v; case 'name': return look(e.n, env); case 'neg': return -num(yield* ev(e.a, env)); case 'not': return !truth(yield* ev(e.a, env));
      case 'log': { const a = yield* ev(e.a, env); return (e.o === 'and') === truth(a) ? yield* ev(e.b, env) : a; } case 'tern': return truth(yield* ev(e.c, env)) ? yield* ev(e.a, env) : yield* ev(e.b, env);
      case 'bin': return arith(e.o, yield* ev(e.a, env), yield* ev(e.b, env)); case 'list': { const o = []; for (const x of e.a) o.push(yield* ev(x, env)); return o; }
      case 'cmp': { let a = yield* ev(e.a, env); for (const [o, x] of e.ops) { const b = yield* ev(x, env); let r; if (o === '==') r = eq(a, b); else if (o === '!=') r = !eq(a, b); else if (o === 'in' || o === 'not in') { r = Array.isArray(b) ? b.some(q => eq(q, a)) : ('' + b).includes(a); if (o !== 'in') r = !r; } else { if (a?.fn || b?.fn || a?.call || b?.call) err('Thiếu dấu () sau tên lệnh khi so sánh'); a = num(a); const c = num(b); r = o === '<' ? a < c : o === '>' ? a > c : o === '<=' ? a <= c : a >= c; } if (!r) return false; a = b; } return true; }
      case 'idx': { const a = yield* ev(e.a, env), i = num(yield* ev(e.x, env)); const v = a?.[i < 0 ? a.length + i : i]; return v === undefined ? err('Vị trí này nằm ngoài danh sách') : v; }
      case 'attr': { const o = yield* ev(e.a, env); if (Array.isArray(o)) { if (e.n === 'append') return { name: 'append', call: a => { o.push(a[0]); return null; } }; err(`Danh sách không có lệnh ${e.n}`); } const m = o?.members; if (!m) err(`${e.a.n || 'Giá trị này'} không có lệnh .${e.n}`); if (e.n in m) return m[e.n]; const s = near(e.n, Object.keys(m)); err(`${o.title || 'Đối tượng này'} không có lệnh ${e.n}` + (s ? `. Có phải bạn muốn viết ${s}?` : '')); }
      case 'call': { const f = yield* ev(e.f, env), a = [], kw = {}; for (const x of e.args) a.push(yield* ev(x, env)); for (const n in e.kw) kw[n] = yield* ev(e.kw[n], env); return yield* call(f, a, kw); }
    }
  }
  let depth = 0;
  function* call(f, a = [], kw = {}) {
    if (f?.fn) { const v = Object.create(null); if (a.length > f.a.length) err(`Hàm ${f.name} chỉ nhận ${f.a.length} giá trị`); for (let i = 0; i < f.a.length; i++) { const n = f.a[i]; v[n] = i < a.length ? a[i] : n in kw ? kw[n] : n in f.df ? yield* ev(f.df[n], {}) : err(`Gọi hàm ${f.name} còn thiếu giá trị cho ${n}`); } if (++depth > 60) err('Hàm gọi chính nó quá nhiều lần'); const back = ln; try { const r = yield* run(f.b, { v, g: new Set() }); return r?.ret ?? null; } finally { depth--; ln = back; } }
    if (!f?.call) err('Tên này không phải là một lệnh để gọi ()');
    let r; try { r = f.call(a, kw); } catch (x) { if (x instanceof PyErr) { x.line ??= ln; throw x; } throw x; } if (r && typeof r.next === 'function') r = yield* r; return r === undefined ? null : r;
  }
  function* run(b, env) {
    for (const s of b) {
      ln = s.ln; yield { k: 'line', n: ln };
      switch (s.k) {
        case 'expr': yield* ev(s.e, env); break;
        case 'set': { const v = yield* ev(s.e, env); if (s.to.k === 'idx') { const a = yield* ev(s.to.a, env), i = yield* ev(s.to.x, env); a[i < 0 ? a.length + i : i] = v; break; } const n = s.to.n; if (host.globals[n]?.members) err(`"${n}" là tên thiết bị, hãy đặt tên biến khác`); if (env.v && !env.g.has(n)) env.v[n] = v; else G[n] = v; break; }
        case 'if': { let done = false; for (const [c, q, l] of s.arms) { if (l !== s.ln) { ln = l; yield { k: 'line', n: l }; } if (truth(yield* ev(c, env))) { const r = yield* run(q, env); if (r) return r; done = true; break; } } if (!done && s.els) { const r = yield* run(s.els, env); if (r) return r; } break; }
        case 'while': while (true) { ln = s.ln; if (!truth(yield* ev(s.c, env))) break; const r = yield* run(s.b, env); if (r === BRK) break; if (r && r !== CNT) return r; ln = s.ln; yield { k: 'line', n: ln }; } break;
        case 'for': { const a = yield* ev(s.e, env); if (!Array.isArray(a) && typeof a !== 'string') err('for cần range(...) hoặc một danh sách'); for (const x of a) { if (env.v && !env.g.has(s.v)) env.v[s.v] = x; else G[s.v] = x; const r = yield* run(s.b, env); if (r === BRK) break; if (r && r !== CNT) return r; ln = s.ln; yield { k: 'line', n: ln }; } break; }
        case 'def': G[s.n] = { fn: true, name: s.n, a: s.a, df: s.df, b: s.b }; break; case 'ret': return { ret: s.e ? yield* ev(s.e, env) : null };
        case 'break': return BRK; case 'continue': return CNT; case 'global': s.v.forEach(n => env.g?.add(n)); break;
      }
    }
  }
  return { main: () => run(ast, {}), call: f => call(f), vars: G };
}
