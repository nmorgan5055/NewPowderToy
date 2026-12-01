// Chemical formula parsing and display.
//   parseFormula('Ca(OH)2')      → { counts: { Ca: 1, O: 2, H: 2 }, charge: 0 }
//   parseFormula('CuSO4·5H2O')   → { counts: { Cu: 1, S: 1, O: 9, H: 10 }, charge: 0 }
//   parseFormula('SO4-2')        → { counts: { S: 1, O: 4 }, charge: -2 }
//   parseFormula('Fe+3'), parseFormula('H+'), parseFormula('Cl-')

export function parseFormula(str) {
  let body = str;
  let charge = 0;
  const m = /([+-])(\d*)$/.exec(body);
  if (m) {
    charge = (m[1] === '+' ? 1 : -1) * (m[2] ? parseInt(m[2], 10) : 1);
    body = body.slice(0, m.index);
  }
  const counts = {};
  for (const part of body.split(/[·.]/)) {
    const lead = /^(\d+)/.exec(part);
    const mult = lead ? parseInt(lead[1], 10) : 1;
    const sub = parseGroup(lead ? part.slice(lead[1].length) : part, 0);
    if (sub.pos !== (lead ? part.length - lead[1].length : part.length)) throw new Error(`Bad formula: ${str}`);
    for (const [el, n] of Object.entries(sub.counts)) counts[el] = (counts[el] || 0) + n * mult;
  }
  return { counts, charge };
}

function parseGroup(s, pos) {
  const counts = {};
  while (pos < s.length) {
    const c = s[pos];
    if (c === '(') {
      const inner = parseGroup(s, pos + 1);
      pos = inner.pos;
      if (s[pos] !== ')') throw new Error(`Unclosed bracket in ${s}`);
      pos++;
      const n = readNumber(s, pos);
      pos = n.pos;
      for (const [el, k] of Object.entries(inner.counts)) counts[el] = (counts[el] || 0) + k * n.value;
    } else if (c === ')') {
      break;
    } else if (/[A-Z]/.test(c)) {
      let el = c;
      pos++;
      while (pos < s.length && /[a-z]/.test(s[pos])) el += s[pos++];
      const n = readNumber(s, pos);
      pos = n.pos;
      counts[el] = (counts[el] || 0) + n.value;
    } else {
      throw new Error(`Bad character '${c}' in formula ${s}`);
    }
  }
  return { counts, pos };
}

function readNumber(s, pos) {
  let k = pos;
  while (k < s.length && /\d/.test(s[k])) k++;
  return { value: k > pos ? parseInt(s.slice(pos, k), 10) : 1, pos: k };
}

const SUB = '₀₁₂₃₄₅₆₇₈₉';
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export const subscript = (n) => String(n).replace(/\d/g, (d) => SUB[d]);

// 'CuSO4·5H2O' → 'CuSO₄·5H₂O', 'SO4-2' → 'SO₄²⁻'
export function displayFormula(str) {
  let body = str, ch = '';
  const m = /([+-])(\d*)$/.exec(str);
  if (m) {
    body = str.slice(0, m.index);
    ch = (m[2] && m[2] !== '1' ? m[2].replace(/\d/g, (d) => SUP[d]) : '') + (m[1] === '+' ? '⁺' : '⁻');
  }
  // Digits after a letter or ')' are subscripts; a leading hydrate count stays normal.
  body = body.replace(/([A-Za-z)])(\d+)/g, (_, a, n) => a + subscript(n));
  return body + ch;
}
