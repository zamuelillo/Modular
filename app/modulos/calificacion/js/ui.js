/* Utilidades de interfaz: escape, modales, avisos, CSV y descargas. */
'use strict';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = sel => document.querySelector(sel);
const clone = o => JSON.parse(JSON.stringify(o));
const fmtFecha = iso => iso ? new Date(iso).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—';

function toast(msg, tipo = 'ok') {
  const el = document.createElement('div');
  el.className = 'vx-toast' + (tipo === 'err' ? ' err' : tipo === 'warn' ? ' warn' : '');
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

/* Abre un modal. `body` es HTML con campos `name`. Resuelve con FormData al aceptar, o null al cancelar. */
function modal({ title, body, ok = 'Aceptar', cancel = 'Cancelar', danger = false, wide = false, onMount }) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'fixed inset-0 z-40 bg-black/40 flex items-start justify-center pt-16 px-4';
    wrap.innerHTML = `<form class="bg-white rounded-xl shadow-2xl w-full ${wide ? 'max-w-3xl' : 'max-w-md'} max-h-[80vh] flex flex-col">
      <div class="px-5 pt-4 pb-2 text-lg font-semibold">${esc(title)}</div>
      <div class="px-5 py-2 overflow-y-auto text-sm space-y-3">${body}</div>
      <div class="px-5 py-3 border-t flex justify-end gap-2">
        ${cancel ? `<button type="button" data-m="cancel" class="btn-sec">${esc(cancel)}</button>` : ''}
        <button type="submit" class="${danger ? 'btn-danger' : 'btn'}">${esc(ok)}</button>
      </div></form>`;
    const form = wrap.querySelector('form');
    const close = v => { wrap.remove(); resolve(v); };
    form.addEventListener('submit', e => { e.preventDefault(); close(new FormData(form)); });
    wrap.querySelector('[data-m=cancel]')?.addEventListener('click', () => close(null));
    wrap.addEventListener('keydown', e => { if (e.key === 'Escape') close(null); });
    document.body.appendChild(wrap);
    onMount?.(form);
    (form.querySelector('input:not([type=checkbox]),select,textarea') || form.querySelector('[type=submit]')).focus();
  });
}
const confirmar = (title, texto, ok = 'Eliminar') => modal({ title, body: `<p>${texto}</p>`, ok, danger: true }).then(r => !!r);
const pedirTexto = (title, label, valor = '') =>
  modal({ title, body: `<label class="lbl">${esc(label)}<input name="v" class="inp" value="${esc(valor)}" required></label>` }).then(r => r?.get('v')?.trim() || null);

function parseCsv(text) {
  const first = text.split('\n')[0];
  const delim = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim())).map(r => r.map(x => (/^'[=+\-@\t\r]/.test(x)?x.slice(1):x)));
}
const csvCell = v => { if (v == null) return ''; let s = String(v); if (typeof v !== 'number') { if(/^[=+\-@\t\r]/.test(s)&&!/^-?\d+([.,]\d+)?$/.test(s))s="'"+s; } return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const toCsv = (head, rows) => '﻿' + [head, ...rows].map(r => r.map(csvCell).join(';')).join('\r\n');
function download(name, content, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
