/* Mango: pantallas. Los datos viven en la cuenta de cada persona (ver nube.js). */
(function () {
  'use strict';
  const E = window.AlDia;
  const CLAVE = 'al-dia-estado-v1';
  const $ = id => document.getElementById(id);
  const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f = E.fmt, fc = E.fmtCorto;
  const hoy = () => E.hoyISO();
  const horaAhora = () => new Date().getHours();
  const App = {
    s: null, tab: 'hoy', sub: 'deudas', texto: '', compro: '', comproHecho: false,
    plan: { cuotas: 1, interes: 'sin', valor: '', deTexto: false },
    rep: { monto: '', fecha: null, origen: null, modo: 'orden' },
    abiertos: new Set(), errorGuardado: false, toastT: null
  };
  const movimiento = () => !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  const CLASES = {
    necesario: { t: 'Necesario', k: 'bien', i: '✓' },
    gustito: { t: 'Gustito', k: 'ojo', i: '!' },
    innecesario: { t: 'Innecesario', k: 'mal', i: '×' }
  };
  const pill = (k, t, i = '') => `<span class="pill ${k}">${i ? `<span aria-hidden="true">${i}</span>` : ''}${esc(t)}</span>`;
  const pillClase = c => { const x = CLASES[c] || CLASES.gustito; return pill(x.k, x.t, x.i); };

  const ICONOS = {
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6"/>',
    hoy: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    cargar: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    tarjetas: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10.5h18"/>',
    deudas: '<path d="M6 3h11a2 2 0 012 2v16H7a2 2 0 01-2-2V4a1 1 0 011-1z"/><path d="M9 8h7M9 12h7"/>',
    compro: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .7-1.5 1.2-1.5 2.5"/><path d="M12 17.2v.1"/>',
    repartir: '<path d="M12 21v-7"/><path d="M12 14L5 7"/><path d="M12 14l7-7"/><path d="M5 12V7h5"/><path d="M19 12V7h-5"/>',
    plata: '<rect x="3" y="7" width="18" height="11" rx="2.5"/><circle cx="12" cy="12.5" r="2.4"/><path d="M6.5 10.5v.01M17.5 14.5v.01"/>',
    cobre: '<rect x="3" y="7" width="18" height="11" rx="2.5"/><circle cx="12" cy="12.5" r="2.4"/><path d="M6.5 10.5v.01M17.5 14.5v.01"/>',
    ajustes: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    arriba: '<path d="M6 15l6-6 6 6"/>',
    abajo: '<path d="M6 9l6 6 6-6"/>'
  };
  const icono = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS[n]}</svg>`;
  const COLORES_TARJETA = { visa: '#3D6BFF', master: '#EB001B', naranja: '#FF6200', mp: '#FFE600' };
  const PALETA_TARJETAS = ['#FF9E1B', '#4CAF50', '#F4D03F', '#6FC3DF', '#FF7A6B', '#B8E986'];
  const colorTarjeta = id => COLORES_TARJETA[id] || PALETA_TARJETAS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETA_TARJETAS.length];
  /* El puntito de cada tarjeta, con el color de la marca. */
  const COLOR_MARCA = { visa: '#3D6BFF', master: '#EB001B', mp: '#FFE600', naranja: '#FF6200' };
  const marcaTarjeta = id => {
    const t = App.s && App.s.tarjetas && App.s.tarjetas.find(x => x.id === id);
    const n = E.normalizar(((t && t.nombre) || '') + ' ' + id);
    if (/\bvisa\b/.test(n)) return 'visa';
    if (/\bmaster|mastercard\b/.test(n)) return 'master';
    if (/mercado ?pago|\bmp\b/.test(n)) return 'mp';
    if (/naranja/.test(n)) return 'naranja';
    return null;
  };
  const punto = id => { const m = marcaTarjeta(id); return `<span class="punto" style="background:${m ? COLOR_MARCA[m] : colorTarjeta(id)}" aria-hidden="true"></span>`; };
  const TABS = [['hoy', 'Hoy'], ['cargar', 'Cargar'], ['tarjetas', 'Tarjetas'], ['deudas', 'Deudas'], ['compro', '¿Compro?'], ['repartir', 'Repartir']];

  const TABS_BASICO = [['hoy', 'Hoy'], ['cargar', 'Gasté'], ['tarjetas', 'Tarjetas'], ['cobre', 'Cobré'], ['compro', '¿Compro?']];
  const B = () => !!App.s && E.modo(App.s) === 'basico';
  const parsear = t => E.parsearCompra(t, B() ? App.s.tarjetas : undefined);

  /* ---------- Guardado ---------- */
  const LOCAL = location.hostname === 'localhost' && location.search.includes('local');
  /* Muestra pública con datos inventados (?demo): no entra a ninguna cuenta y no guarda nada. */
  const DEMO = /[?&]demo\b/.test(location.search);
  const alErrorEscritura = e => {
    if (e && e.code === 'permission-denied') { App.fase = 'sinAcceso'; App.s = null; }
    else App.errorGuardado = true;
    render();
  };
  const guardar = () => {
    if (DEMO) return;
    if (LOCAL) {
      try { localStorage.setItem(CLAVE, JSON.stringify(App.s)); App.errorGuardado = false; }
      catch (e) { App.errorGuardado = true; }
    } else if (App.usuario && App.s) window.Nube.guardar(App.s, alErrorEscritura);
  };
  const leer = () => {
    try { const t = localStorage.getItem(CLAVE); return t ? JSON.parse(t) : null; }
    catch (e) { return null; }
  };
  const mutar = (fn, msg, { deshacer = true } = {}) => {
    const antes = JSON.stringify(App.s);
    fn(App.s);
    E.tocar(App.s);
    guardar();
    render();
    if (msg) toast(msg, deshacer ? () => { const rev = App.s.rev; App.s = JSON.parse(antes); App.s.rev = rev; E.tocar(App.s); guardar(); render(); toast('Listo, lo deshice.'); } : null);
  };
  const toast = (msg, alDeshacer) => {
    const t = $('toast');
    t.innerHTML = `<span>${esc(msg)}</span>${alDeshacer ? '<button type="button" id="toast-deshacer">Deshacer</button>' : ''}`;
    t.hidden = false;
    clearTimeout(App.toastT);
    App.toastT = setTimeout(() => { t.hidden = true; }, alDeshacer ? 5000 : 3000);
    if (alDeshacer) $('toast-deshacer').onclick = () => { t.hidden = true; alDeshacer(); };
  };

  /* ---------- Hoja inferior ---------- */
  const abrirHoja = (titulo, cuerpo, sub = '', { ancha = false } = {}) => {
    const h = $('hoja');
    h.className = 'hoja';
    h.hidden = false;
    h.innerHTML = `<div class="hoja-fondo" data-a="cerrar"></div><div class="hoja-panel${ancha ? ' ancha' : ''}" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><div class="hoja-cab"><div><h2>${esc(titulo)}</h2>${sub ? `<p class="sub">${sub}</p>` : ''}</div><button type="button" class="cerrar" data-a="cerrar" aria-label="Cerrar">×</button></div>${cuerpo}</div>`;
    document.body.style.overflow = 'hidden';
  };
  const cerrarHoja = () => {
    const h = $('hoja');
    /* La salida la hace una copia, así la hoja real queda cerrada al instante y nada espera a la animación. */
    const panel = h.querySelector('.hoja-panel');
    if (!h.hidden && panel && movimiento()) {
      const copia = h.cloneNode(true);
      copia.removeAttribute('id');
      copia.classList.add('saliendo');
      copia.setAttribute('aria-hidden', 'true');
      copia.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
      copia.querySelectorAll('[data-a],[data-form]').forEach(el => { el.removeAttribute('data-a'); el.removeAttribute('data-form'); });
      document.body.appendChild(copia);
      copia.querySelector('.hoja-panel').scrollTop = panel.scrollTop;
      setTimeout(() => copia.remove(), 220);
    }
    h.hidden = true;
    h.innerHTML = '';
    document.body.style.overflow = '';
  };
  const campo = (id, etiqueta, valor = '', { tipo = 'text', modo = '', ph = '', ayuda = '', extra = '' } = {}) =>
    `<div class="campo"><label for="${id}">${esc(etiqueta)}</label><input id="${id}" name="${id}" type="${tipo}" value="${esc(valor)}" ${modo ? `inputmode="${modo}"` : ''} ${ph ? `placeholder="${esc(ph)}"` : ''} autocomplete="off" ${extra}>${ayuda ? `<span class="ayuda">${ayuda}</span>` : ''}</div>`;
  const chips = (nombre, opciones, actual) =>
    `<input type="hidden" name="${nombre}" value="${esc(actual)}"><div class="chips" role="group">${opciones.map(([v, t]) => `<button type="button" class="chip ${v === actual ? 'on' : ''}" data-a="elegir" data-campo="${nombre}" data-valor="${esc(v)}">${esc(t)}</button>`).join('')}</div>`;
  const redondo = n => Math.round(n);

  /* ---------- Hoy ---------- */
  const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const instalada = () => window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);

  /* Arriba, la fecha y la frase del día en pills de vidrio. La frase sale de tus números. */
  const saludo = (s, h) => {
    const fr = E.fraseDelDia(s, h, { hora: horaAhora() });
    return `<header class="cab saludo">
        <div>
          <span class="pill vidrio">${esc(E.fechaLarga(h))}</span>
          <p class="pill vidrio frase ${fr.tono}">${esc(fr.texto)}</p>
        </div>
        <button class="icono" data-a="ajustes" aria-label="Ajustes">${icono('ajustes')}</button>
      </header>`;
  };

  const textoBlue = s => {
    const b = s.config.blue;
    if (!b) return 'todavía no pude traerlo';
    return b.fecha === hoy() ? 'actualizado hoy' : `el último que pude traer es del ${E.fechaCorta(b.fecha)}`;
  };

  /* Si da $0, decir por qué: o ya gastaste tu tope del mes, o tu plata está reservada para tarjetas. */
  const porQueCero = (s, p, h) => {
    if (p.hoy >= 1) return '';
    return `Mango tiene registrado que te quedan ${f(p.caja)}.`;
  };

  function vHoy() {
    const s = App.s, h = hoy(), c = E.estadoCobros(s, h), d = E.totalDeudas(s), p = E.podes(s, h), cv = E.comoVas(s, h);
    const prox = E.proximosVencimientos(s, h).slice(0, 2);
    const pieDeben = c.porVencerMes >= 1 ? `+ ${fc(c.porVencerMes)} vence en ${E.mesNombre(p.ym)}` : (c.sinMonto.length ? '+ comisión sin cargar' : 'lo vencido a hoy');
    const conDolares = s.deudas.some(x => x.moneda === 'USD' && E.saldoDeuda(x) >= 1);
    const pieDebes = d.sinMonto.length ? `+ ${esc(d.sinMonto.join(' y '))}, sin monto` : conDolares ? `sin tarjetas · dólar a ${f(E.tcDeuda(s))}` : 'sin contar tarjetas';
    const claseBarra = cv.estado === 'mal' ? 'mal' : cv.estado === 'ojo' ? 'ojo' : '';
    const pillCv = cv.estado === 'bien' ? pill('bien', cv.etiqueta, '✓') : cv.estado === 'ojo' ? pill('ojo', cv.etiqueta, '!') : pill('mal', cv.etiqueta, '×');
    const avisos = [];
    const sinTope = false;
    if (App.errorGuardado) avisos.push(`<div class="aviso mal"><strong>No se pudo guardar.</strong> Revisá tu conexión y volvé a intentar.</div>`);
    return `
      ${saludo(s, h)}
      ${avisos.join('')}
      <section class="heroe">
        <span class="heroe-et">${p.hoy < 1 && !sinTope ? 'Hoy no te queda para gastar' : 'Hoy podés gastar'}</span>
        <span class="heroe-num num" data-contar="${Math.round(p.hoy)}">${f(p.hoy)}</span>
        <span class="heroe-pie">${esc(sinTope ? 'Falta saber cuánto cobrás' : porQueCero(s, p, h) || `${p.gastadoHoyCaja >= 1 ? `Hoy gastaste ${f(p.gastadoHoyCaja)}. ` : ''}Tenés ${f(p.caja)} para los ${p.dias} ${p.dias === 1 ? 'día' : 'días'} que quedan del mes`)}</span>
        ${p.caja < 1 ? '<span class="btns" style="justify-content:center;margin-top:6px"><button class="btn mini" data-a="ajustes">No es así, corregir mi plata</button><button class="btn mini" data-a="movimientos">Ver qué la bajó</button></span>' : ''}
      </section>
      <nav class="accesos" aria-label="Accesos rápidos">
        <button class="acceso" data-a="ir" data-tab="cargar"><span class="aro">${icono('cargar')}</span>Cargar</button>
        <button class="acceso" data-a="entro"><span class="aro">${icono('plata')}</span>Entró plata</button>
        <button class="acceso" data-a="ir" data-tab="compro"><span class="aro">${icono('compro')}</span>¿Lo compro?</button>
        <button class="acceso" data-a="ir" data-tab="repartir"><span class="aro">${icono('repartir')}</span>Repartir</button>
      </nav>
      <section class="bloque">
        <div class="lista">
          <button class="fila" data-a="ir" data-tab="deudas" data-sub="cobros"><span class="izq"><span class="nom">Te deben</span><span class="chico">${pieDeben}</span></span><span class="der"><span class="num num-fila v-bien">${f(c.vencido)}</span></span></button>
          <button class="fila" data-a="ir" data-tab="deudas" data-sub="deudas"><span class="izq"><span class="nom">Debés</span><span class="chico">${pieDebes}</span></span><span class="der"><span class="num num-fila v-mal">${f(d.ars)}</span></span></button>
        </div>
      </section>
      ${sinTope ? `<section class="bloque">
        <div class="entre"><h2>Cómo vas</h2>${pill('ojo', 'Falta tu tope', '!')}</div>
        <p>No hace falta que sepas tu tope: lo calculo yo con lo que te entra por mes, menos tarjetas y mensuales. Solo decime cuánto cobrás.</p>
        <div class="btns"><button class="btn mini" data-a="ajustes">Poner lo que cobro</button><button class="btn mini" data-a="cobre">Anotar un cobro</button></div>
      </section>` : `<section class="bloque">
        <div class="entre"><h2>Cómo vas</h2>${pillCv}</div>
${cv.tope >= 1 ? `<div class="barra ${claseBarra}" role="img" aria-label="Usaste ${Math.round(cv.usado * 100)}% del tope, llevás ${Math.round(cv.ritmo * 100)}% del mes"><span style="width:${Math.min(100, cv.usado * 100).toFixed(1)}%"></span><i style="left:${(cv.ritmo * 100).toFixed(1)}%"></i></div>` : ''}
        <p>${esc(cv.frase)}${cv.pctNoNecesario != null ? ` El ${cv.pctNoNecesario}% de tus compras no era necesario.` : ''}</p>

      </section>`}
      ${bloqueAnalisisTarjetas(s)}
      <section class="bloque">
        <div class="entre"><h2>Próximo pago</h2><button class="link chico" data-a="ir" data-tab="tarjetas">Ver tarjetas</button></div>
        ${prox.length ? `<div class="lista">${prox.map(r => filaPago(r)).join('')}</div>` : '<p class="sub">No hay pagos cargados.</p>'}
        ${prox.some(r => E.faltaMonto(r)) ? '<p class="ayuda">Cuando sepas el monto, cargalo en Tarjetas.</p>' : ''}
      </section>
      ${vPlan()}
      <section class="bloque">
        <div class="lista">
          <button class="fila" data-a="movimientos"><span class="izq"><span class="nom">Tu plata</span><span class="chico">Ver movimientos</span></span><span class="der"><span class="num num-fila">${f(p.caja)}</span></span></button>
          ${s.ahorro >= 1 ? `<div class="fila"><span class="izq"><span class="nom">Ahorro</span></span><span class="der"><span class="num num-fila">${f(s.ahorro)}</span></span></div>` : ''}
        </div>
      </section>`;
  }

  const filaPago = r => {
    const falta = E.faltaMonto(r);
    return `<button class="fila" data-a="ir" data-tab="tarjetas"><span class="izq"><span class="nom">${punto(r.cardId)}${esc(r.nombre)}</span><span class="chico">${r.vencido ? 'Venció el' : 'Vence'} ${esc(E.textoVence(r))}${r.quien === 'definir' ? ' · falta definir quién paga' : ''}</span></span><span class="der">${falta ? pill('ojo', 'Falta monto', '!') : `<span class="num">${f(r.restante)}</span>`}${r.vencido ? pill('mal', 'Vencido', '×') : (!falta && r.sinResumenReal ? pill('neutro', 'Calculado') : '')}</span></button>`;
  };

  function vPlan() {
    const s = App.s;
    if (!s.plan) return '';
    const pend = s.plan.lineas.filter(l => !l.hecho && l.asigna >= 1);
    if (!pend.length) return '';
    return `<section class="bloque">
      <div class="entre"><h2>Qué hacer con los ${fc(s.plan.monto)}</h2><button class="link chico" data-a="planCerrar">Cerrar</button></div>
      <div class="lista">${pend.map(l => `<div class="fila"><span class="izq"><span class="nom">${esc(l.nombre)}</span>${l.textoVence ? `<span class="chico">Vence ${esc(l.textoVence)}</span>` : ''}</span><span class="der"><span class="num">${f(l.asigna)}</span><button class="btn mini" data-a="planPagar" data-id="${l.id}">${l.grupo === 'ahorro' ? 'Lo separé' : 'Pagué'}</button></span></div>`).join('')}</div>
    </section>`;
  }

  /* ---------- Cargar ---------- */
  const OPCIONES_MEDIO = s => [...s.tarjetas.map(t => [t.id, t.nombre]), ['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['debito', 'Débito']];
  const textoCuotas = (s, c) => {
    if (B()) {
      const tj = E.tarjeta(s, c.medio);
      if (!tj) return E.fechaLarga(c.fecha);
      return c.cuotas > 1 ? `${c.cuotas} cuotas de ${f(c.monto / c.cuotas)} · ${tj.nombre}` : tj.nombre;
    }
    if (c.cuotas <= 1) return E.nombreMedio(s, c.medio);
    return `${c.cuotas} cuotas de ${f(c.monto / c.cuotas)} · ${E.nombreMedio(s, c.medio)}`;
  };

  function previewCarga() {
    const s = App.s, t = App.texto;
    if (!t.trim()) return B()
      ? '<p class="ayuda">Escribí qué y cuánto. Si fue con tarjeta, sumá las cuotas y cuál: tele 600000 6c visa. La fecha y si era necesario los pongo yo.</p>'
      : '<p class="ayuda">Escribí qué, cuánto, las cuotas si hay, y con qué pagaste. La fecha y si era necesario los pongo yo.</p>';
    const p = parsear(t);
    if (B()) {
      if (!p.nombre || !p.monto) return `<p class="ayuda">Falta ${esc(!p.monto ? 'el monto' : 'qué compraste')}.</p>`;
      if (p.ambiguo) return `<p class="ayuda">Tenés más de una tarjeta con "${esc(p.ambiguo)}". Aclará cuál con el nombre completo.</p>`;
      const tj = p.medio ? E.tarjeta(s, p.medio) : null;
      if (p.cuotas > 1 && !tj) return '<p class="ayuda">Las cuotas van con tarjeta. Elegí cuál abajo.</p>';
      const a = E.clasificar(s, { nombre: p.nombre, monto: p.monto, cuotas: p.cuotas }, hoy(), { hora: horaAhora() });
      let detalle = p.cuotas > 1 ? `${f(p.monto)} en ${p.cuotas} cuotas de ${f(p.monto / p.cuotas)}` : f(p.monto);
      if (tj) detalle += ` · ${tj.nombre} · ${p.cuotas > 1 ? 'primera cuota' : 'se paga'} el ${E.fechaCorta(E.fechaEn(E.primerVencimiento(tj, hoy()), 1))}`;
      else detalle += ' · sale de tu plata';
      return `<div style="display:grid;gap:6px"><span class="nom">${esc(p.nombre)}</span><span class="chico">${esc(detalle)}</span><div class="entre">${pillClase(a.clase)}<span class="chico" style="flex:1 1 60%">${esc(a.motivo)}</span></div></div>`;
    }
    const partes = [];
    if (p.nombre) partes.push(`<span class="nom">${esc(p.nombre)}</span>`);
    let detalle = '';
    if (p.monto) {
      detalle = p.cuotas > 1 ? `${f(p.monto)} en ${p.cuotas} cuotas de ${f(p.monto / p.cuotas)}` : f(p.monto);
      if (p.medio) detalle += ` · ${E.nombreMedio(s, p.medio)}`;
      const tj = p.medio && E.tarjeta(s, p.medio);
      if (tj) {
        const ym = E.primerVencimiento(tj, hoy());
        const r = E.resumen(s, tj.id, ym, hoy());
        detalle += ` · ${p.cuotas > 1 ? 'primera cuota' : 'se paga'} ${E.textoVence(r)}`;
      }
    }
    let analisis = '';
    if (p.nombre && p.monto) {
      const a = E.clasificar(s, { nombre: p.nombre, monto: p.monto, cuotas: p.cuotas }, hoy(), { hora: horaAhora() });
      analisis = `<div class="entre">${pillClase(a.clase)}<span class="chico" style="flex:1 1 60%">${esc(a.motivo)}</span></div>`;
    }
    const falta = p.error ? `<p class="error">${esc(p.error)}</p>` : (p.faltan.length ? `<p class="ayuda">Falta ${esc(p.faltan.join(', '))}.</p>` : '');
    return `<div style="display:grid;gap:6px">${partes.join('')}${detalle ? `<span class="chico">${esc(detalle)}</span>` : ''}${analisis}${falta}</div>`;
  }

  const CATEGORIAS = {
    juegos: 'Videojuego', comics: 'Cómic', musica: 'Música', coleccion: 'Coleccionable', tecnologia: 'Tecnología', hogar: 'Para la casa',
    viajes: 'Viaje', ropa: 'Ropa', comida: 'Comida afuera', delivery: 'Delivery', bebida: 'Bebida', salidas: 'Salida', auto: 'Uber / taxi',
    lectura: 'Libro', suscripcion: 'Suscripción', deporte: 'Deporte', regalo: 'Regalo', apuestas: 'Apuestas', salud: 'Salud', mascotas: 'Mascota',
    estudio: 'Estudio', transporte: 'Transporte', servicio: 'Servicio', cuidado: 'Cuidado personal', belleza: 'Belleza', super: 'Súper',
    online: 'Compra online', hormiga: 'Gasto hormiga', tabaco: 'Tabaco'
  };
  const categoria = c => CATEGORIAS[c.categoria || E.categoria(c.nombre)] || 'Otra cosa';
  const mesFin = ym => (ym.slice(0, 4) === hoy().slice(0, 4) ? E.mesNombre(ym) : `${E.mesCorto(ym)} ${ym.slice(0, 4)}`);

  /* Cómo vas con las tarjetas desde el último cierre: el veredicto, en qué se fue y cuánto pagás. */
  const PLURAL = { delivery: 'pedidos', auto: 'viajes', comida: 'veces', salidas: 'salidas', hormiga: 'veces' };
  function bloqueAnalisisTarjetas(s) {
    const a = E.analisisTarjetas(s, hoy());
    if (!a) return '';
    const k = a.estado === 'mal' ? 'mal' : a.estado === 'ojo' ? 'ojo' : a.estado === 'bien' ? 'bien' : 'neutro';
    const p = k === 'bien' ? pill('bien', 'Vas bien', '✓') : k === 'ojo' ? pill('ojo', 'Vas rápido', '!') : k === 'mal' ? pill('mal', 'Frená', '×') : pill('neutro', `${a.pasaron} de ${a.dias} días`);
    const max = Math.max(1, ...a.enQue.map(x => x.monto));
    const enQue = a.enQue.slice(0, 6).map(x => `<div class="mes-f basico" style="cursor:default;grid-template-columns:118px minmax(0, 1fr) 128px"><span class="m" style="text-transform:none">${esc(CATEGORIAS[x.tipo] || 'Otra cosa')}</span><span class="mes-b"><span style="width:${(x.monto / max * 100).toFixed(1)}%"></span></span><span class="v num">${fc(x.monto)}<span class="chico tercero"> · ${x.veces} ${x.veces === 1 ? 'vez' : (PLURAL[x.tipo] || 'veces')}</span></span></div>`).join('');
    const pagos = a.tarjetas.filter(x => x.pago.restante >= 1).map(x => `<div class="fila"><span class="izq"><span class="nom">${punto(x.id)}${esc(x.nombre)}</span><span class="chico">${x.pago.vencido ? 'Venció' : 'Vence'} ${esc(E.textoVence(x.pago))} · ${x.pago.sinResumenReal ? 'total calculado' : 'total del resumen'}</span></span><span class="der"><span class="num">${f(x.pago.restante)}</span></span></div>`).join('');
    return `<section class="bloque">
        <div class="entre"><h2>Tus tarjetas desde el cierre</h2>${p}</div>
        <div class="veredicto ${k === 'neutro' ? '' : k}" style="padding:12px 14px"><h3 style="font-size:19px">${esc(a.titulo)}</h3><p>${esc(a.detalle)}</p>${a.recortable.length ? `<p class="costo">Lo que más podés cortar: ${esc(a.recortable.map(x => (CATEGORIAS[x.tipo] || x.tipo).toLowerCase()).join(', '))}. Suman ${f(a.recortable.reduce((u, x) => u + x.monto, 0))} en ${a.pasaron} días.</p>` : ''}</div>
        ${a.tope >= 1 ? `<div class="barra ${k === 'mal' ? 'mal' : k === 'ojo' ? 'ojo' : ''}" role="img" aria-label="Usaste ${Math.round(a.gastado / a.tope * 100)}% del tope"><span style="width:${Math.min(100, a.gastado / a.tope * 100).toFixed(1)}%"></span><i style="left:${(a.pasaron / a.dias * 100).toFixed(1)}%"></i></div>` : ''}
        <h2 style="margin-top:4px">En qué se fue</h2>
        <div class="meses">${enQue}</div>
        ${pagos ? `<h2 style="margin-top:4px">Lo que vas a pagar</h2><div class="lista">${pagos}</div>` : ''}
      </section>`;
  }

  /* Cuotas en curso: de la que está más cerca de terminar a la más lejana. En la compu, una tabla ancha. */
  function bloqueCuotas(s) {
    const todas = s.compras.map(c => ({ c, e: E.estadoCuotas(s, c, hoy()) })).filter(x => x.e && x.e.quedan > 0)
      .sort((a, b) => (a.e.termina < b.e.termina ? -1 : a.e.termina > b.e.termina ? 1 : a.e.quedan - b.e.quedan));
    if (!todas.length) return '';
    /* Filtro por tarjeta: solo las que tienen cuotas. */
    const conCuotas = s.tarjetas.filter(t => todas.some(x => x.c.medio === t.id));
    if (App.filtroCuotas && !conCuotas.some(t => t.id === App.filtroCuotas)) App.filtroCuotas = null;
    const lista = App.filtroCuotas ? todas.filter(x => x.c.medio === App.filtroCuotas) : todas;
    const porMes = lista.reduce((t, x) => t + x.e.porCuota, 0);
    const falta = lista.reduce((t, x) => t + x.e.porCuota * x.e.quedan, 0);
    const filtro = conCuotas.length > 1 ? `<div class="chips" role="group" aria-label="Filtrar por tarjeta">${[[null, 'Todas'], ...conCuotas.map(t => [t.id, t.nombre])].map(([id, n]) => `<button type="button" class="chip ${App.filtroCuotas === id ? 'on' : ''}" aria-pressed="${App.filtroCuotas === id}" data-a="filtroCuotas" data-id="${id || ''}">${id ? punto(id) : ''}${esc(n)}</button>`).join('')}</div>` : '';
    const totales = `<div class="totales-cuotas"><div><span class="chico">Por mes</span><span class="num num-fila">${f(porMes)}</span></div><div><span class="chico">Falta pagar</span><span class="num num-fila">${f(falta)}</span></div><div><span class="chico">Compras</span><span class="num num-fila">${lista.length}</span></div></div>`;
    const estado = e => `Pagaste ${e.pagadas} de ${e.cuotas} · ${e.quedan === 1 ? 'falta la última' : `faltan ${e.quedan}`}`;
    const fin = e => `Resumen de ${E.mesNombre(e.resumenFin)} · vence ${E.fechaCorta(e.venceFin)}`;
    const filas = lista.map(({ c, e }) => `<tr data-a="compra" data-id="${c.id}">
        <td><span class="nom">${punto(c.medio)}${esc(c.nombre)}</span></td><td>${esc(categoria(c))}</td><td>${esc(e.tarjeta)}</td>
        <td class="num">${f(e.porCuota)}</td><td class="num">${f(e.total)}</td><td>${esc(estado(e))}</td><td>${esc(fin(e))}</td></tr>`).join('');
    const celu = lista.map(({ c, e }) => `<button class="fila" data-a="compra" data-id="${c.id}">
        <span class="izq"><span class="nom">${punto(c.medio)}${esc(c.nombre)}</span><span class="chico">${esc(categoria(c))} · ${esc(e.tarjeta)}</span><span class="chico">${esc(estado(e))}</span><span class="chico">La última: ${esc(fin(e).charAt(0).toLowerCase() + fin(e).slice(1))}</span></span>
        <span class="der"><span class="num">${f(e.porCuota)}<span class="chico tercero"> /mes</span></span><span class="chico">Total ${f(e.total)}</span></span></button>`).join('');
    return `<section class="bloque ancho">
        <h2>Cuotas en curso</h2>
        ${filtro}
        ${totales}
        <div class="lista solo-celu">${celu}</div>
        <table class="tabla tabla-cuotas solo-ancha"><thead><tr><th>Compra</th><th>Qué es</th><th>Tarjeta</th><th>Por cuota</th><th>Total</th><th>Cuotas</th><th>La última</th></tr></thead><tbody>${filas}</tbody></table>
      </section>`;
  }

  /* En la compu, las compras de cada día van en una tabla ancha. */
  const tablaCompras = items => `<table class="tabla tabla-compras solo-ancha"><thead><tr><th>Compra</th><th>Qué es</th><th>Cómo pagaste</th><th>¿Necesario?</th><th>Monto</th></tr></thead><tbody>${items.map(c => `<tr data-a="compra" data-id="${c.id}"><td><span class="nom">${E.esTarjeta(App.s, c.medio) ? punto(c.medio) : ''}${esc(c.nombre)}</span></td><td>${esc(categoria(c))}</td><td>${esc(textoCuotas(App.s, c))}</td><td>${pillClase(c.clase)}</td><td class="num">${f(c.monto)}</td></tr>`).join('')}</tbody></table>`;

  /* Dictar: el navegador pasa la voz a texto y Mango la deja como si la hubieras escrito. */
  const Reconocedor = window.SpeechRecognition || window.webkitSpeechRecognition;
  const botonMic = para => (Reconocedor ? `<button type="button" class="icono mic${App.escuchando === para ? ' escuchando' : ''}" data-a="dictar" data-para="${para}" aria-label="${App.escuchando === para ? 'Dejar de escuchar' : 'Dictar'}">${icono('mic')}</button>` : '');
  let reconocimiento = null;
  const dictar = para => {
    if (!Reconocedor) return;
    if (reconocimiento) { reconocimiento.stop(); return; }
    const r = new Reconocedor();
    r.lang = 'es-AR'; r.interimResults = true; r.maxAlternatives = 1; r.continuous = false;
    let final = '';
    const campo = () => document.getElementById(para);
    const marcar = on => { App.escuchando = on ? para : null; const b = document.querySelector(`[data-a="dictar"][data-para="${para}"]`); if (b) { b.classList.toggle('escuchando', on); b.setAttribute('aria-label', on ? 'Dejar de escuchar' : 'Dictar'); } };
    r.onresult = e => {
      let parcial = '';
      for (let i = e.resultIndex; i < e.results.length; i++) { if (e.results[i].isFinal) final += e.results[i][0].transcript + ' '; else parcial += e.results[i][0].transcript; }
      const el = campo();
      if (el) el.value = (final + parcial).trim();
    };
    r.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Para dictar, dale permiso al micrófono en el navegador.'); else if (e.error === 'no-speech') toast('No escuché nada. Probá de nuevo.'); };
    r.onend = () => {
      reconocimiento = null; marcar(false);
      const el = campo();
      if (el && final.trim()) { el.value = E.limpiarDictado(final); el.dispatchEvent(new Event('input', { bubbles: true })); }
    };
    reconocimiento = r; marcar(true);
    try { r.start(); toast('Te escucho: decí qué compraste, cuánto y cómo lo pagaste.'); } catch (e) { reconocimiento = null; marcar(false); }
  };

  const filaCompra = c => {
    const s = App.s;
    const duda = c.fuente === 'duda';
    return `<div class="fila" style="align-items:flex-start">
      <button class="izq link-fila" data-a="compra" data-id="${c.id}" style="background:none;border:0;padding:0;text-align:left;cursor:pointer;color:inherit">
        <span class="nom">${esc(c.nombre)}</span>
        <span class="chico">${esc(categoria(c))} · ${esc(textoCuotas(s, c))}</span>
      </button>
      <span class="der"><span class="num">${f(c.monto)}</span>${pillClase(c.clase)}</span>
    </div>${duda ? `<div class="chips" style="padding-bottom:8px"><span class="chico" style="align-self:center">¿Qué fue?</span>${Object.entries(CLASES).map(([k, v]) => `<button class="chip" data-a="marcarClase" data-id="${c.id}" data-clase="${k}">${v.t}</button>`).join('')}</div>` : ''}`;
  };

  function vCargar() {
    const s = App.s, h = hoy();
    const enCurso = new Set(s.compras.filter(c => { const e = E.estadoCuotas(s, c, h); return e && e.quedan > 0; }).map(c => c.id));
    /* El filtro de tarjeta de Cuotas en curso también filtra las compras de abajo. */
    const visibles = [...s.compras].filter(c => !enCurso.has(c.id) && (!App.filtroCuotas || c.medio === App.filtroCuotas)).sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0));
    /* Abajo de las cuotas, solo lo que falta pagar: compras con tarjeta de resúmenes que no pagaste.
       Todo lo demás (resúmenes pagados, cuotas terminadas, efectivo y transferencias) va a "Ya pagado". */
    const porPagar = new Map(), pagadas = new Map(), terminadas = [], alContado = new Map();
    for (const c of visibles) {
      if (c.cuotas > 1 && E.esTarjeta(s, c.medio)) { terminadas.push(c); continue; }
      const r = E.resumenDeCompra(s, c, h);
      if (!r) { const m = E.ymDe(c.fecha); if (!alContado.has(m)) alContado.set(m, []); alContado.get(m).push(c); continue; }
      const k = `${r.tarjeta.id}:${r.ym}`, destino = r.pagado ? pagadas : porPagar;
      if (!destino.has(k)) destino.set(k, { k, r, items: [] });
      destino.get(k).items.push(c);
    }
    const tabla = items => `<div class="lista solo-celu">${items.map(filaCompra).join('')}</div>${tablaCompras(items)}`;
    const suma = items => items.reduce((u, c) => u + c.monto, 0);
    const bloquePorPagar = [...porPagar.values()].sort((a, b) => (a.r.vence < b.r.vence ? -1 : 1)).map(g => `<section class="bloque ancho">
        <div class="entre"><span><span class="nom">${punto(g.r.tarjeta.id)}${esc(g.r.tarjeta.nombre)} · resumen de ${esc(E.mesNombre(g.r.mes))}</span><span class="chico" style="display:block">Vence ${E.fechaCorta(g.r.vence)} · ${g.items.length} ${g.items.length === 1 ? 'compra' : 'compras'} en 1 pago</span></span><span class="num num-fila">${f(suma(g.items))}</span></div>
        ${tabla(g.items)}
      </section>`).join('');
    const cerrado = (id, titulo, sub, total, items) => {
      const ab = App.abiertos.has(id);
      return `<section class="bloque ancho">
          <button class="fila" data-a="toggle" data-id="${id}" aria-expanded="${ab}" style="border:0;padding:0"><span class="izq"><span class="nom">${titulo}</span><span class="chico">${sub} · ${ab ? 'tocá para cerrar' : 'tocá para ver'}</span></span><span class="der"><span class="chico num">${f(total)}</span></span></button>
          ${ab ? tabla(items) : ''}
        </section>`;
    };
    const yaPagado = [
      ...[...pagadas.values()].sort((a, b) => (a.r.ym < b.r.ym ? 1 : -1)).map(g => cerrado('pag-' + g.k, `${punto(g.r.tarjeta.id)}${esc(g.r.tarjeta.nombre)} · resumen de ${esc(E.mesNombre(g.r.mes))}`, `Pagado${g.r.fechaPago ? ` el ${E.fechaCorta(g.r.fechaPago)}` : ''} · ${g.items.length} ${g.items.length === 1 ? 'compra' : 'compras'}`, suma(g.items), g.items)),
      terminadas.length ? cerrado('pag-cuotas', 'Cuotas terminadas', `${terminadas.length} ${terminadas.length === 1 ? 'compra' : 'compras'} con todas las cuotas pagadas`, suma(terminadas), terminadas) : '',
      ...[...alContado.entries()].map(([m, items]) => cerrado('pag-contado-' + m, `Efectivo, transferencia y débito · ${esc(E.mesAnio(m))}`, `${items.length} ${items.length === 1 ? 'compra' : 'compras'}`, suma(items), items))
    ].join('');
    const abPagado = App.abiertos.has('ya-pagado');
    const p = E.parsearCompra(App.texto);
    return `
      <header class="cab"><div><h1>Cargar</h1></div></header>
      <form class="bloque" data-form="cargar" autocomplete="off">
        <div class="campo">
          <label for="cargar-texto">¿Qué compraste?</label>
          <div class="con-mic"><input id="cargar-texto" type="text" value="${esc(App.texto)}" placeholder="televisor 1.580.000 6c mercado pago" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done">${botonMic('cargar-texto')}</div>
        </div>
        <div id="cargar-vista">${previewCarga()}</div>
        <div class="chips" role="group" aria-label="Con qué pagaste">${OPCIONES_MEDIO(s).map(([id, n]) => `<button type="button" class="chip ${p.medio === id ? 'on' : ''}" data-a="poneMedio" data-id="${id}">${esc(n)}</button>`).join('')}</div>
        <button class="btn prim lleno">Guardar</button>
      </form>
      ${bloqueCuotas(s)}
      ${bloquePorPagar ? `<h2 class="grupo">Por pagar con tarjeta</h2>${bloquePorPagar}` : '<p class="sub">No tenés compras con tarjeta por pagar.</p>'}
      ${yaPagado ? `<button class="link grupo" data-a="toggle" data-id="ya-pagado" aria-expanded="${abPagado}">${abPagado ? 'Ocultar lo ya pagado' : 'Ver lo ya pagado'}</button>${abPagado ? yaPagado : ''}` : ''}`;
  }

  function hojaCompra(id) {
    const s = App.s, c = s.compras.find(x => x.id === id);
    if (!c) return;
    abrirHoja('Editar compra', `<form data-form="editarCompra" data-id="${c.id}">
      ${campo('c-nombre', 'Qué fue', c.nombre)}
      <div class="fila-campos">${campo('c-monto', 'Monto total', redondo(c.monto), { modo: 'decimal' })}${campo('c-cuotas', 'Cuotas', c.cuotas, { modo: 'numeric' })}</div>
      <div class="campo"><label for="c-medio">Con qué pagaste</label><select id="c-medio" name="c-medio">${OPCIONES_MEDIO(s).map(([v, t]) => `<option value="${v}" ${v === c.medio ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      ${B() ? campo('c-pagadas', 'Cuotas que ya pagaste', c.pagadas || 0, { modo: 'numeric', ayuda: 'Para compras que ya venías pagando: si vas por la 3 de 6, poné 2.' }) : ''}
      ${campo('c-fecha', 'Fecha', c.fecha, { tipo: 'date' })}
      <div class="campo"><label for="c-categoria">Qué es</label><select id="c-categoria" name="c-categoria"><option value="">${esc(CATEGORIAS[E.categoria(c.nombre)] ? `Automático: ${CATEGORIAS[E.categoria(c.nombre)]}` : 'Otra cosa')}</option>${Object.entries(CATEGORIAS).sort((a, b) => a[1].localeCompare(b[1])).map(([k, v]) => `<option value="${k}" ${c.categoria === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></div>
      <div class="campo"><span class="et-campo">¿Era necesario?</span>${chips('c-clase', Object.entries(CLASES).map(([k, v]) => [k, v.t]), c.clase)}<span class="ayuda">${esc(c.motivo || '')}</span></div>
      <button class="btn prim lleno">Guardar cambios</button>
      <button type="button" class="btn peligro lleno" data-a="borrarCompra" data-id="${c.id}">Borrar compra</button>
    </form>`);
  }

  /* ---------- Tarjetas ---------- */
  function vTarjetas() {
    const s = App.s, h = hoy(), meses = E.mesesTarjetas(s, h, 6), proy = E.proyectar(s, { hoy: h }), fin = E.mesSinDeudas(proy);
    const max = Math.max(1, ...meses.map(m => m.total));
    const ing = E.ingresoPrudente(s, h).monto;
    const margenes = meses.filter(m => m.margen != null);
    const libre = meses.slice(1, 4).map(m => m.libre);
    const libreMin = libre.length ? Math.min(...libre) : 0;
    let frase;
    if (ing < 1) frase = 'No sé cuánto ni cuándo cobrás, así que no te digo si te entran cuotas. Esto es lo que ya tenés que pagar en los próximos meses.';
    else if (libreMin >= 1) frase = `Tenés margen: hasta ${f(libreMin)} por mes en cuotas sin frenar tus deudas.`;
    else if (fin && fin !== 'nunca') frase = `Hoy no conviene sumar cuotas: hasta ${E.mesAnio(fin)} lo que te sobra va a deudas. Cada cuota nueva atrasa esa fecha.`;
    else if (fin === 'nunca') frase = 'Hoy no te dan los números para sumar cuotas: lo que entra no alcanza a cubrir tarjetas y deudas.';
    else frase = 'Todavía no tenés margen para sumar cuotas.';
    const filas = meses.map(m => {
      const ab = App.abiertos.has('mes-' + m.ym);
      const margen = ing < 1 ? '' : m.margen == null ? '<span class="tercero">–</span>' : `<span class="${m.margen < 0 ? 'v-mal' : ''}">${fc(m.margen)}</span>`;
      const faltan = s.tarjetas.filter(t => { const r = E.proximoDeTarjeta(s, t.id, h); return r.ym === m.ym && E.faltaMonto(r); }).map(t => t.id);
      const valor = faltan.length ? (m.total >= 1 ? `${fc(m.total)} <span class="v-ojo">+?</span>` : '<span class="v-ojo">Falta</span>') : fc(m.total);
      return `<button class="mes-f" data-a="toggle" data-id="mes-${m.ym}" aria-expanded="${ab}"><span class="m">${esc(E.mesCorto(m.ym))}</span><span class="mes-b"><span style="width:${(m.total / max * 100).toFixed(1)}%"></span></span><span class="v num">${valor}</span><span class="v num">${margen}</span></button>
      ${ab ? `<div class="mes-d">${m.porTarjeta.map(x => `<div><span>${esc(x.nombre)}${x.pagado >= 1 && x.restante < 1 ? ' (pagada)' : ''}</span>${faltan.includes(x.id) ? '<span class="v-ojo">Falta monto</span>' : `<span class="num">${f(x.restante)}</span>`}</div>`).join('')}</div>` : ''}`;
    }).join('');
    const hayMinimos = s.tarjetas.some(t => E.proximoDeTarjeta(s, t.id, h).sinResumenReal);
    return `
      <header class="cab"><div><h1>Tarjetas</h1></div></header>
      ${bloqueAnalisisTarjetas(s)}
      <section class="bloque">
        <h2>Lo que ya tenés comprometido</h2>
        <div class="meses">
          <div class="mes-f cab-m"><span>Mes</span><span></span><span class="v">Tarjetas</span><span class="v">${ing < 1 ? '' : 'Te queda'}</span></div>
          ${filas}
        </div>
        <p>${esc(frase)}</p>
        ${ing < 1 ? '' : `<p class="ayuda">"Te queda" es lo que te entra por mes (${fc(ing)}) menos tarjetas y tu tope para vivir.</p>`}
      </section>
      ${hayMinimos ? '<div class="aviso">No cargué consumos viejos. Los totales calculados suman lo que cargaste y tus mensuales. Tocá "Datos del resumen" para poner el total real de cada tarjeta.</div>' : ''}
      ${s.tarjetas.map(t => bloqueTarjeta(t, h)).join('')}`;
  }

  /* Lo que pagás ahora: el primer resumen que todavía no venció y tiene algo. Los vencidos sin pagar van aparte, como aviso. */
  const resumenAhora = (s, t, h) => {
    for (let i = -1; i <= 14; i++) {
      const r = E.resumen(s, t.id, E.sumarMes(E.ymDe(h), i), h);
      if (r.vence >= h && (r.restante >= 1 || E.faltaMonto(r))) return r;
    }
    return E.proximoDeTarjeta(s, t.id, h);
  };
  const vencidosSinPagar = (s, t, h) => {
    const desde = s.config.inicio && s.config.inicio < E.ymDe(h) ? s.config.inicio : E.sumarMes(E.ymDe(h), -2), salida = [];
    for (let ym = desde; ym <= E.ymDe(h); ym = E.sumarMes(ym, 1)) { const r = E.resumen(s, t.id, ym, h); if (r.vence < h && r.restante >= 1) salida.push(r); }
    return salida;
  };

  function bloqueTarjeta(t, h) {
    const s = App.s, r = resumenAhora(s, t, h), ab = App.abiertos.has('t-' + t.id), viejos = vencidosSinPagar(s, t, h);
    let estado;
    if (r.vencido) estado = pill('mal', 'Vencida', '×');
    else if (r.estado === 'parcial') estado = pill('ojo', 'Pago parcial', '!');
    else if (r.estado === 'pendiente') estado = r.sinResumenReal ? pill('neutro', 'Total calculado') : pill('azul', 'Total del resumen');
    else if (E.faltaMonto(r)) estado = pill('ojo', 'Falta monto', '!');
    else estado = pill('bien', 'Sin pagos pendientes', '✓');
    const falta = E.faltaMonto(r);
    const siguientes = [1, 2, 3, 4].map(i => { const ym = E.sumarMes(r.ym, i); return { ym, r: E.resumen(s, t.id, ym, h) }; });
    const pagos = Object.keys(s.resumenes).filter(k => k.startsWith(t.id + ':')).flatMap(k => (s.resumenes[k].pagos || []).map(p => ({ ...p, key: k }))).sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 5);
    const nombrePagador = q => (q === 'yo' ? 'vos' : E.nombreDeuda(s, q));
    return `<section class="bloque">
      <div class="entre"><h3>${punto(t.id)}${esc(t.nombre)}</h3>${estado}</div>
      <div class="entre" style="align-items:flex-end"><div><span class="num grande">${falta ? 'Sin monto' : f(r.restante)}</span></div><span class="chico">${r.restante >= 1 || falta ? `${r.vencido ? 'Venció' : 'Vence'} ${esc(E.textoVence(r))}` : 'Nada por pagar'}</span></div>
      <p class="chico">Resumen de ${esc(E.mesNombre(E.mesDelResumen(t, r.ym)))}: es lo que tenés que pagar ahora.</p>
      ${r.estado === 'parcial' ? `<p class="chico">Ya pagaste ${f(r.pagado)} de ${f(r.total)}.</p>` : ''}
      ${viejos.map(v => `<div class="aviso mal"><strong>El resumen de ${esc(E.mesNombre(E.mesDelResumen(t, v.ym)))} (venció ${E.fechaCorta(v.vence)}, ${f(v.restante)}) figura sin pagar.</strong><span>Si ya está pagado, marcalo y desaparece.</span><button class="link" data-a="pagar" data-card="${t.id}" data-ym="${v.ym}">Ya está pagado</button></div>`).join('')}
      ${r.quien === 'definir' && (r.restante >= 1 || falta) ? '<p class="chico">Todavía no está definido quién la paga. No la resto de tu plata.</p>' : ''}
      <div class="btns">
        <button class="btn" data-a="pagar" data-card="${t.id}" data-ym="${r.ym}">Ya pagué</button>
        <button class="btn" data-a="datosResumen" data-card="${t.id}" data-ym="${r.ym}">Datos del resumen</button>
      </div>
      <button class="link chico" data-a="toggle" data-id="t-${t.id}" aria-expanded="${ab}">${ab ? 'Ocultar detalle' : 'Ver qué incluye y los próximos meses'}</button>
      ${ab ? `
        <div class="lista">${r.items.length ? r.items.map(i => `<div class="fila"><span class="izq"><span>${esc(i.nombre)}</span><span class="chico">${i.tipo === 'cuota' ? `Cuota ${i.n} de ${i.de}` : i.tipo === 'fijo' ? 'Todos los meses' : 'Un pago'}</span></span><span class="der"><span class="num">${f(i.monto)}</span></span></div>`).join('') : '<p class="chico">Todavía no hay nada cargado en este resumen.</p>'}</div>
        <div><h2 style="margin-bottom:4px">Próximos resúmenes</h2><div class="lista">${siguientes.map(x => {
          const id = `tm-${t.id}-${x.ym}`, abm = App.abiertos.has(id);
          return `<button class="fila" data-a="toggle" data-id="${id}" aria-expanded="${abm}"><span class="izq"><span class="nom">Resumen de ${esc(E.mesNombre(E.mesDelResumen(t, x.ym)))}</span><span class="chico">Vence ${esc(E.textoVence(x.r))} · ${x.r.items.length ? `${x.r.items.length} ${x.r.items.length === 1 ? 'cosa' : 'cosas'} · ${abm ? 'tocá para cerrar' : 'tocá para ver'}` : 'nada cargado'}</span></span><span class="der"><span class="num">${f(x.r.restante)}</span></span></button>
            ${abm ? x.r.items.map(i => `<div class="fila" style="padding-left:12px"><span class="izq"><span class="chico">${esc(i.nombre)} · ${i.tipo === 'cuota' ? `cuota ${i.n} de ${i.de}` : i.tipo === 'fijo' ? 'todos los meses' : 'un pago'}</span></span><span class="der"><span class="chico num">${f(i.monto)}</span></span></div>`).join('') : ''}`;
        }).join('')}</div></div>
        ${pagos.length ? `<div><h2 style="margin-bottom:4px">Últimos pagos</h2><div class="lista">${pagos.map(p => `<div class="fila"><span class="izq"><span class="chico">${E.fechaCorta(p.fecha)} · pagó ${esc(nombrePagador(p.quien))}${p.nota ? ` · ${esc(p.nota)}` : ''}</span></span><span class="der"><span class="num">${f(p.monto)}</span><button class="link chico" data-a="borrarPago" data-key="${p.key}" data-id="${p.id}">Borrar</button></span></div>`).join('')}</div></div>` : ''}
        <p class="ayuda">Cierre ${t.cierreEstimado ? 'estimado' : ''}: día ${t.cierre}. Cambialo en Ajustes cuando lo veas en el resumen.</p>
      ` : ''}
    </section>`;
  }

  function hojaPagar(cardId, ym, lineaId = '', pref = null) {
    const s = App.s, r = E.resumen(s, cardId, ym, hoy());
    const quienes = [['yo', 'Yo'], ...E.deudasOrdenadas(s).map(d => [d.id, d.nombre])];
    const monto = pref != null ? redondo(pref) : (r.restante >= 1 ? redondo(r.restante) : '');
    abrirHoja(`Pagaste ${r.nombre}`, `<form data-form="pagar" data-card="${cardId}" data-ym="${ym}" data-linea="${lineaId}" data-resto="${r.restante}" data-real="${r.sinResumenReal ? 0 : 1}">
      ${campo('p-monto', '¿Cuánto pagaste?', monto, { modo: 'decimal' })}
      <p class="ayuda" id="p-queda"></p>
      ${campo('p-fecha', '¿Cuándo?', hoy(), { tipo: 'date' })}
      ${quienes.length > 1 ? `<div class="campo"><span class="et-campo">¿Quién pagó?</span>${chips('p-quien', quienes, 'yo')}<span class="ayuda" id="p-quien-ayuda">Sale de tu plata.</span></div>` : '<input type="hidden" name="p-quien" value="yo"><p class="ayuda">Sale de tu plata.</p>'}
      ${campo('p-nota', 'Nota (opcional)', '')}
      <button class="btn prim lleno">Guardar pago</button>
    </form>`, `Resumen de ${esc(E.mesNombre(ym))}: ${E.faltaMonto(r) ? 'todavía sin monto' : `quedan ${f(r.restante)}${r.sinResumenReal && !B() ? ' (calculado)' : ''}`}`);
    actualizarQueda();
  }

  function actualizarQueda() {
    const form = document.querySelector('form[data-form="pagar"]');
    if (!form) return;
    const monto = E.parsearMonto(form.elements['p-monto'].value) || 0;
    const resto = Number(form.dataset.resto);
    const q = resto - monto;
    $('p-queda').textContent = !monto ? '' : q >= 1 ? `Queda pendiente ${f(q)} de esta tarjeta.` : (q <= -1 && form.dataset.real === '0' ? 'Tomo este monto como el total del resumen. Si era más, cargalo en Datos del resumen.' : 'Queda saldada.');
    const quien = form.elements['p-quien'].value;
    const ayudaQuien = $('p-quien-ayuda');
    if (ayudaQuien) ayudaQuien.textContent = quien === 'yo' ? 'Sale de tu plata.' : `Se suma a tu deuda con ${E.nombreDeuda(App.s, quien)}.`;
  }

  function hojaDatosResumen(cardId, ym) {
    const s = App.s, r = E.resumen(s, cardId, ym, hoy());
    abrirHoja(`${r.nombre}: ${E.mesNombre(ym)}`, `<form data-form="datosResumen" data-card="${cardId}" data-ym="${ym}">
      ${campo('r-real', 'Monto real del resumen', r.real == null ? '' : redondo(r.real), { modo: 'decimal', ph: `Conocido: ${f(r.calculado)}`, ayuda: 'Dejalo vacío si todavía no lo tenés.' })}
      ${campo('r-vence', 'Vence el', r.vence, { tipo: 'date' })}
      <div class="campo"><span class="et-campo">¿Quién la paga?</span>${chips('r-quien', [['yo', 'Yo'], ['definir', 'A definir']], r.quien)}<span class="ayuda">"A definir" no la resta de tu plata hasta que se sepa.</span></div>
      <button class="btn prim lleno">Guardar</button>
    </form>`);
  }

  /* ---------- Deudas y cobros ---------- */
  function vDeudas() {
    const seg = `<div class="seg" role="tablist"><button role="tab" aria-selected="${App.sub === 'deudas'}" class="${App.sub === 'deudas' ? 'on' : ''}" data-a="sub" data-sub="deudas">Deudas</button><button role="tab" aria-selected="${App.sub === 'cobros'}" class="${App.sub === 'cobros' ? 'on' : ''}" data-a="sub" data-sub="cobros">Cobros</button></div>`;
    return `<header class="cab"><div><h1>${App.sub === 'deudas' ? 'Lo que debés' : 'Lo que te deben'}</h1></div></header>
      ${seg}${App.sub === 'deudas' ? vListaDeudas() : vCobros()}`;
  }

  function vListaDeudas() {
    const s = App.s, h = hoy(), t = E.totalDeudas(s), proy = E.proyectar(s, { hoy: h }), fin = E.mesSinDeudas(proy), ing = E.ingresoPrudente(s, h).monto;
    const lista = E.deudasOrdenadas(s).filter(d => d.movs.length);
    const frase = ing < 1 ? (t.ars >= 1 ? 'No calculo cuándo terminás: depende de cuándo y cuánto cobres. Cuando entre plata, Repartir te dice cuánto va a cada una.' : 'No tenés deudas cargadas.') : fin === 'nunca' ? 'Con lo que te entra por mes, hoy no llegás a cerrarlas.' : fin ? `Con lo que te entra por mes (${fc(ing)}), terminás de pagar en ${E.mesAnio(fin)}.` : 'No tenés deudas cargadas.';
    return `<section class="bloque">
        <h2>Total</h2>
        <p><span class="num grande v-mal">${f(t.ars)}</span></p>
        ${t.sinMonto.length ? `<p class="chico">Más lo de ${esc(t.sinMonto.join(' y '))}: falta el monto.</p>` : ''}
        <p>${esc(frase)}</p>
        <p class="ayuda">Si una deuda crece, tocá "Sumar". Si tu papá u otra persona paga una tarjeta, se suma sola al registrar ese pago.</p>
      </section>
      ${lista.map((d, i) => bloqueDeuda(d, i, lista.length)).join('')}
      <button class="btn lleno" data-a="nuevaDeuda">Agregar otra deuda</button>`;
  }

  function bloqueDeuda(d, i, n) {
    const s = App.s, saldo = E.saldoDeuda(d), sinMonto = E.sinMontoDeuda(d), ab = App.abiertos.has('d-' + d.id);
    const usd = d.moneda === 'USD';
    const movs = [...d.movs].reverse();
    return `<section class="bloque">
      <div class="entre"><h3>${esc(d.nombre)}</h3><div class="btns" style="flex-wrap:nowrap">
        <button class="icono mini" data-a="moverDeuda" data-id="${d.id}" data-dir="-1" aria-label="Subir prioridad" ${i === 0 ? 'disabled' : ''}>${icono('arriba')}</button>
        <button class="icono mini" data-a="moverDeuda" data-id="${d.id}" data-dir="1" aria-label="Bajar prioridad" ${i === n - 1 ? 'disabled' : ''}>${icono('abajo')}</button>
      </div></div>
      <div class="entre"><span class="num grande">${saldo < 1 && sinMonto.length ? 'Sin monto' : usd ? E.fmtUSD(saldo) : f(saldo)}</span>${usd ? `<span class="chico">≈ ${f(E.deudaEnARS(s, d))} al ${s.config.tcManual != null ? 'dólar' : 'blue'} de ${f(E.tcDeuda(s))}</span>` : ''}</div>
      ${sinMonto.map(m => `<div class="fila" style="padding-block:4px;border:0"><span class="izq"><span>${esc(m.nota || 'Sin detalle')}</span></span><span class="der"><button class="btn mini" data-a="ponerMonto" data-deuda="${d.id}" data-id="${m.id}">Poner monto</button></span></div>`).join('')}
      <div class="btns"><button class="btn" data-a="pagarDeuda" data-id="${d.id}">Pagué</button><button class="btn" data-a="sumarDeuda" data-id="${d.id}">Sumar</button></div>
      <button class="link chico" data-a="toggle" data-id="d-${d.id}" aria-expanded="${ab}">${ab ? 'Ocultar historial' : 'Ver historial'}</button>
      ${ab ? `<div class="lista">${movs.map(m => `<div class="fila"><span class="izq"><span class="chico">${m.fecha ? E.fechaCorta(m.fecha) : 'Sin fecha'} · ${m.tipo === 'pago' ? 'Pagaste' : m.tipo === 'suma' ? 'Se sumó' : 'Inicial'}${m.nota ? ` · ${esc(m.nota)}` : ''}</span></span><span class="der"><span class="num ${m.tipo === 'pago' ? 'v-bien' : ''}">${m.monto == null ? 'sin monto' : (m.tipo === 'pago' ? '-' : '+') + (usd ? E.fmtUSD(m.monto) : f(m.monto))}</span><button class="link chico" data-a="borrarMovDeuda" data-deuda="${d.id}" data-id="${m.id}">Borrar</button></span></div>`).join('')}</div>` : ''}
    </section>`;
  }

  function hojaPagarDeuda(id, lineaId = '', pref = null) {
    const s = App.s, d = s.deudas.find(x => x.id === id), usd = d.moneda === 'USD';
    abrirHoja(`Le pagaste a ${d.nombre}`, `<form data-form="pagarDeuda" data-id="${id}" data-linea="${lineaId}">
      ${campo('dp-monto', '¿Cuánto?', pref != null ? redondo(pref) : '', { modo: 'decimal', ph: usd ? '300' : '500.000' })}
      ${usd ? `<div class="campo"><span class="et-campo">Moneda</span>${chips('dp-moneda', [['USD', 'Dólares'], ['ARS', 'Pesos']], 'USD')}<span class="ayuda">En pesos lo convierto a ${f(E.tcDeuda(s))} por dólar.</span></div>` : '<input type="hidden" name="dp-moneda" value="ARS">'}
      ${campo('dp-fecha', '¿Cuándo?', hoy(), { tipo: 'date' })}
      ${campo('dp-nota', 'Nota (opcional)', '')}
      <button class="btn prim lleno">Guardar pago</button>
    </form>`, `Le debés ${usd ? E.fmtUSD(E.saldoDeuda(d)) : f(E.saldoDeuda(d))}`);
  }

  function hojaSumarDeuda(id) {
    const s = App.s, d = s.deudas.find(x => x.id === id), usd = d.moneda === 'USD';
    abrirHoja(`Sumar a ${d.nombre}`, `<form data-form="sumarDeuda" data-id="${id}">
      ${campo('ds-monto', `¿Cuánto se suma${usd ? ' en dólares' : ''}?`, '', { modo: 'decimal' })}
      ${campo('ds-fecha', '¿Cuándo?', hoy(), { tipo: 'date' })}
      ${campo('ds-nota', '¿Por qué?', '', { ph: 'Me prestó para la tarjeta' })}
      <label class="check"><input type="checkbox" name="ds-entro"> Esa plata entró a mi bolsillo</label>
      <button class="btn prim lleno">Sumar</button>
    </form>`);
  }

  function vCobros() {
    const s = App.s, h = hoy(), c = E.estadoCobros(s, h);
    const filaItem = i => {
      const vencio = i.vence <= h;
      const est = i.sinMonto ? pill('ojo', 'Falta monto', '!') : i.estado === 'estimado' ? pill('neutro', 'Estimado') : pill('azul', 'Confirmado');
      return `<button class="fila" data-a="cobro" data-id="${i.id}"><span class="izq"><span class="nom">${esc(i.concepto)}</span><span class="chico">${vencio ? 'Venció' : 'Vence'} ${E.fechaCorta(i.vence)}${i.cobrado >= 1 && !i.sinMonto ? ` · ya cobraste ${f(i.cobrado)}` : ''}</span></span><span class="der"><span class="num">${i.sinMonto ? 'sin monto' : f(i.pendiente)}</span>${est}</span></button>`;
    };
    const pagos = [...s.cobros.pagos].sort((a, b) => (a.fecha < b.fecha ? 1 : -1));
    const ab = App.abiertos.has('cobrado');
    return `<section class="bloque">
        <h2>Vencido a hoy</h2>
        <p><span class="num grande v-bien">${f(c.vencido)}</span></p>
        ${c.porVencer >= 1 ? `<p class="chico">Y vence ${f(c.porVencer)} más.</p>` : ''}
        ${(() => { const pd = E.proximoDevengo(s, h); return pd ? `<p class="chico">El ${E.fechaCorta(pd.fecha)} se suma solo el básico de ${E.mesNombre(pd.periodo)} (${f(pd.monto)}). Hasta ese día no cuenta.</p>` : ''; })()}
        ${c.estimado >= 1 ? `<p class="chico">De todo esto, ${f(c.estimado)} es estimado por vos: todavía no te lo confirmaron.</p>` : ''}
        <button class="btn prim lleno" data-a="cobre">Cobré</button>
        <div class="btns"><button class="btn" data-a="sumarSueldo">Sumar sueldo</button><button class="btn" data-a="sumarComision">Sumar comisión</button></div>
        <button class="link chico" data-a="sumarCobro">Sumar otra cosa</button>
        <p class="ayuda">Solo crece cuando tocás un botón. El monto lo decidís vos cada vez.</p>
      </section>
      <section class="bloque"><h2>Qué te deben y por qué</h2><div class="lista">${c.pend.map(filaItem).join('') || '<p class="sub">No te deben nada.</p>'}</div></section>
      <section class="bloque">
        <div class="entre"><h2>Lo que ya cobraste</h2><button class="link chico" data-a="toggle" data-id="cobrado" aria-expanded="${ab}">${ab ? 'Ocultar' : `Ver ${pagos.length}`}</button></div>
        ${ab ? `<div class="lista">${pagos.map(p => `<div class="fila"><span class="izq"><span class="chico">${E.fechaCorta(p.fecha)}${p.nota ? ` · ${esc(p.nota)}` : ''}</span></span><span class="der"><span class="num">${f(p.monto)}</span><button class="link chico" data-a="borrarCobro" data-id="${p.id}">Borrar</button></span></div>`).join('')}</div>` : ''}
      </section>`;
  }

  function hojaSumarMes(tipo) {
    const p = E.propuestaCobro(App.s, tipo), esCom = tipo === 'comision';
    abrirHoja(esCom ? 'Sumar comisión' : 'Sumar sueldo', `<form data-form="sumarMes" data-tipo="${tipo}" data-periodo="${p.periodo}">
      ${campo('sm-concepto', '¿De qué mes?', p.concepto)}
      ${esCom ? `${campo('cb-ventas', 'Ventas del mes en dólares (opcional)', '', { modo: 'decimal', ph: '13631,50' })}<p class="ayuda" id="cb-calculo"></p><button type="button" class="btn mini" data-a="usarCalculo">Usar este cálculo</button>` : ''}
      ${campo('cb-monto', '¿Cuánto?', p.monto == null ? '' : redondo(p.monto), { modo: 'decimal', ayuda: esCom ? '' : 'Es el último sueldo que cargaste. Cambialo si te lo modificaron.' })}
      ${campo('sm-vence', 'Vence', p.vence, { tipo: 'date' })}
      <div class="campo"><span class="et-campo">¿Te lo confirmaron?</span>${chips('sm-estado', [['estimado', 'Es mi cálculo'], ['confirmado', 'Me lo confirmaron']], esCom ? 'estimado' : 'confirmado')}</div>
      <button class="btn prim lleno">Sumar a lo que me deben</button>
    </form>`);
    if (esCom) actualizarCalculo();
  }

  function hojaCobro(id) {
    const s = App.s, i = s.cobros.items.find(x => x.id === id);
    if (!i) return;
    const esCom = i.tipo === 'comision';
    abrirHoja(i.concepto, `<form data-form="cobro" data-id="${i.id}">
      ${esCom ? `${campo('cb-ventas', 'Ventas del mes en dólares', i.ventasUSD == null ? '' : i.ventasUSD, { modo: 'decimal', ph: '13631,50' })}<p class="ayuda" id="cb-calculo"></p><button type="button" class="btn mini" data-a="usarCalculo">Usar este cálculo</button>` : ''}
      ${campo('cb-monto', 'Lo que te tienen que pagar', i.monto == null ? '' : redondo(i.monto), { modo: 'decimal' })}
      <div class="campo"><span class="et-campo">¿Te lo confirmaron?</span>${chips('cb-estado', [['estimado', 'Es mi cálculo'], ['confirmado', 'Me lo confirmaron']], i.estado === 'confirmado' ? 'confirmado' : 'estimado')}</div>
      ${campo('cb-motivo', 'Si cambió el monto, ¿por qué?', '', { ph: 'Me descontaron ventas' })}
      ${campo('cb-vence', 'Vence', i.vence, { tipo: 'date' })}
      ${(i.ajustes || []).length ? `<div><h2 style="margin-bottom:4px">Cambios</h2>${i.ajustes.map(a => `<p class="chico">${E.fechaCorta(a.fecha)}: de ${f(a.de)} a ${f(a.a)}${a.motivo ? `. ${esc(a.motivo)}` : ''}</p>`).join('')}</div>` : ''}
      <button class="btn prim lleno">Guardar</button>
      ${i.tipo === 'otro' ? `<button type="button" class="btn peligro lleno" data-a="borrarCobroItem" data-id="${i.id}">Borrar</button>` : ''}
    </form>`);
    if (esCom) actualizarCalculo();
  }

  function actualizarCalculo() {
    const el = $('cb-calculo'), inp = $('cb-ventas');
    if (!el || !inp) return null;
    const v = E.parsearMonto(inp.value);
    const niv = (App.s.config.comision && App.s.config.comision.niveles) || [];
    if (!niv.length) { el.textContent = 'Todavía no cargaste tus niveles de comisión.'; return null; }
    if (!v) { el.textContent = `Lo calculo con tus ${niv.length} niveles, a ${f(App.s.config.tc)} por dólar. Poné las ventas netas en dólares.`; return null; }
    const c = E.comision(App.s, v);
    el.textContent = c.nivel ? `${c.nombre || `Nivel ${c.nivel}`} (${Math.round(c.pct * 100)}%): USD ${(Math.round(c.usd * 100) / 100).toLocaleString('es-AR')} = ${f(c.ars)} a ${f(App.s.config.tc)} por dólar.` : 'No llega al primer nivel: sin comisión.';
    return c;
  }

  /* ---------- ¿Lo compro? ---------- */
  const OPCIONES_CUOTAS = [1, 3, 6, 12];
  const PLAN_VACIO = () => ({ cuotas: 1, interes: 'sin', valor: '', deTexto: false });

  const selectorPlan = () => {
    const pl = App.plan;
    const ops = OPCIONES_CUOTAS.includes(pl.cuotas) ? OPCIONES_CUOTAS : [...OPCIONES_CUOTAS, pl.cuotas].sort((a, b) => a - b);
    return `<div class="campo"><span class="et-campo">¿Cómo lo pagarías?</span>
        <div class="chips" role="group" aria-label="Forma de pago">${ops.map(n => `<button type="button" class="chip ${n === pl.cuotas ? 'on' : ''}" aria-pressed="${n === pl.cuotas}" data-a="planCuotas" data-n="${n}">${n === 1 ? '1 pago' : `${n} cuotas`}</button>`).join('')}</div>
      </div>
      ${pl.cuotas > 1 ? `<div class="seg" role="group" aria-label="Interés">
        <button type="button" class="${pl.interes === 'sin' ? 'on' : ''}" aria-pressed="${pl.interes === 'sin'}" data-a="planInteres" data-v="sin">Sin interés</button>
        <button type="button" class="${pl.interes === 'con' ? 'on' : ''}" aria-pressed="${pl.interes === 'con'}" data-a="planInteres" data-v="con">Con interés</button>
      </div>` : ''}
      ${pl.cuotas > 1 && pl.interes === 'con' ? campo('compro-cuota', '¿Cuánto sale cada cuota?', pl.valor, { modo: 'decimal', ph: '70.000', ayuda: 'Es lo que te muestra la tienda. Con eso calculo cuánto pagás de más.' }) : ''}`;
  };

  const planDeCompro = () => {
    const p = parsear(App.compro), pl = App.plan;
    const precio = p.precio != null ? p.precio : (p.valorCuota && pl.interes === 'con' ? null : p.monto);
    return { p, plan: E.armarPlan({ precio, cuotas: pl.cuotas, interes: pl.interes, valorCuota: E.parsearMonto(pl.valor) }) };
  };

  const formCompro = ejemplo => `<form class="bloque" data-form="compro" autocomplete="off">
        <div class="campo"><label for="compro-texto">¿Qué querés comprar y cuánto sale?</label><div class="con-mic"><input id="compro-texto" type="text" value="${esc(App.compro)}" placeholder="${ejemplo}" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go">${botonMic('compro-texto')}</div></div>
        <div id="compro-plan" style="display:grid;gap:10px">${selectorPlan()}</div>
        <button class="btn prim lleno">Decime si puedo</button>
      </form>`;

  const faltaCompro = (plan, ejemplo) => (plan.falta === 'cuota'
    ? '<p class="error">Decime cuánto sale cada cuota.</p>'
    : `<p class="error">Decime cuánto sale. Por ejemplo: ${ejemplo}</p>`);

  /* Si escribís con qué tarjeta, te digo cuándo cierra, cuándo pagás la primera cuota y cómo quedan esos resúmenes. */
  const bloqueConTarjeta = (s, p, plan, h) => {
    if (!p.medio || !E.esTarjeta(s, p.medio)) {
      if (!s.tarjetas.length || (p.medio && !E.esTarjeta(s, p.medio))) return '';
      const ej = `${(p.nombre || 'zelda').toLowerCase()} ${Math.round(plan.precio || plan.total || 164000)}${plan.n > 1 ? ` ${plan.n}c` : ''} ${s.tarjetas[0].nombre.toLowerCase()}`;
      return `<p class="ayuda">Sumá la tarjeta al final (por ejemplo: ${esc(ej)}) y te digo cuándo pagás la primera cuota.</p>`;
    }
    const n = plan.n, cuota = plan.cuota || plan.total;
    const c = E.cuandoPagas(s, p.medio, n, cuota, h);
    if (!c) return '';
    const mes = ym => E.mesNombre(ym);
    const frase = n > 1
      ? `La primera cuota de ${f(cuota)} la pagás el ${c.primero.texto}, con el resumen de ${mes(c.primero.ym)}. La última, en ${E.mesAnio(c.ultimo.ym)}.`
      : `La pagás el ${c.primero.texto}, con el resumen de ${mes(c.primero.ym)}.`;
    const filas = c.meses.slice(0, 6).map((m, i) => `<div class="fila"><span class="izq"><span class="nom">${n > 1 ? `Cuota ${i + 1} · ` : ''}${esc(mes(m.ym))}</span><span class="chico">Vence ${esc(m.texto)} · ${m.antes >= 1 ? `ya tenías ${f(m.antes)}` : 'no tenías nada'}${m.sinReal && m.antes >= 1 ? ' (sin resumen real)' : ''}</span></span><span class="der"><span class="num">${f(m.con)}</span></span></div>`).join('');
    const mas = c.meses.length > 6 ? `<p class="chico">Y ${c.meses.length - 6} cuotas más, hasta ${esc(E.mesAnio(c.ultimo.ym))}.</p>` : '';
    return `<section class="bloque">
        <div class="entre"><h2>${punto(p.medio)}Con ${esc(c.tarjeta.nombre)}</h2>${pill('azul', `Cierra el ${E.fechaCorta(c.cierre)}`)}</div>
        <p>${esc(frase)}</p>
        <div class="lista">${filas}</div>
        ${mas}
        ${c.cierreEstimado ? '<p class="ayuda">El día de cierre es estimado. Si lo sabés, corregilo en Ajustes.</p>' : ''}
      </section>`;
  };

  /* Mi consejo: la razón principal, los números que la explican y qué hacer en vez de comprar ya. */
  const bloqueConsejo = (s, p, plan, h, a) => {
    const c = E.consejoCompra(s, { nombre: p.nombre, plan, medio: p.medio && E.esTarjeta(s, p.medio) ? p.medio : null }, h);
    const tono = { bien: 'v-bien', ojo: 'v-ojo', mal: 'v-mal', neutro: '' };
    const ensenar = a.fuente === 'duda' && p.nombre
      ? `<div class="campo"><span class="et-campo">¿Qué es ${esc(p.nombre)} para vos?</span><div class="chips">${Object.entries(CLASES).map(([k, v]) => `<button type="button" class="chip" data-a="aprenderCompro" data-clase="${k}">${esc(v.t)}</button>`).join('')}</div></div>`
      : '';
    return `<section class="bloque">
        <div class="entre"><h2>Mi consejo</h2>${pillClase(a.clase)}</div>
        <p><strong>${esc(c.resumen)}</strong></p>
        <p class="chico">${esc(a.motivo)}</p>
        <div class="lista">${c.puntos.map(x => `<div class="fila"><span class="izq"><span class="nom ${tono[x.tono] || ''}">${esc(x.titulo)}</span><span class="chico">${esc(x.texto)}</span></span></div>`).join('')}</div>
        ${ensenar}
      </section>`;
  };

  /* El veredicto salta una sola vez por respuesta, no en cada redibujo. */
  const claseSalto = () => { if (!App.comproSalto) return ''; App.comproSalto = false; return ' salta'; };

  function vCompro() {
    const s = App.s, h = hoy();
    let res = '';
    if (App.comproHecho) {
      const { p, plan } = planDeCompro();
      res = plan.falta ? faltaCompro(plan, 'zelda 164000') : resultadoCompro(p, plan, h);
    }
    const espera = (s.espera || []).map(x => {
      const listo = x.hasta <= h;
      return `<div class="fila"><span class="izq"><span class="nom">${esc(x.nombre)}</span><span class="chico">${f(x.monto)}${x.cuotas > 1 ? ` en ${x.cuotas} cuotas` : ''} · ${listo ? 'Ya pasaron las 48 horas' : `Pensalo hasta el ${E.fechaCorta(x.hasta)}`}</span></span><span class="der"><button class="btn mini" data-a="esperaVer" data-id="${x.id}">Revisar</button><button class="link chico" data-a="esperaQuitar" data-id="${x.id}">No la quiero</button></span></div>`;
    }).join('');
    return `<header class="cab"><div><h1>¿Lo compro?</h1></div></header>
      ${formCompro('zelda 164000')}
      ${res}
      ${espera ? `<section class="bloque"><h2>En espera</h2><div class="lista">${espera}</div></section>` : ''}`;
  }

  function resultadoCompro(p, plan, h) {
    const s = App.s, v = E.evaluarCompra(s, { monto: plan.precio != null ? plan.precio : plan.total, plan, medio: p.medio }, h);
    const k = v.veredicto === 'si' ? 'bien' : (v.veredicto === 'justo' || v.veredicto === 'cuotas') ? 'ojo' : 'mal';
    const nombre = p.nombre || 'Esto';
    const a = E.clasificar(s, { nombre, monto: plan.total, cuotas: plan.n }, h, { hora: horaAhora() });
    const costo = E.textoPlan(plan);
    const cuando = x => (x.estado === 'si' ? '<span class="v-bien">Hoy sí</span>' : x.estado === 'justo' ? '<span class="v-ojo">Entra justo</span>' : x.desde ? `Desde ${esc(E.mesCorto(x.desde))} ${x.desde.slice(2, 4)}` : '<span class="v-mal">No</span>');
    const filas = v.planes.map(x => `<tr class="${x.n === plan.n ? 'elegida' : ''}"><td>${x.n === 1 ? '1 pago' : `${x.n} cuotas`}</td><td class="num">${f(x.cuota)}</td><td>${cuando(x)}</td></tr>`).join('');
    return `<section class="veredicto ${k}${claseSalto()}">
        <h3>${esc(v.titulo)}</h3>
        <p>${esc(v.detalle)}</p>
        ${costo ? `<p class="costo">${esc(costo)}</p>` : ''}
      </section>
      ${bloqueConTarjeta(s, p, plan, h)}
      ${bloqueConsejo(s, p, plan, h, a)}
      ${v.sinIngreso ? '' : `<section class="bloque">
        <h2>Cómo te entra</h2>
        <table class="tabla"><thead><tr><th>Forma</th><th>Por mes</th><th>Cuándo</th></tr></thead><tbody>${filas}</tbody></table>
        ${v.siTePagan ? `<p>${esc(v.siTePagan)}</p>` : ''}
        ${v.avisos.map(x => `<p class="ayuda">${esc(x)}</p>`).join('')}
      </section>`}
      <div class="btns">
        ${k !== 'bien' ? '<button class="btn" data-a="esperar">Esperar 48 horas</button>' : ''}
        <button class="btn" data-a="comproCargar">${k === 'bien' ? 'La compré' : 'La compré igual'}</button>
      </div>`;
  }

  /* ---------- Repartir ---------- */
  function planRepartir() {
    const s = App.s, r = App.rep, monto = E.parsearMonto(r.monto);
    const fecha = r.fecha || hoy();
    if (!monto) {
      const proximos = E.proximosPagos(s, fecha).slice(0, 2).map(x => `${x.nombre} ${E.textoVence(x)}`).join(' y ');
      return `<p class="sub">Poné un monto y te muestro cómo repartirlo${proximos ? `, empezando por ${esc(proximos)}` : ''}.</p>`;
    }
    const plan = E.repartir(s, monto, fecha, { modoDeudas: r.modo });
    const grupo = (g, titulo, filtro = () => true) => {
      const ls = plan.lineas.filter(l => l.grupo === g && filtro(l));
      if (!ls.length) return '';
      const detalle = l => [
        l.textoVence ? `${l.vencido ? 'Venció' : 'Vence'} ${l.textoVence}` : '',
        l.sinMonto ? '' : l.falta < 1 ? (g === 'ahorro' ? '' : 'Cubierto') : (g === 'tarjetas' && !l.ahora) ? `Total ${f(l.debe)}` : `Faltarían ${f(l.falta)}`,
        l.minimo ? 'total calculado' : '',
        l.usd != null && l.asigna >= 1 ? `≈ ${E.fmtUSD(l.usd)}` : ''
      ].filter(Boolean).join(' · ');
      return `<section class="bloque"><div class="entre"><h2>${titulo}</h2><span class="num">${f(ls.reduce((a, l) => a + l.asigna, 0))}</span></div><div class="lista">${ls.map(l => `<div class="fila"><span class="izq"><span class="nom">${esc(l.nombre)}</span><span class="chico">${esc(detalle(l))}</span></span><span class="der">${l.sinMonto ? pill('ojo', 'Falta monto', '!') : `<span class="num">${f(l.asigna)}</span>`}</span></div>`).join('')}</div></section>`;
    };
    const avisos = [];
    if (plan.faltaTarjetas >= 1) avisos.push(`<div class="aviso mal">No alcanza para las tarjetas que vencen ahora: faltan ${f(plan.faltaTarjetas)}. Nada va a deudas hasta cubrirlas.</div>`);
    if (plan.tarjetasSinMonto.length) avisos.push(`<div class="aviso"><strong>Faltan montos de tarjetas</strong><span>${esc(plan.tarjetasSinMonto.join(', '))} no tienen monto, así que no les reservo nada. Cargalos primero en Tarjetas: van antes que las deudas.</span></div>`);
    else if (plan.hayMinimos) avisos.push('<div class="aviso">Algunas tarjetas tienen el total calculado con lo que cargaste. Si el resumen real es más, sale de lo de abajo.</div>');
    if (plan.faltaDespues >= 1) { const prox = plan.lineas.find(l => l.grupo === 'tarjetas' && !l.ahora && l.falta >= 1); avisos.push(`<p class="ayuda">Para las tarjetas de más adelante faltan ${f(plan.faltaDespues)}. La primera vence el ${esc(prox.textoVence)}: hay tiempo.</p>`); }
    plan.vencidas.forEach(v => avisos.push(`<div class="aviso"><strong>${esc(v.nombre)} venció el ${E.fechaCorta(v.vence)}</strong><span>Figura sin pagar (${f(v.restante)}) y no la cuento en este reparto. Si ya la pagaste, marcala en Tarjetas con "Ya pagué".</span></div>`));
    if (plan.sinMonto.length) avisos.push(`<p class="ayuda">${esc(plan.sinMonto.join(' y '))} no entra en el reparto hasta que cargues el monto.</p>`);
    return `${avisos.join('')}
      ${grupo('tarjetas', 'Primero: tarjetas que vencen ahora', l => l.ahora)}
      ${grupo('tarjetas', 'Después: tarjetas de más adelante', l => !l.ahora)}
      ${grupo('vivir', 'Después: para vivir')}
      ${grupo('deudas', 'Después: deudas')}
      ${grupo('ahorro', 'Lo que sobra: ahorro')}
      <button class="btn prim lleno" data-a="confirmarEntrada">${App.rep.real ? 'Guardar: entró esta plata' : 'Entró de verdad: guardar'}</button>
      <p class="ayuda" style="text-align:center">Hasta que toques este botón, es solo una prueba.</p>`;
  }

  function vRepartir() {
    const s = App.s, r = App.rep;
    const caja = E.saldoCaja(s);
    return `<header class="cab"><div><h1>${r.real ? 'Entró plata' : 'Repartir'}</h1><p class="sub">${r.real ? 'Cargá cuánto entró y te digo a dónde va cada peso.' : 'Probá un monto y una fecha. No se guarda nada.'}</p></div></header>
      <section class="bloque">
        <div class="fila-campos">
          ${campo('rep-monto', '¿Cuánto?', r.monto, { modo: 'decimal', ph: '1.000.000' })}
          ${campo('rep-fecha', '¿Cuándo?', r.fecha || hoy(), { tipo: 'date' })}
        </div>
        <div class="campo"><span class="et-campo">¿De dónde viene?</span>
          <div class="seg" role="group" aria-label="De dónde viene"><button class="${r.origen === 'trabajo' ? 'on' : ''}" data-a="repOrigen" data-v="trabajo">Me debían</button><button class="${r.origen === 'otroTrabajo' ? 'on' : ''}" data-a="repOrigen" data-v="otroTrabajo">Otro trabajo</button><button class="${r.origen === 'otra' ? 'on' : ''}" data-a="repOrigen" data-v="otra">Otra plata</button></div>
          <span class="ayuda">${{ trabajo: 'Baja lo que te deben en el trabajo.', otroTrabajo: 'No baja lo que te deben. Cuenta para lo que te entra por mes.', otra: 'No baja lo que te deben ni cuenta para lo que te entra por mes.' }[r.origen] || 'Elegilo antes de guardar: solo "Me debían" baja lo que te deben.'}</span>
        </div>
        ${r.origen === 'otra' ? campo('rep-nota', '¿De dónde?', r.nota || '', { ph: 'Regalo, venta…' }) : ''}
        <div class="seg" role="group" aria-label="Cómo repartir entre deudas"><button class="${r.modo === 'orden' ? 'on' : ''}" data-a="repModo" data-v="orden">Deudas en orden</button><button class="${r.modo === 'parejo' ? 'on' : ''}" data-a="repModo" data-v="parejo">Deudas parejo</button></div>
        <p class="chico">Ya tenés ${f(caja)}. Este reparto es solo para la plata nueva.</p>
      </section>
      <div id="rep-plan" style="display:grid;gap:12px">${planRepartir()}</div>`;
  }

  /* ---------- Ajustes y copias ---------- */
  const bloqueCuenta = () => `<section class="bloque">
      <h2>Tu cuenta</h2>
      <p class="chico">${esc(App.usuario ? App.usuario.email : 'Sin cuenta en esta prueba')}</p>
      <p class="chico">Tus datos están guardados en tu cuenta y solo los ves vos. Al cerrar sesión se borran de este dispositivo, no de tu cuenta.</p>
      ${App.usuario ? '<button class="btn" data-a="salir">Cerrar sesión</button>' : ''}
    </section>
    <section class="bloque" id="acceso-bloque" hidden></section>`;

  const bloqueCopia = s => `<section class="bloque">
      <h2>Copia en un archivo</h2>
      <p class="chico">Es opcional: sirve para tener tus datos también fuera de tu cuenta.${s.config.ultimaCopia ? ` Última: ${E.fechaCorta(s.config.ultimaCopia)}.` : ''}</p>
      <div class="btns"><button class="btn" data-a="exportar">Guardar copia</button><button class="btn" data-a="importar">Cargar copia</button></div>
    </section>
    <button class="btn peligro lleno" data-a="borrarTodo">Borrar todos los datos</button>`;

  /* Solo la cuenta administradora puede leer esta lista: a las demás las reglas se lo niegan y la sección no aparece. */
  async function cargarAcceso() {
    const caja = $('acceso-bloque');
    if (!caja || !App.usuario) return;
    let lista;
    try { lista = await window.Nube.listarAcceso(); } catch (e) { return; }
    if (!$('acceso-bloque')) return;
    caja.hidden = false;
    caja.innerHTML = `<h2>Quién más puede entrar</h2>
      <p class="chico">Cada persona que agregues entra con su Google, arranca en la versión básica y ve solo lo suyo.</p>
      <div class="lista">${lista.map(m => `<div class="fila"><span class="izq"><span class="chico">${esc(m)}</span></span><span class="der"><button class="link chico" data-a="accesoQuitar" data-mail="${esc(m)}">Quitar</button></span></div>`).join('') || '<p class="chico">Por ahora solo vos.</p>'}</div>
      <form data-form="acceso">${campo('ac-mail', 'Mail de Google', '', { modo: 'email', ph: 'nombre@gmail.com', extra: 'autocapitalize="none" autocorrect="off" spellcheck="false"' })}<button class="btn lleno">Autorizar</button></form>`;
  }

  function hojaAjustesBasico() {
    const s = App.s;
    abrirHoja('Ajustes', `<form data-form="ajustesBasico">
      ${campo('a-caja', '¿Cuánta plata tenés ahora?', redondo(E.saldoCaja(s)), { modo: 'decimal', ayuda: 'Sumá efectivo, banco y billeteras.' })}
      <button class="btn prim lleno">Guardar</button>
    </form>
    ${bloqueCuenta()}
    ${bloqueCopia(s)}`, '', { ancha: true });
    cargarAcceso();
  }

  /* Cómo sale el tope automático, con tus números. */
  const textoTopeAuto = ta => {
    if (ta.ingreso < 1) return 'Opcional: un máximo que querés gastar en el mes, con tarjeta o en efectivo. Si lo dejás vacío, no te marco ningún tope.';
    const deudas = ta.hayDeudas ? `el ${Math.round(ta.pct * 100)}% es para vivir y el resto va a deudas` : `el ${Math.round(ta.pct * 100)}% es para vivir y el resto queda de colchón`;
    return `Dejalo vacío y lo calculo yo: te entran ${f(ta.ingreso)} por mes, ${f(ta.tarjetas)} ya están atados a cuotas y mensuales de tarjeta${ta.fijos >= 1 ? `, ${f(ta.fijos)} a otros mensuales` : ''}. De lo que queda, ${deudas}. Todo lo que comprás cuenta acá, aunque sea con tarjeta.`;
  };

  function hojaAjustes() {
    if (B()) { hojaAjustesBasico(); return; }
    const s = App.s, h = hoy(), ing = E.ingresoPrudente(s, h);
    const auto = E.ingresoPrudente({ ...s, config: { ...s.config, ingresoManual: null } }, h);
    const ta = E.topeAuto(s, h);
    abrirHoja('Ajustes', `<form data-form="ajustes">
      ${campo('a-caja', '¿Cuánta plata tenés ahora?', redondo(E.saldoCaja(s)), { modo: 'decimal', ayuda: 'Sumá efectivo, banco y billeteras.' })}
      ${campo('a-tope', 'Tope de gasto por mes', E.topeEsAuto(s) ? '' : s.config.tope, { modo: 'decimal', ph: ta.monto >= 1 ? `Automático: ${f(ta.monto)}` : 'Sin tope', ayuda: textoTopeAuto(ta) })}
      ${campo('a-blue', 'Dólar blue', s.config.tcManual == null ? '' : s.config.tcManual, { modo: 'decimal', ph: s.config.blue ? `Automático: ${f(s.config.blue.venta)}` : 'Automático', ayuda: `Lo traigo solo, a precio de venta: es lo que pagarías para comprar esos dólares. Se usa para tus deudas en dólares (${esc(textoBlue(s))}). Si ponés un número, queda fijo.` })}
      ${campo('a-tc', 'Dólar de tus comisiones', s.config.tc, { modo: 'decimal', ayuda: 'Este lo manejás vos, porque no te pagan al blue. Solo se usa para estimar comisiones.' })}
      <h2>Tarjetas</h2>
      ${s.tarjetas.map(t => `<div class="fila-campos">${campo(`a-cierre-${t.id}`, `${t.nombre}: cierre`, t.cierre, { modo: 'numeric', ayuda: t.cierreEstimado ? 'Estimado' : '' })}${campo(`a-vence-${t.id}`, 'Vence el día', t.vence, { modo: 'numeric' })}</div>`).join('')}
      <h2>Mensuales</h2>
      <p class="ayuda">Lo que pagás todos los meses. Los de tarjeta entran solos en cada resumen. Los demás salen de tu tope. Dejá el monto vacío si no lo sabés.</p>
      ${(s.fijos || []).map(x => `<div class="fila" style="padding-block:6px;align-items:flex-end"><div class="izq">${campo(`a-fijo-${x.id}`, `${x.nombre} · ${E.nombreMedio(s, x.medio)}`, x.monto == null ? '' : x.monto, { modo: 'decimal', ph: 'Sin monto' })}</div><label class="check" style="flex:none;padding-bottom:12px"><input type="checkbox" name="a-activo-${x.id}" ${x.activo !== false ? 'checked' : ''}> Activo</label></div>`).join('')}
      <button type="button" class="btn mini" data-a="nuevoFijo">Agregar mensual</button>
      <button class="btn prim lleno">Guardar ajustes</button>
    </form>
    ${bloqueCuenta()}
    <section class="bloque"><h2>Datos que te pasó Claude</h2><form data-form="pegarDatos">${campo('pd-codigo', 'Pegá el link o el código', '', { ph: 'https://…#datos=…', extra: 'autocapitalize="none" autocorrect="off" spellcheck="false"' })}<button class="btn lleno">Revisar</button></form></section>
    ${bloqueCopia(s)}`, '', { ancha: true });
    cargarAcceso();
  }

  /* ---------- Versión básica ---------- */
  function vHoyBasico() {
    const s = App.s, h = hoy(), r = E.resumenBasico(s, h);
    const movs = [
      ...s.compras.map(c => ({ gasto: true, id: c.id, nombre: c.nombre, monto: c.monto, fecha: c.fecha, clase: c.clase })),
      ...(s.otrosIngresos || []).map(i => ({ gasto: false, id: i.id, nombre: i.nota || 'Cobro', monto: i.monto, fecha: i.fecha }))
    ].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0)).slice(0, 8);
    const pieHeroe = r.pago.total >= 1 ? `Libre después de tarjetas: ${f(r.libre)}` : r.gastado === 0 && r.cobrado === 0 ? `Sin movimientos en ${E.mesNombre(r.ym)}` : r.balance >= 0 ? `Este mes te sobran ${f(r.balance)}` : `Este mes gastaste ${f(-r.balance)} más de lo que cobraste`;
    const pillMes = r.estado === 'bien' ? pill('bien', r.etiqueta, '✓') : r.estado === 'mal' ? pill('mal', r.etiqueta, '×') : pill('neutro', r.etiqueta);
    return `
      ${saludo(s, h)}
      ${App.errorGuardado ? '<div class="aviso mal"><strong>No se pudo guardar.</strong> Revisá tu conexión y volvé a intentar.</div>' : ''}
      <section class="heroe">
        <span class="heroe-et">Tengo</span>
        <span class="heroe-num num" data-contar="${Math.round(r.tengo)}">${f(r.tengo)}</span>
        <span class="heroe-pie">${esc(pieHeroe)}</span>
      </section>
      <nav class="accesos tres" aria-label="Accesos rápidos">
        <button class="acceso" data-a="ir" data-tab="cargar"><span class="aro">${icono('cargar')}</span>Gasté</button>
        <button class="acceso" data-a="ir" data-tab="cobre"><span class="aro">${icono('plata')}</span>Cobré</button>
        <button class="acceso" data-a="ir" data-tab="compro"><span class="aro">${icono('compro')}</span>¿Lo compro?</button>
      </nav>
      ${r.pago.total >= 1 ? `<section class="bloque"><div class="lista"><button class="fila" data-a="ir" data-tab="tarjetas"><span class="izq"><span class="nom">Próximo pago de tarjetas</span><span class="chico">${r.pago.vencido ? 'Venció el' : 'Vence el'} ${E.fechaCorta(r.pago.vence)}</span></span><span class="der"><span class="num num-fila">${f(r.pago.total)}</span>${r.pago.vencido ? pill('mal', 'Vencido', '×') : ''}</span></button></div></section>` : ''}
      <section class="bloque">
        <div class="entre"><h2>Este mes</h2>${pillMes}</div>
        <div class="lista">
          <div class="fila"><span class="izq"><span class="nom">Cobré</span></span><span class="der"><span class="num num-fila v-bien">${f(r.cobrado)}</span></span></div>
          <div class="fila"><span class="izq"><span class="nom">Gasté</span></span><span class="der"><span class="num num-fila v-mal">${f(r.gastado)}</span></span></div>
        </div>
        ${r.pctNoNecesario != null ? `<p class="chico">El ${r.pctNoNecesario}% de lo que gastaste no era necesario.</p>` : ''}
      </section>
      <section class="bloque">
        <h2>Últimos movimientos</h2>
        ${movs.length ? `<div class="lista">${movs.map(m => m.gasto
          ? `<button class="fila" data-a="compra" data-id="${m.id}"><span class="izq"><span class="nom">${esc(m.nombre)}</span><span class="chico">${E.fechaCorta(m.fecha)}</span></span><span class="der"><span class="num">-${f(m.monto)}</span>${pillClase(m.clase)}</span></button>`
          : `<div class="fila"><span class="izq"><span class="nom">${esc(m.nombre)}</span><span class="chico">${E.fechaCorta(m.fecha)}</span></span><span class="der"><span class="num v-bien">+${f(m.monto)}</span></span></div>`).join('')}</div>` : '<p class="chico">Cuando cargues un gasto o un cobro, aparece acá.</p>'}
      </section>`;
  }

  function vCargarBasico() {
    const s = App.s, p = parsear(App.texto);
    const compras = [...s.compras].filter(c => !App.filtroCuotas || c.medio === App.filtroCuotas).sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0)).slice(0, 40);
    return `<header class="cab"><div><h1>Gasté</h1></div></header>
      <form class="bloque" data-form="cargar" autocomplete="off">
        <div class="campo">
          <label for="cargar-texto">¿En qué y cuánto?</label>
          <div class="con-mic"><input id="cargar-texto" type="text" value="${esc(App.texto)}" placeholder="rappi 20450" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done">${botonMic('cargar-texto')}</div>
        </div>
        <div id="cargar-vista">${previewCarga()}</div>
        ${s.tarjetas.length ? `<div class="chips" role="group" aria-label="Con qué pagaste">${[['efectivo', 'Efectivo'], ...s.tarjetas.map(t => [t.id, t.nombre])].map(([id, n]) => `<button type="button" class="chip ${(p.medio || 'efectivo') === id ? 'on' : ''}" data-a="poneMedio" data-id="${id}">${esc(n)}</button>`).join('')}</div>` : ''}
        <button class="btn prim lleno">Guardar</button>
      </form>
      ${bloqueCuotas(s)}
      ${compras.length ? `<section class="bloque ancho"><div class="lista">${compras.map(filaCompra).join('')}</div></section>` : '<p class="sub">Cuando guardes un gasto, aparece acá.</p>'}`;
  }

  function vTarjetasBasico() {
    const s = App.s, h = hoy(), filas = E.comprometidoBasico(s, h, 6), max = Math.max(1, ...filas.map(x => x.total));
    const resumen = filas.length ? `<section class="bloque">
        <h2>Lo que ya tenés comprometido</h2>
        <div class="meses">${filas.map(x => {
          const ab = App.abiertos.has('bm-' + x.ym);
          return `<button class="mes-f basico" data-a="toggle" data-id="bm-${x.ym}" aria-expanded="${ab}"><span class="m">${E.fechaCorta(x.vence)}</span><span class="mes-b"><span style="width:${(x.total / max * 100).toFixed(1)}%"></span></span><span class="v num">${fc(x.total)}</span></button>
          ${ab ? `<div class="mes-d">${x.por.map(r => `<div><span>${esc(r.nombre)}</span><span class="num">${f(r.restante)}</span></div>`).join('')}</div>` : ''}`;
        }).join('')}</div>
        <p class="ayuda">Todas se pagan el 1 de cada mes. Lo que compres este mes, se paga el 1 del mes que viene.</p>
      </section>` : '';
    const vacio = !s.tarjetas.length ? `<section class="bloque"><h2>Agregá tu primera tarjeta</h2><p class="chico">Después cargás tus compras y cuotas en Gasté, y acá ves cuánto pagás cada mes.</p></section>` : '';
    return `<header class="cab"><div><h1>Tarjetas</h1></div></header>
      ${vacio}${resumen}
      ${s.tarjetas.map(t => bloqueTarjetaBasica(t, h)).join('')}
      <button class="btn lleno" data-a="nuevaTarjeta">Agregar tarjeta</button>`;
  }

  function bloqueTarjetaBasica(t, h) {
    const s = App.s, r = E.proximoDeTarjeta(s, t.id, h), hay = r.restante >= 1, ab = App.abiertos.has('t-' + t.id);
    const estado = r.vencido ? pill('mal', 'Vencida', '×') : hay ? pill('azul', `Se paga el ${E.fechaCorta(r.vence)}`) : pill('bien', 'Al día', '✓');
    const siguientes = [1, 2, 3, 4].map(i => { const ym = E.sumarMes(r.ym, i); return { ym, r: E.resumen(s, t.id, ym, h) }; }).filter(x => x.r.restante >= 1);
    return `<section class="bloque">
      <div class="entre"><h3>${punto(t.id)}${esc(t.nombre)}</h3>${estado}</div>
      <p><span class="num grande">${f(r.restante)}</span></p>
      ${r.estado === 'parcial' ? `<p class="chico">Ya pagaste ${f(r.pagado)} de ${f(r.total)}.</p>` : ''}
      <div class="btns">
        <button class="btn" data-a="pagar" data-card="${t.id}" data-ym="${r.ym}" ${hay ? '' : 'disabled'}>Ya pagué</button>
        <button class="btn" data-a="editarTarjeta" data-id="${t.id}">Editar</button>
      </div>
      ${hay || siguientes.length ? `<button class="link chico" data-a="toggle" data-id="t-${t.id}" aria-expanded="${ab}">${ab ? 'Ocultar detalle' : 'Ver qué incluye y los próximos meses'}</button>` : ''}
      ${ab ? `<div class="lista">${r.items.map(i => `<div class="fila"><span class="izq"><span>${esc(i.nombre)}</span><span class="chico">${i.tipo === 'cuota' ? `Cuota ${i.n} de ${i.de}` : 'Un pago'}</span></span><span class="der"><span class="num">${f(i.monto)}</span></span></div>`).join('')}</div>
        ${siguientes.length ? `<div><h2 style="margin-bottom:4px">Próximos meses</h2>${siguientes.map(x => `<div class="entre chico"><span>1 de ${esc(E.mesNombre(x.ym))}</span><span class="num">${f(x.r.restante)}</span></div>`).join('')}</div>` : ''}` : ''}
    </section>`;
  }

  function hojaTarjeta(id) {
    const s = App.s, t = id ? E.tarjeta(s, id) : null, r = t ? E.proximoDeTarjeta(s, t.id, hoy()) : null;
    abrirHoja(t ? 'Editar tarjeta' : 'Nueva tarjeta', `<form data-form="tarjeta" data-id="${t ? t.id : ''}" autocomplete="off">
      ${campo('t-nombre', 'Nombre', t ? t.nombre : '', { ph: 'Visa' })}
      ${t ? campo('t-real', `Monto real del pago del ${E.fechaCorta(r.vence)}`, r.real == null ? '' : redondo(r.real), { modo: 'decimal', ph: `Cargado: ${f(r.calculado)}`, ayuda: 'Opcional: usalo si tu resumen dice otro monto.' }) : '<p class="ayuda">Se paga el 1 de cada mes.</p>'}
      <button class="btn prim lleno">Guardar</button>
      ${t ? `<button type="button" class="btn peligro lleno" data-a="borrarTarjeta" data-id="${t.id}">Borrar tarjeta</button>` : ''}
    </form>`);
  }

  function vCobre() {
    const s = App.s;
    const lista = [...(s.otrosIngresos || [])].sort((a, b) => (a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0)).slice(0, 40);
    return `<header class="cab"><div><h1>Cobré</h1></div></header>
      <form class="bloque" data-form="cobre" autocomplete="off">
        <div class="fila-campos">
          ${campo('co-monto', '¿Cuánto?', '', { modo: 'decimal', ph: '500.000' })}
          ${campo('co-fecha', '¿Cuándo?', hoy(), { tipo: 'date' })}
        </div>
        ${campo('co-nota', '¿De qué?', '', { ph: 'Sueldo, venta, regalo…' })}
        <button class="btn prim lleno">Guardar</button>
      </form>
      ${lista.length ? `<section class="bloque"><div class="lista">${lista.map(i => `<div class="fila"><span class="izq"><span class="nom">${esc(i.nota || 'Cobro')}</span><span class="chico">${esc(E.fechaLarga(i.fecha))}</span></span><span class="der"><span class="num v-bien">${f(i.monto)}</span><button class="link chico" data-a="borrarEntrada" data-id="${i.id}">Borrar</button></span></div>`).join('')}</div></section>` : '<p class="sub">Cuando guardes un cobro, aparece acá.</p>'}`;
  }

  function vComproBasico() {
    const s = App.s, h = hoy();
    let res = '';
    if (App.comproHecho) {
      const { p, plan } = planDeCompro();
      if (plan.falta) res = faltaCompro(plan, 'zapatillas 90000');
      else {
        const v = E.evaluarBasico(s, plan.total, h, plan);
        const k = v.veredicto === 'si' ? 'bien' : (v.veredicto === 'justo' || v.veredicto === 'cuotas') ? 'ojo' : 'mal';
        const a = E.clasificar(s, { nombre: p.nombre || 'Compra', monto: plan.total, cuotas: plan.n }, h, { hora: horaAhora() });
        const costo = E.textoPlan(plan);
        res = `<section class="veredicto ${k}${claseSalto()}"><h3>${esc(v.titulo)}</h3><p>${esc(v.detalle)}</p>${costo ? `<p class="costo">${esc(costo)}</p>` : ''}</section>
          ${bloqueConTarjeta(s, p, plan, h)}
          ${bloqueConsejo(s, p, plan, h, a)}
          <button class="btn lleno" data-a="comproCargar">La compré</button>`;
      }
    }
    return `<header class="cab"><div><h1>¿Lo compro?</h1></div></header>
      ${formCompro('zapatillas 90000')}${res}`;
  }

  function hojaMovimientos() {
    const s = App.s, movs = [...s.caja.movs].sort((a, b) => (a.fecha < b.fecha ? 1 : -1)).slice(0, 60);
    abrirHoja('Tu plata', `<div class="lista">${movs.map(m => `<div class="fila"><span class="izq"><span>${esc(m.concepto)}</span><span class="chico">${E.fechaCorta(m.fecha)}</span></span><span class="der"><span class="num ${m.monto >= 0 ? 'v-bien' : ''}">${m.monto >= 0 ? '+' : ''}${f(m.monto)}</span>${m.ref && E.esEntradaBorrable(s, m.ref) ? `<button class="link chico" data-a="borrarEntrada" data-id="${m.ref}">Borrar</button>` : ''}</span></div>`).join('')}</div>
      <p class="ayuda">Las compras con tarjeta no aparecen acá hasta que pagás el resumen. Si este número no coincide con lo que tenés, corregilo en Ajustes.</p>`, `Hoy: ${f(E.saldoCaja(s))}`);
  }

  async function exportar() {
    const s = App.s, texto = JSON.stringify({ app: 'mango', v: 1, exportado: hoy(), estado: s });
    const nombre = `mango-copia-${hoy()}.json`;
    let hecho = false;
    try {
      const archivo = new File([texto], nombre, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        await navigator.share({ files: [archivo], title: 'Copia de Mango' });
        hecho = true;
      } else {
        const url = URL.createObjectURL(archivo);
        const a = document.createElement('a');
        a.href = url; a.download = nombre;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
        hecho = true;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      toast('No pude crear el archivo. Probá de nuevo.');
      return;
    }
    if (hecho) {
      App.s.config.ultimaCopia = hoy();
      guardar();
      render();
      toast('Copia lista.');
    }
  }

  const validarCopia = obj => {
    const est = obj && (obj.estado || obj);
    if (!est || !est.config || !Array.isArray(est.tarjetas) || !Array.isArray(est.deudas) || !est.cobros || !est.caja) return null;
    est.compras = Array.isArray(est.compras) ? est.compras : [];
    est.resumenes = est.resumenes || {};
    est.fijos = est.fijos || [];
    est.espera = est.espera || [];
    est.aprendido = est.aprendido || {};
    est.otrosIngresos = est.otrosIngresos || [];
    return est;
  };

  function hojaImportar() {
    abrirHoja('Cargar datos', `<div class="campo"><label for="imp-archivo">Elegí el archivo</label><input id="imp-archivo" type="file" accept=".json,application/json,text/plain"></div>
      <div class="campo"><label for="imp-texto">O pegá el contenido</label><textarea id="imp-texto" rows="4" placeholder="Pegá acá el texto del archivo"></textarea></div>
      <p class="error" id="imp-error" hidden></p>
      ${App.s ? '<div class="aviso">Esto reemplaza lo que hay en este celular.</div>' : ''}
      <button class="btn prim lleno" data-a="importarTexto">Cargar</button>`);
  }

  function aplicarCopia(texto) {
    let obj = null;
    try { obj = JSON.parse(texto); } catch (e) { obj = null; }
    const est = validarCopia(obj);
    if (!est) {
      const err = $('imp-error');
      if (err) { err.hidden = false; err.textContent = 'Ese archivo no es una copia de Mango.'; }
      return;
    }
    App.s = est;
    E.tocar(App.s);
    App.fase = 'app';
    guardar();
    cerrarHoja();
    App.tab = 'hoy';
    render();
    toast('Datos cargados.');
  }

  /* ---------- Pantalla de inicio sin datos ---------- */
  const logo = () => '<img class="logo" src="icono-192.png" alt="" width="92" height="92">';

  function vInicio() {
    const local = leer();
    return `<div class="inicio centro">
      ${logo()}
      <h1>Bienvenido a Mango</h1>
      <p class="sub">${App.usuario ? esc(App.usuario.email) : 'Prueba local'}</p>
      <form class="bloque ancho" data-form="empezar" autocomplete="off">
        ${campo('em-plata', '¿Cuánta plata tenés hoy?', '', { modo: 'decimal', ph: '200.000' })}
        <button class="btn prim lleno">Empezar</button>
      </form>
      ${local && !LOCAL ? '<button class="btn lleno" data-a="usarLocal">Usar los datos de este dispositivo</button>' : ''}
      <button class="link" data-a="importar">Ya tengo un archivo con mis datos</button>
    </div>`;
  }

  function vLogin() {
    return `<div class="inicio centro">
      ${logo()}
      <h1>Mango</h1>
      <p class="sub">Tu plata, clara.</p>
      <button class="btn prim lleno" data-a="entrar" ${App.nubeLista ? '' : 'disabled'}>Entrar con Google</button>
      ${App.errorLogin ? `<p class="error">${esc(App.errorLogin)}</p>` : ''}
      <p class="ayuda">Solo entran las cuentas autorizadas. Cada una ve únicamente sus datos.</p>
    </div>`;
  }

  const vCargando = () => `<div class="inicio centro">${logo()}<h1>Mango</h1><p class="sub">${esc(App.mensajeCarga || 'Trayendo tus datos…')}</p></div>`;

  const vSinAcceso = () => `<div class="inicio centro">
      ${logo()}
      <h1>Esta cuenta no tiene acceso</h1>
      <p class="sub">${esc(App.usuario ? App.usuario.email : '')}</p>
      <p class="ayuda">Pedile al dueño de Mango que autorice este mail.</p>
      <button class="btn lleno" data-a="salir">Entrar con otra cuenta</button>
    </div>`;

  const vErrorNube = () => `<div class="inicio centro">
      ${logo()}
      <h1>No pude conectarme</h1>
      <p class="sub">La primera vez hace falta internet. Revisá tu conexión.</p>
      <button class="btn lleno" data-a="recargar">Reintentar</button>
    </div>`;

  /* ---------- Render ---------- */
  const VISTAS = {
    hoy: () => (B() ? vHoyBasico() : vHoy()),
    cargar: () => (B() ? vCargarBasico() : vCargar()),
    compro: () => (B() ? vComproBasico() : vCompro()),
    tarjetas: () => (B() ? vTarjetasBasico() : vTarjetas()),
    deudas: vDeudas, repartir: vRepartir, cobre: vCobre
  };
  /* La pill de la barra es una sola y se desliza. Los botones no se rehacen, así pueden acompañarla. */
  const ANCHA = window.matchMedia ? matchMedia('(min-width: 960px)') : null;
  const esAncha = () => !!(ANCHA && ANCHA.matches);
  const colocarFondo = (caja, conTransicion) => {
    const fondo = caja.querySelector('.tab-fondo'), activo = caja.querySelector('.tab.on');
    if (!fondo || !activo) return;
    if (!conTransicion) fondo.style.transition = 'none';
    /* En la compu la barra es un menú al costado: la pill se mueve para abajo en vez de al costado. */
    if (esAncha()) {
      fondo.style.width = '';
      fondo.style.height = `${activo.offsetHeight}px`;
      fondo.style.transform = `translateY(${activo.offsetTop}px)`;
    } else {
      fondo.style.height = '';
      fondo.style.width = `${activo.offsetWidth}px`;
      fondo.style.transform = `translateX(${activo.offsetLeft}px)`;
    }
    if (!conTransicion) { void fondo.offsetWidth; fondo.style.transition = ''; }
  };

  function pintarTabs(tabs) {
    const t = $('tabs'), firma = tabs.map(([id]) => id).join();
    let caja = t.firstElementChild;
    const nueva = !caja || caja.dataset.firma !== firma;
    if (nueva) {
      t.innerHTML = `<div data-firma="${firma}"><span class="marca"><img src="icono-192.png" alt="" width="34" height="34">Mango</span><span class="tab-fondo" aria-hidden="true"></span>${tabs.map(([id, n]) => `<button class="tab" data-a="ir" data-tab="${id}" aria-label="${n}">${icono(id)}<span>${n}</span></button>`).join('')}</div>`;
      caja = t.firstElementChild;
    }
    const botones = [...caja.querySelectorAll('.tab')];
    const anterior = botones.find(b => b.classList.contains('on'));
    const cambio = !nueva && (!anterior || anterior.dataset.tab !== App.tab);
    const antes = cambio ? new Map(botones.map(b => [b, b.getBoundingClientRect().left])) : null;
    botones.forEach(b => {
      const on = b.dataset.tab === App.tab;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    colocarFondo(caja, cambio);
    if (cambio && movimiento() && botones[0].animate && !esAncha()) {
      botones.forEach(b => {
        const dx = antes.get(b) - b.getBoundingClientRect().left;
        if (Math.abs(dx) >= 1) b.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }
  }

  /* El número grande sube contando al abrir y cuando cambia. Volver a la pantalla sin cambios no lo repite. */
  let rafContar = 0;
  const contarHeroe = () => {
    cancelAnimationFrame(rafContar);
    const el = document.querySelector('[data-contar]');
    if (!el) return;
    const fin = Number(el.dataset.contar), ini = App.heroeVisto === undefined ? 0 : App.heroeVisto;
    App.heroeVisto = fin;
    if (ini === fin || !movimiento()) return;
    const t0 = performance.now();
    el.textContent = f(ini);
    const paso = t => {
      const x = Math.min(1, Math.max(0, (t - t0) / 650)), suave = 1 - Math.pow(1 - x, 3);
      el.textContent = f(ini + (fin - ini) * suave);
      if (x < 1) rafContar = requestAnimationFrame(paso);
    };
    rafContar = requestAnimationFrame(paso);
  };

  /* Festejo breve, solo cuando terminás de pagar una deuda. */
  const festejar = nombre => {
    if (!movimiento()) return;
    const colores = ['var(--mango)', 'var(--mango-claro)', 'var(--bien)'];
    const chispas = Array.from({ length: 18 }, (_, i) => {
      const ang = (i / 18) * Math.PI * 2, dist = 110 + (i % 3) * 38;
      return `<i style="--x:${Math.round(Math.cos(ang) * dist)}px;--y:${Math.round(Math.sin(ang) * dist)}px;--c:${colores[i % 3]};--d:${(i % 4) * 30}ms"></i>`;
    }).join('');
    const capa = document.createElement('div');
    capa.className = 'festejo';
    capa.setAttribute('aria-hidden', 'true');
    capa.innerHTML = `${chispas}<div class="festejo-nucleo"><strong>Cerraste lo de ${esc(nombre)}</strong><span>Una deuda menos.</span></div>`;
    document.body.appendChild(capa);
    setTimeout(() => capa.remove(), 1900);
  };

  /* ---------- Dólar blue ---------- */
  const FUENTES_BLUE = [
    ['https://dolarapi.com/v1/dolares/blue', d => ({ venta: d.venta, compra: d.compra, actualizado: d.fechaActualizacion })],
    ['https://api.bluelytics.com.ar/v2/latest', d => ({ venta: d.blue && d.blue.value_sell, compra: d.blue && d.blue.value_buy, actualizado: d.last_update })]
  ];
  const pedirBlue = async (url, leerFuente) => {
    const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), 6000);
    try {
      const r = await fetch(url, { signal: corte.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer' });
      return r.ok ? E.validarBlue(leerFuente(await r.json())) : null;
    } catch (e) { return null; } finally { clearTimeout(reloj); }
  };
  /* Se trae cada 3 horas como mucho. Sin internet o si las páginas fallan, queda el último valor. */
  const traerBlue = async () => {
    if (!App.s || B() || App.blueEnCurso) return;
    const ahora = Date.now(), b = App.s.config.blue;
    if (b && b.traido && ahora - Date.parse(b.traido) < 3 * 36e5) return;
    if (App.blueIntento && ahora - App.blueIntento < 30 * 6e4) return;
    App.blueIntento = ahora;
    App.blueEnCurso = true;
    try {
      for (const [url, leerFuente] of FUENTES_BLUE) {
        const d = await pedirBlue(url, leerFuente);
        if (d) {
          if (!App.s) return;
          App.s.config.blue = { ...d, fecha: hoy(), traido: new Date().toISOString() };
          E.tocar(App.s);
          guardar();
          renderSiSePuede();
          return;
        }
      }
    } finally { App.blueEnCurso = false; }
  };

  function render() {
    if (App.fase === 'app' && App.s && !B() && E.devengar(App.s, hoy())) { guardar(); setTimeout(() => toast('Se sumó el básico de este mes a lo que te deben.'), 0); }
    /* Saco el sueldo que había puesto yo y el tope de ejemplo de $200.000: no supongo ingresos. Una sola vez. */
    if (App.fase === 'app' && App.s && !B() && !(App.s.config.importados || []).includes('sin-ingresos')) {
      const s = App.s;
      s.config.sueldo = null; s.config.ingresoManual = null;
      if (s.config.tope === 200000) s.config.tope = null;
      s.config.importados = [...(s.config.importados || []), 'sin-ingresos']; E.tocar(s); guardar();
    }
    const v = $('vista'), t = $('tabs');
    const fuera = { cargando: vCargando, login: vLogin, sinAcceso: vSinAcceso, error: vErrorNube, sinDatos: vInicio }[App.fase];
    if (fuera) { v.innerHTML = fuera(); v.classList.remove('entra'); t.hidden = true; App.faseVista = App.fase; return; }
    t.hidden = false;
    const tabs = B() ? TABS_BASICO : TABS;
    if (!tabs.some(([id]) => id === App.tab)) App.tab = 'hoy';
    /* Las barras se llenan solo al entrar a una pantalla, no cada vez que se redibuja. */
    v.classList.toggle('entra', !!App.entrar || App.faseVista !== 'app');
    App.entrar = false;
    App.faseVista = 'app';
    const y = window.scrollY;
    v.innerHTML = VISTAS[App.tab]();
    pintarTabs(tabs);
    window.scrollTo(0, y);
    contarHeroe();
    traerBlue();
    revisarDatosLink();
  }
  /* El teclado solo se abre cuando tocás un campo: si se abre solo, el fondo se corre y la pantalla se desarma. */
  const cerrarTeclado = () => { const a = document.activeElement; if (a && a.blur && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) a.blur(); };
  const ir = (tab, sub) => {
    if (tab !== App.tab) App.entrar = true;
    App.tab = tab;
    if (sub) App.sub = sub;
    if (location.hash.slice(1) !== tab) { try { history.replaceState(null, '', '#' + tab); } catch (e) { /* sin historial */ } }
    render();
    window.scrollTo(0, 0);
  };

  /* ---------- Acciones ---------- */
  const A = {
    cerrar: cerrarHoja,
    dictar: d => dictar(d.para),
    actualizarApp: async () => {
      try { const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.unregister())); const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); } catch (e) { /* igual recargo */ }
      try { await Promise.all(['./', 'index.html', 'engine.js', 'nube.js', 'ui.js', 'sw.js'].map(u => fetch(u, { cache: 'reload' }))); } catch (e) { /* igual recargo */ }
      location.reload();
    },
    aplicarDatos: () => { const d = App.datosLink; App.datosLink = null; limpiarHash(); cerrarHoja(); if (d) mutar(s => aplicarDatos(s, d), 'Listo, cargado.'); },
    descartarDatos: () => { App.datosLink = null; limpiarHash(); cerrarHoja(); },
    filtroCuotas: d => { App.filtroCuotas = d.id || null; render(); },
    ir: d => { if (d.tab === 'repartir') App.rep.real = false; ir(d.tab, d.sub); },
    entro: () => { App.rep.real = true; App.rep.origen = null; ir('repartir'); },
    sub: d => { App.sub = d.sub; render(); },
    toggle: d => { if (App.abiertos.has(d.id)) App.abiertos.delete(d.id); else App.abiertos.add(d.id); render(); },
    ajustes: hojaAjustes,
    movimientos: hojaMovimientos,
    exportar,
    importar: hojaImportar,
    importarTexto: () => {
      const arch = $('imp-archivo'), txt = $('imp-texto');
      if (arch && arch.files && arch.files[0]) {
        const lector = new FileReader();
        lector.onload = () => aplicarCopia(String(lector.result));
        lector.readAsText(arch.files[0]);
      } else if (txt && txt.value.trim()) aplicarCopia(txt.value);
      else { const err = $('imp-error'); err.hidden = false; err.textContent = 'Elegí un archivo o pegá el texto.'; }
    },
    entrar: async () => {
      App.errorLogin = null;
      try { await window.Nube.entrar(); }
      catch (e) {
        const c = e && e.code;
        if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return;
        App.errorLogin = c === 'auth/popup-blocked' ? 'El navegador bloqueó la ventana de Google. Permitila y volvé a intentar.'
          : c === 'auth/network-request-failed' ? 'No hay conexión. Revisá tu internet.'
            : (esIOS() && instalada() ? 'No se pudo abrir Google desde la app instalada. Probá entrar desde Safari.' : 'No se pudo iniciar sesión. Volvé a intentar.');
        render();
      }
    },
    salir: async () => {
      cerrarHoja();
      if (LOCAL || DEMO) return;
      App.fase = 'cargando'; App.mensajeCarga = 'Cerrando sesión…'; render();
      await window.Nube.salir();
    },
    recargar: () => location.reload(),
    usarLocal: () => {
      const local = leer();
      if (!local) return;
      App.s = local; E.tocar(App.s); App.fase = 'app';
      guardar();
      try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ }
      render();
      toast('Tus datos ya están en tu cuenta.');
    },
    accesoQuitar: async d => {
      try { await window.Nube.quitarAcceso(d.mail); toast('Acceso quitado.'); cargarAcceso(); }
      catch (e) { toast('No se pudo quitar. Revisá tu conexión.'); }
    },
    borrarTodo: async (d, b) => {
      if (b.dataset.seguro !== '1') { b.dataset.seguro = '1'; b.textContent = 'Tocá de nuevo para borrar todo'; return; }
      if (DEMO) { location.reload(); return; }
      if (LOCAL) { try { localStorage.removeItem(CLAVE); } catch (e) { /* nada */ } }
      else {
        const meses = {};
        App.s.compras.forEach(c => { meses[c.fecha.slice(0, 7)] = true; });
        await window.Nube.borrarTodo(meses);
      }
      App.s = null; App.fase = 'sinDatos'; App.ultimoEstado = null; cerrarHoja(); render();
    },
    elegir: (d, b) => {
      const form = b.closest('form');
      form.elements[d.campo].value = d.valor;
      b.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b));
      actualizarQueda();
    },
    /* Cargar */
    nuevaTarjeta: () => { hojaTarjeta(null); const i = $('t-nombre'); if (i) i.focus(); },
    editarTarjeta: d => hojaTarjeta(d.id),
    borrarTarjeta: d => {
      if (E.tarjetaEnUso(App.s, d.id)) { toast('Tiene compras cargadas. Borralas primero.'); return; }
      cerrarHoja();
      mutar(s => E.borrarTarjeta(s, d.id), 'Tarjeta borrada.');
    },
    poneMedio: d => {
      const p = parsear(App.texto);
      const tj = E.tarjeta(App.s, d.id);
      const alias = B() && tj ? tj.nombre.toLowerCase() : { visa: 'bbva visa', master: 'bbva master', naranja: 'naranja', mp: 'mercado pago', efectivo: 'efectivo', transferencia: 'transferencia', debito: 'debito' }[d.id];
      const piezas = [];
      if (p.nombre) piezas.push(p.nombre.toLowerCase());
      if (p.monto) piezas.push(String(p.monto));
      if (p.cuotas > 1) piezas.push(`${p.cuotas}c`);
      piezas.push(alias);
      App.texto = piezas.join(' ');
      render();
    },
    compra: d => hojaCompra(d.id),
    borrarCompra: d => { cerrarHoja(); mutar(s => E.borrarCompra(s, d.id), 'Compra borrada.'); },
    marcarClase: d => mutar(s => {
      const c = s.compras.find(x => x.id === d.id);
      if (!c) return;
      c.clase = d.clase; c.fuente = 'vos'; c.motivo = 'Lo marcaste vos.';
      E.aprender(s, c.nombre, d.clase);
    }, 'Anotado. La próxima lo reconozco.'),
    /* Tarjetas */
    pagar: d => hojaPagar(d.card, d.ym),
    datosResumen: d => hojaDatosResumen(d.card, d.ym),
    borrarPago: d => mutar(s => E.borrarPagoResumen(s, d.key, d.id), 'Pago borrado.'),
    /* Deudas */
    pagarDeuda: d => hojaPagarDeuda(d.id),
    sumarDeuda: d => hojaSumarDeuda(d.id),
    moverDeuda: d => mutar(s => E.moverDeuda(s, d.id, Number(d.dir))),
    borrarMovDeuda: d => mutar(s => E.borrarMovDeuda(s, d.deuda, d.id), 'Movimiento borrado.'),
    ponerMonto: d => {
      const deuda = App.s.deudas.find(x => x.id === d.deuda), m = deuda.movs.find(x => x.id === d.id);
      abrirHoja(m.nota || 'Poner monto', `<form data-form="ponerMonto" data-deuda="${d.deuda}" data-id="${d.id}">${campo('pm-monto', `¿Cuánto le debés a ${deuda.nombre} por esto?`, '', { modo: 'decimal' })}<button class="btn prim lleno">Guardar</button></form>`);
    },
    nuevaDeuda: () => abrirHoja('Nueva deuda', `<form data-form="nuevaDeuda">
      ${campo('nd-nombre', '¿A quién?', '')}
      ${campo('nd-monto', '¿Cuánto?', '', { modo: 'decimal', ayuda: 'Dejalo vacío si todavía no lo sabés.' })}
      <div class="campo"><span class="et-campo">Moneda</span>${chips('nd-moneda', [['ARS', 'Pesos'], ['USD', 'Dólares']], 'ARS')}</div>
      ${campo('nd-nota', '¿Por qué?', '')}
      <button class="btn prim lleno">Agregar</button></form>`),
    /* Cobros */
    cobro: d => hojaCobro(d.id),
    cobre: () => { App.rep.real = true; App.rep.origen = 'trabajo'; ir('repartir'); },
    sumarCobro: () => abrirHoja('Sumar a lo que te deben', `<form data-form="sumarCobro">
      ${campo('sc-concepto', '¿Qué es?', '', { ph: 'Aguinaldo, bono…' })}
      ${campo('sc-monto', '¿Cuánto?', '', { modo: 'decimal' })}
      ${campo('sc-vence', 'Vence', hoy(), { tipo: 'date' })}
      <div class="campo"><span class="et-campo">¿Te lo confirmaron?</span>${chips('sc-estado', [['estimado', 'Es mi cálculo'], ['confirmado', 'Me lo confirmaron']], 'confirmado')}</div>
      <button class="btn prim lleno">Sumar</button></form>`),
    sumarSueldo: () => hojaSumarMes('sueldo'),
    sumarComision: () => hojaSumarMes('comision'),
    usarCalculo: () => { const c = actualizarCalculo(); if (c) { $('cb-monto').value = Math.round(c.ars); } },
    borrarCobro: d => mutar(s => E.borrarCobro(s, d.id), 'Cobro borrado.'),
    borrarEntrada: d => { cerrarHoja(); mutar(s => E.borrarCobro(s, d.id), 'Entrada borrada.'); },
    borrarCobroItem: d => { cerrarHoja(); mutar(s => { s.cobros.items = s.cobros.items.filter(i => i.id !== d.id); }, 'Borrado.'); },
    /* ¿Lo compro? */
    planCuotas: d => {
      const n = Number(d.n);
      App.plan.cuotas = n;
      App.plan.valor = '';
      App.plan.deTexto = false;
      App.compro = E.cambiarCuotasEnTexto(App.compro, n);
      if (App.comproHecho) App.comproSalto = true;
      render();
    },
    planInteres: d => {
      App.plan.interes = d.v;
      App.plan.deTexto = false;
      App.compro = E.cambiarCuotasEnTexto(App.compro, App.plan.cuotas);
      if (App.comproHecho) App.comproSalto = true;
      render();
      if (d.v === 'con') { const i = $('compro-cuota'); if (i) i.focus(); }
    },
    esperar: () => {
      const { p, plan } = planDeCompro();
      if (plan.falta) return;
      mutar(s => E.agregarEspera(s, { nombre: p.nombre || 'Compra', monto: plan.total, precio: plan.precio, cuotas: plan.n, interes: plan.interes, valorCuota: plan.interes === 'con' ? plan.cuota : null }, hoy()), 'Queda en espera 48 horas.');
    },
    aprenderCompro: d => {
      const { p } = planDeCompro();
      if (!p.nombre) return;
      mutar(s => { E.aprender(s, p.nombre, d.clase); E.tocar(s); }, `Listo: ${p.nombre} es ${CLASES[d.clase].t.toLowerCase()}. Me lo acuerdo.`, { deshacer: false });
    },
    comproCargar: () => {
      const { p, plan } = planDeCompro();
      if (plan.falta) return;
      App.texto = `${(p.nombre || 'compra').toLowerCase()} ${Math.round(plan.total)}${plan.n > 1 ? ` ${plan.n}c` : ''}${p.medio ? ' ' + E.nombreMedio(App.s, p.medio).toLowerCase() : ''} `;
      ir('cargar');
    },
    esperaVer: d => {
      const x = App.s.espera.find(i => i.id === d.id);
      if (!x) return;
      App.compro = `${x.nombre}${x.precio != null ? ` ${x.precio}` : (x.valorCuota ? '' : ` ${x.monto}`)}`;
      App.plan = { ...PLAN_VACIO(), cuotas: x.cuotas || 1, interes: x.interes || 'sin', valor: x.valorCuota ? String(x.valorCuota) : '' };
      App.comproHecho = true;
      App.comproSalto = true;
      render(); window.scrollTo(0, 0);
    },
    esperaQuitar: d => mutar(s => E.quitarEspera(s, d.id), 'Bien. Plata que no se fue.'),
    /* Repartir */
    repOrigen: d => { App.rep.origen = d.v; render(); },
    repModo: d => { App.rep.modo = d.v; render(); },
    confirmarEntrada: () => {
      const r = App.rep, monto = E.parsearMonto(r.monto), fecha = r.fecha || hoy();
      if (!monto) return;
      if (!r.origen) { toast('Elegí de dónde vino la plata.'); window.scrollTo(0, 0); return; }
      mutar(s => {
        const plan = E.repartir(s, monto, fecha, { modoDeudas: r.modo });
        E.registrarEntrada(s, { monto, fecha, origen: r.origen, nota: r.nota || '' });
        E.guardarPlan(s, plan);
      }, `Entraron ${f(monto)}. Quedó el plan en Hoy.`);
      App.rep.monto = ''; App.rep.fecha = null; App.rep.nota = ''; App.rep.origen = null;
      ir('hoy');
    },
    planPagar: d => {
      const l = App.s.plan.lineas.find(x => x.id === d.id);
      if (!l) return;
      if (l.grupo === 'tarjetas') hojaPagar(l.ref.cardId, l.ref.ym, l.id, l.asigna);
      else if (l.grupo === 'deudas') hojaPagarDeuda(l.ref.deudaId, l.id, l.usd != null ? l.usd : l.asigna);
      else if (l.grupo === 'ahorro') mutar(s => E.moverAAhorro(s, l.asigna, hoy(), l.id), 'Separado para ahorro.');
    },
    planCerrar: () => mutar(s => { s.plan = null; }, 'Plan cerrado.'),
    nuevoFijo: () => abrirHoja('Nuevo mensual', `<form data-form="nuevoFijo">
      ${campo('nf-nombre', '¿Qué es?', '')}
      ${campo('nf-monto', '¿Cuánto por mes?', '', { modo: 'decimal', ayuda: 'Dejalo vacío si no lo sabés.' })}
      <div class="campo"><label for="nf-medio">¿Cómo se paga?</label><select id="nf-medio" name="nf-medio">${OPCIONES_MEDIO(App.s).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></div>
      <button class="btn prim lleno">Agregar</button></form>`)
  };

  /* ---------- Formularios ---------- */
  const F = {
    tarjeta: (form, val) => {
      const id = form.dataset.id, nombre = val('t-nombre').trim();
      if (!nombre) { toast('Poné un nombre.'); return; }
      const textoReal = id ? val('t-real').trim() : '';
      const real = textoReal ? E.parsearMonto(textoReal) : null;
      if (textoReal && real == null) { toast('Revisá el monto.'); return; }
      cerrarHoja();
      mutar(s => {
        if (id) {
          E.renombrarTarjeta(s, id, nombre);
          E.fijarResumenReal(s, id, E.proximoDeTarjeta(s, id, hoy()).ym, real);
        } else E.agregarTarjeta(s, nombre);
      }, id ? 'Tarjeta actualizada.' : 'Tarjeta agregada.');
    },
    empezar: (form, val) => {
      const plata = E.parsearMonto(val('em-plata'));
      if (plata == null) { toast('Poné cuánta plata tenés. Puede ser 0.'); return; }
      App.s = E.estadoVacio(hoy());
      if (plata > 0) E.ajustarCaja(App.s, plata, hoy());
      E.tocar(App.s);
      App.fase = 'app';
      guardar();
      render();
    },
    acceso: async (form, val) => {
      const mail = val('ac-mail').trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) { toast('Revisá el mail.'); return; }
      try { await window.Nube.agregarAcceso(mail); toast('Autorizado.'); cargarAcceso(); }
      catch (e) { toast('No se pudo autorizar. Revisá tu conexión.'); }
    },
    ajustesBasico: (form, val) => {
      const caja = E.parsearMonto(val('a-caja'));
      if (caja == null) { toast('Revisá el monto.'); return; }
      cerrarHoja();
      mutar(s => E.ajustarCaja(s, caja, hoy()), 'Guardado.');
    },
    cobre: (form, val) => {
      const monto = E.parsearMonto(val('co-monto'));
      if (!monto) { toast('Poné cuánto cobraste.'); return; }
      const datos = { monto, fecha: val('co-fecha') || hoy(), origen: 'otra', nota: val('co-nota').trim() || 'Cobro' };
      mutar(s => E.registrarEntrada(s, datos), `Cobraste ${f(monto)}.`);
    },
    cargar: () => {
      const s = App.s, p = parsear(App.texto);
      if (B()) {
        if (!p.nombre || !p.monto) { const i = $('cargar-texto'); if (i) i.focus(); toast(`Falta ${!p.monto ? 'el monto' : 'qué compraste'}.`); return; }
        if (p.ambiguo) { toast('Aclará qué tarjeta fue.'); return; }
        const medio = p.medio || 'efectivo', cuotas = E.esTarjeta(s, medio) ? p.cuotas : 1;
        if (p.cuotas > 1 && cuotas === 1) { toast('Las cuotas van con tarjeta. Elegí cuál.'); return; }
        const a = E.clasificar(s, { nombre: p.nombre, monto: p.monto, cuotas }, hoy(), { hora: horaAhora() });
        const n = p.nombre, m = p.monto;
        App.texto = '';
        mutar(st => E.agregarCompra(st, { nombre: n, monto: m, cuotas, medio, fecha: hoy(), clase: a.clase, motivo: a.motivo, fuente: a.fuente }), `${n}: ${f(m)} guardado.`);
        cerrarTeclado();
        return;
      }
      if (!p.ok) { const i = $('cargar-texto'); if (i) i.focus(); toast(p.error || `Falta ${p.faltan.join(', ')}.`); return; }
      const a = E.clasificar(s, { nombre: p.nombre, monto: p.monto, cuotas: p.cuotas }, hoy(), { hora: horaAhora() });
      const nombre = p.nombre, monto = p.monto;
      App.texto = '';
      mutar(st => E.agregarCompra(st, { nombre, monto, cuotas: p.cuotas, medio: p.medio, fecha: hoy(), clase: a.clase, motivo: a.motivo, fuente: a.fuente }), `${nombre}: ${f(monto)} guardado.`);
      cerrarTeclado();
    },
    editarCompra: (form, val) => {
      const id = form.dataset.id, c = App.s.compras.find(x => x.id === id);
      const monto = E.parsearMonto(val('c-monto')), cuotas = Math.max(1, Number(val('c-cuotas')) || 1), medio = val('c-medio');
      if (!monto) { toast('Revisá el monto.'); return; }
      if (cuotas > 1 && !E.esTarjeta(App.s, medio)) { toast('Las cuotas solo van con tarjeta.'); return; }
      const clase = val('c-clase'), nombre = val('c-nombre').trim() || c.nombre;
      const cambio = clase !== c.clase;
      cerrarHoja();
      mutar(s => {
        const cambios = { nombre, monto, cuotas, medio, fecha: val('c-fecha') || c.fecha, clase, categoria: val('c-categoria') || null };
        if (medio !== c.medio || (val('c-fecha') && val('c-fecha') !== c.fecha)) cambios.primerVence = undefined;
        if (B()) {
          const pagadas = Math.max(0, Number(val('c-pagadas')) || 0), tj = E.tarjeta(s, medio);
          cambios.pagadas = pagadas;
          cambios.primerVence = tj && pagadas > 0 ? E.sumarMes(E.primerVencimiento(tj, cambios.fecha), -pagadas) : null;
        }
        if (cambio) { cambios.fuente = 'vos'; cambios.motivo = 'Lo marcaste vos.'; E.aprender(s, nombre, clase); }
        E.editarCompra(s, id, cambios);
      }, 'Compra actualizada.');
    },
    pagar: (form, val) => {
      const d = form.dataset, monto = E.parsearMonto(val('p-monto'));
      if (!monto) { toast('Poné cuánto pagaste.'); return; }
      const datos = { cardId: d.card, ym: d.ym, monto, fecha: val('p-fecha') || hoy(), quien: val('p-quien'), nota: val('p-nota'), lineaPlan: d.linea || null };
      cerrarHoja();
      mutar(s => E.pagarResumen(s, datos), 'Pago guardado.');
      const r = E.resumen(App.s, d.card, d.ym, hoy());
      if (r.restante >= 1) toast(`Pago guardado. Quedan ${f(r.restante)}.`);
    },
    datosResumen: (form, val) => {
      const d = form.dataset, textoReal = val('r-real').trim();
      const real = textoReal ? E.parsearMonto(textoReal) : null;
      if (textoReal && real == null) { toast('Revisá el monto.'); return; }
      const t = E.tarjeta(App.s, d.card), base = E.fechaEn(d.ym, t.vence), vence = val('r-vence');
      cerrarHoja();
      mutar(s => {
        E.fijarResumenReal(s, d.card, d.ym, real);
        E.fijarVencimiento(s, d.card, d.ym, vence && vence !== base ? vence : null);
        E.fijarQuienPaga(s, d.card, d.ym, val('r-quien'));
      }, 'Resumen actualizado.');
    },
    pagarDeuda: (form, val) => {
      const d = form.dataset, monto = E.parsearMonto(val('dp-monto'));
      if (!monto) { toast('Poné cuánto pagaste.'); return; }
      const datos = { id: d.id, monto, moneda: val('dp-moneda'), fecha: val('dp-fecha') || hoy(), nota: val('dp-nota'), lineaPlan: d.linea || null };
      /* Pruebo el pago en una copia para saber si esto cierra la deuda. */
      const deuda = App.s.deudas.find(x => x.id === d.id), prueba = JSON.parse(JSON.stringify(App.s));
      E.pagarDeuda(prueba, datos);
      const cierra = E.saldoDeuda(deuda) >= 1 && E.saldoDeuda(prueba.deudas.find(x => x.id === d.id)) < 1;
      cerrarHoja();
      mutar(s => E.pagarDeuda(s, datos), cierra ? `Cerraste lo de ${deuda.nombre}. Una deuda menos.` : 'Pago guardado.');
      if (cierra) festejar(deuda.nombre);
    },
    sumarDeuda: (form, val) => {
      const monto = E.parsearMonto(val('ds-monto'));
      if (!monto) { toast('Poné cuánto se suma.'); return; }
      const datos = { id: form.dataset.id, monto, fecha: val('ds-fecha') || hoy(), nota: val('ds-nota'), entro: form.elements['ds-entro'].checked };
      cerrarHoja();
      mutar(s => E.sumarDeuda(s, datos), 'Deuda actualizada.');
    },
    ponerMonto: (form, val) => {
      const monto = E.parsearMonto(val('pm-monto'));
      if (!monto) { toast('Poné un monto.'); return; }
      const d = form.dataset;
      cerrarHoja();
      mutar(s => E.ponerMontoMov(s, d.deuda, d.id, monto), 'Monto guardado.');
    },
    nuevaDeuda: (form, val) => {
      const nombre = val('nd-nombre').trim();
      if (!nombre) { toast('Decime a quién le debés.'); return; }
      const texto = val('nd-monto').trim(), monto = texto ? E.parsearMonto(texto) : null;
      cerrarHoja();
      mutar(s => E.nuevaDeuda(s, { nombre, moneda: val('nd-moneda'), monto, fecha: hoy(), nota: val('nd-nota') }), 'Deuda agregada.');
    },
    cobro: (form, val) => {
      const id = form.dataset.id, texto = val('cb-monto').trim(), monto = texto ? E.parsearMonto(texto) : null;
      if (texto && monto == null) { toast('Revisá el monto.'); return; }
      const ventasTxt = form.elements['cb-ventas'] ? val('cb-ventas').trim() : null;
      const ventas = ventasTxt ? E.parsearMonto(ventasTxt) : undefined;
      const estado = monto == null ? 'sinmonto' : val('cb-estado'), vence = val('cb-vence');
      cerrarHoja();
      mutar(s => {
        E.ajustarCobro(s, id, { monto, estado, ventasUSD: ventas, motivo: val('cb-motivo'), fecha: hoy() });
        const it = s.cobros.items.find(x => x.id === id);
        if (it && vence) it.vence = vence;
      }, 'Actualizado.');
    },
    sumarMes: (form, val) => {
      const concepto = val('sm-concepto').trim(), monto = E.parsearMonto(val('cb-monto'));
      if (!concepto || !monto) { toast('Completá el mes y el monto.'); return; }
      const d = form.dataset, ventasTxt = form.elements['cb-ventas'] ? val('cb-ventas').trim() : '';
      const datos = { concepto, monto, tipo: d.tipo, periodo: d.periodo, vence: val('sm-vence') || hoy(), estado: val('sm-estado'), ventasUSD: ventasTxt ? E.parsearMonto(ventasTxt) : null };
      cerrarHoja();
      mutar(s => E.sumarCobro(s, datos), `Sumé ${f(monto)} a lo que te deben.`);
    },
    sumarCobro: (form, val) => {
      const concepto = val('sc-concepto').trim(), monto = E.parsearMonto(val('sc-monto'));
      if (!concepto || !monto) { toast('Completá qué es y cuánto.'); return; }
      cerrarHoja();
      mutar(s => E.sumarCobro(s, { concepto, monto, vence: val('sc-vence') || hoy(), estado: val('sc-estado') }), 'Sumado a lo que te deben.');
    },
    compro: () => { App.comproHecho = true; App.comproSalto = true; render(); const el = document.querySelector('.veredicto'); if (el) el.scrollIntoView({ block: 'nearest' }); },
    pegarDatos: (form, val) => {
      const c = codigoDe(val('pd-codigo'));
      if (!c) { toast('No encuentro el código en lo que pegaste.'); return; }
      cerrarHoja();
      setTimeout(() => revisarDatosLink(c), 300);
    },
    ajustes: (form, val) => {
      const s0 = App.s, caja = E.parsearMonto(val('a-caja')), topeTxt = val('a-tope').trim(), tope = topeTxt ? E.parsearMonto(topeTxt) : null, tc = E.parsearMonto(val('a-tc'));
      if (caja == null || (topeTxt && !tope) || !tc) { toast('Revisá tu plata, el tope y el dólar de comisiones.'); return; }
      const blueTxt = val('a-blue').trim();
      const blue = blueTxt ? E.parsearMonto(blueTxt) : null;
      if (blueTxt && !blue) { toast('Revisá el dólar blue.'); return; }
      const valores = {
        tarjetas: s0.tarjetas.map(t => ({ id: t.id, cierre: Number(val(`a-cierre-${t.id}`)), vence: Number(val(`a-vence-${t.id}`)) })),
        fijos: (s0.fijos || []).map(x => ({ id: x.id, texto: val(`a-fijo-${x.id}`).trim(), activo: form.elements[`a-activo-${x.id}`].checked }))
      };
      cerrarHoja();
      mutar(s => {
        E.ajustarCaja(s, caja, hoy());
        s.config.tope = tope || null;
        if (tc !== s.config.tc) { s.config.tc = tc; s.config.tcFecha = hoy(); }
        s.config.tcManual = blue;
        s.config.ingresoManual = null;
        s.config.sueldo = null;
        for (const v of valores.tarjetas) {
          const t = E.tarjeta(s, v.id);
          if (v.cierre >= 1 && v.cierre <= 31 && v.cierre !== t.cierre) { t.cierre = v.cierre; t.cierreEstimado = false; }
          if (v.vence >= 1 && v.vence <= 31 && v.vence !== t.vence) { t.vence = v.vence; delete t.venceHasta; }
        }
        for (const v of valores.fijos) {
          const x = s.fijos.find(y => y.id === v.id);
          x.monto = v.texto ? E.parsearMonto(v.texto) : null;
          x.activo = v.activo;
          x.confirmar = false;
        }
      }, 'Ajustes guardados.');
    },
    nuevoFijo: (form, val) => {
      const nombre = val('nf-nombre').trim();
      if (!nombre) { toast('Decime qué gasto es.'); return; }
      const t = val('nf-monto').trim(), monto = t ? E.parsearMonto(t) : null, medio = val('nf-medio');
      cerrarHoja();
      mutar(s => { s.fijos.push({ id: E.uid(), nombre, monto, medio, desde: E.ymDe(hoy()), activo: true }); }, 'Mensual agregado.');
    }
  };

  /* ---------- Eventos ---------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled) return;
    e.preventDefault();
    const fn = A[b.dataset.a];
    if (fn) fn(b.dataset, b, e);
  });
  document.addEventListener('submit', e => {
    const form = e.target.closest('form[data-form]');
    if (!form) return;
    e.preventDefault();
    const val = n => { const el = form.elements[n]; return el ? el.value : ''; };
    const fn = F[form.dataset.form];
    if (fn) fn(form, val);
  });
  document.addEventListener('input', e => {
    const id = e.target.id;
    if (id === 'cargar-texto') {
      App.texto = e.target.value;
      $('cargar-vista').innerHTML = previewCarga();
      const p = parsear(App.texto);
      const elegido = B() ? (p.medio || 'efectivo') : p.medio;
      document.querySelectorAll('[data-a="poneMedio"]').forEach(c => c.classList.toggle('on', c.dataset.id === elegido));
    } else if (id === 'compro-texto') {
      App.compro = e.target.value; App.comproHecho = false;
      /* Lo que escribís mueve las pills: "zelda 164000 3c" deja marcadas las 3 cuotas. */
      const p = parsear(App.compro);
      if (p.cuotasDichas) {
        App.plan.cuotas = p.cuotas;
        App.plan.deTexto = true;
        if (p.valorCuota) App.plan.valor = String(p.valorCuota);
      } else if (App.plan.deTexto) App.plan = PLAN_VACIO();
      if (p.interes) App.plan.interes = p.interes;
      $('compro-plan').innerHTML = selectorPlan();
    } else if (id === 'compro-cuota') {
      App.plan.valor = e.target.value; App.comproHecho = false;
    } else if (id === 'rep-monto') {
      App.rep.monto = e.target.value; $('rep-plan').innerHTML = planRepartir();
    } else if (id === 'rep-fecha') {
      App.rep.fecha = e.target.value || null; $('rep-plan').innerHTML = planRepartir();
    } else if (id === 'rep-nota') {
      App.rep.nota = e.target.value;
    } else if (id === 'p-monto') {
      actualizarQueda();
    } else if (id === 'cb-ventas') {
      actualizarCalculo();
    }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('hoja').hidden) cerrarHoja(); });
  window.addEventListener('resize', () => { const caja = $('tabs').firstElementChild; if (caja && !$('tabs').hidden) colocarFondo(caja, false); });
  window.addEventListener('hashchange', () => { if (location.hash.startsWith('#datos=')) { const c = codigoDe(location.hash); if (c) revisarDatosLink(c); return; } const t = location.hash.slice(1); if (VISTAS[t] && t !== App.tab) ir(t); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !App.s || !$('hoja').hidden) return;
    const activo = document.activeElement;
    if (!activo || !/INPUT|TEXTAREA|SELECT/.test(activo.tagName)) render();
  });

  /* ---------- Arranque ---------- */
  const firmaCompras = l => JSON.stringify(l.map(c => [c.id, c.monto, c.clase, c.fecha, c.cuotas, c.medio, c.nombre, c.motivo]).sort());
  const renderSiSePuede = () => {
    const activo = document.activeElement;
    if ($('hoja').hidden && !(activo && /INPUT|TEXTAREA|SELECT/.test(activo.tagName))) render();
  };
  let estadoRemoto, mesesRemotos, comprasEnCache;
  const aplicarRemoto = () => {
    if (estadoRemoto === undefined || mesesRemotos === undefined || window.Nube.haySinGuardar()) return;
    if (estadoRemoto === null) {
      if (App.s) return;
      App.fase = 'sinDatos';
      render();
      return;
    }
    const compras = [].concat(...Object.values(mesesRemotos));
    if (!App.s || (estadoRemoto.rev || 0) > (App.s.rev || 0)) {
      App.s = validarCopia({ ...JSON.parse(JSON.stringify(estadoRemoto)), compras: JSON.parse(JSON.stringify(compras)) });
      window.Nube.fijarBase(App.s, mesesRemotos);
      App.fase = 'app';
      renderSiSePuede();
    } else if ((estadoRemoto.rev || 0) === (App.s.rev || 0) && firmaCompras(App.s.compras) !== firmaCompras(compras)) {
      App.s.compras = JSON.parse(JSON.stringify(compras));
      delete App.s.__idx;
      window.Nube.fijarBase(App.s, mesesRemotos);
      renderSiSePuede();
    }
  };
  const alUsuario = u => {
    App.usuario = u;
    App.errorLogin = null;
    if (!u) { App.s = null; App.fase = 'login'; render(); return; }
    App.fase = 'cargando'; App.mensajeCarga = null;
    render();
    estadoRemoto = undefined; mesesRemotos = undefined; comprasEnCache = undefined;
    const sinRespuesta = setTimeout(() => { if (App.fase === 'cargando') { App.fase = 'error'; render(); } }, 15000);
    window.Nube.escuchar(u.uid, {
      alEstado: (d, meta) => {
        if (d === null && meta.fromCache) return;
        clearTimeout(sinRespuesta);
        estadoRemoto = d;
        /* Sin internet alcanza con lo guardado en el dispositivo. Si después llega algo más de la nube, se actualiza. */
        if (d && mesesRemotos === undefined) mesesRemotos = comprasEnCache || {};
        aplicarRemoto();
      },
      alCompras: (m, meta) => {
        if (!Object.keys(m).length && meta.fromCache && !estadoRemoto) { comprasEnCache = m; return; }
        mesesRemotos = m;
        aplicarRemoto();
      },
      alError: e => {
        clearTimeout(sinRespuesta);
        App.s = null;
        App.fase = e && e.code === 'permission-denied' ? 'sinAcceso' : 'error';
        render();
      }
    });
  };

  /* Al pasar de celu a compu (o al agrandar la ventana) la pill vuelve a su lugar. */
  window.addEventListener('resize', () => { const caja = $('tabs').firstElementChild; if (caja) colocarFondo(caja, false); });

  /* ---------- Datos que te paso por link privado ----------
     Van después del # del link: no viajan a ningún servidor ni quedan en el código. Se aplican solo si los confirmás. */
  const OPS_DATOS = ['cobros', 'comision', 'config', 'resumenPagado', 'tarjeta', 'compras', 'quitarCompra', 'comisionEstimada', 'fijo', 'correrCuotas', 'moverResumen'];
  const buscarFijo = (s, buscar) => (s.fijos || []).find(x => E.normalizar(x.nombre).includes(E.normalizar(buscar)));
  const tarjetaPorClave = (s, clave) => s.tarjetas.find(t => t.id === clave) || s.tarjetas.find(t => {
    const n = E.normalizar(t.nombre);
    return clave === 'mp' ? n.includes('mercado pago') : n.split(/\s+/).includes(clave);
  });
  /* Acepta el link entero o solo el código. "z" adelante = comprimido. */
  /* Saca espacios y saltos de línea que se cuelan al copiar. */
  const codigoDe = texto => { const m = String(texto || '').replace(/\s+/g, '').match(/(?:#datos=)?(z?[A-Za-z0-9_-]{20,})$/); return m ? m[1] : null; };
  const leerCodigo = async codigo => {
    try {
      const comprimido = codigo[0] === 'z', b = (comprimido ? codigo.slice(1) : codigo).replace(/-/g, '+').replace(/_/g, '/');
      let bytes = Uint8Array.from(atob(b + '==='.slice((b.length + 3) % 4)), ch => ch.charCodeAt(0));
      if (comprimido) bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      const d = JSON.parse(new TextDecoder().decode(bytes));
      if (!d || d.mango !== 'datos' || !Array.isArray(d.ops)) return { error: 'roto' };
      if (!d.ops.every(o => OPS_DATOS.includes(o.op))) return { error: 'vieja' };
      return d;
    } catch (e) { return { error: typeof DecompressionStream === 'undefined' ? 'navegador' : 'roto' }; }
  };
  /* El link se lee apenas abre la página y se guarda hasta que entres a tu cuenta. */
  const codigoInicial = location.hash.startsWith('#datos=') ? codigoDe(location.hash) : null;
  if (codigoInicial) { try { sessionStorage.setItem('mango-datos', codigoInicial); } catch (e) { /* sin almacenamiento */ } }
  const num = x => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  const fechaOk = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
  function resumenDatos(d) {
    const lineas = [];
    for (const o of d.ops) {
      if (o.op === 'cobros') {
        const total = o.items.reduce((t, i) => t + (num(i.monto) || 0), 0), pagado = o.pagos.reduce((t, p) => t + (num(p.monto) || 0), 0);
        const sinMonto = o.items.filter(i => i.monto == null).map(i => i.concepto);
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">Lo que te deben del trabajo</span><span class="chico">Reemplaza lo que tenías: ${o.items.length} conceptos por ${f(total)}${sinMonto.length ? ` (más ${esc(sinMonto.join(', '))}, sin monto)` : ''}, menos ${o.pagos.length} pagos por ${f(pagado)}. No toca tu plata.</span></span><span class="der"><span class="num v-bien">${f(total - pagado)}</span></span></div>`);
        lineas.push(...o.items.map(i => `<div class="fila"><span class="izq"><span class="chico">${esc(i.concepto)} · vence ${E.fechaCorta(i.vence)}</span></span><span class="der"><span class="chico num">${i.monto == null ? 'sin monto' : f(i.monto)}</span></span></div>`));
        lineas.push(`<div class="fila"><span class="izq"><span class="chico">Pagos: ${o.pagos.map(p => `${E.fechaCorta(p.fecha)} ${fc(p.monto)}`).join(' · ')}</span></span></div>`);
      } else if (o.op === 'comision') {
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">Tus niveles de comisión</span><span class="chico">${o.niveles.map(n => `${esc(n.nombre || '')} desde USD ${n.desde.toLocaleString('es-AR')}: ${Math.round(n.pct * 1000) / 10}% ${n.modo === 'diferencia' ? 'sobre la diferencia' : 'sobre el total'}`).join(' · ')}</span></span></div>`);
      } else if (o.op === 'resumenPagado') {
        const t = tarjetaPorClave(App.s, o.tarjeta);
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">${t ? punto(t.id) + esc(t.nombre) : esc(o.tarjeta)}: resumen de ${E.mesNombre(o.ym)} pagado</span><span class="chico">Queda pagado completo el ${E.fechaCorta(o.fecha)}. No toca tu plata.${o.nota ? ' ' + esc(o.nota) : ''}</span></span><span class="der"><span class="num">${f(o.total)}</span></span></div>`);
      } else if (o.op === 'tarjeta') {
        const t = tarjetaPorClave(App.s, o.tarjeta);
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">${t ? esc(t.nombre) : esc(o.tarjeta)}: fechas</span><span class="chico">Cierra el ${o.cierre} y vence el ${o.vence}${o.nota ? `. ${esc(o.nota)}` : ''}.</span></span></div>`);
      } else if (o.op === 'compras') {
        const t = tarjetaPorClave(App.s, o.tarjeta), suma = o.items.reduce((u, it) => u + it[2], 0);
        const ya = t ? o.items.filter(it => yaTieneCompra(App.s, t.id, it)).length : 0;
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">${t ? punto(t.id) + esc(t.nombre) : esc(o.tarjeta)}: ${o.items.length} compras</span><span class="chico">${esc(o.items.map(it => it[1]).filter((n, i, a) => a.indexOf(n) === i).join(', '))}${ya ? `. ${ya} ya las tenías: no se repiten` : ''}.</span></span><span class="der"><span class="num">${f(suma)}</span></span></div>`);
      } else if (o.op === 'quitarCompra') {
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">Saco: ${esc(o.nombre || 'compra')} del ${E.fechaCorta(o.fecha)}</span><span class="chico">${esc(o.motivo || '')}</span></span><span class="der"><span class="num">${f(o.monto)}</span></span></div>`);
      } else if (o.op === 'correrCuotas') {
        const t = tarjetaPorClave(App.s, o.tarjeta), cs = t ? App.s.compras.filter(c => c.medio === t.id && c.cuotas > 1 && o.nombres.some(n => E.normalizar(c.nombre).includes(E.normalizar(n)))) : [];
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">${t ? punto(t.id) + esc(t.nombre) : esc(o.tarjeta)}: corro ${o.meses} ${o.meses === 1 ? 'mes' : 'meses'} las cuotas de ${esc(cs.map(c => c.nombre).join(', ') || 'nada (no las encuentro)')}</span><span class="chico">${esc(o.nota || '')}</span></span></div>`);
      } else if (o.op === 'moverResumen') {
        const t = tarjetaPorClave(App.s, o.tarjeta);
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">${t ? punto(t.id) + esc(t.nombre) : esc(o.tarjeta)}: el pago de tu papá va al resumen que venció el ${E.fechaCorta(E.fechaEn(o.a, t ? t.vence : 17))}</span><span class="chico">${esc(o.nota || '')}</span></span></div>`);
      } else if (o.op === 'fijo') {
        const x = buscarFijo(App.s, o.buscar);
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">${x ? esc(x.nombre) : `No encuentro "${esc(o.buscar)}" en tus mensuales`}</span><span class="chico">${x ? `Pasa de ${esc(E.nombreMedio(App.s, x.medio))} a ${esc(E.nombreMedio(App.s, o.medio))}: ya no suma a la tarjeta${o.nota ? '. ' + esc(o.nota) : ''}.` : 'No cambia nada.'}</span></span>${x && x.monto != null ? `<span class="der"><span class="num">${f(x.monto)}</span></span>` : ''}</div>`);
      } else if (o.op === 'comisionEstimada') {
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">Comisión de ${E.mesNombre(o.periodo)}, estimada</span><span class="chico">Ventas USD ${o.ventasUSD.toLocaleString('es-AR')}. Se suma el día que se suma el básico, como "estimada". Antes no cuenta.</span></span><span class="der"><span class="num">${f(o.monto)}</span></span></div>`);
      } else if (o.op === 'config') {
        const partes = [];
        if (num(o.tc)) partes.push(`dólar de comisiones ${f(o.tc)}`);
        if (num(o.sueldo)) partes.push(`básico para "Sumar sueldo" ${f(o.sueldo)}`);
        if (num(o.sueldoDia)) partes.push(`el sueldo vence el ${o.sueldoDia}`);
        if (num(o.comisionDia)) partes.push(`la comisión vence el ${o.comisionDia}`);
        if (o.autoSueldo && num(o.sueldo)) partes.push(`desde el ${o.sueldoDia || 10}/${String(o.autoDesde || '').slice(5)}, cada día ${o.sueldoDia || 10} se suma solo el básico del mes anterior (${f(o.sueldo)}) y su comisión sin monto. Antes de ese día no se cuenta`);
        lineas.push(`<div class="fila"><span class="izq"><span class="nom">Ajustes</span><span class="chico">${esc(partes.join(' · '))}</span></span></div>`);
      }
    }
    return lineas.join('');
  }
  const yaTieneCompra = (s, medio, [fecha, , cuota, n = 1]) => s.compras.some(c => c.medio === medio && c.fecha === fecha && Math.abs(c.monto / (c.cuotas || 1) - cuota) < 2 && (c.cuotas || 1) === n);
  function aplicarDatos(s, d) {
    for (const o of d.ops) {
      if (o.op === 'resumenPagado' || o.op === 'tarjeta' || o.op === 'compras') {
        const t = tarjetaPorClave(s, o.tarjeta);
        if (!t) continue;
        if (o.op === 'resumenPagado' && num(o.total) && /^\d{4}-\d{2}$/.test(o.ym)) {
          const key = `${t.id}:${o.ym}`, rec = (s.resumenes[key] = s.resumenes[key] || {});
          rec.real = o.total;
          rec.pagos = (rec.pagos || []).filter(p => !p.importado);
          const ya = rec.pagos.reduce((u, p) => u + p.monto, 0);
          if (o.total - ya >= 1) rec.pagos.push({ id: E.uid(), monto: Math.round((o.total - ya) * 100) / 100, fecha: fechaOk(o.fecha) ? o.fecha : hoy(), quien: 'yo', nota: 'Pagado', importado: true });
        } else if (o.op === 'tarjeta') {
          if (num(o.cierre) >= 1 && o.cierre <= 31) { t.cierre = o.cierre; t.cierreEstimado = false; }
          if (num(o.vence) >= 1 && o.vence <= 31) { t.vence = o.vence; delete t.venceHasta; }
        } else if (o.op === 'compras') {
          for (const it of o.items) {
            const [fecha, nombre, cuota, n = 1, va = 1, categoria = null] = it;
            if (!fechaOk(fecha) || !num(cuota) || yaTieneCompra(s, t.id, it)) continue;
            const monto = Math.round(cuota * n * 100) / 100;
            const a = E.clasificar(s, { nombre, monto, cuotas: n }, fecha);
            const compra = { id: E.uid(), nombre: String(nombre).slice(0, 60), monto, cuotas: n, medio: t.id, fecha, texto: '', clase: a.clase, motivo: a.motivo, fuente: 'resumen', categoria: categoria || null };
            if (n > 1 && /^\d{4}-\d{2}$/.test(o.ym || '')) { compra.primerVence = E.sumarMes(o.ym, -(va - 1)); compra.pagadas = va; }
            s.compras.push(compra);
          }
        }
        continue;
      }
      if (o.op === 'quitarCompra') {
        const t = tarjetaPorClave(s, o.tarjeta), i = t ? s.compras.findIndex(c => c.medio === t.id && c.fecha === o.fecha && Math.abs(c.monto - o.monto) < 2) : -1;
        if (i >= 0) s.compras.splice(i, 1);
        continue;
      }
      if (o.op === 'correrCuotas') {
        const t = tarjetaPorClave(s, o.tarjeta);
        if (!t || !num(o.meses) || !Array.isArray(o.nombres)) continue;
        for (const c of s.compras.filter(c => c.medio === t.id && c.cuotas > 1 && o.nombres.some(n => E.normalizar(c.nombre).includes(E.normalizar(n))))) {
          c.primerVence = E.sumarMes(c.primerVence || E.primerVencimiento(t, c.fecha), o.meses);
        }
        continue;
      }
      if (o.op === 'moverResumen') {
        const t = tarjetaPorClave(s, o.tarjeta), de = t && s.resumenes[`${t.id}:${o.de}`];
        if (!de || !/^\d{4}-\d{2}$/.test(o.a)) continue;
        const k = `${t.id}:${o.a}`, dest = s.resumenes[k] || {};
        s.resumenes[k] = { ...dest, ...de, pagos: [...(dest.pagos || []), ...(de.pagos || [])] };
        if (dest.quien && dest.quien !== 'definir' && !de.quien) s.resumenes[k].quien = dest.quien;
        delete s.resumenes[`${t.id}:${o.de}`];
        continue;
      }
      if (o.op === 'fijo') {
        const x = buscarFijo(s, o.buscar);
        if (x && typeof o.medio === 'string' && (E.esTarjeta(s, o.medio) || E.MEDIOS_SIN_TARJETA[o.medio])) x.medio = o.medio;
        continue;
      }
      if (o.op === 'comisionEstimada') {
        if (!/^\d{4}-\d{2}$/.test(o.periodo) || !num(o.monto)) continue;
        s.config.comisionesEstimadas = { ...(s.config.comisionesEstimadas || {}), [o.periodo]: { monto: o.monto, ventasUSD: num(o.ventasUSD) } };
        const it = s.cobros.items.find(x => x.tipo === 'comision' && x.periodo === o.periodo);
        if (it && it.monto == null) { it.monto = o.monto; it.ventasUSD = num(o.ventasUSD); it.estado = 'estimado'; }
        continue;
      }
      if (o.op === 'cobros') {
        const viejos = new Set((s.cobros.pagos || []).map(p => p.id));
        s.cobros.items = o.items.filter(i => i.concepto && fechaOk(i.vence)).map((i, k) => ({ id: E.uid(), concepto: String(i.concepto).slice(0, 80), tipo: ['sueldo', 'comision', 'otro'].includes(i.tipo) ? i.tipo : 'otro', monto: num(i.monto), vence: i.vence, estado: i.monto == null ? 'sinmonto' : (i.estado === 'estimado' ? 'estimado' : 'confirmado'), periodo: /^\d{4}-\d{2}$/.test(i.periodo || '') ? i.periodo : undefined, orden: k, ajustes: [] }));
        s.cobros.pagos = o.pagos.filter(p => num(p.monto) && fechaOk(p.fecha)).map(p => ({ id: E.uid(), monto: p.monto, fecha: p.fecha, nota: String(p.nota || '').slice(0, 80) }));
        /* Los pagos viejos dejan de existir, pero la plata que ya habían sumado a tu plata queda como estaba. */
        s.caja.movs.forEach(m => { if (viejos.has(m.ref)) m.ref = null; });
      } else if (o.op === 'comision') {
        s.config.comision = { descuento: num(o.descuento) || 0, niveles: o.niveles.filter(n => num(n.desde) != null && num(n.pct) != null).map(n => ({ desde: n.desde, pct: n.pct, modo: n.modo === 'diferencia' ? 'diferencia' : 'total', nombre: String(n.nombre || '').slice(0, 30) })) };
      } else if (o.op === 'config') {
        if (num(o.tc)) { s.config.tc = o.tc; s.config.tcFecha = hoy(); }
        if (num(o.sueldo)) s.config.sueldo = o.sueldo;
        if (num(o.sueldoDia) >= 1 && o.sueldoDia <= 31) s.config.sueldoDia = o.sueldoDia;
        if (num(o.comisionDia) >= 1 && o.comisionDia <= 31) s.config.comisionDia = o.comisionDia;
        if (typeof o.autoSueldo === 'boolean') s.config.autoSueldo = o.autoSueldo;
        if (/^\d{4}-\d{2}$/.test(o.autoDesde || '')) s.config.autoDesde = o.autoDesde;
      }
    }
    E.tocar(s);
  }
  const limpiarHash = () => { try { history.replaceState(null, '', location.pathname + location.search + '#hoy'); } catch (e) { location.hash = 'hoy'; } };
  async function revisarDatosLink(codigo) {
    if (App.fase !== 'app' || !App.s || App.revisandoDatos) return;
    let c = codigo;
    if (!c) { try { c = sessionStorage.getItem('mango-datos'); } catch (e) { c = null; } }
    if (!c) return;
    App.revisandoDatos = true;
    const d = await leerCodigo(c);
    App.revisandoDatos = false;
    try { sessionStorage.removeItem('mango-datos'); } catch (e) { /* nada */ }
    if (!d || d.error) {
      const motivo = !d || d.error === 'roto' ? 'El código llegó cortado o con algo de más. Copialo entero de nuevo.'
        : d.error === 'vieja' ? 'Tu Mango está en una versión vieja y no conoce estos datos. Tocá Actualizar y volvé a pegar el código.'
        : 'Este navegador no puede abrir el código. Probá desde Chrome actualizado.';
      abrirHoja('No pude leer los datos', `<p>${esc(motivo)}</p>${d && d.error === 'vieja' ? '<button class="btn prim lleno" data-a="actualizarApp">Actualizar</button>' : ''}`);
      return;
    }
    App.datosLink = d;
    abrirHoja(d.titulo ? String(d.titulo).slice(0, 60) : 'Datos para cargar', `<div class="lista">${resumenDatos(d)}</div>
      <button class="btn prim lleno" data-a="aplicarDatos">Cargar</button>
      <button class="btn lleno" data-a="descartarDatos">No cargar</button>`, 'Revisalo antes de cargarlo. Se guarda en tu cuenta.');
  }

  const inicial = location.hash.slice(1);
  if (VISTAS[inicial]) App.tab = inicial;
  if (DEMO) {
    App.fase = 'cargando'; App.mensajeCarga = 'Armando la muestra…';
    render();
    const sc = document.createElement('script');
    sc.src = 'demo.js';
    sc.onload = () => {
      App.s = window.mangoDemo(E, hoy());
      App.fase = 'app';
      const tag = document.createElement('div');
      tag.textContent = 'Muestra con datos inventados';
      tag.setAttribute('role', 'note');
      tag.style.cssText = 'position:fixed;bottom:calc(78px + env(safe-area-inset-bottom,0px));left:50%;transform:translateX(-50%);z-index:30;padding:4px 12px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap;background:var(--mango);color:var(--inv);pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.3)';
      document.body.appendChild(tag);
      render();
    };
    sc.onerror = () => { App.fase = 'error'; render(); };
    document.head.appendChild(sc);
  } else if (LOCAL) {
    App.s = leer();
    App.fase = App.s ? 'app' : 'sinDatos';
    render();
  } else {
    App.fase = 'login';
    render();
    window.Nube.iniciar({ alUsuario }).then(() => { App.nubeLista = true; if (App.fase === 'login') render(); }).catch(() => { App.fase = 'error'; render(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') window.Nube.volcarAhora(); });
    window.addEventListener('pagehide', () => window.Nube.volcarAhora());
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && !window.__SIN_SW) navigator.serviceWorker.register('sw.js').catch(() => {});
  window.__alDia = App;
})();
