/* Motor de simulação de processos (eventos discretos). Sem tela e sem rede: roda no navegador, em um Worker e no Node.
   Tempo sempre em minutos. O instante 0 é segunda-feira, 00:00. */
(function () {
  'use strict';
  const fabrica = function () {
    'use strict';
    const SEMANA = 10080, EPS = 1e-9;

    // ---------- Sorteio ----------
    // Cada sorteio depende só de (semente, rodada, caso, elemento, visita). Assim, dois cenários enfrentam os mesmos
    // clientes e a mesma sorte, e a diferença entre eles vem da mudança, não do acaso.
    const im = Math.imul;
    const mistura = (h, k) => { k = im(k, 0xcc9e2d51); k = (k << 15) | (k >>> 17); k = im(k, 0x1b873593); h ^= k; h = (h << 13) | (h >>> 19); return (im(h, 5) + 0xe6546b64) | 0; };
    const fecha = (h) => { h ^= h >>> 16; h = im(h, 0x85ebca6b); h ^= h >>> 13; h = im(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
    const hashTexto = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = im(h ^ s.charCodeAt(i), 0x01000193); return fecha(h) | 0; };
    function uniforme(a, b, c, d, e) {
      let h = mistura(mistura(mistura(mistura(mistura(0x9747b28c, a), b), c), d), e);
      const x = fecha(h ^ 20), y = fecha(mistura(h, 0x5bd1e995) ^ 20);
      return ((x >>> 5) * 67108864 + (y >>> 6) + 0.5) / 9007199254740992;
    }

    // ---------- Distribuições (todas por inversão: um sorteio por valor) ----------
    function phi(x) { // acumulada da normal padrão (West, 2005), erro abaixo de 1e-14
      const z = Math.abs(x);
      let c = 0;
      if (z <= 37) {
        const e = Math.exp((-z * z) / 2);
        if (z < 7.07106781186547) {
          let n = 3.52624965998911e-2 * z + 0.700383064443688;
          n = n * z + 6.37396220353165; n = n * z + 33.912866078383; n = n * z + 112.079291497871; n = n * z + 221.213596169931; n = n * z + 220.206867912376;
          let d = 8.83883476483184e-2 * z + 1.75566716318264;
          d = d * z + 16.064177579207; d = d * z + 86.7807322029461; d = d * z + 296.564248779674; d = d * z + 637.333633378831; d = d * z + 793.826512519948; d = d * z + 440.413735824752;
          c = (e * n) / d;
        } else { const b = z + 1 / (z + 2 / (z + 3 / (z + 4 / (z + 0.65)))); c = e / (b * 2.506628274631); }
      }
      return x > 0 ? 1 - c : c;
    }
    function phiInv(p) { // Acklam, com um passo de Halley
      const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
      const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
      const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
      const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
      let x;
      if (p < 0.02425 || p > 0.97575) {
        const q = Math.sqrt(-2 * Math.log(p < 0.5 ? p : 1 - p));
        x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
        if (p > 0.5) x = -x;
      } else {
        const q = p - 0.5, r = q * q;
        x = ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
      }
      const e = phi(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp((x * x) / 2);
      return x - u / (1 + (x * u) / 2);
    }
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
    /** Problema na distribuição, em português, ou '' quando está certa. */
    function defeito(d) {
      if (!d) return 'falta o tempo';
      const pos = (...v) => v.every((x) => num(x) >= 0);
      switch (d.tipo) {
        case 'constante': return pos(d.valor) ? '' : 'o tempo precisa ser zero ou mais';
        case 'uniforme': return pos(d.min, d.max) && d.min <= d.max ? '' : 'o mínimo não pode passar do máximo';
        case 'triangular': return pos(d.min, d.moda, d.max) && d.min <= d.moda && d.moda <= d.max ? '' : 'a ordem precisa ser mínimo, mais comum, máximo';
        case 'exponencial': return num(d.media) > 0 ? '' : 'a média precisa ser maior que zero';
        case 'normal': return pos(d.media, d.desvio) ? '' : 'média e variação precisam ser zero ou mais';
        case 'lognormal': return num(d.media) > 0 && pos(d.desvio) ? '' : 'a média precisa ser maior que zero';
        case 'amostra': return Array.isArray(d.valores) && d.valores.length > 0 && d.valores.every((x) => num(x) >= 0) ? '' : 'cole pelo menos uma medição';
        default: return 'tipo de tempo desconhecido';
      }
    }
    function valor(d, u) {
      switch (d.tipo) {
        case 'constante': return d.valor;
        case 'uniforme': return d.min + u * (d.max - d.min);
        case 'triangular': {
          const L = d.max - d.min;
          if (L <= 0) return d.min;
          const f = (d.moda - d.min) / L;
          return u < f ? d.min + Math.sqrt(u * L * (d.moda - d.min)) : d.max - Math.sqrt((1 - u) * L * (d.max - d.moda));
        }
        case 'exponencial': return -d.media * Math.log(1 - u);
        case 'normal': { // cortada em zero: tempo negativo não existe
          if (!d.desvio) return d.media;
          const corte = phi(-d.media / d.desvio);
          return Math.max(0, d.media + d.desvio * phiInv(corte + u * (1 - corte)));
        }
        case 'lognormal': {
          const s2 = Math.log(1 + (d.desvio / d.media) ** 2);
          return s2 ? Math.exp(Math.log(d.media) - s2 / 2 + Math.sqrt(s2) * phiInv(u)) : d.media;
        }
        case 'amostra': return d.valores[Math.min(d.valores.length - 1, Math.floor(u * d.valores.length))];
      }
      throw new Error('distribuição ' + d.tipo);
    }
    function mediaDe(d) {
      switch (d.tipo) {
        case 'constante': return d.valor;
        case 'uniforme': return (d.min + d.max) / 2;
        case 'triangular': return (d.min + d.moda + d.max) / 3;
        case 'normal': { if (!d.desvio) return d.media; const a = -d.media / d.desvio; return d.media + (d.desvio * Math.exp((-a * a) / 2)) / Math.sqrt(2 * Math.PI) / (1 - phi(a)); }
        case 'amostra': return d.valores.reduce((s, v) => s + v, 0) / d.valores.length;
        default: return d.media;
      }
    }

    // ---------- Calendário semanal ----------
    /** faixas: [inicio, fim, peso?] em minutos da semana. O peso acelera ou freia o relógio (usado na chegada por hora). */
    function calendario(faixas) {
      if (!faixas) return null; // 24 horas, 7 dias
      const f = faixas.flatMap(([a, b, p = 1]) => (b > SEMANA && a < SEMANA && b - a <= SEMANA ? [[a, SEMANA, p], [0, b - SEMANA, p]] : [[a, b, p]])).map(([a, b, p]) => [Math.max(0, a), Math.min(SEMANA, b), p]).filter(([a, b, p]) => b > a && p > 0).sort((x, y) => x[0] - y[0]);
      const j = [];
      for (const x of f) { const u = j[j.length - 1]; if (u && x[0] <= u[1] && x[2] === u[2]) u[1] = Math.max(u[1], x[1]); else if (u && x[0] < u[1]) { if (x[1] > u[1]) j.push([u[1], x[1], x[2]]); } else j.push(x.slice()); }
      const ac = [0];
      for (const [a, b, p] of j) ac.push(ac[ac.length - 1] + (b - a) * p);
      const total = ac[ac.length - 1];
      if (j.length === 1 && total === SEMANA && j[0][2] === 1) return null;
      const acumulado = (t) => {
        const s = Math.floor(t / SEMANA), r = t - s * SEMANA;
        let i = 0;
        while (i < j.length && j[i][1] <= r) i++;
        return s * total + ac[i] + (i < j.length && r > j[i][0] ? (r - j[i][0]) * j[i][2] : 0);
      };
      const abre = (t) => { // próximo instante aberto, contando t
        const s = Math.floor(t / SEMANA), r = t - s * SEMANA;
        for (const [a, b] of j) if (r < b - EPS) return s * SEMANA + Math.max(a, r);
        return (s + 1) * SEMANA + j[0][0];
      };
      let visto = NaN, estava = false;
      return {
        total, faixas: j,
        entre: (a, b) => (b > a ? acumulado(b) - acumulado(a) : 0),
        abre,
        aberto: (t) => (t === visto ? estava : ((visto = t), (estava = total > 0 && abre(t) <= t + EPS))),
        fecha(t) { const s = Math.floor(t / SEMANA), r = t - s * SEMANA; for (const [, b] of j) if (r < b - EPS) return s * SEMANA + b; return (s + 1) * SEMANA + j[0][1]; },
        somar(t, w) {
          if (w <= EPS) return t;
          const alvo = acumulado(t) + w;
          let s = Math.floor(alvo / total), r = alvo - s * total;
          if (r < EPS * total && s > 0) { s--; r += total; }
          let i = 0;
          while (i < j.length - 1 && ac[i + 1] < r - EPS) i++;
          return Math.max(t, s * SEMANA + Math.min(j[i][1], j[i][0] + (r - ac[i]) / j[i][2]));
        },
      };
    }
    function cruzar(a, b) {
      if (!a) return b;
      if (!b) return a;
      const f = [];
      for (const [x, y] of a.faixas) for (const [z, w] of b.faixas) if (Math.min(y, w) > Math.max(x, z)) f.push([Math.max(x, z), Math.min(y, w)]);
      return calendario(f) || null;
    }
    const entre = (cal, a, b) => (cal ? cal.entre(a, b) : Math.max(0, b - a));

    // ---------- Fila de eventos ----------
    function Agenda() {
      const h = [];
      let seq = 0;
      const antes = (a, b) => a.t < b.t || (a.t === b.t && a.s < b.s);
      return {
        get vazia() { return !h.length; },
        por(t, f) {
          const e = { t, s: seq++, f };
          let i = h.push(e) - 1;
          while (i > 0) { const p = (i - 1) >> 1; if (!antes(e, h[p])) break; h[i] = h[p]; i = p; }
          h[i] = e;
          return e;
        },
        tirar() {
          const r = h[0], e = h.pop();
          if (h.length) {
            let i = 0;
            for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && antes(h[c + 1], h[c])) c++; if (!antes(h[c], e)) break; h[i] = h[c]; i = c; }
            h[i] = e;
          }
          return r;
        },
        topo: () => h[0],
        proximo: () => (h.length ? h[0].t : Infinity),
      };
    }

    // ---------- Preparação ----------
    /** Junta desenho e dados em uma estrutura rápida. Lança Error com .lista quando não dá para simular. */
    function preparar(grafo, dados) {
      const erros = [], avisos = [], d = dados || {};
      const el = d.elementos || {}, fl = d.fluxos || {};
      const nos = grafo.nos.map((n, i) => ({ ...n, i, h: hashTexto(n.id), saidas: [], entradas: 0, bordas: [], msgs: [], recebe: false, p: el[n.id] || {} }));
      const por = Object.fromEntries(nos.map((n) => [n.id, n]));
      const nome = (n) => `"${n.nome || n.id}"`;
      const fluxos = [];
      for (const f of grafo.fluxos) {
        const a = por[f.de], b = por[f.para];
        if (!a || !b) continue;
        const x = { id: f.id, i: fluxos.length, a, b, prob: num((fl[f.id] || {}).prob) };
        fluxos.push(x);
        a.saidas.push(x);
        b.entradas++;
      }
      for (const n of nos) if (n.tipo === 'borda' && por[n.anexadoA]) por[n.anexadoA].bordas.push(n);
      for (const m of grafo.mensagens || []) if (por[m.de] && por[m.para]) { por[m.de].msgs.push(por[m.para]); por[m.para].recebe = true; }
      const cals = {};
      for (const c of d.calendarios || []) { cals[c.id] = calendario(c.faixas); if (cals[c.id] && !cals[c.id].total) erros.push(`O horário "${c.nome}" não tem nenhuma hora aberta.`); }
      const cal = (id) => (id && id in cals ? cals[id] : null);
      const recursos = (d.recursos || []).map((r, i) => ({ id: r.id, nome: r.nome, i, qtd: Math.max(0, Math.floor(r.qtd ?? 1)), custoHora: r.custoHora || 0, custoUso: r.custoUso || 0, cal: cal(r.calendario) }));
      const rec = Object.fromEntries(recursos.map((r) => [r.id, r]));
      const tempo = (n, obrigatorio) => {
        const t = n.p.tempo;
        if (!t) { if (obrigatorio) avisos.push(`${nome(n)} está sem tempo. Contou como zero.`); return { tipo: 'constante', valor: 0 }; }
        const x = defeito(t);
        if (x) { erros.push(`${nome(n)}: ${x}.`); return { tipo: 'constante', valor: 0 }; }
        return t.tipo === 'amostra' ? { tipo: 'amostra', valores: t.valores.slice().sort((a, b) => a - b) } : t;
      };
      for (const n of nos) {
        n.custoFixo = n.p.custoFixo || 0;
        n.prioridade = [0, 1, 2].includes(n.p.prioridade) ? n.p.prioridade : 1; // 0 alta, 1 normal, 2 baixa
        n.cal = cal(n.p.calendario);
        if (n.tipo === 'tarefa') {
          n.tempo = tempo(n, !n.recebe);
          n.qualquer = n.p.modo === 'qualquer';
          n.req = [];
          for (const q of n.p.recursos || []) {
            const r = rec[q.id];
            if (!r) continue;
            const qtd = Math.max(1, Math.floor(q.qtd || 1)), ja = n.req.find((x) => x.r === r);
            if (ja) { if (!n.qualquer) ja.qtd += qtd; continue; } // a mesma equipe listada duas vezes
            const c = n.qualquer ? cruzar(n.cal, r.cal) : null;
            if (c && !c.total) continue; // nunca no horário deste passo
            n.req.push({ r, qtd, cal: c });
          }
          for (const x of n.req) if (x.r.qtd < x.qtd && !n.qualquer) erros.push(`${nome(n)} precisa de ${x.qtd} de "${x.r.nome}", mas só há ${x.r.qtd}.`);
          if (n.qualquer && (n.p.recursos || []).some((q) => rec[q.id]) && !n.req.some((q) => q.r.qtd >= q.qtd)) erros.push(`${nome(n)}: não há ninguém disponível para fazer.`);
          if (!n.qualquer) {
            n.calReq = n.req.reduce((c, q) => cruzar(c, q.r.cal), n.cal);
            if (n.calReq && !n.calReq.total) erros.push(`${nome(n)} pede pessoas e horários que nunca coincidem.`);
          }
          const l = n.p.lote;
          n.lote = l && l.tamanho > 1 ? { tamanho: Math.floor(l.tamanho), max: num(l.esperaMax) > 0 ? l.esperaMax : Infinity } : null;
        }
        if (n.tipo === 'espera' && !n.recebe) n.tempo = tempo(n, true);
        if (n.tipo === 'borda' && n.gatilho === 'tempo') n.tempo = tempo(n, true);
        if (n.multi) { const r = n.p.repeticoes; n.rep = r && !defeito(r) ? r : { tipo: 'constante', valor: 1 }; }
        if ((n.tipo === 'xor' && n.saidas.length > 1)) {
          const dados2 = n.saidas.filter((f) => f.prob >= 0), soma = dados2.reduce((s, f) => s + f.prob, 0), falta = n.saidas.length - dados2.length;
          if (falta) avisos.push(`${nome(n)}: faltam as chances de cada caminho. O que falta foi dividido por igual.`);
          else if (Math.abs(soma - 100) > 0.5) avisos.push(`${nome(n)}: as chances somam ${Math.round(soma * 10) / 10}%. Ajustei para 100%.`);
          const resto = falta ? Math.max(0, 100 - soma) / falta : 0;
          let ac = 0;
          n.corte = n.saidas.map((f) => (ac += f.prob >= 0 ? f.prob : resto));
          if (!ac) n.corte = n.saidas.map((_, k) => k + 1);
        }
      }
      // Quem alcança cada entrada de um encontro inclusivo sem passar por ele.
      for (const j of nos) if (j.tipo === 'or' && j.entradas > 1) {
        j.antes = new Map();
        for (const f of fluxos) if (f.b === j) {
          const v = new Set([f.a.i]), pilha = [f.a];
          while (pilha.length) {
            const x = pilha.pop();
            for (const g of fluxos) if (g.b === x && g.a !== j && !v.has(g.a.i)) { v.add(g.a.i); pilha.push(g.a); }
            if (x.tipo === 'borda') { const h = por[x.anexadoA]; if (h && !v.has(h.i)) { v.add(h.i); pilha.push(h); } }
          }
          j.antes.set(f.i, v);
        }
      }
      const chegadas = [];
      for (const n of nos) if (n.tipo === 'inicio' && !n.pai && !n.recebe) {
        const c = (d.chegadas || {})[n.id];
        const x = c && defeito(c.intervalo);
        if (!c || x) { erros.push(`${nome(n)}: diga de quanto em quanto tempo chega um caso novo${x && c ? ' (' + x + ')' : ''}.`); continue; }
        if (mediaDe(c.intervalo) <= 0) { erros.push(`${nome(n)}: o intervalo entre chegadas não pode ser zero.`); continue; }
        let base = cal(c.calendario);
        if (Array.isArray(c.porHora) && c.porHora.length === 24 && c.porHora.some((v) => v > 0)) {
          // Peso por hora do dia, ajustado para manter o total de chegadas da semana.
          const fx = [];
          for (const [a, b] of base ? base.faixas : [[0, SEMANA]]) for (let m = a; m < b;) { const fim = Math.min(b, (Math.floor(m / 60) + 1) * 60); fx.push([m, fim, Math.max(0, c.porHora[Math.floor(m / 60) % 24])]); m = fim; }
          const horas = fx.reduce((s, [a, b]) => s + b - a, 0), peso = fx.reduce((s, [a, b, p]) => s + (b - a) * p, 0);
          if (!peso) { erros.push(`${nome(n)}: o movimento por hora está zerado dentro do horário aberto.`); continue; }
          base = calendario(fx.map(([a, b, p]) => [a, b, (p * horas) / peso]));
        }
        chegadas.push({ no: n, intervalo: c.intervalo.tipo === 'amostra' ? { tipo: 'amostra', valores: c.intervalo.valores.slice().sort((a, b) => a - b) } : c.intervalo, cal: base, juntos: Math.max(1, Math.floor(c.juntos || 1)) });
      }
      if (!chegadas.length && !erros.length) erros.push('O processo precisa de um evento de início.');
      if (erros.length) { const e = new Error(erros[0]); e.lista = erros; throw e; }
      return { nos, por, fluxos, recursos, chegadas, avisos };
    }

    // ---------- Uma rodada ----------
    /** op: { duracao, aquecimento, semente, rodada, demanda, semLimite, maxCasos, esvaziar, fimDoTurno:'pausa'|'termina', pico:{ini,fim,fator}, meta, rastro, maxEventos } */
    function rodada(m, op) {
      const H = op.duracao, W = Math.min(op.aquecimento || 0, H), sem = op.semente | 0, rod = op.rodada | 0, livreTudo = !!op.semLimite, termina = op.fimDoTurno === 'termina';
      const ag = Agenda();
      let t = 0, eventos = 0;
      const limite = op.maxEventos || 3e6, maxAbertos = op.maxAbertos || 5e4;
      const nN = m.nos.length, nR = m.recursos.length;
      const zero = (n) => new Float64Array(n);
      const E = { vezes: zero(nN), entradas: zero(nN), fila: zero(nN), fora: zero(nN), filaMax: zero(nN), servico: zero(nN), espera: zero(nN), sinc: zero(nN), custo: zero(nN), area: zero(nN), naFila: zero(nN), pico: zero(nN), cancel: zero(nN), presos: zero(nN), elapsed: zero(nN), itens: zero(nN), prontos: zero(nN), ativ: zero(nN), juntas: zero(nN), grupos: zero(nN), noGrupo: zero(nN), filaJ: zero(nN) };
      const R = { ocupado: zero(nR), extra: zero(nR), usos: zero(nR), fila: zero(nR), area: zero(nR), naFila: zero(nR), pico: zero(nR), custo: zero(nR) };
      const passou = zero(m.fluxos.length);
      const ultE = zero(nN).fill(W), ultR = zero(nR).fill(W);
      const livres = Float64Array.from(m.recursos, (r) => (livreTudo ? Infinity : r.qtd));
      const casos = [], ciclos = [], nasceu = [], fins = Object.create(null), rastro = op.rastro ? [] : null, lotes = new Map();
      let naFilaTot = 0, ultJ = 0; const livra = op.livra || null;
      const janelas = op.prova ? [[H / 4, H / 2], [H * 0.75, H]] : null, areaJ = [0, 0], areaN = [zero(nN), zero(nN)], ultN = zero(nN);
      const serie = [], passoSerie = Math.max(1, (op.esvaziar ? H * 2 : H) / 120);
      let dentro = 0, areaDentro = 0, ultD = W, picoDentro = 0, chegaram = 0, chegaramJ = 0, terminaram = 0, custoCasos = 0, terminaramJ = 0;
      const soma = { trabalho: 0, fila: 0, fora: 0, espera: 0, sinc: 0 };
      const FIM = () => (op.esvaziar ? Infinity : H);
      const janela = (a, b) => Math.max(0, Math.min(b, FIM()) - Math.max(a, W));

      const mudaDentro = (d) => { areaDentro += dentro * janela(ultD, t); if (t > W && dentro > picoDentro) picoDentro = dentro; ultD = t; dentro += d; if (t >= W && dentro > picoDentro) picoDentro = dentro; };
      const somaJ = () => { janelas.forEach(([a, b], k) => { const x = Math.min(t, b) - Math.max(ultJ, a); if (x > 0) areaJ[k] += naFilaTot * x; }); ultJ = t; };
      const mudaFila = (n, d, quantos = 1) => { if (janelas) { somaJ(); janelas.forEach(([a, b], k) => { const x = Math.min(t, b) - Math.max(ultN[n.i], a); if (x > 0) areaN[k][n.i] += E.naFila[n.i] * x; }); ultN[n.i] = t; } E.area[n.i] += E.naFila[n.i] * janela(ultE[n.i], t); if (t > W && E.naFila[n.i] > E.pico[n.i]) E.pico[n.i] = E.naFila[n.i]; ultE[n.i] = t; E.naFila[n.i] += d; if (!livra || !livra.has(n.i)) naFilaTot += d * quantos; if (t >= W && E.naFila[n.i] > E.pico[n.i]) E.pico[n.i] = E.naFila[n.i]; };
      const mudaFilaR = (r, d) => { R.area[r.i] += R.naFila[r.i] * janela(ultR[r.i], t); if (t > W && R.naFila[r.i] > R.pico[r.i]) R.pico[r.i] = R.naFila[r.i]; ultR[r.i] = t; R.naFila[r.i] += d; if (t >= W && R.naFila[r.i] > R.pico[r.i]) R.pico[r.i] = R.naFila[r.i]; };

      const sorte = (caso, n, uso) => { const v = (caso.vis.get(n.i * 8 + uso) || 0) + 1; caso.vis.set(n.i * 8 + uso, v); return uniforme(sem, rod, caso.sorte, n.h, v * 8 + uso); };
      const contaCaso = (c) => c.t0 >= W;

      // --- movimento das fichas ---
      const pend = [], temOr = m.nos.some((n) => n.tipo === 'or' && n.entradas > 1);
      const tocados = new Set();
      const mover = (f, esc) => { if (t >= W) passou[f.i]++; pend.push([f.b, esc, f]); };
      const repousa = (n, esc, d) => esc.pos.set(n.i, (esc.pos.get(n.i) || 0) + d);
      function sair(n, esc) {
        for (const x of n.msgs) mandar(x, esc.caso);
        if (!n.saidas.length) return acabaFicha(n, esc);
        esc.vivos += n.saidas.length - 1;
        if (esc.vivos > 5000) { const e = new Error(`O mesmo caso se multiplica sem parar em "${n.nome || n.id}": a cada volta abre caminhos novos. Junte os caminhos antes de voltar.`); e.lista = [e.message]; throw e; }
        for (const f of n.saidas) mover(f, esc);
      }
      function acabaFicha(n, esc) {
        if (!esc.pai) esc.caso.fim = n.nome || (n.tipo === 'fim' || n.tipo === 'fimTotal' ? 'Fim' : 'Sem evento de fim');
        if (--esc.vivos === 0) fechaEscopo(esc);
      }
      function fechaEscopo(esc) {
        esc.morto = true;
        const c = esc.caso;
        if (esc.pai) {
          const a = esc.ativ;
          a.escopos.delete(esc);
          if (--a.faltam === 0) concluir(a);
          else if (a.no.multi === 'sequencial') novoEscopo(a);
          return;
        }
        if (--c.raizes) return;
        c.t1 = t;
        mudaDentro(-1);
        if (t >= W && t <= FIM()) terminaramJ++;
        if (contaCaso(c)) {
          terminaram++;
          ciclos.push(t - c.t0);
          nasceu.push(c.t0);
          custoCasos += c.custo;
          for (const k in soma) soma[k] += c[k];
          fins[c.fim] = (fins[c.fim] || 0) + 1;
        }
        casos[c.id] = null;
      }
      function abreEscopo(caso, pai, ativ, entrada) {
        const esc = { caso, pai, ativ, vivos: entrada.length, morto: false, pos: new Map(), junta: new Map(), ors: new Set(), ativas: new Set() };
        for (const n of entrada) pend.push([n, esc, null]);
        return esc;
      }
      function mandar(alvo, caso) {
        if (alvo.tipo === 'inicio') { if (!alvo.pai) { caso.raizes++; caso.escopos.push(abreEscopo(caso, null, null, [alvo])); } return; }
        const q = caso.ouvindo.get(alvo.i);
        while (q && q.length) {
          const a = q.shift();
          if (!a.viva) continue; // já tinha vencido o prazo
          a.ouve = false;
          if (a.no.tipo === 'espera') return concluir(a);
          esperou(a, t - a.t0);
          return trabalhar(a);
        }
        caso.caixa.set(alvo.i, (caso.caixa.get(alvo.i) || 0) + 1);
      }

      function chega(n, esc, f) {
        if (esc.morto) return;
        if (esc.caso.instante !== t) { esc.caso.instante = t; esc.caso.passos = 0; }
        if (++esc.caso.passos > 1e5) { const e = new Error(`O processo gira sem gastar tempo perto de "${n.nome || n.id}". Dê tempo aos passos do laço.`); e.lista = [e.message]; throw e; }
        const caso = esc.caso;
        if (t >= W) E.entradas[n.i]++;
        switch (n.tipo) {
          case 'fim': for (const x of n.msgs) mandar(x, caso); if (t >= W) E.vezes[n.i]++; return acabaFicha(n, esc);
          case 'fimTotal': for (const x of n.msgs) mandar(x, caso); if (t >= W) E.vezes[n.i]++; if (!esc.pai) caso.fim = n.nome || 'Fim'; matar(esc); esc.vivos = 0; return fechaEscopo(esc);
          case 'xor': {
            if (t >= W) E.vezes[n.i]++;
            if (n.saidas.length < 2) return sair(n, esc);
            const x = sorte(caso, n, 0) * n.corte[n.corte.length - 1];
            for (const y of n.msgs) mandar(y, caso);
            let k = n.corte.findIndex((c) => x < c);
            if (k < 0) k = n.saidas.length - 1;
            return mover(n.saidas[k], esc);
          }
          case 'and': {
            if (n.entradas > 1) {
              let j = esc.junta.get(n.i);
              if (!j) esc.junta.set(n.i, (j = new Map()));
              if (!j.has(f.i)) j.set(f.i, []);
              j.get(f.i).push(t);
              repousa(n, esc, 1);
              if (j.size < n.entradas || [...j.values()].some((v) => !v.length)) return;
              for (const v of j.values()) { const w = t - v.shift(); caso.sinc += w; if (contaCaso(caso)) E.sinc[n.i] += w; }
              if (contaCaso(caso)) E.juntas[n.i]++;
              repousa(n, esc, -n.entradas);
              esc.vivos -= n.entradas - 1;
            }
            if (t >= W) E.vezes[n.i]++;
            return sair(n, esc);
          }
          case 'or': {
            if (n.entradas > 1) {
              let j = esc.junta.get(n.i);
              if (!j) esc.junta.set(n.i, (j = new Map()));
              if (!j.has(f.i)) j.set(f.i, []);
              j.get(f.i).push(t);
              repousa(n, esc, 1);
              esc.ors.add(n);
              return;
            }
            return abreOr(n, esc);
          }
          case 'tarefa': case 'espera': case 'sub': return comeca(n, esc);
          default: if (t >= W) E.vezes[n.i]++; return sair(n, esc); // início, evento que só passa
        }
      }
      function abreOr(n, esc) { // cada caminho tem a própria chance; se nenhum sair, vai o mais provável
        if (t >= W) E.vezes[n.i]++;
        if (n.saidas.length < 2) return sair(n, esc);
        const k = n.saidas.filter((f, i) => uniforme(sem, rod, esc.caso.sorte, n.h + i, 7 + 8 * sorteOr(esc.caso, n, i)) * 100 < (f.prob >= 0 ? f.prob : 50));
        const vai = k.length ? k : [n.saidas.reduce((a, b) => ((b.prob || 0) > (a.prob || 0) ? b : a))];
        for (const x of n.msgs) mandar(x, esc.caso);
        esc.vivos += vai.length - 1;
        for (const f of vai) mover(f, esc);
      }
      const sorteOr = (caso, n, i) => { const c = n.i * 8 + 7; const v = (caso.vis.get(c) || 0) + (i === 0 ? 1 : 0); caso.vis.set(c, v); return v; };
      function confereOrs(caso) { // um encontro inclusivo segue quando ninguém mais pode chegar às entradas vazias
        const olha = (esc) => {
          if (esc.morto) return false;
          for (const n of esc.ors) {
            const j = esc.junta.get(n.i);
            let espera = false;
            // Regra da norma BPMN: só segura a ficha que chega a uma entrada vazia e não chega a nenhuma já preenchida.
            const cheias = [], vazias = [];
            for (const [fi, antes] of n.antes) ((j.get(fi) || []).length ? cheias : vazias).push(antes);
            for (const [p, q] of esc.pos) if (q > 0 && p !== n.i && vazias.some((v) => v.has(p)) && !cheias.some((v) => v.has(p))) { espera = true; break; }
            if (espera) continue;
            let q = 0;
            for (const v of j.values()) if (v.length) { const w = t - v.shift(); caso.sinc += w; if (contaCaso(caso)) E.sinc[n.i] += w; q++; }
            if (![...j.values()].some((v) => v.length)) esc.ors.delete(n);
            if (!q) continue;
            if (contaCaso(caso)) E.juntas[n.i]++;
            repousa(n, esc, -q);
            esc.vivos -= q - 1;
            abreOr(n, esc);
            return true; // a ficha que saiu ainda está andando: o próximo encontro só é olhado depois que ela parar
          }
          for (const a of esc.ativas) for (const x of a.escopos) if (olha(x)) return true;
          return false;
        };
        return caso.escopos.some(olha);
      }
      function correr() {
        for (;;) {
          for (let i = 0; i < pend.length; i++) { const [n, esc, f] = pend[i]; tocados.add(esc.caso); chega(n, esc, f); }
          pend.length = 0;
          if (!temOr) break;
          let mais = false;
          for (const c of tocados) if (!c.t1) mais = confereOrs(c) || mais;
          if (!mais && !pend.length) break;
        }
        tocados.clear();
      }

      // --- atividades ---
      function comeca(n, esc) {
        const caso = esc.caso, a = { no: n, esc, viva: true, ouve: false, faltam: 1, itens: [], escopos: new Set(), t0: t, relogios: [] };
        esc.ativas.add(a);
        repousa(n, esc, 1);
        for (const b of n.bordas) if (b.gatilho === 'tempo') {
          const w = valor(b.tempo, sorte(caso, b, 1)), quando = b.cal ? b.cal.somar(t, w) : t + w;
          a.relogios.push(ag.por(quando, () => estoura(a, b)));
        }
        if (n.tipo !== 'sub' && n.recebe) {
          const c = caso.caixa.get(n.i) || 0;
          if (!c) { if (!caso.ouvindo.has(n.i)) caso.ouvindo.set(n.i, []); caso.ouvindo.get(n.i).push(a); a.ouve = true; return; }
          caso.caixa.set(n.i, c - 1);
          return n.tipo === 'espera' ? concluir(a) : trabalhar(a);
        }
        trabalhar(a);
      }
      const esperou = (a, w) => { a.esc.caso.espera += w; if (contaCaso(a.esc.caso)) E.espera[a.no.i] += w; };
      function trabalhar(a) {
        const n = a.no, caso = a.esc.caso;
        const k = n.multi ? Math.max(0, Math.round(valor(n.rep, sorte(caso, n, 2)))) : 1;
        if (!k) return concluir(a);
        if (n.tipo === 'sub') { a.faltam = k; novoEscopo(a); if (n.multi === 'paralelo') for (let i = 1; i < k; i++) novoEscopo(a); return; }
        if (n.tipo === 'espera') {
          const w = valor(n.tempo, sorte(caso, n, 0));
          a.relogios.push(ag.por(n.cal ? n.cal.somar(t, w) : t + w, () => concluir(a)));
          return;
        }
        const paral = n.multi === 'paralelo';
        a.faltam = paral ? k : 1;
        for (let i = 0; i < a.faltam; i++) {
          let s = valor(n.tempo, sorte(caso, n, 0));
          if (!paral) for (let j = 1; j < k; j++) s += valor(n.tempo, sorte(caso, n, 0));
          const it = { a, n, caso, dur: s, vezes: paral ? 1 : k, membros: null, mFila: 0, mFora: 0 };
          a.itens.push(it);
          if (n.lote) paraLote(it); else enfileira(it);
        }
      }
      function novoEscopo(a) {
        const dentroDe = m.nos.filter((x) => x.pai === a.no.id && x.tipo !== 'borda');
        const ini = dentroDe.filter((x) => x.tipo === 'inicio');
        const ent = ini.length ? ini.slice(0, 1) : dentroDe.filter((x) => !x.entradas);
        const e = abreEscopo(a.esc.caso, a.esc, a, ent);
        a.escopos.add(e);
        if (!ent.length) { e.vivos = 1; pend.push([{ tipo: 'fim', msgs: [], i: a.no.i, nome: '', saidas: [] }, e, null]); }
      }
      function paraLote(it) { // junta casos e faz todos de uma vez
        const n = it.n;
        let l = lotes.get(n.i);
        it.entrou = t;
        if (!l) { l = { itens: [] }; lotes.set(n.i, l); }
        l.itens.push(it);
        it.lote = l;
        if (l.itens.length >= n.lote.tamanho) fechaLote(n, l); else if (l.itens.length === 1) marcaLote(n, l);
      }
      function marcaLote(n, l) { // o prazo conta a partir de quem está há mais tempo no lote
        if (l.relogio) l.relogio.f = null;
        l.relogio = null;
        if (!l.itens.length) { if (lotes.get(n.i) === l) lotes.delete(n.i); return; }
        if (n.lote.max < Infinity) l.relogio = ag.por(Math.max(t, l.itens[0].entrou + n.lote.max), () => fechaLote(n, l));
      }
      function fechaLote(n, l) {
        if (l.relogio) l.relogio.f = null;
        if (lotes.get(n.i) === l) lotes.delete(n.i);
        if (!l.itens.length) return;
        const g = { a: l.itens[0].a, n, caso: l.itens[0].caso, dur: l.itens[0].dur, vezes: 1, membros: l.itens, pago: 0 };
        for (const x of l.itens) { x.lote = null; x.grupo = g; esperou(x.a, t - x.entrou); }
        E.grupos[n.i]++;
        E.noGrupo[n.i] += l.itens.length;
        enfileira(g);
      }
      const participantes = (it) => it.membros || [it];

      // Cada passo tem a sua fila (quem está nela pede a mesma coisa). Quando alguém fica livre, as cabeças de todas as
      // filas são atendidas em ordem: prioridade e, dentro dela, quem chegou antes, não importa qual equipe foi listada primeiro.
      let ordem = 0;
      const esperando = new Set(), filas = m.nos.map(() => ({ v: [], c: 0 })), abrindo = [], fechando = [];
      function cabeca(n) {
        const f = filas[n.i];
        while (f.c < f.v.length && !f.v[f.c].naFila) f.c++;
        if (f.c > 512 && f.c * 2 > f.v.length) { f.v = f.v.slice(f.c); f.c = 0; }
        return f.v[f.c];
      }
      const aberto = (c) => !c || c.aberto(t);
      function podeIniciar(n, travas) {
        const tem = (x) => livres[x.r.i] >= x.qtd && !(travas && travas.has(x.r.i));
        if (n.qualquer) { const q = n.req.find((x) => tem(x) && aberto(x.cal)); return q ? [q] : null; }
        return aberto(n.calReq) && n.req.every(tem) ? n.req : null;
      }
      /** Quem está no horário e só espera juntar duas ou mais pessoas segura as que vão ficando livres. Sem isso, nunca seria atendido. */
      function juntando(n) {
        if (n.qualquer) { const q = n.req.find((x) => x.qtd > 1 && x.r.qtd >= x.qtd && aberto(x.cal)); return q ? [q] : []; }
        if (!aberto(n.calReq)) return [];
        const falta = n.req.filter((x) => livres[x.r.i] < x.qtd);
        return falta.length && n.req.reduce((s, x) => s + x.qtd, 0) > 1 ? n.req : []; // segura todas as equipes do passo, senão a que já está livre é levada por outro
      }
      function acorda(n) { // volta a olhar a fila quando o horário abrir
        let q = Infinity;
        for (const c of n.qualquer ? n.req.map((x) => x.cal) : [n.calReq]) if (!aberto(c)) q = Math.min(q, c.abre(t));
        if (q >= (abrindo[n.i] || Infinity)) return; // já há aviso para esta hora ou antes
        abrindo[n.i] = q;
        ag.por(q, () => { if (abrindo[n.i] === q) abrindo[n.i] = 0; despacha(); });
      }
      let pedido = false;
      const despachaLogo = () => { pedido = true; }; // atendido no mesmo instante, depois que as fichas param de andar
      function enfileira(it) {
        const n = it.n;
        it.enq = t;
        it.ordem = ordem++;
        if (!n.req.length) return inicia(it, []);
        if (livreTudo) { // sem disputa por gente, mas dentro do horário
          const ops = n.qualquer ? n.req.filter((x) => x.r.qtd >= x.qtd) : null, cals = ops ? ops.map((x) => x.cal) : [n.calReq];
          const q = Math.min(...cals.map((c) => (c ? c.abre(t) : t))), usa = ops ? [ops[Math.max(0, cals.findIndex((c) => (c ? c.abre(t) : t) <= q))]] : n.req;
          if (q <= t) return inicia(it, usa);
          it.ev = ag.por(q, () => inicia(it, usa));
          return;
        }
        const q = podeIniciar(n);
        let frente = false;
        if (q) for (const w of esperando) if (w.prioridade <= n.prioridade && (podeIniciar(w) || juntando(w).some((x) => q.some((y) => y.r === x.r)))) { frente = true; break; }
        if (q && !frente) return inicia(it, q);
        it.naFila = true;
        mudaFila(n, 1, (it.quantos = participantes(it).length));
        it.culpado = n.req.find((x) => livres[x.r.i] < x.qtd) || n.req[0];
        filas[n.i].v.push(it);
        esperando.add(n);
        for (const x of n.req) mudaFilaR(x.r, 1);
        acorda(n);
        if (q) despachaLogo();
      }
      function despacha() {
        if (!esperando.size) return;
        const vez = [], travas = new Set();
        for (const n of esperando) if (cabeca(n)) vez.push(n); else esperando.delete(n);
        while (vez.length) {
          let k = 0;
          for (let i = 1; i < vez.length; i++) { const a = vez[i], b = vez[k]; if (a.prioridade < b.prioridade || (a.prioridade === b.prioridade && cabeca(a).ordem < cabeca(b).ordem)) k = i; }
          const n = vez[k], q = podeIniciar(n, travas);
          if (q) { const it = cabeca(n); saiDaFila(it); inicia(it, q); if (!cabeca(n)) { esperando.delete(n); vez.splice(k, 1); } continue; }
          vez.splice(k, 1);
          acorda(n);
          for (const x of juntando(n)) {
            travas.add(x.r.i);
            const c = n.qualquer ? x.cal : n.calReq; // quando o horário deste passo fecha, a reserva cai
            if (c && !fechando[n.i]) { fechando[n.i] = true; ag.por(c.fecha(t), () => { fechando[n.i] = false; despacha(); }); }
          }
        }
      }
      function saiDaFila(it) { it.naFila = false; mudaFila(it.n, -1, it.quantos); for (const x of it.n.req) mudaFilaR(x.r, -1); }
      function inicia(it, q) {
        const n = it.n;
        it.usa = q;
        it.cal = n.qualquer ? (q[0] ? q[0].cal : null) : n.req.length ? n.calReq : n.cal;
        it.ini = t;
        esperouFila(it, participantes(it));
        for (const x of q) livres[x.r.i] -= x.qtd;
        it.fim = termina && it.cal && q.length ? t + it.dur : it.cal ? it.cal.somar(t, it.dur) : t + it.dur;
        it.ev = ag.por(it.fim, () => termina1(it));
      }
      function esperouFila(it, ps) {
        const w = t - it.enq, cal = it.n.qualquer ? (it.usa && it.usa[0] ? it.usa[0].cal : null) : it.n.req.length ? it.n.calReq : it.n.cal, ab = Math.min(w, entre(cal, it.enq, t));
        for (const p of ps) { p.mFila = ab; p.mFora = w - ab; p.caso.fila += ab; p.caso.fora += w - ab; if (contaCaso(p.caso) && ab > E.filaMax[it.n.i]) E.filaMax[it.n.i] = ab; }
        if (ab > 0 && it.culpado && t >= W) { if (!livra || !livra.has(it.n.i)) R.fila[it.culpado.r.i] += ab * ps.length; E.filaJ[it.n.i] += ab * ps.length; }
      }
      /** Fecha as médias por vez do passo: só entra quem já saiu dele, terminado ou desistente. */
      function fechaItem(p, n, feito, pausa) {
        p.caso.trabalho += feito;
        p.caso.fora += pausa;
        if (contaCaso(p.caso)) { E.itens[n.i]++; E.fila[n.i] += p.mFila; E.fora[n.i] += p.mFora + pausa; E.servico[n.i] += feito; }
      }
      const corrido = (it, ate) => (termina && it.cal && it.usa.length ? ate - it.ini : entre(it.cal, it.ini, ate));
      /** Horas usadas dentro da medição. A hora extra é a de cada equipe, pelo horário dela. */
      function contaUso(it, ate, saiu) {
        const a = Math.max(it.ini, W), b = Math.min(ate, FIM()), i = it.n.i, solto = termina && it.cal;
        let total = saiu && ate >= W ? it.n.custoFixo * it.vezes : 0;
        for (const x of it.usa) {
          const h = b > a ? (solto ? b - a : entre(it.cal, a, b)) : 0, c = (h / 60) * x.r.custoHora * x.qtd + (saiu && ate >= W ? x.r.custoUso * x.qtd : 0);
          R.ocupado[x.r.i] += h * x.qtd;
          if (solto && h) R.extra[x.r.i] += Math.max(0, h - entre(x.r.cal, a, b)) * x.qtd;
          if (saiu && ate >= W) R.usos[x.r.i] += x.qtd;
          R.custo[x.r.i] += c;
          total += c;
        }
        E.custo[i] += total;
      }
      const custoAte = (it, ate) => it.usa.reduce((s, x) => s + (corrido(it, ate) / 60) * x.r.custoHora * x.qtd, 0);
      function solta(it, ate) { // devolve as pessoas e cobra o que foi usado
        it.solto = true;
        it.ev.f = null;
        const feito = corrido(it, ate), ps = participantes(it);
        const custo = it.n.custoFixo * it.vezes + custoAte(it, ate) + it.usa.reduce((s, x) => s + x.r.custoUso * x.qtd, 0) - (it.pago || 0);
        for (const x of it.usa) livres[x.r.i] += x.qtd;
        contaUso(it, ate, true);
        for (const p of ps) { p.caso.custo += custo / ps.length; fechaItem(p, it.n, feito, Math.max(0, ate - it.ini - feito)); }
      }
      function termina1(it) {
        solta(it, t);
        for (const p of participantes(it)) {
          if (t >= W) E.vezes[it.n.i]++;
          if (contaCaso(p.caso)) { E.prontos[it.n.i]++; E.elapsed[it.n.i] += t - p.a.t0; }
          if (rastro && rastro.length < op.rastro) rastro.push({ caso: p.caso.id, no: it.n.id, nome: it.n.nome, chegou: p.entrou ?? it.enq, inicio: it.ini, fim: t, recursos: it.usa.map((x) => x.r.nome) });
          p.pronto = true;
          if (p.a.viva && --p.a.faltam === 0) concluir(p.a);
        }
        despachaLogo();
      }
      function encerra(a) {
        a.viva = false;
        for (const r of a.relogios) r.f = null; // evento cancelado não anda o relógio
        a.esc.ativas.delete(a);
        repousa(a.no, a.esc, -1);
        if (contaCaso(a.esc.caso)) E.ativ[a.no.i]++;
        tocados.add(a.esc.caso);
      }
      function concluir(a) {
        const n = a.no, esc = a.esc, caso = esc.caso;
        encerra(a);
        if (n.tipo !== 'tarefa') {
          if (n.tipo === 'espera') esperou(a, t - a.t0);
          caso.custo += n.custoFixo;
          if (t >= W) { E.vezes[n.i]++; E.custo[n.i] += n.custoFixo; }
          if (contaCaso(caso)) { E.prontos[n.i]++; E.elapsed[n.i] += t - a.t0; }
        }
        // Erro, sinal e outras bordas sem relógio: acontecem ao terminar, com a chance informada.
        for (const b of n.bordas) if (b.gatilho !== 'tempo' && sorte(caso, b, 3) * 100 < (b.p.prob || 0)) {
          if (t >= W) E.vezes[b.i]++;
          if (b.interrompe !== false) return sair(b, esc);
          esc.vivos++;
          sair(b, esc);
        }
        sair(n, esc);
      }
      function estoura(a, b) { // passou do prazo
        if (t >= W) E.vezes[b.i]++;
        if (b.interrompe === false) { a.esc.vivos++; tocados.add(a.esc.caso); return sair(b, a.esc); }
        cancela(a);
        encerra(a);
        if (contaCaso(a.esc.caso)) E.cancel[a.no.i]++;
        sair(b, a.esc);
      }
      function cancela(a) {
        const n = a.no;
        if (a.ouve || n.tipo === 'espera') esperou(a, t - a.t0);
        for (const it of a.itens) {
          if (it.pronto) continue;
          if (it.lote) {
            const l = it.lote, primeiro = l.itens[0] === it;
            l.itens.splice(l.itens.indexOf(it), 1);
            it.lote = null;
            esperou(a, t - it.entrou);
            if (primeiro) marcaLote(n, l);
            continue;
          }
          const g = it.grupo || it, varios = g.membros && g.membros.length > 1;
          if (g.ini == null) { // ainda na fila
            esperouFila(g, [it]);
            fechaItem(it, n, 0, 0);
            if (!varios) { if (g.naFila) saiDaFila(g); if (g.ev) g.ev.f = null; }
          } else if (varios) { // sai do lote e paga a parte dele; os outros seguem
            const feito = corrido(g, t), parte = Math.max(0, custoAte(g, t) - g.pago) / g.membros.length;
            it.caso.custo += parte;
            g.pago += parte;
            fechaItem(it, n, feito, Math.max(0, t - g.ini - feito));
          } else if (!g.solto) solta(g, t);
          if (varios) g.membros.splice(g.membros.indexOf(it), 1);
          it.pronto = true;
        }
        for (const e of a.escopos) matar(e);
        despachaLogo();
      }
      function matar(esc) {
        esc.morto = true;
        for (const a of [...esc.ativas]) { cancela(a); encerra(a); }
      }

      // --- chegadas ---
      let idCaso = 0;
      // O pico é uma chegada extra, somada à normal: os clientes de sempre continuam iguais, e a diferença é só o pico.
      const fontes = m.chegadas.flatMap((c, ci) => [{ c, ci, ini: 0, fim: H, fator: op.demanda || 1, base: 0, fraco: op.pico && op.pico.fator < 1 ? op.pico : null }, ...(op.pico && op.pico.fator > 1 ? [{ c, ci: ci + 1000, ini: op.pico.ini, fim: Math.min(H, op.pico.fim), fator: (op.demanda || 1) * (op.pico.fator - 1), base: 1e8 }] : [])]);
      fontes.forEach(({ c, ci, ini, fim, fator, base, fraco }) => {
        let k = 0, meus = 0, resto = 0;
        // O pico começa no meio de um intervalo, não no começo: anda uns 20 intervalos antes dele e usa o que falta do último.
        if (base) for (resto = -(20 + uniforme(sem, rod, -9000 - ci, c.no.h, 0)) * (mediaDe(c.intervalo) / fator); resto <= 0;) { const w = valor(c.intervalo, uniforme(sem, rod, -9001 - ci, c.no.h, k++)) / fator; resto += w > 0 ? w : mediaDe(c.intervalo) / fator; }
        const agenda = (de) => {
          const w = resto || valor(c.intervalo, uniforme(sem, rod, -1 - ci, c.no.h, k++)) / fator;
          resto = 0;
          const q = c.cal ? c.cal.somar(c.cal.abre(de), w) : de + w;
          if (q > fim || (op.maxCasos && idCaso >= op.maxCasos)) return;
          ag.por(q, () => {
            const some = fraco && t >= fraco.ini && t < fraco.fim && uniforme(sem, rod, -5000 - ci, c.no.h, k) >= Math.max(0, fraco.fator);
            if (!some) for (let i = 0; i < c.juntos && !(op.maxCasos && idCaso >= op.maxCasos); i++) {
              const caso = { id: idCaso++, sorte: base + ci * 1e6 + meus++, t0: t, raizes: 1, vis: new Map(), caixa: new Map(), ouvindo: new Map(), trabalho: 0, fila: 0, fora: 0, espera: 0, sinc: 0, custo: 0, fim: '', escopos: [] };
              casos[caso.id] = caso;
              mudaDentro(1);
              if (contaCaso(caso)) chegaram++;
              if (t >= W) chegaramJ++;
              caso.escopos.push(abreEscopo(caso, null, null, [c.no]));
            }
            agenda(t);
          });
        };
        agenda(ini);
      });
      let ultSerie = 0;
      const grade = [], G = op.grade, ateGrade = (x) => { if (G) while (G.ini + grade.length * G.passo < x && G.ini + grade.length * G.passo <= H) grade.push(dentro); };
      const anota = () => { while (ultSerie * passoSerie <= t && serie.length < 1000) { serie.push(dentro); ultSerie++; } };

      const teto = op.esvaziar ? H * 50 + 1e6 : H;
      let cortado = '';
      while (!ag.vazia && ag.proximo() <= teto) {
        if (!ag.topo().f) { ag.tirar(); continue; }
        const prox = ag.proximo();
        while (ultSerie * passoSerie < prox && serie.length < 1000) { serie.push(dentro); ultSerie++; }
        ateGrade(prox);
        const e = ag.tirar();
        t = e.t;
        const f = e.f;
        e.f = null;
        f();
        correr();
        while (pedido) { pedido = false; despacha(); correr(); }
        if (++eventos > limite) { cortado = 'eventos'; break; }
        if (dentro > maxAbertos) { cortado = 'abertos'; break; }
      }
      const fimT = op.esvaziar || cortado ? t : H;
      t = fimT;
      if (cortado && !(livra && livra.size) && t <= W + (H - W) * 0.05) { const e = new Error(cortado === 'abertos' ? 'Chega muito mais do que a equipe dá conta: a fila passou de 50 mil casos antes de dar para medir.' : 'São casos demais para simular. Meça menos semanas.'); e.lista = [e.message]; e.estourou = cortado === 'abertos'; throw e; }
      anota();
      ateGrade(Infinity);
      mudaDentro(0);
      for (const n of m.nos) mudaFila(n, 0);
      for (const r of m.recursos) mudaFilaR(r, 0);
      // O que ficou pela metade no fim: conta o trabalho já feito e aponta quem está preso.
      const vistos = new Set();
      let presos = 0;
      const abertos = casos.filter(Boolean);
      // Está preso quem não tem mais nada que possa andar: nem fila, nem trabalho, nem relógio correndo.
      const anda = (esc) => !esc.morto && [...esc.ativas].some((a) => a.relogios.some((x) => x.f) || (a.no.tipo !== 'sub' && !a.ouve) || [...a.escopos].some(anda));
      for (const c of abertos) {
        const preso = !c.escopos.some(anda);
        const varre = (esc) => {
          for (const a of esc.ativas) {
            for (const it of a.itens) { const g = it.grupo || it; if (g.ini != null && !g.solto && !vistos.has(g)) { vistos.add(g); contaUso(g, fimT, false); } }
            for (const x of a.escopos) varre(x);
          }
          if (preso) for (const [p, q] of esc.pos) if (q > 0 && m.nos[p].tipo !== 'sub') E.presos[p]++;
        };
        c.escopos.forEach((e) => !e.morto && varre(e));
        if (preso) presos++;
      }
      // Quem ainda está na fila também esperou.
      for (const n of esperando) for (let k = filas[n.i].c; k < filas[n.i].v.length; k++) { const it = filas[n.i].v[k]; if (!it.naFila) continue; const ab = entre(n.qualquer ? null : n.calReq, it.enq, fimT) * participantes(it).length; E.filaJ[n.i] += ab; if (it.culpado && (!livra || !livra.has(n.i))) R.fila[it.culpado.r.i] += ab; }
      // Prazo: vale quem chegou com tempo de cumprir. Quem segue aberto depois do prazo conta como atrasado.
      let noPrazo = 0, comPrazo = 0;
      if (op.meta > 0) {
        const ate = op.esvaziar && !cortado ? Infinity : fimT - op.meta;
        ciclos.forEach((c, i) => { if (nasceu[i] <= ate) { comPrazo++; if (c <= op.meta + EPS) noPrazo++; } });
        for (const c of abertos) if (contaCaso(c) && c.t0 <= ate) comPrazo++;
      }
      const dur = Math.max(EPS, fimT - W);
      const disp = m.recursos.map((r) => entre(r.cal, W, fimT) * r.qtd);
      return {
        dur, chegaram, chegaramJ, terminaram, terminaramJ, abertos: abertos.length, presos, noPrazo, comPrazo, ciclos, custoCasos, soma, fins, cortado, eventos, naFilaTot,
        wip: areaDentro / dur, wipMax: picoDentro, serie, areaJ, areaN, grade, passoSerie, rastro, passou,
        E, R, disp, pago: disp.map((x, i) => (((cortado ? ((m.recursos[i].cal ? m.recursos[i].cal.total : SEMANA) * m.recursos[i].qtd * dur) / SEMANA : x) + R.extra[i]) / 60) * m.recursos[i].custoHora + R.usos[i] * m.recursos[i].custoUso),
      };
    }

    // ---------- Estatística ----------
    const T975 = [0, 12.7062, 4.3027, 3.1824, 2.7764, 2.5706, 2.4469, 2.3646, 2.306, 2.2622, 2.2281, 2.201, 2.1788, 2.1604, 2.1448, 2.1314, 2.1199, 2.1098, 2.1009, 2.093, 2.086, 2.0796, 2.0739, 2.0687, 2.0639, 2.0595, 2.0555, 2.0518, 2.0484, 2.0452, 2.0423];
    const tStudent = (gl) => (gl <= 0 ? NaN : gl <= 30 ? T975[gl] : 1.95996 + 2.3722 / gl + 2.8225 / (gl * gl) + 2.5559 / gl ** 3);
    /** Média e margem de 95% entre rodadas. */
    function resumo(v) {
      const x = v.filter((a) => Number.isFinite(a)), n = x.length;
      if (!n) return { media: NaN, margem: NaN, n: 0 };
      const media = x.reduce((s, a) => s + a, 0) / n;
      if (n < 2) return { media, margem: NaN, n };
      const dp = Math.sqrt(x.reduce((s, a) => s + (a - media) ** 2, 0) / (n - 1));
      return { media, margem: (tStudent(n - 1) * dp) / Math.sqrt(n), n };
    }
    const quantil = (ord, p) => { if (!ord.length) return NaN; const i = (ord.length - 1) * p, a = Math.floor(i); return ord[a] + (ord[Math.min(a + 1, ord.length - 1)] - ord[a]) * (i - a); };

    const PADRAO = { duracao: 4 * SEMANA, aquecimento: SEMANA, rodadas: 10, semente: 1 };

    /** Várias rodadas independentes, resumidas. */
    function simular(grafo, dados, op = {}, progresso) {
      const m = preparar(grafo, dados), o = { ...PADRAO, ...((dados && dados.execucao) || {}), ...op };
      o.rodadas = Math.max(1, Math.floor(o.rodadas) || 1);
      if (!(o.duracao > o.aquecimento)) { const e = new Error('O tempo medido precisa ser maior que o aquecimento.'); e.lista = [e.message]; throw e; }
      const rs = [];
      for (let k = 0; k < o.rodadas; k++) { rs.push(rodada(m, { ...o, rodada: k })); if (progresso) progresso((k + 1) / o.rodadas); }
      return resumir(m, rs, o);
    }
    function resumir(m, rs, o) {
      const de = (f) => resumo(rs.map(f)), div = (a, b) => (b > 0 ? a / b : NaN);
      const ords = rs.map((r) => r.ciclos.slice().sort((a, b) => a - b));
      const semanas = (r) => r.dur / SEMANA;
      const todos = [].concat(...ords.map((x) => (x.length > 20000 ? x.filter((_, i) => i % Math.ceil(x.length / 20000) === 0) : x))).sort((a, b) => a - b);
      const casosDe = (r) => Math.max(1, r.terminaram);
      const elementos = {}, recursos = [], fluxos = {}, fins = Object.create(null);
      const filaTotal = rs.reduce((s, r) => s + r.E.filaJ.reduce((a, b) => a + b, 0), 0);
      for (const n of m.nos) {
        const i = n.i;
        elementos[n.id] = {
          nome: n.nome, tipo: n.tipo,
          vezes: de((r) => r.E.vezes[i] / semanas(r)), vezesPorCaso: de((r) => div(r.E.entradas[i], r.chegaramJ)),
          fila: de((r) => div(r.E.fila[i], r.E.itens[i])), fora: de((r) => div(r.E.fora[i], r.E.itens[i])), filaMax: Math.max(...rs.map((r) => r.E.filaMax[i])),
          servico: de((r) => div(r.E.servico[i], r.E.itens[i])), espera: de((r) => div(r.E.espera[i], r.E.ativ[i])), sinc: de((r) => div(r.E.sinc[i], r.E.juntas[i])), total: de((r) => div(r.E.elapsed[i], r.E.prontos[i])),
          naFila: de((r) => r.E.area[i] / r.dur), naFilaMax: Math.max(...rs.map((r) => r.E.pico[i])), custo: de((r) => r.E.custo[i] / semanas(r)),
          desistiu: de((r) => div(r.E.cancel[i], r.E.ativ[i])), parteDaFila: filaTotal ? rs.reduce((s, r) => s + r.E.filaJ[i], 0) / filaTotal : 0, presos: rs.reduce((s, r) => s + r.E.presos[i], 0),
        };
      }
      const filaR = rs.reduce((s, r) => s + r.R.fila.reduce((a, b) => a + b, 0), 0);
      for (const x of m.recursos) {
        const i = x.i;
        recursos.push({
          id: x.id, nome: x.nome, qtd: x.qtd, uso: de((r) => div(r.R.ocupado[i] - r.R.extra[i], r.disp[i])), extra: de((r) => r.R.extra[i] / 60 / semanas(r)), horas: de((r) => r.R.ocupado[i] / 60 / semanas(r)),
          disponivel: de((r) => r.disp[i] / 60 / semanas(r)), naFila: de((r) => r.R.area[i] / r.dur), naFilaMax: Math.max(...rs.map((r) => r.R.pico[i])), parteDaFila: filaR ? rs.reduce((s, r) => s + r.R.fila[i], 0) / filaR : 0,
          custoUsado: de((r) => r.R.custo[i] / semanas(r)), custoPago: de((r) => r.pago[i] / semanas(r)),
        });
      }
      for (const f of m.fluxos) fluxos[f.id] = de((r) => r.passou[f.i] / semanas(r));
      for (const r of rs) for (const k in r.fins) fins[k] = (fins[k] || 0) + r.fins[k];
      const totFins = Object.values(fins).reduce((a, b) => a + b, 0);
      const tempo = (k) => de((r) => r.soma[k] / casosDe(r));
      const nS = Math.min(...rs.map((r) => r.serie.length));
      const total = tempo('trabalho').media + tempo('fila').media + tempo('fora').media + tempo('espera').media + tempo('sinc').media;
      return {
        rodadas: rs.length, op: { duracao: o.duracao, aquecimento: o.aquecimento, semente: o.semente, demanda: o.demanda || 1, meta: o.meta || 0 }, avisos: m.avisos,
        ciclo: de((r) => div(r.ciclos.reduce((a, b) => a + b, 0), r.ciclos.length)), mediana: resumo(ords.map((x) => quantil(x, 0.5))), p90: resumo(ords.map((x) => quantil(x, 0.9))), p95: resumo(ords.map((x) => quantil(x, 0.95))),
        min: todos.length ? todos[0] : NaN, max: todos.length ? Math.max(...ords.map((x) => (x.length ? x[x.length - 1] : -Infinity))) : NaN, histograma: histograma(todos),
        chegam: de((r) => r.chegaramJ / semanas(r)), terminam: de((r) => r.terminaramJ / semanas(r)), completos: de((r) => div(r.terminaram, r.chegaram)), abertos: de((r) => r.abertos), presos: rs.reduce((s, r) => s + r.presos, 0),
        wip: de((r) => r.wip), wipMax: Math.max(...rs.map((r) => r.wipMax)), noPrazo: o.meta > 0 ? de((r) => div(r.noPrazo, r.comPrazo)) : null,
        custoCaso: de((r) => div(r.custoCasos, r.terminaram)), custoSemana: { usado: de((r) => r.E.custo.reduce((a, b) => a + b, 0) / semanas(r)), pago: de((r) => r.pago.reduce((a, b) => a + b, 0) / semanas(r)) },
        partes: { trabalho: tempo('trabalho'), fila: tempo('fila'), fora: tempo('fora'), espera: tempo('espera'), sinc: tempo('sinc') }, eficiencia: total ? tempo('trabalho').media / total : NaN,
        elementos, recursos, fluxos, fins: Object.fromEntries(Object.entries(fins).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, v / totFins])),
        serie: Array.from({ length: nS }, (_, i) => [i * rs[0].passoSerie, rs.reduce((s, r) => s + r.serie[i], 0) / rs.length]), cortado: rs.some((r) => r.cortado), cresce: cresce(m, rs, o), grade: o.grade ? Array.from({ length: Math.min(...rs.map((r) => r.grade.length)) }, (_, i) => rs.reduce((s, r) => s + r.grade[i], 0) / rs.length) : null,
        rastro: rs[0].rastro, amostras: { ciclo: rs.map((r) => div(r.ciclos.reduce((a, b) => a + b, 0), r.ciclos.length)), p90: ords.map((x) => quantil(x, 0.9)), custo: rs.map((r) => div(r.custoCasos, r.terminaram)), terminam: rs.map((r) => r.terminaramJ / semanas(r)), noPrazo: rs.map((r) => (o.meta > 0 ? div(r.noPrazo, r.comPrazo) : NaN)) },
      };
    }
    /** Casos que chegam por semana, na média. */
    const chegamPorSemana = (m) => m.chegadas.reduce((s, c) => s + ((c.cal ? c.cal.total : SEMANA) / mediaDe(c.intervalo)) * c.juntos, 0);
    /** A fila cresce sem parar? Uma simulação longa só para isso: compara a gente esperando no segundo quarto e no último quarto
        do período. Cada quarto dura mais que o caso mais demorado e vários ciclos de chegada, para não confundir processo enchendo com fila crescendo. */
    function prova(m, o, f) {
      const porSem = chegamPorSemana(m) * f;
      if (!(porSem > 0) || !m.recursos.length) return { cresce: false, quem: null };
      const base = { ...o, demanda: f, pico: null, rastro: 0, rodada: 0, aquecimento: 0, esvaziar: false, maxEventos: 2e7, maxAbertos: 2e5 };
      // Passo em que quem espera demais vai embora: a fila dele nunca passa de chegada x paciência, então não conta como fila que cresce.
      const bordas = m.nos.filter((b) => b.tipo === 'borda' && b.gatilho === 'tempo' && b.interrompe !== false && b.p.tempo), alcanca = (b) => { const v = new Set(), q = [b]; while (q.length) for (const f of q.pop().saidas) if (!v.has(f.b)) { v.add(f.b); q.push(f.b); } return v; };
      const pai = (k) => m.nos.find((x) => x.id === k.pai), comGente = m.nos.filter((k) => k.tipo === 'tarefa' && k.req.length), acima = (k) => { const v = []; for (let x = k; x; x = x.pai && pai(x)) v.push(x); return v; };
      const caminhos = new Map(bordas.map((b) => [b, alcanca(b)])), sai = (k) => acima(k).some((x) => bordas.some((b) => x.bordas.includes(b) && !caminhos.get(b).has(x)));
      const livra = new Set(comGente.filter(sai).map((k) => k.i)), resto = comGente.filter((k) => !livra.has(k.i));
      if (!resto.length) return { cresce: false, quem: null };
      base.livra = livra;
      // A paciência só alonga a prova quando quem desiste volta ou passa por outro trabalho, ou quando a mesma equipe faz os dois.
      const volta = m.nos.some((x) => (x.bordas || []).some((b) => caminhos.has(b) && caminhos.get(b).has(x)));
      const passaPor = (b) => [...caminhos.get(b)].some((x) => resto.some((k) => acima(k).includes(x))), mesma = comGente.some((k) => livra.has(k.i) && k.req.some((x) => resto.some((y) => y.req.some((z) => z.r === x.r))));
      const paciencia = Math.max(0, ...bordas.filter((b) => mesma || passaPor(b)).map((b) => mediaDe(b.p.tempo)));
      const solto = rodada(m, { ...base, semLimite: true, maxCasos: 2000, duracao: 1e9, esvaziar: true, maxAbertos: Infinity }), demora = Math.max(paciencia, ...solto.ciclos.slice(0, 300));
      const tarefas = m.nos.filter((n) => n.tipo === 'tarefa' && n.req.length && !livra.has(n.i) && solto.E.itens[n.i] > 0), parte = Math.max(0.03, Math.min(1, ...tarefas.map((n) => solto.E.itens[n.i] / solto.chegaram))) ** 0.7;
      const raro = Math.max(...m.chegadas.map((c) => mediaDe(c.intervalo) * (c.cal ? SEMANA / c.cal.total : 1)));
      const cabe = Math.max(4 * SEMANA, (1.2e7 / Math.max(1, solto.eventos / solto.chegaram) / porSem) * SEMANA); // semanas que cabem no teto de eventos
      const periodo = (casos) => Math.min(cabe, 4 * SEMANA * Math.ceil(Math.max(1, ((casos / porSem) * SEMANA) / (4 * SEMANA), (8 * demora) / (4 * SEMANA), (20 * raro) / (4 * SEMANA)) - 1e-9));
      const mede = (H) => {
        let r;
        try { r = rodada(m, { ...base, duracao: H, prova: true }); } catch (e) { if (e.estourou) return { cresce: true, quem: null, eventos: Infinity }; throw e; }
        const quem = m.recursos.reduce((a, x) => (r.R.fila[x.i] > r.R.fila[a] ? x.i : a), 0);
        const total = !r.cortado && (r.areaJ[1] - r.areaJ[0]) / (H / 4) > 0.02 * (r.chegaram / 2);
        const sobe = r.cortado ? [] : tarefas.filter((n) => r.E.itens[n.i] > 200 && (r.areaN[1][n.i] - r.areaN[0][n.i]) / (H / 4) > Math.max(6, 0.03 * (r.E.itens[n.i] / 2)));
        return { cresce: r.cortado === 'abertos' ? r.naFilaTot > 0.02 * r.chegaram : sobe.length > 0 || total, claro: total || r.cortado === 'abertos',
          espera: !!r.cortado || tarefas.some((n) => r.areaN[1][n.i] / (H / 4) > 0.01 * r.E.itens[n.i]), quem, eventos: r.eventos };
      };
      // Passo por onde passa pouca gente precisa de um período maior. Começa pelo curto: se a fila já cresce às claras, ou se
      // nenhum passo tem 1% dos casos dele esperando no fim (a que cresce teria mais), a resposta é a mesma.
      let H = periodo(6000), x = mede(H);
      if (parte < 1 && periodo(6000 / parte) > H && (x.cresce ? !x.claro : x.espera)) { H = periodo(6000 / parte); x = mede(H); }
      // Com desistência, a fila pode só estar enchendo devagar: confirma num período bem maior, quando dá para simular.
      // Se quem desiste volta ao mesmo passo, não confirma: cada volta gera mais trabalho e a conta não termina.
      return x.cresce && paciencia && !volta && 6 * x.eventos < 2e6 && 6 * H <= cabe ? mede(6 * H) : x;
    }
    const cresce = (m, rs, o) => (o.semProva ? null : rs.some((r) => r.cortado === 'abertos') || (!o.esvaziar && prova(m, o, o.demanda || 1).cresce));
    /** Até quanto a demanda pode crescer, medido com a prova longa. conta: o limite do cálculo, em torno do qual procura.
        ate: se a fila não crescer nem com este movimento, não há limite. */
    function limiteMedido(m, o, D, conta, paraCima, ate) {
      let lo = 0, hi = Infinity, quem = null;
      const passa = (f) => { const p = prova(m, o, D * f); if (p.cresce) { hi = f; quem = p.quem ?? quem; } else lo = f; return !p.cresce; };
      if (passa(conta * 0.98)) {
        if (!paraCima) return null; // o cálculo já é o teto
        // Hora extra e horário próprio podem render muito mais que a conta: sobe até a fila crescer, mais depressa depois de 4 vezes.
        for (let f = conta * 1.2; passa(Math.min(f, ate)); f *= f < conta * 4 ? 1.3 : 2) if (f >= ate) return { limite: Infinity, quem };
      } else for (let f = conta * 0.75; f > conta * 0.02 && !passa(f); f *= 0.75);
      while (lo > 0 && hi / lo > 1.04) passa(Math.sqrt(lo * hi));
      return { limite: lo > 0 ? Math.sqrt(lo * hi) : hi, quem };
    }
    function histograma(ord, n = 24) {
      if (!ord.length) return [];
      const a = ord[0], b = quantil(ord, 0.99), L = (b - a) / n || 1, h = Array.from({ length: n }, (_, i) => ({ de: a + i * L, ate: a + (i + 1) * L, q: 0 }));
      for (const x of ord) h[Math.min(n - 1, Math.floor((x - a) / L))].q++;
      return h.map((x) => ({ ...x, q: x.q / ord.length }));
    }

    // ---------- Perguntas prontas ----------
    /** Conta da capacidade. O sorteio decide só os caminhos (quantas vezes cada caso passa em cada passo); o resto é conta. */
    function contaCapacidade(grafo, dados, op = {}) {
      const m = preparar(grafo, dados), o = { ...PADRAO, ...((dados && dados.execucao) || {}), ...op };
      const D = o.demanda || 1, caminhos = (f, casos) => rodada(m, { ...o, semLimite: true, maxCasos: casos, duracao: 1e9, aquecimento: 0, esvaziar: true, rodada: 0, pico: null, demanda: f, rastro: 0, maxAbertos: Infinity });
      let r = caminhos(D, op.casos || 6000);
      // Passo raro pede mais casos para a frequência dele não depender da sorte.
      if (!op.casos && m.nos.some((k) => k.tipo === 'tarefa' && k.req.length && r.E.itens[k.i] > 0 && r.E.itens[k.i] < 200)) r = caminhos(D, 40000);
      const n = Math.max(1, r.chegaram), chegam = chegamPorSemana(m) * D;
      const horas = (c) => (c ? c.total : SEMANA), cheio = (x, i) => (x.E.grupos[i] ? x.E.noGrupo[i] / x.E.grupos[i] : 1);
      const passos = m.nos.filter((k) => k.tipo === 'tarefa' && k.req.length && r.E.itens[k.i]).map((k) => {
        const i = k.i, exato = !k.multi && !r.E.cancel[i] && k.p.tempo && r.E.itens[i] === r.E.prontos[i];
        return { k, trab: (exato ? r.E.itens[i] * mediaDe(k.p.tempo) : r.E.servico[i]) / n, vagas: k.qualquer ? 0 : Math.min(...k.req.map((x) => Math.floor(x.r.qtd / x.qtd))) };
      });
      // Quantos casos vão juntos em cada lote depende do movimento: mede em alguns níveis e liga os pontos.
      const comLote = passos.filter((p) => p.k.lote), GRADE = [0.25, 0.5, 1, 1.5, 2, 3, 4, 6, 9];
      const medidos = comLote.some((p) => p.k.lote.max < Infinity) ? GRADE.map((f) => (f === 1 ? r : caminhos(D * f, Math.min(3000, op.casos || 3000)))) : null;
      const tamanho = (p, f) => {
        if (!p.k.lote) return 1;
        if (p.k.lote.max === Infinity) return p.k.lote.tamanho;
        const i = GRADE.findIndex((g) => g >= f), v = (j) => cheio(medidos[j], p.k.i);
        if (i === 0) return v(0);
        const a = i < 0 ? GRADE.length - 2 : i - 1, y = v(a) + ((v(a + 1) - v(a)) * (f - GRADE[a])) / (GRADE[a + 1] - GRADE[a]);
        return Math.min(p.k.lote.tamanho, Math.max(1, y));
      };
      // Passos que nunca podem correr ao mesmo tempo, porque disputam as mesmas pessoas: o tempo deles se soma.
      const sozinhos = passos.filter((p) => p.vagas === 1);
      const briga = (p, q) => p !== q && p.k.req.some((x) => q.k.req.some((y) => y.r === x.r && x.qtd + y.qtd > x.r.qtd));
      const grupos = [];
      let folego = 3000;
      (function junta(R, P, X) { // conjuntos em que todos brigam com todos
        if (folego-- <= 0) return;
        if (!P.length && !X.length) { if (R.length) grupos.push(R); return; }
        const piv = P.concat(X).reduce((a, b) => (P.filter((q) => briga(q, b)).length > P.filter((q) => briga(q, a)).length ? b : a));
        for (const v of P.filter((q) => !briga(q, piv))) { junta([...R, v], P.filter((q) => briga(q, v)), X.filter((q) => briga(q, v))); P = P.filter((q) => q !== v); X = [...X, v]; }
      })([], sozinhos, []);
      const uniao = (cs) => {
        if (cs.some((c) => !c)) return SEMANA;
        let tot = 0, fim = -1;
        for (const [a, b] of cs.flatMap((c) => c.faixas).sort((x, y) => x[0] - y[0])) { if (b > fim) { tot += b - Math.max(a, fim); fim = b; } }
        return tot;
      };
      // Dentro de cada conjunto, também vale para os de janela mais curta sozinhos.
      const porJanela = (g) => { const o2 = g.slice().sort((a, b) => horas(a.k.calReq) - horas(b.k.calReq)); return o2.map((_, i) => o2.slice(0, i + 1)); };
      const juntos = grupos.flatMap(porJanela).map((ps) => ({ ps, h: uniao(ps.map((p) => p.k.calReq)) }));
      // Mesmo pedido (2 de 5, por exemplo): só cabem tantos de cada vez.
      const iguais = new Map();
      for (const p of passos) if (p.vagas > 1) { const c = p.k.req.map((x) => x.r.i + ':' + x.qtd).sort().join(); if (!iguais.has(c)) iguais.set(c, []); iguais.get(c).push(p); }
      for (const ps of [...iguais.values()].flatMap(porJanela)) juntos.push({ ps, h: uniao(ps.map((p) => p.k.calReq)) * ps[0].vagas });
      /** Parte da capacidade de cada equipe pedida com a demanda multiplicada por f. */
      function cargas(f) {
        const carga = m.recursos.map(() => 0), minutos = m.recursos.map(() => 0), livre = [], tempo = new Map();
        for (const p of passos) {
          const t = p.trab / tamanho(p, f);
          tempo.set(p, t);
          if (p.k.qualquer) { livre.push([p.k.req.filter((x) => x.r.qtd >= x.qtd), t]); continue; }
          for (const x of p.k.req) { minutos[x.r.i] += t * x.qtd; carga[x.r.i] += (chegam * f * t * x.qtd) / (horas(x.r.cal) * x.r.qtd); }
        }
        // "Qualquer um deles": o trabalho vai aos poucos para a equipe mais folgada.
        for (let parte = 0; parte < (livre.length ? 200 : 0); parte++) for (const [ops, t] of livre) {
          const x = ops.reduce((a, b) => (carga[b.r.i] + (t * b.qtd) / horas(b.cal) / b.r.qtd < carga[a.r.i] + (t * a.qtd) / horas(a.cal) / a.r.qtd - 1e-15 ? b : a));
          minutos[x.r.i] += (t * x.qtd) / 200;
          carga[x.r.i] += (chegam * f * t * x.qtd) / 200 / (horas(x.cal) * x.r.qtd);
        }
        const com = m.recursos.map(() => null);
        for (const { ps, h } of juntos) {
          const v = (chegam * f * ps.reduce((s, p) => s + tempo.get(p), 0)) / h, eq = [...new Set(ps.flatMap((p) => p.k.req.map((x) => x.r)))];
          for (const x of eq) if (v > carga[x.i] + 1e-9 && (ps.length === 1 || ps.filter((p) => p.k.req.some((y) => y.r === x)).length > 1)) { carga[x.i] = v; com[x.i] = eq.filter((y) => y !== x).map((y) => y.nome); }
        }
        return { carga, minutos, com };
      }
      const limiteDe = (i) => { // quanto a demanda pode ser multiplicada até esta equipe lotar
        const c = cargas(1).carga[i];
        if (!(c > 0)) return Infinity;
        if (!comLote.length && !passos.some((p) => p.k.qualquer)) return 1 / c;
        let a = 0, b = 1;
        while (cargas(b).carga[i] < 1 && b < 1e6) { a = b; b *= 2; }
        for (let k = 0; k < 40; k++) { const x = (a + b) / 2; if (cargas(x).carga[i] < 1) a = x; else b = x; }
        return b;
      };
      const u = cargas(1);
      let lista = m.recursos.map((x) => ({ id: x.id, nome: x.nome, qtd: x.qtd, minutosPorCaso: u.minutos[x.i], carga: u.carga[x.i], limite: limiteDe(x.i), junto: u.com[x.i] }));
      const conta = Math.min(Infinity, ...lista.map((x) => x.limite)), extra = o.fimDoTurno === 'termina' && (m.recursos.some((x) => x.cal) || passos.some((p) => p.k.cal));
      // Quem espera pode ir embora: a fila para de crescer sozinha, mesmo sem dar conta de todos.
      const desiste = m.nos.some((b) => b.tipo === 'borda' && b.gatilho === 'tempo' && b.interrompe !== false);
      // Passos que disputam as mesmas pessoas ou têm horário próprio: a conta é só o teto. Com hora extra, desistência ou
      // "qualquer" com horário próprio, pode ser pouco. Nesses casos quem decide é a simulação longa.
      const teto = passos.some((p) => !p.k.qualquer && (p.k.req.length > 1 || p.k.cal || p.k.req.some((x) => x.qtd > 1))), folgada = extra || desiste || passos.some((p) => p.k.qualquer && p.k.cal);
      // Sem desistência a fila sempre cresce em algum ponto. Com ela, pode não crescer nunca, mas só se quem desiste for o gargalo:
      // vale o movimento que lotaria toda equipe mesmo trabalhando 24 horas, até onde dá para simular (250 mil casos por semana).
      const semParar = Math.max(0, ...m.recursos.filter((x) => u.minutos[x.i] > 0).map((x) => (SEMANA * x.qtd) / (chegam * u.minutos[x.i])));
      const umaVez = Math.max(0, ...m.nos.filter((k) => k.tipo === 'tarefa' && k.req.length && k.p.tempo).map((k) => ({ k })).flatMap((p) => p.k.req.map((x) => (SEMANA * x.r.qtd) / (chegam * x.qtd * Math.max(EPS, mediaDe(p.k.p.tempo))))));
      const ate = desiste ? Math.max(conta * 4, 1.2, Math.min(Math.max(semParar * 1.05, umaVez * 2), 2.5e5 / chegam)) : 1e6;
      const achado = op.fino !== false && conta < 1e6 && (teto || folgada) ? limiteMedido(m, o, D, conta, folgada, ate) : null;
      const culpa = achado && achado.quem != null ? m.recursos[achado.quem].id : null;
      if (achado) lista = lista.map((x, i) => { const limite = i === achado.quem ? achado.limite : Math.max(x.limite, achado.limite); return { ...x, limite, carga: limite === x.limite ? x.carga : 1 / limite, ...(limite === Infinity && !extra ? { atendeTodos: chegam * x.limite, cargaTodos: x.carga } : {}) }; });
      lista = lista.map((x) => ({ ...x, porSemana: x.limite < 1e6 ? chegam * x.limite : Infinity })).sort((a, b) => a.limite - b.limite || (b.id === culpa) - (a.id === culpa) || b.carga - a.carga);
      const ord = r.ciclos.slice().sort((a, b) => a - b), fatorLimite = lista.length ? lista[0].limite : Infinity;
      /** Quanto do limite a demanda f usa: 1 é o ponto em que a fila passa a crescer. */
      const teorico = (f) => Math.max(achado ? f / achado.limite : 0, achado && folgada ? 0 : Math.max(0, ...cargas(f).carga));
      // Com desistência antes do gargalo, bem acima do limite a fila pode voltar a não crescer: confirma no próprio movimento.
      const usa = (f) => { const v = teorico(f); return desiste && achado && v >= 1 - 1e-9 && !prova(m, o, D * f).cresce ? 0.99 : v; };
      return { usa, res: { desistemLivre: Object.fromEntries(m.nos.filter((k) => r.E.cancel[k.i]).map((k) => [k.id, r.E.cancel[k.i] / r.E.ativ[k.i]])), chegam, medido: !!achado, incerto: teto || folgada, extra, desiste, semPerda: extra ? NaN : chegam * conta, fatorConta: conta, recursos: lista, fatorLimite, limite: fatorLimite < 1e6 ? chegam * fatorLimite : Infinity, semFila: { media: ord.reduce((a, b) => a + b, 0) / Math.max(1, ord.length), p90: quantil(ord, 0.9) } } };
    }
    const capacidade = (grafo, dados, op) => contaCapacidade(grafo, dados, op).res;
    const enxuto = (r) => ({ ciclo: r.ciclo, p90: r.p90, terminam: r.terminam, chegam: r.chegam, completos: r.completos, wip: r.wip, wipMax: r.wipMax, noPrazo: r.noPrazo, custoCaso: r.custoCaso, custoPago: r.custoSemana.pago, abertos: r.abertos, cresce: r.cresce, recursos: r.recursos.map((x) => ({ id: x.id, nome: x.nome, qtd: x.qtd, uso: x.uso, naFila: x.naFila, parteDaFila: x.parteDaFila })), serie: r.serie, cortado: r.cortado });

    /** Gente indo embora por causa da fila: o que passa da desistência que haveria mesmo sem fila nenhuma. */
    const perdeNaFila = (r, livre) => Object.entries(r.elementos).some(([id, x]) => (x.tipo === 'tarefa' || x.tipo === 'sub') && x.desistiu.media - (livre[id] || 0) >= 0.05);
    /** O processo dá conta? usa: parte do limite que a demanda ocupa. Uma resposta só para todas as telas. */
    function situacao(r, usa, livre = {}) {
      if (!r || usa >= 1 - 1e-9) return 'saturado';
      return usa > 0.85 || perdeNaFila(r, livre) || r.recursos.some((x) => x.uso.media > 0.85) ? 'apertado' : 'folga';
    }
    const tenta = (f) => { try { return f(); } catch (e) { if (!e.estourou) throw e; return null; } };
    /** Simulação, capacidade e situação de um cenário. */
    function avaliar(grafo, dados, op = {}, progresso) {
      const { usa, res: cap } = contaCapacidade(grafo, dados, op), r = tenta(() => simular(grafo, dados, { ...op, semProva: true }, progresso)), estado = situacao(r, usa(1), cap.desistemLivre);
      if (r) r.cresce = estado === 'saturado';
      return { r, cap, estado };
    }
    /** Aumenta a demanda por degraus até o processo não dar conta. Sem degraus, escolhe em torno do limite. */
    function carga(grafo, dados, op = {}, progresso) {
      const { usa, res: cap } = contaCapacidade(grafo, dados, { ...op, demanda: 1 }), pontos = [];
      const L = cap.fatorLimite < 1e6 ? cap.fatorLimite : cap.fatorConta < 1e6 ? cap.fatorConta : null;
      const perto = L ? [0.4, 0.6, 0.75, 0.85, 0.93, 1, 1.15, 1.35].map((x) => x * L) : [0.5, 1, 2, 4, 8];
      const degraus = op.degraus || [...new Set([1, ...perto.filter((x) => Math.abs(x - 1) > 0.04 * Math.max(1, L || 1))].map((x) => Number(x.toPrecision(4))))].sort((a, b) => a - b);
      const nada = { media: NaN, margem: NaN, n: 0 };
      degraus.forEach((f, i) => {
        // O degrau que cai no próprio limite conta como limite, apesar do arredondamento.
        const u = L && Math.abs(f - L) < 6e-4 * L && L === cap.fatorLimite ? 1 : usa(f), r = tenta(() => simular(grafo, dados, { ...op, demanda: f, semProva: true }, (p) => progresso && progresso((i + p) / degraus.length)));
        const estado = situacao(r, u, cap.desistemLivre), mais = r && r.recursos.reduce((a, b) => (b.uso.media > (a ? a.uso.media : -1) ? b : a), null);
        const base = r ? enxuto(r) : { ciclo: nada, p90: nada, terminam: nada, chegam: { ...nada, media: cap.chegam * f }, completos: nada, wip: nada, wipMax: NaN, noPrazo: null, custoCaso: nada, custoPago: nada, abertos: nada, recursos: [], serie: [], cortado: true };
        pontos.push({ ...base, fator: f, estado, carga: u, cresce: estado === 'saturado', gargalo: mais ? mais.nome : cap.recursos[0] && cap.recursos[0].nome, usoMax: mais ? mais.uso.media : 1 });
      });
      return { capacidade: cap, pontos, fatorLimite: cap.fatorLimite < 1e6 ? cap.fatorLimite : Infinity };
    }
    /** Pico de movimento: quanto a fila cresce e quanto tempo leva para voltar ao normal. */
    function pico(grafo, dados, op = {}, progresso) {
      const p = op.pico, H = ({ ...PADRAO, ...((dados && dados.execucao) || {}), ...op }).duracao, dura = p.fim - p.ini;
      // Mede em passos de até 5 minutos em volta do pico: a série do gráfico é grossa demais e o pico sumiria nela.
      let passo = dura / Math.max(48, Math.ceil(dura / 5));
      passo *= Math.max(1, Math.ceil((H - p.ini) / passo / 20000));
      const antes = Math.min(Math.floor(p.ini / passo), Math.ceil(2880 / passo)), o = { ...op, semProva: true, grade: { ini: p.ini - antes * passo, passo } };
      const base = simular(grafo, dados, { ...o, pico: null }, (x) => progresso && progresso(x / 2)), com = simular(grafo, dados, o, (x) => progresso && progresso(0.5 + x / 2));
      const n = Math.min(base.grade.length, com.grade.length), hora = (i) => o.grade.ini + i * passo, dif = Array.from({ length: n }, (_, i) => com.grade[i] - base.grade[i]);
      const i0 = antes, i1 = Math.min(n - 1, Math.round((p.fim - o.grade.ini) / passo)), perto = Math.min(n - 1, i1 + Math.ceil(Math.max(1440, dura) / passo));
      let topo = 0;
      for (let i = i0; i <= perto; i++) topo = Math.max(topo, dif[i]);
      // Voltou quando o excesso fica abaixo de 10% do topo (ou de meio caso) por uma semana seguida.
      const corte = Math.max(0.5, topo * 0.1), semana = Math.ceil(SEMANA / passo), sentiu = topo >= 0.5;
      let volta = null, desde = i1;
      if (base.cortado || com.cortado) volta = null; // parou antes do fim: não dá para ver a volta
      else if (!sentiu) volta = 0;
      else for (let i = i1; i < n; i++) {
        if (dif[i] > corte) desde = i + 1;
        else if (i - desde >= semana || (i === n - 1 && (i - desde) * passo >= 1440)) { volta = hora(desde) - p.fim; break; }
      }
      const fim = Math.min(n - 1, i1 + Math.ceil(Math.max(4320, 1.5 * (volta == null ? H : volta)) / passo)), pula = Math.max(1, Math.ceil(fim / 300)), curva = [];
      for (let i = 0; i <= fim; i++) if (i % pula === 0 || i === i1 || i === i0) curva.push([hora(i), com.grade[i], base.grade[i]]);
      return { base: enxuto(base), com: enxuto(com), topo, sentiu, volta, curva, pico: p };
    }
    /** Mudanças simples em um cenário: { recursos:{id:qtd}, tempos:{id:fator}, demanda } */
    function mudar(dados, x = {}) {
      const d = JSON.parse(JSON.stringify(dados));
      for (const r of d.recursos || []) if (x.recursos && r.id in x.recursos) r.qtd = x.recursos[r.id];
      const esc = (t, f) => { const o = { ...t }; for (const k of ['valor', 'min', 'moda', 'max', 'media', 'desvio']) if (k in o) o[k] *= f; if (o.valores) o.valores = o.valores.map((v) => v * f); return o; };
      for (const k in x.tempos || {}) if (d.elementos && d.elementos[k] && d.elementos[k].tempo) d.elementos[k].tempo = esc(d.elementos[k].tempo, x.tempos[k]);
      return d;
    }
    /** O que mais mexe no resultado: mais uma pessoa em cada equipe, e cada passo 20% mais rápido. */
    function alavancas(grafo, dados, op = {}, progresso) {
      const o = { ...op, semProva: true }, { usa, res: cap } = contaCapacidade(grafo, dados, op), base = tenta(() => simular(grafo, dados, o)), testes = [], estado = situacao(base, usa(1), cap.desistemLivre);
      for (const r of dados.recursos || []) if ((dados.elementos && Object.values(dados.elementos).some((e) => (e.recursos || []).some((q) => q.id === r.id)))) testes.push({ tipo: 'pessoa', id: r.id, nome: r.nome, d: mudar(dados, { recursos: { [r.id]: (r.qtd || 0) + 1 } }) });
      // Só os passos que mais pesam no caso: trabalho, fila e horário fechado, vezes quantas passagens.
      const pesa = (n) => { const e = base && base.elementos[n.id], v = (x) => x.media || 0; return e ? (v(e.servico) + v(e.fila) + v(e.fora)) * v(e.vezesPorCaso) : 0; };
      const cand = grafo.nos.filter((n) => n.tipo === 'tarefa' && dados.elementos && dados.elementos[n.id] && dados.elementos[n.id].tempo).sort((a, b) => pesa(b) - pesa(a)), escolhidos = cand.slice(0, op.maxPassos || 8);
      for (const n of escolhidos) testes.push({ tipo: 'tempo', id: n.id, nome: n.nome, d: mudar(dados, { tempos: { [n.id]: 0.8 } }) });
      const custoDe = (d) => preparar(grafo, d).recursos.reduce((s, x) => s + ((x.cal ? x.cal.total : SEMANA) / 60) * x.qtd * x.custoHora, 0), semGanho = (v) => (Number.isNaN(v) ? -Infinity : v);
      const lista = testes.map((x, i) => {
        const comum = { tipo: x.tipo, id: x.id, nome: x.nome };
        if (estado === 'saturado') {
          // Com a fila crescendo, o tempo médio só conta quem conseguiu sair e engana. Vale quanto o processo passa a aguentar.
          const novo = contaCapacidade(grafo, x.d, op), limite = novo.res.limite;
          if (progresso) progresso((i + 1) / testes.length);
          return { ...comum, ganho: limite - cap.limite, margem: 0, claro: limite > cap.limite * (cap.medido || novo.res.medido ? 1.05 : 1.001), limite, resolve: novo.usa(1) < 1 - 1e-9, custoSemana: custoDe(x.d) - custoDe(dados), ciclo: NaN };
        }
        const r = simular(grafo, x.d, o, (p) => progresso && progresso((i + p) / testes.length));
        const dif = resumo(r.amostras.ciclo.map((v, k) => v - base.amostras.ciclo[k]));
        return { ...comum, ganho: -dif.media, margem: dif.margem, claro: Math.abs(dif.media) > dif.margem, custoSemana: r.custoSemana.pago.media - base.custoSemana.pago.media, ciclo: r.ciclo.media };
      }).sort((a, b) => (semGanho(b.ganho) > semGanho(a.ganho)) - (semGanho(b.ganho) < semGanho(a.ganho)));
      return { base: base && enxuto(base), estado, chegam: cap.chegam, limite: cap.limite, lista, deFora: cand.length - escolhidos.length };
    }
    /** Menor equipe que cumpre a meta: sobe quem mais segura a fila e depois tenta enxugar. meta: { minutos, parte } = parte dos casos dentro do prazo. */
    function dimensionar(grafo, dados, op = {}, progresso) {
      const alvo = op.alvo, e0 = { ...PADRAO, ...(dados.execucao || {}), ...op }, o = { ...op, meta: alvo.minutos, duracao: Math.max(e0.duracao, e0.aquecimento + 2 * SEMANA + 2 * alvo.minutos), semProva: true, fino: false }, // mede tempo bastante para o prazo vencer
         maximo = op.maximo || 60, passos = [];
      const usados = new Set(Object.values(dados.elementos || {}).flatMap((e) => (e.recursos || []).map((q) => q.id)));
      const eq = Object.fromEntries((dados.recursos || []).filter((r) => usados.has(r.id)).map((r) => [r.id, Math.max(1, r.qtd || 0)]));
      const minimo = Object.fromEntries(Object.keys(eq).map((k) => [k, Math.max(1, ...Object.values(dados.elementos || {}).filter((e) => e.modo !== 'qualquer').flatMap((e) => (e.recursos || []).filter((q) => q.id === k).map((q) => q.qtd || 1)))]));
      for (const k in eq) eq[k] = Math.max(eq[k], minimo[k]);
      let feitas = 0;
      const mede = (e, tenta) => {
        feitas++;
        if (progresso) progresso(Math.min(0.97, 1 - 1 / (1 + feitas / 6)));
        try {
          const d = mudar(dados, { recursos: e }), r = simular(grafo, d, o);
          if (!(r.noPrazo.media >= alvo.parte - 1e-9) || perdeNaFila(r, perdaLivre)) return { r, ok: false };
          // No prazo durante o estudo não basta: a equipe também precisa aguentar o movimento para sempre.
          const cap = capacidade(grafo, d, { ...o, casos: 2000 });
          if (!cap.incerto && cap.fatorConta <= 1) return { r, ok: false };
          return { r, ok: (!cap.incerto && cap.fatorConta > 1.05) || !prova(preparar(grafo, d), { ...PADRAO, ...(d.execucao || {}), ...o }, o.demanda || 1).cresce };
        } catch (x) { if (tenta || x.estourou) return { ok: false }; throw x; } // enxugar demais pode deixar um passo sem ninguém
      };
      const livre = simular(grafo, dados, { ...o, semLimite: true });
      if (!(livre.noPrazo.media >= alvo.parte)) return { possivel: false, teto: livre.noPrazo.media, passos };
      const perdaLivre = Object.fromEntries(Object.entries(livre.elementos).map(([k, v]) => [k, v.desistiu.media || 0]));
      let x = mede(eq);
      const anota = () => passos.push({ equipe: { ...eq }, parte: x.r ? x.r.noPrazo.media : 0, ciclo: x.r ? x.r.ciclo.media : NaN });
      anota();
      while (!x.ok) {
        const cabe = maximo - Object.values(eq).reduce((a, b) => a + b, 0);
        if (cabe <= 0) return { possivel: null, passos, equipe: eq };
        const caps = capacidade(grafo, mudar(dados, { recursos: eq }), { ...o, casos: 2000 }).recursos.filter((r) => r.id in eq);
        // Primeiro quem passa de 100%; depois quem mais segura a fila.
        const pior = caps[0] && caps[0].carga >= 1 ? caps[0] : x.r ? x.r.recursos.filter((r) => r.id in eq).sort((a, b) => b.parteDaFila - a.parteDaFila || b.uso.media - a.uso.media)[0] : caps[0];
        if (!pior) return { possivel: null, passos, equipe: eq };
        const cap = caps.find((r) => r.id === pior.id);
        eq[pior.id] += Math.min(cabe, cap && cap.carga > 1 ? Math.max(1, Math.ceil(eq[pior.id] * (cap.carga - 1))) : 1);
        x = mede(eq);
        anota();
      }
      const custo = Object.fromEntries((dados.recursos || []).map((r) => [r.id, r.custoHora || 0]));
      for (const k of Object.keys(eq).sort((a, b) => custo[b] - custo[a])) while (eq[k] > minimo[k]) { const y = mede({ ...eq, [k]: eq[k] - 1 }, true); if (!y.ok) break; eq[k]--; x = y; passos.push({ equipe: { ...eq }, parte: y.r.noPrazo.media, ciclo: y.r.ciclo.media }); }
      return { possivel: true, equipe: eq, passos, final: enxuto(x.r), desistem: Object.entries(x.r.elementos).filter(([, e]) => (e.tipo === 'tarefa' || e.tipo === 'sub') && e.desistiu.media >= 0.01).map(([id, e]) => ({ id, parte: e.desistiu.media })) };
    }
    /** Diferença entre dois cenários, rodada a rodada, com margem. */
    function comparar(a, b, k = 'ciclo') { const d = resumo(b.amostras[k].map((v, i) => v - a.amostras[k][i])); return { ...d, clara: Number.isFinite(d.margem) ? Math.abs(d.media) > d.margem : false }; }

    return { simular, capacidade, avaliar, carga, pico, alavancas, dimensionar, comparar, mudar, preparar, rodada, valor, mediaDe, defeito, calendario, cruzar, uniforme, phi, phiInv, resumo, quantil, tStudent, SEMANA };
  };
  const Motor = fabrica();
  Motor.fonte = `const Motor=(${fabrica.toString()})();`; // para rodar em um Worker mesmo aberto direto do arquivo
  if (typeof module !== 'undefined' && module.exports) module.exports = Motor;
  else globalThis.Motor = Motor;
})();
