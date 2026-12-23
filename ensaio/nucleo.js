/* Regras do Ensaio, sem tela: tons, tempo, trechos guardados, cópia, WAV e a música de exemplo. */
(function (raiz) {
  'use strict';
  const MINIMO = 0.3; // menor trecho, em segundos
  const MAX_MUSICAS = 300, MAX_TRECHOS = 60;
  const SUST = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FALA = ['Dó', 'Dó sustenido', 'Ré', 'Ré sustenido', 'Mi', 'Fá', 'Fá sustenido', 'Sol', 'Sol sustenido', 'Lá', 'Lá sustenido', 'Si'];
  // Como a cifra costuma ser escrita em cada tom.
  const MAIOR = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MENOR = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
  const TONS = [...MAIOR, ...MENOR];
  const NOTAS = { C: 'Dó', D: 'Ré', E: 'Mi', F: 'Fá', G: 'Sol', A: 'Lá', B: 'Si' };
  /** "Bb" é si bemol, não lá sustenido: o nome segue a cifra. */
  const nomeFalado = (tom) => NOTAS[tom[0]] + (tom.includes('#') ? ' sustenido' : tom[1] === 'b' ? ' bemol' : '') + (tom.endsWith('m') ? ' menor' : '');
  const prende = (v, a, b) => Math.min(b, Math.max(a, v));
  const mil = (v) => Math.round(v * 1000) / 1000;

  function transpor(tom, semitons) {
    const i = TONS.indexOf(tom);
    if (i < 0) return '';
    const base = i % 12, lista = i < 12 ? MAIOR : MENOR;
    return lista[(((base + semitons) % 12) + 12) % 12];
  }
  /** Nota de 0 (dó) a 11, na oitava dada, com o lá 4 em `la` hertz. */
  const frequencia = (nota, oitava, la = 440) => la * Math.pow(2, (nota - 9 + (oitava - 4) * 12) / 12);
  const comSinal = (n) => (n > 0 ? '+' + n : n < 0 ? '-' + -n : '0');

  /** 65.34 vira "1:05,3" */
  function tempo(s, casas = 1) {
    const e = Math.pow(10, casas), t = Math.floor(Math.max(0, s) * e + 1e-6), m = Math.floor(t / (60 * e)), r = t - m * 60 * e;
    const seg = String(Math.floor(r / e)).padStart(2, '0');
    return casas ? `${m}:${seg},${String(r % e).padStart(casas, '0')}` : `${m}:${seg}`;
  }
  /** Deixa A antes de B, dentro da música e com o tamanho mínimo. `fixo` diz qual ponta não pode andar. */
  function ajustar(a, b, dur, fixo = 'a') {
    if (dur <= MINIMO) return { a: 0, b: mil(dur) };
    a = prende(a, 0, dur); b = prende(b, 0, dur);
    if (a > b) [a, b] = [b, a];
    if (b - a < MINIMO) {
      if (fixo === 'a') { b = a + MINIMO; if (b > dur) { b = dur; a = dur - MINIMO; } } else { a = b - MINIMO; if (a < 0) { a = 0; b = MINIMO; } }
    }
    return { a: mil(a), b: Math.min(mil(b), dur) };
  }
  /** Batidas por minuto a partir dos instantes dos toques, em ms. Precisa de 4 toques. */
  function bpmDosToques(ts) {
    const u = ts.slice(-9);
    if (u.length < 4) return null;
    const d = u.slice(1).map((t, i) => t - u[i]).sort((x, y) => x - y), meio = d[d.length >> 1];
    const bons = d.filter((x) => Math.abs(x - meio) < meio * 0.3), bpm = 60000 / (bons.reduce((s, x) => s + x, 0) / bons.length);
    return bpm >= 30 && bpm <= 260 ? Math.round(bpm) : null;
  }

  // ---- som ----
  /** Float para 16 bits. Se passar do máximo, abaixa tudo por igual e guarda o ganho. Dois lados iguais viram um só. */
  function converter(canais) {
    let max = 0, dif = 0, soma = 0;
    const [E, D] = canais, n = E.length;
    for (const c of canais.slice(0, 2)) for (let i = 0; i < n; i++) { const x = Math.abs(c[i]); if (x > max) max = x; }
    if (D) for (let i = 0; i < n; i++) { const x = E[i] - D[i]; dif += x * x; soma += E[i] * E[i] + D[i] * D[i]; }
    const duplo = !!D && dif > soma * 1e-5, ganho = max > 1 ? max : 1, k = 32767 / ganho;
    const passar = (c) => { const s = new Int16Array(n); for (let i = 0; i < n; i++) s[i] = Math.round(c[i] * k); return s; };
    return { canais: duplo ? [passar(E), passar(D)] : [passar(E)], ganho, mudo: max < 1e-5 };
  }
  const BLOCO = 256;
  /** Menor e maior valor de cada bloco de 256 amostras: é o que o desenho da onda usa. */
  function resumir(canais) {
    const n = Math.ceil(canais[0].length / BLOCO), r = new Int8Array(n * 2);
    for (let b = 0; b < n; b++) {
      let lo = 32767, hi = -32768;
      for (const c of canais) for (let i = b * BLOCO, f = Math.min(c.length, i + BLOCO); i < f; i++) { const x = c[i]; if (x < lo) lo = x; if (x > hi) hi = x; }
      r[b * 2] = lo >> 8; r[b * 2 + 1] = Math.ceil(hi / 258);
    }
    return r;
  }
  /** Altura da onda (0 a 1) em cada coluna entre as amostras `de` e `ate`. */
  function colunas(resumo, de, ate, n) {
    const s = new Float32Array(n), passo = (ate - de) / n / BLOCO, ini = de / BLOCO, max = resumo.length / 2;
    for (let i = 0; i < n; i++) {
      const x = Math.floor(ini + i * passo), y = Math.max(x + 1, Math.floor(ini + (i + 1) * passo));
      let m = 0;
      for (let b = Math.max(0, x); b < y && b < max; b++) m = Math.max(m, -resumo[b * 2], resumo[b * 2 + 1]);
      s[i] = m / 128;
    }
    return s;
  }
  function cabecalhoWav(amostras, canais, taxa) {
    const v = new DataView(new ArrayBuffer(44)), dados = amostras * canais * 2;
    const t = (p, s) => { for (let i = 0; i < s.length; i++) v.setUint8(p + i, s.charCodeAt(i)); };
    t(0, 'RIFF'); v.setUint32(4, 36 + dados, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, canais, true);
    v.setUint32(24, taxa, true); v.setUint32(28, taxa * canais * 2, true); v.setUint16(32, canais * 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, dados, true);
    return v.buffer;
  }
  /** Junta os dois lados em 16 bits, no formato do WAV. */
  function intercalar(E, D, n) {
    const s = new Int16Array(n * 2);
    for (let i = 0; i < n; i++) { s[i * 2] = Math.round(prende(E[i], -1, 1) * 32767); s[i * 2 + 1] = Math.round(prende(D[i], -1, 1) * 32767); }
    return s;
  }
  /** Quanto o som aberto ocupa, em MB: durante a abertura (32 bits) e depois (16 bits, duas cópias). */
  const memoria = (segundos) => Math.round((segundos * 44100 * 2 * 4) / 1048576);

  // ---- reconhecer a música ----
  /** Impressão do arquivo: tamanho e alguns pedaços. Não é prova de que são iguais, mas não confunde músicas na prática. */
  function impressao(tamanho, pedacos) {
    let a = 0xdeadbeef ^ tamanho, b = 0x41c6ce57 ^ tamanho;
    for (const p of pedacos) for (let i = 0; i < p.length; i++) { a = Math.imul(a ^ p[i], 2654435761); b = Math.imul(b ^ p[i], 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    const h = (x) => (x >>> 0).toString(16).padStart(8, '0');
    return tamanho.toString(36) + '-' + h(a) + h(b);
  }
  /** Mesmo arquivo primeiro; se não houver, mesmo nome com a mesma duração (arquivo regravado pelo celular). */
  function achar(lista, { id, nome, dur }) {
    const m = lista.find((x) => x.id === id);
    if (m) return { musica: m, certeza: true };
    const p = lista.find((x) => x.arquivo === nome && Math.abs(x.dur - dur) < 0.15);
    return p ? { musica: p, certeza: false } : null;
  }
  const tituloDoArquivo = (nome) => String(nome).replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_+/g, ' ').trim().slice(0, 80) || 'Música sem nome';

  // ---- dados guardados ----
  const vazio = () => ({ v: 1, musicas: [], copia: null, desde: null });
  const texto = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
  const num = (v, a, b, reserva) => (typeof v === 'number' && Number.isFinite(v) ? prende(v, a, b) : reserva);
  const dia = (v) => (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : null);
  function limparTrecho(t, dur) {
    if (!t || typeof t !== 'object') return null;
    const nome = texto(t.nome, 40), a = num(t.a, 0, dur, NaN), b = num(t.b, 0, dur, NaN);
    if (!nome || !(b - a >= MINIMO - 0.002)) return null;
    return { nome, a: mil(a), b: mil(b), vel: Math.round(num(t.vel, 0.5, 1.2, 1) * 100) / 100 };
  }
  function limparMusica(m) {
    if (!m || typeof m !== 'object') return null;
    const id = texto(m.id, 60), dur = num(m.dur, 0.05, 86400, NaN);
    if (!/^[a-z0-9]+-[0-9a-f]{16}$/.test(id) || Number.isNaN(dur)) return null;
    const trechos = [];
    for (const t of Array.isArray(m.trechos) ? m.trechos.slice(0, MAX_TRECHOS) : []) { const l = limparTrecho(t, dur); if (l) trechos.push(l); }
    const nome = texto(m.nome, 80) || 'Música sem nome';
    return {
      id, nome, arquivo: texto(m.arquivo, 200) || nome, dur, tom: Math.round(num(m.tom, -6, 6, 0)), vel: Math.round(num(m.vel, 0.5, 1.2, 1) * 100) / 100,
      original: TONS.includes(m.original) ? m.original : '', bpm: Math.round(num(m.bpm, 30, 260, 90)), trechos, visto: dia(m.visto) || '2000-01-01',
    };
  }
  /** Lê o que estava guardado ou veio num arquivo. Devolve { dados, perdidos } ou null se não for do Ensaio. */
  function limpar(x) {
    if (!x || typeof x !== 'object' || x.v !== 1 || !Array.isArray(x.musicas)) return null;
    const d = vazio(), ids = new Set();
    let perdidos = 0;
    for (const m of x.musicas.slice(0, MAX_MUSICAS)) {
      const l = limparMusica(m);
      if (!l || ids.has(l.id)) { perdidos++; continue; }
      if (Array.isArray(m.trechos)) perdidos += m.trechos.length - l.trechos.length;
      ids.add(l.id); d.musicas.push(l);
    }
    perdidos += Math.max(0, x.musicas.length - MAX_MUSICAS);
    d.copia = dia(x.copia); d.desde = dia(x.desde);
    return { dados: d, perdidos };
  }
  const mesmoTrecho = (x, y) => Math.abs(x.a - y.a) < 0.02 && Math.abs(x.b - y.b) < 0.02;
  /** Junta uma cópia ao que já existe sem apagar nada. Trecho de mesmo nome e lugar diferente entra com número. */
  function juntar(atual, trazido) {
    const d = JSON.parse(JSON.stringify(atual));
    let musicas = 0, trechos = 0, fora = 0;
    for (const m of trazido.musicas) {
      const tem = d.musicas.find((x) => x.id === m.id);
      if (!tem) {
        if (d.musicas.length >= MAX_MUSICAS) { fora++; continue; }
        d.musicas.push(JSON.parse(JSON.stringify(m))); musicas++; trechos += m.trechos.length; continue;
      }
      for (const t of m.trechos) {
        if (tem.trechos.some((x) => x.nome === t.nome && mesmoTrecho(x, t))) continue;
        if (tem.trechos.length >= MAX_TRECHOS) { fora++; continue; }
        tem.trechos.push({ ...t, nome: nomeLivre(tem.trechos, t.nome) }); trechos++;
      }
      if (!tem.original) tem.original = m.original;
    }
    return { dados: d, musicas, trechos, fora };
  }
  function nomeLivre(trechos, nome) {
    const usado = (n) => trechos.some((t) => t.nome.toLowerCase() === n.toLowerCase());
    if (!usado(nome)) return nome;
    for (let i = 2; ; i++) { const n = `${nome.slice(0, 36)} ${i}`; if (!usado(n)) return n; }
  }
  /** Sugestão de nome para o próximo trecho. */
  function sugerirNome(trechos) {
    for (const n of ['Refrão', 'Verso', 'Ponte', 'Introdução', 'Solo', 'Final']) if (!trechos.some((t) => t.nome.toLowerCase() === n.toLowerCase())) return n;
    return nomeLivre(trechos, 'Trecho');
  }
  const diasEntre = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  /** Lembrar da cópia: 3 trechos ou mais e 30 dias sem baixar (ou 7 dias desde o primeiro, se nunca baixou). */
  function lembrarCopia(d, hoje) {
    const n = d.musicas.reduce((s, m) => s + m.trechos.length, 0);
    if (n < 3) return false;
    return d.copia ? diasEntre(d.copia, hoje) >= 30 : !!d.desde && diasEntre(d.desde, hoje) >= 7;
  }

  // ---- música de exemplo: melodia e acompanhamento originais, feitos por conta ----
  const EXEMPLO = {
    nome: 'Exemplo: Varal ao vento', original: 'D', bpm: 88,
    // acorde por compasso: notas a partir do ré 3 (0)
    acordes: [[0, 7, 12, 16], [-3, 4, 9, 13], [-5, 2, 7, 14], [-5, 2, 7, 11], [-3, 4, 9, 12], [-5, 2, 7, 11], [0, 7, 12, 16], [-3, 4, 9, 13], [0, 7, 12, 16]],
    baixo: [0, -3, -10, -5, -3, -5, 0, -3, 0],
    // [tempo em semínimas, duração, altura a partir do ré 4]
    melodia: [[0, 1.5, 4], [1.5, .5, 2], [2, 2, 0], [4, 1, 2], [5, 1, 4], [6, 2, 7], [8, 1.5, 9], [9.5, .5, 7], [10, 1, 4], [11, 1, 2], [12, 3, 0],
      [16, 1, 12], [17, .5, 11], [17.5, 1.5, 9], [19, 1, 7], [20, 1.5, 11], [21.5, .5, 9], [22, 2, 7], [24, 1, 4], [25, 1, 7], [26, 1.5, 9], [27.5, .5, 7], [28, 1, 4], [29, 1, 2], [30, 1, 4], [31, .9, 2], [32, 3, 0]],
    compassos: 9,
  };
  function exemplo(taxa = 44100, tom = 0) {
    const X = EXEMPLO, t4 = 60 / X.bpm, n = Math.round((X.compassos * 4 * t4 + 0.6) * taxa), E = new Float32Array(n), D = new Float32Array(n);
    const RE3 = 146.832 * Math.pow(2, tom / 12), f = (s) => RE3 * Math.pow(2, s / 12);
    let semente = 7;
    const acaso = () => ((semente = (semente * 16807) % 2147483647) / 1073741823.5) - 1;
    const somar = (inicio, dur, le, ld, fn) => { const p = Math.round(inicio * taxa), m = Math.min(n - p, Math.round(dur * taxa)); for (let i = 0; i < m; i++) { const x = fn(i / taxa, i); E[p + i] += x * le; D[p + i] += x * ld; } };
    const onda = (hz, amps) => { const T = new Float32Array(2049); amps.forEach((a, h) => { if (hz * (h + 1) < taxa * 0.45) for (let i = 0; i <= 2048; i++) T[i] += a * Math.sin((2 * Math.PI * (h + 1) * i) / 2048); }); return (fase) => { const x = (fase - Math.floor(fase)) * 2048, k = x | 0; return T[k] + (T[k + 1] - T[k]) * (x - k); }; };
    // violão dedilhado: um lado e outro
    const desenho = [0, 2, 1, 3, 2, 3, 1, 2];
    for (let c = 0; c < X.compassos; c++) for (let i = 0; i < (c === X.compassos - 1 ? 4 : 8); i++) {
      const hz = f(X.acordes[c][desenho[i]] + (desenho[i] ? 0 : 0)), o = onda(hz, [1, .62, .4, .3, .16, .12, .08, .05]), esq = i % 2 ? 0.35 : 0.85;
      somar((c * 4 + i / 2) * t4, 1.6, esq * 0.17, (1.2 - esq) * 0.17, (s) => o(hz * s) * Math.exp(-s * 2.6) * Math.min(1, s * 400));
    }
    X.baixo.forEach((s, c) => { for (const [q, d] of c === X.compassos - 1 ? [[0, 3]] : [[0, 1.8], [2, 1.8]]) { const hz = f(s) / 2 * (s < -8 ? 2 : 1), o = onda(hz, [1, .45, .2, .08]); somar((c * 4 + q) * t4, d * t4, .2, .2, (x) => o(hz * x) * Math.exp(-x * 1.1) * Math.min(1, x * 120) * Math.min(1, (d * t4 - x) * 30)); } });
    // voz de sopro, no centro, com vibrato e formantes fixos
    for (const [q, d, s] of X.melodia) {
      const hz = f(s + 12), amps = []; for (let h = 1; h < 14; h++) { const w = hz * h; amps.push((1 / h) * (0.25 + Math.exp(-Math.pow((w - 750) / 380, 2)) + 0.6 * Math.exp(-Math.pow((w - 1500) / 450, 2)) + 0.35 * Math.exp(-Math.pow((w - 2900) / 600, 2)))); }
      const o = onda(hz, amps), dur = d * t4 * 0.96;
      somar(q * t4, dur, .24, .24, (x) => o(hz * x + (hz * 0.006 * (1 - Math.cos(2 * Math.PI * 5.2 * Math.max(0, x - .18)))) / (2 * Math.PI * 5.2)) * Math.min(1, x * 28) * Math.min(1, (dur - x) * 16));
    }
    for (let q = 0; q < X.compassos * 4 - 3; q++) {
      if (q % 4 === 0 || q % 4 === 2) somar(q * t4, .22, .3, .3, (s) => Math.sin(2 * Math.PI * (48 * s + 5 * (1 - Math.exp(-s * 32)))) * Math.exp(-s * 16) * Math.min(1, s * 900));
      let antes = 0;
      for (const m of [0, .5]) somar((q + m) * t4, .09, .07 + m * .03, .11 - m * .03, (s) => { const r = acaso(), y = r - antes; antes = r; return y * Math.exp(-s * (m ? 60 : 42)) * .6; });
    }
    return { canais: [E, D], taxa, dur: n / taxa };
  }
  /** Trechos prontos do exemplo, em segundos. */
  const trechosExemplo = () => { const t = 60 / EXEMPLO.bpm; return [{ nome: 'Verso', a: 0, b: mil(16 * t), vel: 1 }, { nome: 'Refrão', a: mil(16 * t), b: mil(24 * t), vel: 0.75 }, { nome: 'Final', a: mil(24 * t), b: mil(35 * t), vel: 1 }]; };

  const Ensaio = { MINIMO, SUST, FALA, TONS, MAX_TRECHOS, MAX_MUSICAS, EXEMPLO, transpor, nomeFalado, frequencia, comSinal, tempo, ajustar, bpmDosToques, converter, resumir, colunas, cabecalhoWav, intercalar, memoria, impressao, achar, tituloDoArquivo, vazio, limpar, limparTrecho, juntar, nomeLivre, sugerirNome, lembrarCopia, diasEntre, exemplo, trechosExemplo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Ensaio;
  else raiz.Ensaio = Ensaio;
})(typeof globalThis !== 'undefined' ? globalThis : this);
