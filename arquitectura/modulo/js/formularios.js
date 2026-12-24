/* =====================================================================
   Vértice · Arquitectura — formularios modales (elemento, relación, vista y confirmación).
   Cada función devuelve una promesa: el objeto rellenado, o null si se cancela. Todo texto entra escapado.
   ===================================================================== */
import { TIPOS, RELACIONES, VISTAS, CAPAS_C3, ESTADOS, ATRIBUTOS, HORIZONTE_DEFECTO, CAPAS_FUNCION } from './catalogo.js';
import { relacionPermitida, cierraCiclo } from './modelo.js';
import { DRIVERS, codReq } from './decisiones.js';
import { REGLAS, MADUREZ, textoLimite } from './presupuestos.js';
import { PERFILES, NOTACIONES, NORMAS, nombreNotacion } from './ajustes.js';

export const enlacesNormas = n => (NORMAS[n] || []).map(([t, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(' · ');

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opciones = (pares, actual) => pares.map(([v, t]) => `<option value="${esc(v)}"${v === actual ? ' selected' : ''}>${esc(t)}</option>`).join('');
const nombreTipo = t => `${TIPOS[t].nombre} (${TIPOS[t].nombreNaf})`;

/* Diálogo genérico: html del cuerpo; alMontar(box, cerrar, ok) puede añadir comportamiento; `leer(box)` da el valor al aceptar
   (devuelve un texto de error para no cerrar). */
export function dialogo({ titulo, cuerpo, boton = 'Aceptar', peligro = false, leer = () => true, alMontar }) {
  return new Promise(res => {
    const fondo = document.createElement('div'); fondo.className = 'scrim';
    fondo.innerHTML = `<form class="modal" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><h2>${esc(titulo)}</h2>${cuerpo}
      <p class="note err" id="f-err" hidden></p>
      <div class="row" style="justify-content:flex-end"><button type="button" class="btn" id="f-cancelar">Cancelar</button><button type="submit" class="btn ${peligro ? 'danger' : 'primary'}" id="f-ok">${esc(boton)}</button></div></form>`;
    document.body.append(fondo);
    const form = fondo.querySelector('form');
    const fin = v => { fondo.remove(); document.removeEventListener('keydown', tecla); res(v); };
    const tecla = e => { if (e.key === 'Escape') fin(null); };
    document.addEventListener('keydown', tecla);
    fondo.addEventListener('mousedown', e => { if (e.target === fondo) fin(null); });
    form.querySelector('#f-cancelar').onclick = () => fin(null);
    form.onsubmit = e => {
      e.preventDefault();
      const v = leer(form);
      if (typeof v === 'string') { const m = form.querySelector('#f-err'); m.textContent = v; m.hidden = false; return; }
      fin(v);
    };
    alMontar && alMontar(form);
    form.querySelector('input,select,textarea')?.focus();
  });
}

/* Campos de los atributos propios de un tipo (flujos y conexiones): select si la lista es cerrada; el escenario sugiere los ya usados. */
const escenariosDe = M => [...new Set([...(M?.elementos?.values() || [])].map(e => e.atributos?.escenario).filter(Boolean))].sort();
function camposAtributos(tipo, valores = {}, M) {
  return (ATRIBUTOS[tipo] || []).map(a => {
    const v = valores[a.clave] ?? (a.clave === 'horizonte' ? HORIZONTE_DEFECTO : a.valores ? a.valores[0] : '');
    const campo = a.valores ? `<select class="inp" name="at-${a.clave}">${opciones(a.valores.map(x => [x, x]), v)}</select>`
      : `<input class="inp" name="at-${a.clave}" value="${esc(v)}" maxlength="200"${a.clave === 'escenario' ? ' list="f-escenarios"' : ''}>`;
    return `<label class="f"><span>${esc(a.nombre)}</span>${campo}</label>`;
  }).join('') + (tipo === 'informacion' ? `<datalist id="f-escenarios">${escenariosDe(M).map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : '');
}
const leerAtributos = (f, tipo, previos = {}) => {
  const out = { ...previos };
  for (const a of ATRIBUTOS[tipo] || []) { const c = f.querySelector(`[name="at-${a.clave}"]`); if (c) out[a.clave] = c.value.trim(); }
  return out;
};

/* formularioElemento(el|null, { tiposPermitidos, M }) → Promise<El|null>  (en alta, sin id ni rev). */
export function formularioElemento(el, { tiposPermitidos = Object.keys(TIPOS), M } = {}) {
  const e = el || { tipo: tiposPermitidos[0], codigo: '', nombre: '', descripcion: '', capaC3: '', estado: 'Propuesto', atributos: {} };
  const tipos = el ? [e.tipo] : tiposPermitidos;
  return dialogo({
    titulo: el ? 'Editar elemento' : 'Nuevo elemento', boton: el ? 'Guardar' : 'Crear',
    cuerpo: `<label class="f"><span>Tipo</span><select class="inp" name="tipo"${el ? ' disabled' : ''}>${opciones(tipos.map(t => [t, nombreTipo(t)]), e.tipo)}</select></label>
      <label class="f"><span>Código</span><input class="inp" name="codigo" value="${esc(e.codigo)}" maxlength="40"></label>
      <label class="f"><span>Nombre</span><input class="inp" name="nombre" value="${esc(e.nombre)}" maxlength="200"></label>
      <label class="f"><span>Descripción</span><textarea class="inp" name="descripcion" rows="3">${esc(e.descripcion)}</textarea></label>
      <label class="f" id="f-capa"><span>Capa de la Taxonomía C3 (C3 Taxonomy)</span><select class="inp" name="capaC3"><option value="">Sin capa</option>${opciones(CAPAS_C3.map(c => [c, c]), e.capaC3)}</select></label>
      <div id="f-atributos"></div>
      <label class="f"><span>Estado</span><select class="inp" name="estado">${opciones(ESTADOS.map(s => [s, s]), e.estado)}</select></label>`,
    alMontar: f => {
      const ver = () => {
        const t = f.tipo.value;
        f.querySelector('#f-capa').hidden = !['S', 'P'].includes(TIPOS[t]?.fila) || t === 'conexion';
        f.querySelector('#f-atributos').innerHTML = camposAtributos(t, t === e.tipo ? e.atributos : {}, M);
      };
      f.tipo.onchange = ver; ver();
    },
    leer: f => {
      if (!f.nombre.value.trim()) return 'El nombre es obligatorio.';
      const t = f.tipo.value, capa = ['S', 'P'].includes(TIPOS[t].fila) && t !== 'conexion' ? f.capaC3.value : '';
      return { ...e, tipo: t, codigo: f.codigo.value.trim(), nombre: f.nombre.value.trim(), descripcion: f.descripcion.value, capaC3: capa, estado: f.estado.value,
        atributos: leerAtributos(f, t, t === e.tipo ? e.atributos : {}) };
    },
  });
}

/* formularioFlujo({ M }) → Promise<{ datos, emisor, receptor }|null>: alta de un flujo con su nodo origen y destino. */
export function formularioFlujo({ M }) {
  const nodos = [...M.elementos.values()].filter(e => e.tipo === 'nodo' && e.estado !== 'Retirado')
    .sort((a, b) => String(a.codigo || a.id).localeCompare(String(b.codigo || b.id), 'es', { numeric: true })).map(n => [n.id, `${n.codigo ? n.codigo + ' · ' : ''}${n.nombre}`]);
  const sel = (name, t) => `<label class="f"><span>${t}</span><select class="inp" name="${name}"><option value="">Elige un nodo…</option>${opciones(nodos, '')}</select></label>`;
  return dialogo({
    titulo: 'Nuevo flujo de información', boton: 'Crear',
    cuerpo: `<label class="f"><span>Código (ID)</span><input class="inp" name="codigo" maxlength="40" placeholder="IE-001"></label>
      <label class="f"><span>Nombre</span><input class="inp" name="nombre" maxlength="200"></label>
      ${sel('emisor', 'Nodo origen')}${sel('receptor', 'Nodo destino')}
      ${camposAtributos('informacion', {}, M)}
      <label class="f"><span>Descripción</span><textarea class="inp" name="descripcion" rows="2"></textarea></label>`,
    leer: f => {
      if (!f.nombre.value.trim()) return 'El nombre es obligatorio.';
      if (!f.emisor.value || !f.receptor.value) return 'Elige el nodo origen y el nodo destino.';
      if (f.emisor.value === f.receptor.value) return 'El nodo origen y el destino deben ser distintos.';
      return { emisor: f.emisor.value, receptor: f.receptor.value,
        datos: { codigo: f.codigo.value.trim(), nombre: f.nombre.value.trim(), descripcion: f.descripcion.value, atributos: leerAtributos(f, 'informacion') } };
    },
  });
}

/* dialogoAsignar({ M, flujo, actuales }) → Promise<[idConexión]|null>: qué conexiones físicas transportan el flujo. */
export function dialogoAsignar({ M, flujo, actuales = [] }) {
  const cnx = [...M.elementos.values()].filter(e => e.tipo === 'conexion' && e.estado !== 'Retirado')
    .sort((a, b) => String(a.codigo || a.id).localeCompare(String(b.codigo || b.id), 'es', { numeric: true }));
  const marcadas = new Set(actuales);
  return dialogo({
    titulo: `Conexiones que transportan ${flujo.codigo || flujo.id}`, boton: 'Guardar',
    cuerpo: cnx.length ? `<p class="muted small">Marca una o varias (varias = rutas redundantes).</p><div class="lista-casillas">${cnx.map(k => `<label class="f chk"><input type="checkbox" name="cnx" value="${esc(k.id)}"${marcadas.has(k.id) ? ' checked' : ''}> <span>${esc(k.codigo || k.id)} · ${esc(k.nombre)}${k.atributos?.medio ? ' (' + esc(k.atributos.medio) + ')' : ''}</span></label>`).join('')}</div>`
      : '<p class="muted">No hay conexiones físicas. Créalas en una vista P3.</p>',
    leer: f => [...f.querySelectorAll('input[name="cnx"]:checked')].map(c => c.value),
  });
}

/* Tipos de relación que admite `de` y destinos válidos en el modelo (siempre vía relacionPermitida). */
export function opcionesRelacion(M, de) {
  const out = [];
  for (const [tipo, def] of Object.entries(RELACIONES)) {
    const destinos = [...M.elementos.values()].filter(x => x.id !== de.id && relacionPermitida(tipo, de.tipo, x.tipo) && !cierraCiclo(M, { tipo, de: de.id, a: x.id }));
    if (destinos.length) out.push({ tipo, nombre: def.nombre, destinos });
  }
  return out;
}

/* formularioRelacion({ de, M }) → Promise<{tipo, de, a, descripcion}|null>. */
export function formularioRelacion({ de, M }) {
  const ops = opcionesRelacion(M, de);
  if (!ops.length) return dialogo({ titulo: 'Nueva relación', cuerpo: '<p class="muted">No hay elementos con los que este tipo pueda relacionarse.</p>', boton: 'Cerrar', leer: () => null });
  return dialogo({
    titulo: 'Nueva relación desde ' + (de.codigo || de.id), boton: 'Crear',
    cuerpo: `<label class="f"><span>Relación</span><select class="inp" name="tipo">${opciones(ops.map(o => [o.tipo, o.nombre]), ops[0].tipo)}</select></label>
      <label class="f"><span>Hacia</span><select class="inp" name="a"></select></label>
      <label class="f"><span>Descripción</span><input class="inp" name="descripcion" maxlength="200"></label>`,
    alMontar: f => {
      const llenar = () => { f.a.innerHTML = opciones(ops.find(o => o.tipo === f.tipo.value).destinos.map(x => [x.id, `${x.codigo ? x.codigo + ' · ' : ''}${x.nombre} (${TIPOS[x.tipo].nombre})`])); };
      f.tipo.onchange = llenar; llenar();
    },
    leer: f => ({ tipo: f.tipo.value, de: de.id, a: f.a.value, descripcion: f.descripcion.value.trim() }),
  });
}

/* formularioVista() → Promise<{codigoNaf, nombre, proposito}|null>. */
export function formularioVista() {
  const cods = Object.keys(VISTAS);
  return dialogo({
    titulo: 'Nueva vista', boton: 'Crear',
    cuerpo: `<label class="f"><span>Vista NAF</span><select class="inp" name="codigoNaf">${opciones(cods.map(c => [c, `${c} · ${VISTAS[c].nombre} (${VISTAS[c].nombreNaf})`]), cods[0])}</select></label>
      <label class="f"><span>Nombre</span><input class="inp" name="nombre" maxlength="200"></label>
      <label class="f"><span>Propósito</span><textarea class="inp" name="proposito" rows="3"></textarea></label>`,
    alMontar: f => { f.nombre.value = VISTAS[f.codigoNaf.value].nombre; f.codigoNaf.onchange = () => { f.nombre.value = VISTAS[f.codigoNaf.value].nombre; }; },
    leer: f => f.nombre.value.trim() ? { codigoNaf: f.codigoNaf.value, nombre: f.nombre.value.trim(), proposito: f.proposito.value } : 'El nombre es obligatorio.',
  });
}

/* formularioLineaBase() → Promise<{nombre, descripcion}|null>; dialogoCerrarLineaBase(nombre) → Promise<{comentario}|null>. */
export const formularioLineaBase = () => dialogo({
  titulo: 'Nueva propuesta de línea base', boton: 'Crear',
  cuerpo: `<label class="f"><span>Nombre</span><input class="inp" name="nombre" maxlength="120"></label>
    <label class="f"><span>Descripción</span><textarea class="inp" name="descripcion" rows="3"></textarea></label>`,
  leer: f => f.nombre.value.trim() ? { nombre: f.nombre.value.trim(), descripcion: f.descripcion.value } : 'El nombre es obligatorio.',
});
export const dialogoCerrarLineaBase = nombre => dialogo({
  titulo: 'Cerrar «' + nombre + '»', boton: 'Cerrar y sellar',
  cuerpo: `<p class="small">Se congelan las vistas aprobadas en este momento, con hash. Después ya no se puede cambiar.</p>
    <label class="f"><span>Comentario</span><textarea class="inp" name="comentario" rows="3"></textarea></label>`,
  leer: f => ({ comentario: f.comentario.value }),
});

/* dialogoExportar({ vista, alcance, notacion, lineas, vistas }) → Promise<{ alcance, formato, origen?, vistas? }|null>.
   vista: { codigoNaf, nombre } o null (sin vista abierta: solo el proyecto); lineas: [{ id, nombre, vistas }] cerradas e íntegras (origen del
   PDF y del paquete); vistas: [{ id, codigoNaf, nombre, estado }] del estado actual, para elegir las del paquete. */
const FORMATOS = {
  vista: [['svg', 'Imagen SVG'], ['png', 'Imagen PNG'], ['md', 'Markdown'], ['puml', 'PlantUML (.puml)']],
  proyecto: [['md', 'Markdown (vistas aprobadas)'], ['archimate', 'ArchiMate (.xml)'], ['pdf', 'Documento PDF'], ['paquete', 'Paquete de diseño (.zip): PDF, PlantUML y fichas de las vistas elegidas'], ['excel', 'Matriz de trazabilidad (Excel)']],
};
const CON_NOTACION = ['svg', 'png', 'puml', 'paquete'], CON_ORIGEN = ['pdf', 'paquete'];
export function dialogoExportar({ vista = null, alcance = 'proyecto', notacion = null, lineas = [], vistas = [] } = {}) {
  if (!vista) alcance = 'proyecto';
  const radio = (nombre, valor, texto, marcado, extra = '') => `<label class="f-radio"><input type="radio" name="${nombre}" value="${esc(valor)}"${marcado ? ' checked' : ''}${extra}> ${esc(texto)}</label>`;
  return dialogo({
    titulo: 'Exportar', boton: 'Exportar',
    cuerpo: `<fieldset class="f"><legend>Alcance</legend>
        ${radio('alcance', 'vista', vista ? `Vista actual: ${vista.nombre || vista.codigoNaf}` : 'Vista actual (abre una vista)', alcance === 'vista', vista ? '' : ' disabled')}
        ${radio('alcance', 'proyecto', 'Proyecto completo', alcance === 'proyecto')}</fieldset>
      <fieldset class="f" id="f-formatos"><legend>Formato</legend></fieldset>
      <label class="f" id="f-origen" hidden><span>Origen del documento</span><select class="inp" name="origen"><option value="actual">Estado actual (vistas aprobadas)</option>${lineas.map(l => `<option value="${esc(l.id)}">Línea base ${esc(l.nombre)}</option>`).join('')}</select></label>
      <fieldset class="f" id="f-vistas" hidden><legend>Vistas</legend>
        <div class="row"><button type="button" class="btn sm" id="f-todas">Todas</button><button type="button" class="btn sm" id="f-ninguna">Ninguna</button></div>
        <div class="f-lista"></div></fieldset>
      <p class="small muted" id="f-notacion" hidden>Notación: ${esc(nombreNotacion(notacion))}, la del proyecto</p>`,
    alMontar: f => {
      const actual = () => f.querySelector('input[name="formato"]:checked')?.value;
      const ajustar = () => {
        const fm = actual(); f.querySelector('#f-origen').hidden = !CON_ORIGEN.includes(fm); f.querySelector('#f-notacion').hidden = !CON_NOTACION.includes(fm); f.querySelector('#f-vistas').hidden = fm !== 'paquete';
        f.origen.options[0].textContent = fm === 'paquete' ? 'Estado actual' : 'Estado actual (vistas aprobadas)';
      };
      /* Las vistas del origen elegido: de una línea base, todas marcadas; del estado actual, las aprobadas. */
      const listar = () => {
        const lb = lineas.find(l => l.id === f.origen.value), lista = lb ? lb.vistas : vistas;
        f.querySelector('.f-lista').innerHTML = lista.map(v => `<label class="f-radio"><input type="checkbox" name="vistas" value="${esc(v.id)}"${lb || v.estado === 'Aprobado' ? ' checked' : ''}> <span>${esc([v.codigoNaf, v.nombre].filter(Boolean).join(' · '))} <span class="muted small">${esc(v.estado)}</span></span></label>`).join('') || '<p class="small muted">No hay vistas.</p>';
      };
      const marcar = si => f.querySelectorAll('input[name="vistas"]').forEach(c => { c.checked = si; });
      f.querySelector('#f-todas').onclick = () => marcar(true); f.querySelector('#f-ninguna').onclick = () => marcar(false);
      f.origen.onchange = listar; listar();
      const pintar = () => {
        const al = f.querySelector('input[name="alcance"]:checked').value, previo = actual(), lista = FORMATOS[al];
        const elegido = lista.some(([v]) => v === previo) ? previo : lista[0][0];
        f.querySelector('#f-formatos').innerHTML = '<legend>Formato</legend>' + lista.map(([v, t]) => radio('formato', v, t, v === elegido)).join('');
        ajustar();
      };
      f.querySelectorAll('input[name="alcance"]').forEach(r => r.onchange = pintar);
      f.querySelector('#f-formatos').onchange = ajustar;
      pintar();
    },
    leer: f => {
      const alcance = f.querySelector('input[name="alcance"]:checked').value, formato = f.querySelector('input[name="formato"]:checked')?.value;
      if (!formato) return 'Elige un formato';
      if (formato === 'paquete') {
        const elegidas = [...f.querySelectorAll('input[name="vistas"]:checked')].map(c => c.value);
        return elegidas.length ? { alcance, formato, origen: f.origen.value, vistas: elegidas } : 'Elige al menos una vista';
      }
      return formato === 'pdf' ? { alcance, formato, origen: f.origen.value } : { alcance, formato };
    },
  });
}

/* confirmar(titulo, texto, { boton, peligro }) → Promise<boolean>. */
export const confirmar = (titulo, texto, { boton = 'Confirmar', peligro = false } = {}) =>
  dialogo({ titulo, cuerpo: `<p id="f-texto">${esc(texto)}</p>`, boton, peligro, leer: () => true }).then(v => v === true);

/* elegirRelacion(opciones [{tipo, nombre, de, a}], M) → Promise<opción|null>: cuando al unir dos cajas cabe más de una relación. */
export function elegirRelacion(opciones, M) {
  const nom = id => { const e = M.elementos.get(id); return e ? (e.codigo ? e.codigo + ' · ' : '') + e.nombre : id; };
  return dialogo({
    titulo: 'Elegir la relación', boton: 'Crear',
    cuerpo: `<label class="f"><span>Relación</span><select class="inp" name="opcion">${opciones.map((o, i) => `<option value="${i}">${esc(`${nom(o.de)} · ${o.nombre} · ${nom(o.a)}`)}</option>`).join('')}</select></label>`,
    leer: f => opciones[+f.opcion.value] || 'Elige una relación.',
  });
}

/* dialogoAsignarActividad({ actividad, recurso, opciones, capa }) → Promise<{ poner, quitar, nueva, directa }|null>, solo con lo que cambia.
   opciones: las de opcionesCelda; capa: la propuesta para una función nueva. */
export function dialogoAsignarActividad({ actividad, recurso, opciones: o, capa }) {
  const cod = e => e.codigo || e.id, nom = e => `${cod(e)} · ${e.nombre}`, lista = es => es.map(cod).join(', ');
  const casilla = x => {
    const notas = [x.otrasActividades.length && `también realiza ${lista(x.otrasActividades)}`, x.otrosRecursos.length && `también la ejecuta ${lista(x.otrosRecursos)}`].filter(Boolean).join('; ');
    return `<label class="f-radio"><input type="checkbox" name="funcion" value="${esc(x.funcion.id)}"${x.marcada ? ' checked' : ''}${x.fija ? ' disabled' : ''}>
      <span>${esc(nom(x.funcion))}${notas ? ` <span class="muted small">(${esc(notas)})</span>` : ''}${x.fija ? '<br><span class="muted small">Quitarla aquí cambiaría otras celdas: hazlo desde su ficha.</span>' : ''}</span></label>`;
  };
  return dialogo({
    titulo: 'Asignar', boton: 'Guardar',
    cuerpo: `<p>¿Cómo realiza <strong>${esc(nom(recurso))}</strong> la actividad <strong>${esc(nom(actividad))}</strong>?</p>
      ${o.funciones.length ? `<fieldset class="f"><legend>Funciones de recurso</legend><div class="f-lista">${o.funciones.map(casilla).join('')}</div></fieldset>` : ''}
      <label class="f"><span>Nueva función (opcional)</span><input class="inp" name="nueva" maxlength="200" placeholder="p. ej. Enrutar mensajes"></label>
      <label class="f"><span>Capa de la función nueva</span><select class="inp" name="capa">${opciones(CAPAS_FUNCION.map(c => [c, c]), capa)}</select></label>
      <label class="f-radio"><input type="checkbox" name="directa"${o.directa ? ' checked' : ''}> <span>Directa, sin función</span></label>`,
    leer: f => {
      const marcadas = new Set([...f.querySelectorAll('input[name="funcion"]:checked')].map(c => c.value)), nombre = f.nueva.value.trim();
      return {
        poner: o.funciones.filter(x => !x.marcada && marcadas.has(x.funcion.id)).map(x => x.funcion.id),
        quitar: o.funciones.filter(x => x.marcada && !marcadas.has(x.funcion.id)).map(x => x.funcion.id),
        nueva: nombre ? { nombre, capaFuncion: f.capa.value } : null,
        directa: f.directa.checked === o.directa ? undefined : f.directa.checked,
      };
    },
  });
}

/* formularioAcuerdo(ac, nombres, externo) → Promise<datos|null>: lo que se guarda con un ICD (un nombre) o un contrato (dos). */
export function formularioAcuerdo(ac, nombres, externo = false) {
  const icd = nombres.length === 1, campo = (nombre, t, v, extra = '') => `<label class="f"><span>${esc(t)}</span><input class="inp" name="${nombre}" value="${esc(v)}" maxlength="200"${extra}></label>`;
  const largo = (nombre, t, v) => `<label class="f"><span>${t}</span><textarea class="inp" name="${nombre}" rows="4">${esc(v)}</textarea></label>`;
  return dialogo({
    titulo: icd ? 'ICD de ' + nombres[0] : 'Contrato entre ' + nombres.join(' y '), boton: 'Guardar',
    cuerpo: campo('referencia', 'Referencia', ac.referencia)
      + (icd && externo ? campo('proveedor', 'Referencia del ICD del proveedor', ac.proveedor?.referencia) + campo('version', 'Versión o edición', ac.proveedor?.version) : '')
      + nombres.map((n, i) => campo('responsable' + i, icd ? 'Responsable' : 'Responsable de ' + n, ac.responsables[i])).join('')
      + (icd ? largo('notas', 'Notas', ac.notas) : largo('condiciones', 'Condiciones acordadas', ac.condiciones)
        + campo('por', 'Aceptado por (el otro lado)', ac.aceptacion?.por) + campo('fecha', 'Fecha de aceptación', ac.aceptacion?.fecha, ' type="date"')),
    leer: f => {
      const v = n => f.querySelector(`[name="${n}"]`)?.value.trim() ?? '';
      if (!v('referencia')) return 'La referencia es obligatoria.';
      const comun = { referencia: v('referencia'), responsables: nombres.map((_, i) => v('responsable' + i)) };
      return icd ? { ...comun, notas: v('notas'), ...(externo ? { proveedor: { referencia: v('proveedor'), version: v('version') } } : {}) }
        : { ...comun, condiciones: v('condiciones'), aceptacion: { por: v('por'), fecha: v('fecha') } };
    },
  });
}

/* dialogoInterfaces(filas) → Promise<[{ conexion, componente, interfaz|null }]|null>, solo lo que cambia.
   filas: [{ conexion, componente, opciones: [interfaz], actual: id|null }]. */
export function dialogoInterfaces(filas) {
  const nom = e => `${e.codigo || e.id} · ${e.nombre}`;
  return dialogo({
    titulo: 'Interfaces que usa cada conexión', boton: 'Guardar',
    cuerpo: filas.map((f, i) => `<label class="f"><span>${esc(nom(f.conexion))}, en ${esc(nom(f.componente))}</span>${f.opciones.length
      ? `<select class="inp" name="if${i}">${opciones([['', 'Sin indicar'], ...f.opciones.map(t => [t.id, nom(t)])], f.actual || '')}</select>` : '<span class="muted small">No declara interfaces. Añádelas en su ICD.</span>'}</label>`).join(''),
    leer: d => filas.map((f, i) => ({ conexion: f.conexion.id, componente: f.componente.id, interfaz: d.querySelector(`[name="if${i}"]`)?.value || null, antes: f.actual || null }))
      .filter(x => x.interfaz !== x.antes).map(({ antes, ...x }) => x),
  });
}

/* formularioAsr(asr, requisito) → Promise<{ driver, motivo }|null>. */
export function formularioAsr(asr, requisito) {
  return dialogo({
    titulo: 'Proponer como ASR', boton: 'Proponer',
    cuerpo: `<p>${esc(`${codReq(requisito.ref)} · ${requisito.titulo}`)}</p><label class="f"><span>Driver</span><select class="inp" name="driver">${opciones([['', 'Elige uno'], ...DRIVERS.map(d => [d, d])], asr?.driver || '')}</select></label>
      <label class="f"><span>Por qué condiciona la arquitectura</span><textarea class="inp" name="motivo" rows="4">${esc(asr?.motivo)}</textarea></label>`,
    leer: f => !f.driver.value ? 'Elige el driver.' : !f.motivo.value.trim() ? 'Escribe por qué condiciona la arquitectura.' : { driver: f.driver.value, motivo: f.motivo.value.trim() },
  });
}
/* formularioAdr(adr, { asrs, elementos }) → Promise<datos|null>. asrs y elementos: [{ id, texto }] que se pueden marcar. */
export function formularioAdr(d, listas) {
  const textos = [['contexto', 'Contexto'], ['alternativas', 'Alternativas descartadas y por qué'], ['decision', 'Decisión'], ['consecuencias', 'Consecuencias'], ['riesgos', 'Riesgos asumidos (opcional)']];
  const marcar = (nombre, t, xs) => `<fieldset class="f" data-lista="${nombre}"><legend>${t}</legend>${xs.length > 8 ? '<input class="inp" type="search" placeholder="Filtrar…" aria-label="Filtrar">' : ''}<div class="f-lista">${xs.length
    ? xs.map(x => `<label class="f-radio"><input type="checkbox" name="${nombre}" value="${esc(x.id)}"${d[nombre].includes(x.id) ? ' checked' : ''}> <span>${esc(x.texto)}</span></label>`).join('') : '<span class="muted small">No hay ninguno.</span>'}</div></fieldset>`;
  return dialogo({
    titulo: d.id || (d.sustituye ? 'ADR que sustituye a ' + d.sustituye : 'Nuevo ADR'), boton: 'Guardar',
    cuerpo: `<label class="f"><span>Título</span><input class="inp" name="titulo" value="${esc(d.titulo)}" maxlength="200"></label>`
      + textos.map(([k, t]) => `<label class="f"><span>${t}</span><textarea class="inp" name="${k}" rows="3">${esc(d[k])}</textarea></label>`).join('')
      + marcar('asrs', 'ASR que resuelve', listas.asrs) + marcar('elementos', 'Elementos que gobierna', listas.elementos),
    alMontar: f => f.querySelectorAll('[data-lista] input[type="search"]').forEach(i => {
      i.oninput = () => i.parentElement.querySelectorAll('label').forEach(l => { l.hidden = !l.textContent.toLowerCase().includes(i.value.trim().toLowerCase()); });
      i.onkeydown = e => { if (e.key === 'Enter') e.preventDefault(); };
    }),
    leer: f => {
      const marcados = n => [...f.querySelectorAll(`input[name="${n}"]:checked`)].map(c => c.value), v = k => f.querySelector(`[name="${k}"]`).value.trim();
      return v('titulo') ? { titulo: v('titulo'), ...Object.fromEntries(textos.map(([k]) => [k, v(k)])), asrs: marcados('asrs'), elementos: marcados('elementos') } : 'El título es obligatorio.';
    },
  });
}
/* pedirMotivo(titulo, texto, boton) → Promise<string|null>. */
export const pedirMotivo = (titulo, texto, boton) => dialogo({ titulo, boton, cuerpo: `<p>${esc(texto)}</p><label class="f"><span>Motivo</span><textarea class="inp" name="motivo" rows="3"></textarea></label>`, 
  leer: f => f.motivo.value.trim() ? { motivo: f.motivo.value.trim() } : 'Escribe el motivo.' }).then(v => v && v.motivo);

/* formularioPresupuesto(p, { elementos: [{ id, texto }], error(datos) → motivo | '' }) → Promise<{ nombre, regla, notas, partidas }|null>. */
export function formularioPresupuesto(p, { elementos, error }) {
  const fila = x => `<div class="partida"><label class="f"><span>Elemento</span><select class="inp" name="elemento">${opciones([['', 'Elige uno'], ...elementos.map(e => [e.id, e.texto])], x.elemento)}</select></label>
    <label class="f"><span>Cuota</span><input class="inp" name="cuota" inputmode="decimal" value="${esc(x.cuota)}"></label><label class="f"><span>Estimación</span><input class="inp" name="estimacion" inputmode="decimal" value="${esc(x.estimacion)}"></label>
    <label class="f"><span>Madurez</span><select class="inp" name="madurez">${opciones(MADUREZ.map(m => [m, m]), x.madurez)}</select></label><button type="button" class="btn sm" aria-label="Quitar la partida">Quitar</button></div>`;
  const vacia = { elemento: '', cuota: '', estimacion: '', madurez: MADUREZ[0] };
  return dialogo({
    titulo: p.id || 'Nuevo presupuesto', boton: 'Guardar',
    cuerpo: `<p class="small">${esc(`${codReq(p.requisito)} · límite ${textoLimite(p.base)}`)}</p><label class="f"><span>Nombre</span><input class="inp" name="nombre" value="${esc(p.nombre)}" maxlength="200"></label>
      <label class="f"><span>Regla de cálculo</span><select class="inp" name="regla">${opciones(REGLAS.map(r => [r, { Suma: 'Suma (latencia de un camino, capacidad)', Producto: 'Producto (disponibilidad en serie)', 'Peor caso': 'Peor caso (el peor de todos)' }[r]]), p.regla)}</select></label>
      <fieldset class="f"><legend>Partidas</legend><div id="f-partidas">${(p.partidas.length ? p.partidas : [vacia]).map(fila).join('')}</div><button type="button" class="btn sm" id="f-anadir">Añadir partida</button></fieldset>
      <label class="f"><span>Notas (opcional)</span><textarea class="inp" name="notas" rows="2">${esc(p.notas)}</textarea></label>`,
    alMontar: f => {
      const lista = f.querySelector('#f-partidas');
      lista.onclick = e => { const b = e.target.closest('button'); if (!b) return; b.closest('.partida').remove(); f.querySelector('#f-anadir').focus(); };
      f.querySelector('#f-anadir').onclick = () => { lista.insertAdjacentHTML('beforeend', fila(vacia)); lista.lastElementChild.querySelector('select').focus(); };
    },
    leer: f => {
      const v = (n, k) => n.querySelector(`[name="${k}"]`).value, partidas = [...f.querySelectorAll('.partida')].map(n => ({ elemento: v(n, 'elemento'), cuota: v(n, 'cuota').trim(), estimacion: v(n, 'estimacion').trim(), madurez: v(n, 'madurez') }));
      const d = { nombre: v(f, 'nombre').trim(), regla: v(f, 'regla'), notas: v(f, 'notas').trim(), partidas: partidas.filter(x => x.elemento || x.cuota || x.estimacion) };
      return error(d) || d;
    },
  });
}
/* formularioRiesgo(texto) → Promise<{ motivo, encargado, fecha }|null>. */
export const formularioRiesgo = texto => dialogo({
  titulo: 'Aceptar el riesgo', boton: 'Aceptar el riesgo',
  cuerpo: `<p>${esc(texto)}</p><label class="f"><span>Motivo</span><textarea class="inp" name="motivo" rows="3"></textarea></label><label class="f"><span>Quién se encarga</span><input class="inp" name="encargado" maxlength="120"></label><label class="f"><span>Cuándo se revisa</span><input class="inp" type="date" name="fecha"></label>`,
  leer: f => { const d = { motivo: f.motivo.value.trim(), encargado: f.encargado.value.trim(), fecha: f.fecha.value }; return !d.motivo ? 'Escribe el motivo.' : !d.encargado ? 'Escribe quién se encarga.' : !d.fecha ? 'Pon la fecha de revisión.' : d; },
});

/* formularioExcepcion(texto) → Promise<{ motivo, fecha }|null>. */
export const formularioExcepcion = texto => dialogo({
  titulo: 'Eximir un bloqueo', boton: 'Eximir',
  cuerpo: `<p>${esc(texto)}</p><p class="muted small">Dejará de bloquear hasta la fecha que pongas, o hasta que el aviso diga otra cosa. Quedan tu nombre y el motivo.</p><label class="f"><span>Motivo</span><textarea class="inp" name="motivo" rows="3"></textarea></label><label class="f"><span>Cuándo se revisa</span><input class="inp" type="date" name="fecha"></label>`,
  leer: f => { const d = { motivo: f.motivo.value.trim(), fecha: f.fecha.value }; return !d.motivo ? 'Escribe el motivo.' : !d.fecha ? 'Pon la fecha de revisión.' : d; },
});

/* formularioAjustes(ajustes) → Promise<ajustes|null>. Solo el administrador; valen para todo el equipo. */
export function formularioAjustes(a, { nombre = c => c, sinSimbolo = () => [] } = {}) {
  return dialogo({
    titulo: 'Ajustes del módulo', boton: 'Guardar',
    cuerpo: `<p class="muted small">Se guardan en la carpeta del proyecto y valen para todo el equipo.</p>
      ${a.ilegible ? '<p class="small aviso-lb">El fichero de ajustes no se puede leer. Si guardas, se sustituye por lo que elijas aquí.</p>' : ''}
      <label class="f"><span>Notación</span><select class="inp" name="notacion">${opciones([...(a.notacion ? [] : [['', 'Sin elegir']]), ...Object.entries(NOTACIONES)], a.notacion || '')}</select></label>
      <p class="muted small">Cómo se dibujan y se entregan las vistas. Cambiarla no toca los datos ni las aprobaciones.${a.cambiosNotacion?.length ? ` Último cambio: de ${esc(nombreNotacion(a.cambiosNotacion.at(-1).de))} a ${esc(nombreNotacion(a.cambiosNotacion.at(-1).a))}, por ${esc(nombre(a.cambiosNotacion.at(-1).por))} el ${esc(new Date(a.cambiosNotacion.at(-1).ts).toISOString().slice(0, 10))}.` : ''}</p>
      <div class="small" id="f-pierden" role="status"></div>
      <p class="muted small normas">Normas. ${Object.entries(NOTACIONES).map(([n, t]) => `${t}: ${enlacesNormas(n)}`).join('. ')}.</p>
      <label class="f"><span>Perfil de rigor</span><select class="inp" name="perfil">${opciones(PERFILES.map(p => [p, p]), a.perfil)}</select></label>
      <p class="muted small"><strong>Exploración</strong>: solo bloquean los errores del modelo. <strong>Estándar</strong>: además, lo que falta de requisitos, recursos, contratos externos o críticos y presupuestos. <strong>Estricto</strong>: además, decisiones, revisiones y acuerdos sin aprobar. Decide qué impide aprobar una vista o cerrar una línea base; no quita aprobaciones ya dadas.</p>
      <label class="f-radio"><input type="checkbox" name="exigirRequisitoEnServicios"${a.exigirRequisitoEnServicios ? ' checked' : ''}> <span>Exigir requisito también en servicios</span></label>
      <p class="muted small">Con esta casilla, Avisos muestra los servicios que no están trazados a ningún requisito (las capacidades se avisan siempre).</p>`,
    /* Antes de cambiar de notación: qué relaciones saldrán como la genérica. */
    alMontar: f => {
      f.notacion.onchange = () => {
        const n = f.notacion.value, l = n && n !== a.notacion ? sinSimbolo(n) : null;
        f.querySelector('#f-pierden').innerHTML = !l ? '' : !l.length ? `Todas las relaciones tienen símbolo propio en ${esc(NOTACIONES[n])}.`
          : `<details open><summary>${l.length} ${l.length === 1 ? 'relación se queda' : 'relaciones se quedan'} sin símbolo propio en ${esc(NOTACIONES[n])}: ${l.length === 1 ? 'saldrá' : 'saldrán'} como la genérica</summary><ul class="f-lista">${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`;
      };
    },
    leer: f => ({ exigirRequisitoEnServicios: f.exigirRequisitoEnServicios.checked, perfil: f.perfil.value, ...(f.notacion.value ? { notacion: f.notacion.value } : {}) }),
  });
}

/* dialogoImportar({ vistas, vista, leerFichero, plantilla }) → Promise<{ analisis, vista|null }|null>.
   Un solo diálogo: elegir el fichero (o bajar la plantilla), ver qué se creará y qué filas tienen error, y en qué vista
   meter lo nuevo. leerFichero(File) → análisis (o lanza un error legible); plantilla() descarga la plantilla. */
export const MAX_ERRORES = 200;
export function dialogoImportar({ vistas = [], vista = '', leerFichero, plantilla, titulo = 'Importar desde Excel', etiqueta = 'Fichero Excel (.xlsx o .xls)',
  accept = '.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel', falta = 'Elige primero un fichero Excel.' }) {
  let analisis = null;
  const n = () => analisis ? [analisis.resumen.nuevos, analisis.resumen.relNuevas] : [0, 0];
  return dialogo({
    titulo, boton: 'Importar',
    cuerpo: `<p class="muted small">Solo añade: lo que ya existe (mismo código) no se toca. Lo nuevo entra como «Propuesto».
        ${plantilla ? '<a href="#" id="imp-plantilla">Descargar la plantilla</a>.' : ''}</p>
      <label class="f"><span>${esc(etiqueta)}</span><input type="file" id="imp-fichero" accept="${esc(accept)}"></label>
      <p id="imp-resumen" hidden></p>
      <div id="imp-errores" class="imp-errores" hidden></div>
      <label class="f"><span>Añadir a la vista</span><select name="vista"><option value="">Ninguna (solo al modelo)</option>${opciones(vistas, vista)}</select></label>`,
    leer: fm => {
      if (!analisis) return falta;
      const [e, r] = n();
      if (!e && !r) return 'No hay nada nuevo que importar.';
      return { analisis, vista: fm.vista.value || null };
    },
    alMontar: f => {
      const ok = f.querySelector('#f-ok'), err = f.querySelector('#f-err'), res = f.querySelector('#imp-resumen'), tabla = f.querySelector('#imp-errores');
      if (plantilla) f.querySelector('#imp-plantilla').onclick = ev => { ev.preventDefault(); plantilla(); };
      f.querySelector('#imp-fichero').onchange = async ev => {
        const fichero = ev.target.files[0]; analisis = null; res.hidden = tabla.hidden = err.hidden = true; ok.textContent = 'Importar';
        if (!fichero) return;
        try { analisis = await leerFichero(fichero); }
        catch (e) { err.textContent = e.message || String(e); err.hidden = false; return; }
        const s = analisis.resumen;
        res.textContent = `${s.nuevos} elementos nuevos, ${s.existen} ya existen y ${s.errores} con error · ${s.relNuevas} relaciones nuevas, ${s.relExisten} ya existen y ${s.relErrores} con error.`;
        res.hidden = false;
        const errores = [...analisis.elementos.filter(x => x.accion === 'error').map(x => ({ fila: x.fila, hoja: x.hoja || 'Elementos', motivo: x.motivo })),
          ...analisis.relaciones.filter(x => x.accion === 'error').map(x => ({ fila: x.fila, hoja: x.hoja, motivo: x.motivo }))];
        if (errores.length) {
          tabla.innerHTML = `<table><thead><tr><th>Fila</th><th>Hoja</th><th>Motivo</th></tr></thead><tbody>${errores.slice(0, MAX_ERRORES).map(x => `<tr><td>${esc(x.fila)}</td><td>${esc(x.hoja)}</td><td>${esc(x.motivo)}</td></tr>`).join('')}</tbody></table>`
            + (errores.length > MAX_ERRORES ? `<p class="muted small">Y ${errores.length - MAX_ERRORES} filas más con error.</p>` : '') + '<p class="muted small">Las filas con error no se importan.</p>';
          tabla.hidden = false;
        }
        const [e, r] = n(); ok.textContent = `Importar ${e} elementos y ${r} relaciones`;
      };
    },
  });
}
