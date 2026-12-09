'use strict';
/* Helpers visuais: ícones, formatação, componentes e gráficos (SVG/HTML puros, sem bibliotecas). */

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON = {
  treino: '<path d="M3 9v6M6.5 6v12M17.5 6v12M21 9v6M6.5 12h11"/>',
  fin: '<rect x="2.5" y="5" width="19" height="14" rx="3.5"/><path d="M2.5 10h19M6.5 15h4"/>',
  pessoal: '<rect x="4" y="3.5" width="16" height="17" rx="3.5"/><path d="M8.5 9.2l1.4 1.4 2.4-2.6M8.5 15.2l1.4 1.4 2.4-2.6M14.5 9.5H16M14.5 15.5H16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  chevL: '<path d="M15 5l-7 7 7 7"/>',
  weight: '<path d="M7.2 8h9.6l2 12H5.2l2-12z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.4v5.2l4.6-2.6z" fill="currentColor" stroke="none"/>',
  tiktok: '<path d="M14 3v11.2a3.6 3.6 0 1 1-3.6-3.6M14 3c.35 2.5 2 4.1 4.6 4.3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.2 2"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
  spark: '<path d="M12 3l1.9 5.4L19.5 10l-5.6 1.7L12 17l-1.9-5.3L4.5 10l5.6-1.6z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  flame: '<path d="M12 3c.9 3.3 5 5.4 5 10a5 5 0 0 1-10 0c0-2 1-3.3 2.1-4.3.3 1.3 1 2.1 2 2.3C10.6 8.2 11 5.6 12 3z"/>',
  heart: '<path d="M12 20s-7.5-4.5-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10z"/>',
  alert: '<path d="M12 4l9.2 16H2.8z"/><path d="M12 10v4.2M12 17.4v.1"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.8v.1"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  upload: '<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  chart: '<path d="M5 20V11M12 20V5M19 20v-7"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z"/>',
  bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4M4 4v4h4M4 13a8 8 0 0 0 14.5 4M20 20v-4h-4"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  home: '<path d="M4 11l8-7 8 7v8a2 2 0 0 1-2 2h-3v-6H9v6H6a2 2 0 0 1-2-2z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
};
const ico = (n, c = '') => `<svg class="ic ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;

/* ---------- formatação ---------- */
const nf = (n, d = 0) => Number(n || 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const brl = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const brl0 = n => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const pctf = (x, d = 0) => nf((x || 0) * 100, d) + '%';
const compacto = n => { const a = Math.abs(n); if (a >= 1e6) return nf(n / 1e6, a >= 1e7 ? 0 : 1) + ' mi'; if (a >= 1e4) return nf(n / 1e3, 0) + ' mil'; return nf(n, 0); };
const isoDe = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dataDeIso = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDia = s => dataDeIso(s).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
const clone = o => JSON.parse(JSON.stringify(o));
const toggleEm = (arr, v, on) => { const i = arr.indexOf(v); if (on && i < 0) arr.push(v); if (!on && i >= 0) arr.splice(i, 1); };

/* ---------- links de vídeo (busca; não aponto vídeos específicos para não linkar algo removido) ---------- */
const termoBusca = n => String(n).replace(/\s*\(.*?\)/g, '').trim();
const ytUrl = n => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(termoBusca(n) + ' execução correta');
const ttUrl = n => 'https://www.tiktok.com/search?q=' + encodeURIComponent(termoBusca(n) + ' como fazer');
const linksVideo = n => `<div class="links"><a class="lnk yt" href="${esc(ytUrl(n))}" target="_blank" rel="noopener noreferrer">${ico('youtube')}Ver no YouTube</a><a class="lnk" href="${esc(ttUrl(n))}" target="_blank" rel="noopener noreferrer">${ico('tiktok')}Ver no TikTok</a></div>`;

/* ---------- componentes ---------- */
const segPrev = {};
function seg(id, opcoes, sel, act) {
  const i = Math.max(0, opcoes.findIndex(o => o.k === sel));
  const prev = segPrev[id] ?? i;
  segPrev[id] = i;
  return `<div class="seg" data-seg-to="${i}" style="--n:${opcoes.length};--i:${prev}" role="tablist">${opcoes.map(o => `<button type="button" role="tab" aria-selected="${o.k === sel}" data-act="${act}" data-arg="${esc(o.k)}" class="${o.k === sel ? 'on' : ''}">${o.icon ? ico(o.icon) : ''}${esc(o.t)}</button>`).join('')}</div>`;
}
function animarSeg() {
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('[data-seg-to]').forEach(s => s.style.setProperty('--i', s.dataset.segTo))));
}
const ring = (pct, txt) => `<div class="ring"><svg viewBox="0 0 36 36"><circle class="bg" cx="18" cy="18" r="15.9155"/><circle class="fg" cx="18" cy="18" r="15.9155" stroke-dasharray="${Math.max(0, Math.min(100, pct))} 100"/></svg><span>${esc(txt ?? Math.round(pct) + '%')}</span></div>`;
function stat(label, valor, delta) {
  let d = '';
  if (delta) {
    const cls = delta.dir === 'flat' ? '' : delta.bom ? 'up' : 'down';
    d = `<div class="d ${cls}">${delta.dir === 'up' ? ico('up') : delta.dir === 'down' ? ico('down') : ''}<span>${esc(delta.txt)}</span></div>`;
  }
  return `<div class="stat"><div class="l">${esc(label)}</div><div class="v num">${esc(valor)}</div>${d}</div>`;
}
function meter(p, nivel) {
  const w = Math.max(0, Math.min(100, p * 100));
  return `<div class="meter ${nivel || ''}" role="meter" aria-valuenow="${Math.round(w)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${w}%"></i></div>`;
}
const nota = (tipo, titulo, texto, icone) => `<div class="note ${tipo}">${ico(icone || (tipo === 'crit' || tipo === 'warn' ? 'alert' : tipo === 'ok' ? 'check' : 'info'))}<div>${titulo ? `<b>${esc(titulo)}</b>` : ''}${esc(texto)}</div></div>`;
const vazio = (icone, titulo, texto, botao) => `<div class="card empty">${ico(icone)}<b>${esc(titulo)}</b><span>${esc(texto)}</span>${botao || ''}</div>`;
// carregamento discreto (versão mínima da abertura): um anel fino com o A dentro
const carregando = txt => `<div class="loading" role="status"><svg viewBox="0 0 40 40" aria-hidden="true"><circle class="lr" cx="20" cy="20" r="16"/><path class="la" d="M14 27L20 12L26 27M16.5 22.5h7"/></svg><span>${esc(txt || 'Carregando…')}</span></div>`;
const aberto = (k, padrao = false) => (typeof S !== 'undefined' && S.ab[k] !== undefined ? S.ab[k] : padrao);

/* ---------- gráficos ---------- */
const tipAttr = o => `data-tip="${esc(JSON.stringify(o))}"`;
function bonito(max) { // teto "limpo": a metade também é um número redondo (0 / 500 / 1.000, 0 / 1.000 / 2.000 ...)
  if (!(max > 0)) return 1;
  const e = Math.pow(10, Math.floor(Math.log10(max)));
  const f = max / e;
  const n = [1, 2, 4, 6, 8, 10].find(x => f <= x + 1e-9);
  return n * e;
}
function rankBars(itens) {
  const max = Math.max(...itens.map(i => i.valor), 1);
  return `<div class="rank">${itens.map(i => {
    const txt = i.txt ?? brl(i.valor);
    return `<div class="rk" tabindex="0" ${tipAttr({ t: i.nome, v: txt, d: i.det || '' })} aria-label="${esc(`${i.nome}: ${txt}${i.det ? ', ' + i.det : ''}`)}">
      <span class="n">${esc(i.nome)}${i.sub ? ` <small>${esc(i.sub)}</small>` : ''}</span><span class="v num">${esc(txt)}</span>
      <span class="tr"><i style="width:${Math.max(2, (i.valor / max) * 100)}%"></i></span></div>`;
  }).join('')}</div>`;
}
function colunas(labels, series, o = {}) {
  const W = 320, H = 196, pl = 40, pr = 6, pt = 12, pb = 26;
  const pw = W - pl - pr, ph = H - pt - pb;
  const teto = bonito(Math.max(...series.flatMap(s => s.valores), 0));
  const gw = pw / labels.length, n = series.length;
  const bw = Math.min(24, (gw - 12 - 2 * (n - 1)) / n);
  const tot = bw * n + 2 * (n - 1);
  const y = v => pt + ph - (v / teto) * ph;
  let s = `<svg class="cols" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria || 'Gráfico de colunas')}">`;
  // um único estilo por eixo: por extenso abaixo de 10.000 e compacto (5 mil, 10 mil) quando o eixo chega lá
  const tick = v => (teto >= 1e6 ? (v === 0 ? '0' : nf(v / 1e6, 1) + ' mi') : teto >= 1e4 ? (v === 0 ? '0' : nf(v / 1e3, v % 1e3 ? 1 : 0) + ' mil') : nf(v));
  for (let k = 0; k <= 2; k++) {
    const v = (teto * k) / 2, yy = y(v);
    s += `<line class="${k === 0 ? 'ax' : 'g'}" x1="${pl}" x2="${W - pr}" y1="${yy}" y2="${yy}"/><text x="${pl - 6}" y="${yy + 3.5}" text-anchor="end">${tick(v)}</text>`;
  }
  labels.forEach((lb, gi) => {
    const gx = pl + gi * gw, x0 = gx + (gw - tot) / 2;
    series.forEach((se, si) => {
      const v = se.valores[gi];
      if (!(v > 0)) return;
      const h = Math.max(2, (v / teto) * ph), x = x0 + si * (bw + 2), yy = pt + ph - h, r = Math.min(4, h / 2, bw / 2);
      s += `<path d="M${x} ${yy + r}Q${x} ${yy} ${x + r} ${yy}H${x + bw - r}Q${x + bw} ${yy} ${x + bw} ${yy + r}V${pt + ph}H${x}Z" fill="${se.cor}"/>`;
    });
    s += `<text x="${gx + gw / 2}" y="${H - 8}" text-anchor="middle">${esc(lb)}</text>`;
    const rows = series.map(se => ({ k: se.nome, v: brl(se.valores[gi]), c: se.cor }));
    s += `<rect class="hit" x="${gx}" y="${pt}" width="${gw}" height="${ph + pb - 6}" tabindex="0" ${tipAttr({ t: lb, rows })} aria-label="${esc(lb + ': ' + series.map(se => se.nome + ' ' + brl(se.valores[gi])).join(', '))}"/>`;
  });
  return s + '</svg>';
}
function segmentos(partes) { // uma barra "alta" segmentada: a parte imprime a % quando cabe
  const tot = partes.reduce((s, p) => s + Math.max(0, p.valor), 0) || 1;
  const vis = partes.filter(p => p.valor > 0);
  return `<div class="segbar" role="img" aria-label="${esc(partes.map(p => `${p.nome} ${nf((p.valor / tot) * 100)}%`).join(', '))}">${vis.map(p => {
    const sh = p.valor / tot;
    return `<div class="${p.cls}" style="flex:${sh} 1 0" tabindex="0" ${tipAttr({ t: p.nome, v: nf(sh * 100) + '%', d: p.det || '' })}>${sh >= 0.12 ? nf(sh * 100) + '%' : ''}</div>`;
  }).join('')}</div>`;
}
function semanaCols(vals, labels, extra) {
  const max = Math.max(...vals, 0), im = vals.indexOf(max);
  return `<div class="c7">${vals.map((v, i) => `<div class="${i === im && max > 0 ? 'max' : ''}" tabindex="0" ${tipAttr({ t: labels[i], v: brl(v), d: extra && extra[i] ? extra[i] : '' })} aria-label="${esc(labels[i] + ': ' + brl(v))}"><i style="height:${max > 0 ? Math.max(3, Math.round((v / max) * 88)) : 3}px"></i><span>${esc(labels[i])}</span></div>`).join('')}</div>`;
}
const legenda = itens => `<div class="legend">${itens.map(i => `<span class="lg"><i style="background:${i.cor}"></i>${esc(i.nome)}</span>`).join('')}</div>`;
function tabela(cab, linhas, chave) {
  return `<details class="tv" data-k="${esc(chave)}" ${aberto(chave) ? 'open' : ''}><summary>Ver como tabela</summary><div class="tbl"><table><thead><tr>${cab.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}

/* ---------- tooltip (mouse, toque e teclado; usa textContent: os rótulos podem vir de planilhas) ---------- */
function iniciarTooltip() {
  const tip = document.getElementById('tip');
  let timer = null;
  const esconder = () => { tip.classList.remove('on'); clearTimeout(timer); };
  const mostrar = (el, px, py) => {
    let d;
    try { d = JSON.parse(el.dataset.tip); } catch { return; }
    tip.textContent = '';
    const add = (tag, txt, st) => { const e = document.createElement(tag); e.textContent = txt; if (st) Object.assign(e.style, st); tip.appendChild(e); return e; };
    if (d.t) add('span', d.t);
    if (d.v) add('b', d.v);
    (d.rows || []).forEach(r => {
      const e = document.createElement('em'), i = document.createElement('i'), k = document.createElement('span'), v = document.createElement('b');
      i.style.background = r.c; k.textContent = r.k; v.textContent = r.v; v.style.cssText = 'display:inline;font-size:13px';
      e.append(i, k, v); tip.appendChild(e);
    });
    if (d.d) add('span', d.d, { display: 'block', marginTop: '2px' });
    tip.classList.add('on');
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const x = Math.min(Math.max(8, px - w / 2), innerWidth - w - 8);
    let y = py - h - 14; if (y < 8) y = py + 24;
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  };
  const alvo = e => (e.target.closest ? e.target.closest('[data-tip]') : null);
  document.addEventListener('pointerover', e => { const el = alvo(e); if (el && e.pointerType !== 'touch') mostrar(el, e.clientX, e.clientY); });
  document.addEventListener('pointermove', e => { const el = alvo(e); if (el && e.pointerType !== 'touch') mostrar(el, e.clientX, e.clientY); });
  document.addEventListener('pointerout', e => { if (alvo(e) && e.pointerType !== 'touch') esconder(); });
  document.addEventListener('pointerdown', e => {
    const el = alvo(e);
    if (!el) { esconder(); return; }
    if (e.pointerType === 'touch') { mostrar(el, e.clientX, e.clientY); clearTimeout(timer); timer = setTimeout(esconder, 2600); }
  });
  document.addEventListener('focusin', e => { const el = alvo(e); if (el) { const r = el.getBoundingClientRect(); mostrar(el, r.left + r.width / 2, r.top); } });
  document.addEventListener('focusout', e => { if (alvo(e)) esconder(); });
  window.addEventListener('scroll', esconder, { passive: true });
}
