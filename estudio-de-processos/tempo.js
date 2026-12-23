/* Tempo escrito do jeito que se fala: "12 min", "5 a 15 min, comum 8", "em média 10 min", "média 10 min, varia 3". */
(function () {
  'use strict';
  const NUM = '(\\d+(?:[.,]\\d+)?)', UN = '(segundos?|seg|s|minutos?|min|m|horas?|hs?|dias?|d|semanas?|sem)';
  const vale = (u) => (/^s(eg|$)/.test(u) ? 1 / 60 : /^sem/.test(u) ? 10080 : /^m/.test(u) ? 1 : /^h/.test(u) ? 60 : 1440);
  const n = (s) => Number(s.replace(',', '.'));
  /** "1 h 30 min", "1h30", "90" -> minutos. Sem unidade, usa a reserva. Devolve [minutos, última unidade] ou null. */
  function um(s, reserva = 1) {
    let r = s.trim(), total = 0, u = null, m;
    if ((m = new RegExp(`^${NUM}\\s*h\\s*(\\d{1,2})$`).exec(r))) return [n(m[1]) * 60 + Number(m[2]), 60];
    if (new RegExp(`^${NUM}$`).test(r)) return [n(r) * reserva, null];
    while ((m = new RegExp(`^${NUM}\\s*${UN}(?![a-z])\\s*(?:e\\s+)?`).exec(r))) { u = vale(m[2]); total += n(m[1]) * u; r = r.slice(m[0].length); }
    return u && !r ? [total, u] : null;
  }
  function ler(texto) {
    const t = String(texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').replace(/[.;]\s*$/, '').trim();
    if (!t) return null;
    const us = t.match(new RegExp(`\\d\\s*${UN}(?![a-z])`, 'g')), ultima = us ? vale(/[a-z]+$/.exec(us[us.length - 1])[0]) : 1;
    let m;
    const v = (s) => { const x = um(s, ultima); if (!x) throw new Error(`Não entendi "${s.trim()}". Escreva como "12 min", "1h30" ou "2 dias".`); return x[0]; };
    if ((m = /^(?:em )?media(?: de)? (.+?), ?varia(?: cerca de)? (.+?)(, ?cauda longa)?$/.exec(t))) return { tipo: m[3] ? 'lognormal' : 'normal', media: v(m[1]), desvio: v(m[2]) };
    if ((m = /^(?:em )?media(?: de)? (.+)$/.exec(t))) return checar({ tipo: 'exponencial', media: v(m[1]) });
    if ((m = /^(?:de )?(.+?) (?:a|ate) (.+?)(?:, ?| )(?:o )?(?:mais )?comum(?: e)? (.+)$/.exec(t))) return checar({ tipo: 'triangular', min: v(m[1]), moda: v(m[3]), max: v(m[2]) });
    if ((m = /^(?:de )?(.+?) (?:a|ate) (.+)$/.exec(t))) return checar({ tipo: 'uniforme', min: v(m[1]), max: v(m[2]) });
    return { tipo: 'constante', valor: v(t) };
  }
  function checar(d) {
    if (d.tipo === 'exponencial' && !(d.media > 0)) throw new Error('A média precisa ser maior que zero.');
    if (d.min > d.max) throw new Error('O menor tempo vem primeiro: "5 a 15 min".');
    if (d.tipo === 'triangular' && (d.moda < d.min || d.moda > d.max)) throw new Error('O tempo mais comum precisa ficar entre o menor e o maior.');
    return d;
  }
  const dec = (x) => String(Math.round(x * 100) / 100).replace('.', ',');
  /** Tempo sem perder precisão, para voltar a ser lido. */
  function exato(min) {
    if (!min) return '0 min';
    if (min < 1) return dec(min * 60) + ' s';
    for (const [u, um1, varios] of [[10080, 'semana', 'semanas'], [1440, 'dia', 'dias'], [60, 'h', 'h']]) if (min >= u && Math.abs(min / u - Math.round((min / u) * 2) / 2) < 1e-9) return `${dec(min / u)} ${min === u ? um1 : varios}`;
    if (min >= 60 && Number.isInteger(min) && min < 1440) return `${Math.floor(min / 60)} h ${min % 60} min`;
    return dec(min) + ' min';
  }
  /** "5 a 15 min" quando a unidade é a mesma nos dois lados. */
  const faixa = (a, b) => { const x = exato(a), y = exato(b), m = /^([\d,]+) (.+)$/.exec(x), n = /^([\d,]+) (.+)$/.exec(y); return m && n && m[2].replace(/s$/, '') === n[2].replace(/s$/, '') ? `${m[1]} a ${y}` : `${x} a ${y}`; };
  function escrever(d) {
    if (!d) return '';
    switch (d.tipo) {
      case 'constante': return exato(d.valor);
      case 'uniforme': return faixa(d.min, d.max);
      case 'triangular': return `${faixa(d.min, d.max)}, comum ${exato(d.moda)}`;
      case 'exponencial': return `em média ${exato(d.media)}`;
      case 'normal': return `média ${exato(d.media)}, varia ${exato(d.desvio)}`;
      case 'lognormal': return `média ${exato(d.media)}, varia ${exato(d.desvio)}, cauda longa`;
      case 'amostra': return `${d.valores.length} ${d.valores.length === 1 ? 'medição' : 'medições'}, média de ${curto(d.valores.reduce((a, b) => a + b, 0) / d.valores.length)}`;
    }
    return '';
  }
  /** Tempo arredondado, para mostrar resultado. */
  function curto(min) {
    if (!Number.isFinite(min)) return 'sem dado';
    const s = min < 0 ? '-' : '';
    let m = Math.abs(min);
    if (m < 0.05) return '0 min';
    if (m < 1) return s + Math.round(m * 60) + ' s';
    if (m < 10) return s + dec(Math.round(m * 10) / 10) + ' min';
    m = Math.round(m);
    if (m < 60) return s + m + ' min';
    if (m < 1440) return s + Math.floor(m / 60) + ' h' + (m % 60 ? ` ${m % 60} min` : '');
    const h = Math.round(m / 60), d = Math.floor(h / 24);
    return `${s}${d} ${d === 1 ? 'dia' : 'dias'}` + (h % 24 ? ` ${h % 24} h` : '');
  }
  const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
  const hora = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  /** "08:00-12:00, 13:00-18:00" -> faixas do dia, em minutos da semana. */
  function lerDia(texto, dia) {
    const t = String(texto).trim().toLowerCase();
    if (!t || t === 'fechado' || t === '-') return [];
    const fx = t.split(/[,;]| e /).map((p) => {
      const m = /^\s*(\d{1,2})(?:[:h](\d{2})?)?\s*(?:-|a|até|às|as)\s*(\d{1,2})(?:[:h](\d{2})?)?\s*$/.exec(p);
      if (!m) throw new Error(`${DIAS[dia]}: escreva como "08:00-12:00, 13:00-18:00" ou deixe vazio se fecha.`);
      const a = Number(m[1]) * 60 + Number(m[2] || 0), b = Number(m[3]) * 60 + Number(m[4] || 0);
      if (a > b && b >= 0 && a < 1440 && Number(m[2] || 0) < 60 && Number(m[4] || 0) < 60) throw new Error(`${DIAS[dia]}: turno que passa da meia-noite entra em dois dias. Escreva "${hora(a)}-24:00" aqui e "00:00-${hora(b)}" no dia seguinte.`);
      if (a >= b || b > 1440 || Number(m[2] || 0) > 59 || Number(m[4] || 0) > 59) throw new Error(`${DIAS[dia]}: a hora de início precisa vir antes da hora de fim.`);
      return [dia * 1440 + a, dia * 1440 + b];
    }).sort((x, y) => x[0] - y[0]);
    if (fx.some((f, i) => i && f[0] < fx[i - 1][1])) throw new Error(`${DIAS[dia]}: os horários se cruzam.`);
    return fx;
  }
  const escreverDia = (faixas, dia) => faixas.filter(([a]) => Math.floor(a / 1440) === dia).map(([a, b]) => `${hora(a - dia * 1440)}-${hora(b - dia * 1440)}`).join(', ');
  const Tempo = { ler, escrever, curto, exato, lerDia, escreverDia, DIAS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Tempo;
  else globalThis.Tempo = Tempo;
})();
