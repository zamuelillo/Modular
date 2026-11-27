        // ===== Manual integrado: generado en el build a partir de docs/manual.md (MANUAL = [{ id, title, html, text, subs }]) =====
        const helpBtn = (sec, cls = '') => `<button type="button" onclick="event.stopPropagation();openManual('${sec}')" title="Ayuda: abrir el manual en esta sección" aria-label="Ayuda" class="inline-flex items-center justify-center w-5 h-5 rounded-full border border-slate-600 text-slate-400 hover:text-cyan-300 hover:border-cyan-500 text-[11px] font-bold align-middle ${cls}">?</button>`;
        let manSec = 'introduccion', manQ = '';
        function ensureManModal() {
            if (document.getElementById('man-modal')) return;
            document.body.insertAdjacentHTML('beforeend', `<div id="man-modal" class="hidden fixed inset-0 bg-slate-950/90 flex items-center justify-center z-[60] backdrop-blur-sm p-3" onclick="if(event.target===this)closeManual()">
                <div class="bg-slate-900 border border-slate-700 rounded-lg w-full max-w-5xl h-[90vh] flex flex-col shadow-2xl">
                    <div class="flex items-center gap-3 p-4 border-b border-slate-800"><h2 class="font-bold text-cyan-400 tracking-widest text-sm">📖 MANUAL</h2>
                        <input id="man-q" oninput="manSearch(this.value)" placeholder="Buscar en el manual…" class="flex-1 max-w-sm bg-slate-950 border border-slate-700 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none focus:border-cyan-500">
                        <span class="flex-1"></span><button onclick="closeManual()" class="text-slate-400 hover:text-white text-lg leading-none" aria-label="Cerrar">×</button></div>
                    <div class="flex flex-1 min-h-0">
                        <nav id="man-nav" class="w-56 shrink-0 border-r border-slate-800 overflow-auto p-3 hidden md:block"></nav>
                        <div id="man-body" class="manual flex-1 overflow-auto p-6"></div>
                    </div></div></div>`);
        }
        function openManual(id) {
            ensureManModal();
            const sec = MANUAL.find(s => s.id === id) || MANUAL.find(s => s.subs.includes(id)) || MANUAL[0];
            manSec = sec.id; manQ = ''; document.getElementById('man-q').value = '';
            document.getElementById('man-modal').classList.remove('hidden');
            drawManual();
            const target = id !== sec.id ? document.getElementById('m-' + id) : null;
            document.getElementById('man-body').scrollTop = 0;
            if (target) target.scrollIntoView({ block: 'start' });
        }
        function closeManual() { const m = document.getElementById('man-modal'); if (m) m.classList.add('hidden'); }
        function manSearch(q) { manQ = q.trim(); drawManual(); }
        function drawManual() {
            const nav = document.getElementById('man-nav'), body = document.getElementById('man-body');
            nav.innerHTML = MANUAL.map(s => `<button onclick="openManual('${s.id}')" class="block w-full text-left text-xs px-2 py-1.5 rounded ${s.id === manSec && !manQ ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:bg-slate-800'}">${esc(s.title)}</button>`).join('');
            if (manQ) {
                const words = manQ.toLowerCase().split(/\s+/).filter(Boolean), hits = MANUAL.filter(s => words.every(w => s.text.toLowerCase().includes(w)));
                body.innerHTML = `<div class="text-xs text-slate-400 mb-3">${hits.length} sección(es) con «${esc(manQ)}»</div>` + (hits.map(s => {
                    const t = s.text, i = t.toLowerCase().indexOf(words[0]), a = Math.max(0, i - 60), snip = (a ? '…' : '') + t.slice(a, i + 140) + '…';
                    const mark = esc(snip).replace(new RegExp('(' + words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi'), '<mark class="bg-amber-400/40 text-inherit rounded px-0.5">$1</mark>');
                    return `<button onclick="openManual('${s.id}')" class="block w-full text-left border border-slate-800 hover:border-cyan-600 rounded p-3 mb-2"><div class="text-sm font-bold text-cyan-300">${esc(s.title)}</div><div class="text-xs text-slate-400 mt-1">${mark}</div></button>`;
                }).join('') || '<div class="text-sm text-slate-400">Sin resultados.</div>');
                return;
            }
            const s = MANUAL.find(x => x.id === manSec) || MANUAL[0], i = MANUAL.indexOf(s);
            body.innerHTML = s.html + `<div class="flex justify-between mt-8 pt-4 border-t border-slate-800 text-xs">${i > 0 ? `<button onclick="openManual('${MANUAL[i - 1].id}')" class="text-cyan-400 hover:underline">← ${esc(MANUAL[i - 1].title)}</button>` : '<span></span>'}${i < MANUAL.length - 1 ? `<button onclick="openManual('${MANUAL[i + 1].id}')" class="text-cyan-400 hover:underline">${esc(MANUAL[i + 1].title)} →</button>` : ''}</div>`;
        }
        document.addEventListener('keydown', e => { if (e.key === 'F1') { e.preventDefault(); openManual(); } else if (e.key === 'Escape') closeManual(); });
