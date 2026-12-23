/* Relatório do estudo: junta desenho, dados e simulação em um HTML único, pronto para imprimir, e tira as conclusões em português.
   Nada do que vem de fora é confiável: todo texto passa por esc(), todo número por num() e o desenho por limparSvg(). */
(function () {
  'use strict';
  const SEMANA = 10080, DIA = 1440;
  const raiz = globalThis, noNode = typeof module !== 'undefined' && module.exports && typeof require === 'function';
  const motor = () => raiz.Motor || (noNode ? require('./motor.js') : null);
  const extrair = () => raiz.Extrair || (noNode ? require('./extrair.js') : null);

  // ---------- Leitura desconfiada ----------
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const lista = (v) => (Array.isArray(v) ? v : []);
  const objetos = (v) => lista(v).filter((x) => x && typeof x === 'object' && !Array.isArray(x));
  const pega = (o, k) => (o && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : undefined);
  // Fora: caracteres de controle e os que invertem a ordem do texto na tela.
  const limpo = (v) => (typeof v === 'string' ? v : num(v) != null ? String(v) : '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069\ufffe\uffff]/g, '').trim();
  const linha = (v) => limpo(v).replace(/\s+/g, ' ');
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const cru = (s) => s.replace(/[&<>"']/g, (c) => ESC[c]);
  const esc = (v) => cru(limpo(v));
  const media = (m) => num(obj(m).media), margem = (m) => num(obj(m).margem);

  // ---------- Números em português ----------
  const br = (v, casas = 0, minimo = 0) => { const s = v.toLocaleString('pt-BR', { maximumFractionDigits: casas, minimumFractionDigits: minimo }); return /^-[0,.]*$/.test(s) ? s.slice(1) : s; };
  const qtd = (v) => br(v, Math.abs(v) < 100 ? 1 : 0);
  const pct = (v) => (v > 0 && v < 0.01 ? 'menos de 1%' : br(v * 100) + '%');
  const reais = (v) => (v < 0 ? '-' : '') + 'R$ ' + br(Math.abs(v), 2, 2);
  const eList = (v, ou = 'e') => (v.length < 2 ? v.join('') : v.slice(0, -1).join(', ') + ` ${ou} ` + v[v.length - 1]);
  const alguns = (v, n = 3) => (v.length > n + 1 ? v.slice(0, n).join(', ') + ` e mais ${v.length - n}` : eList(v));

  /** Minutos em "4 h 10 min". Dia aqui é dia corrido, de 24 h; com { horas: true } para em horas, que é o certo para trabalho e fila. */
  function duracao(min, op) {
    if (num(min) == null) return 'sem dado';
    if (min < 0) return '-' + duracao(-min, op);
    if (min === 0) return '0 min';
    let s = Math.round(min * 60);
    if (!s) return 'menos de 1 s';
    if (s >= 600) s = Math.round(min) * 60; // acima de 10 min, segundo é ruído
    if (s >= 86400 * 10 && !(op && op.horas)) s = Math.round(s / 86400) * 86400;
    else if (s >= 86400) s = Math.round(s / 3600) * 3600;
    const partes = [];
    for (const [n, um, varios] of op && op.horas ? [[3600, 'h', 'h'], [60, 'min', 'min'], [1, 's', 's']] : [[86400, 'dia', 'dias'], [3600, 'h', 'h'], [60, 'min', 'min'], [1, 's', 's']]) {
      const q = Math.floor(s / n);
      if (q) partes.push(`${br(q)} ${q === 1 ? um : varios}`);
      s -= q * n;
    }
    return partes.join(' ');
  }
  const periodo = (min) => (min >= SEMANA && min % SEMANA === 0 ? (min === SEMANA ? '1 semana' : `${br(min / SEMANA)} semanas`) : duracao(min));
  function faixa(a, b, op) {
    const x = duracao(a, op), y = duracao(b, op), u = (s) => s.replace(/^[\d.]+ /, '').replace('dias', 'dia');
    const simples = (s) => /^[\d.]+ \D+$/.test(s);
    return `de ${a === 0 ? '0' : simples(x) && simples(y) && u(x) === u(y) ? x.split(' ')[0] : x} a ${y}`;
  }
  /** Tempo de um passo em linguagem simples. */
  function distribuicao(d, op) {
    if (!d || typeof d !== 'object') return 'sem tempo informado';
    const t = (v) => duracao(v, op), sempre = (v) => (v === 0 ? 'sem demora' : `sempre ${t(v)}`), ok = (...v) => v.every((x) => num(x) != null && x >= 0);
    switch (d.tipo) {
      case 'constante': if (ok(d.valor)) return sempre(d.valor); break;
      case 'uniforme': if (ok(d.min, d.max) && d.min <= d.max) return d.min === d.max ? sempre(d.min) : `${faixa(d.min, d.max, op)}, sem um tempo mais comum`; break;
      case 'triangular': if (ok(d.min, d.moda, d.max) && d.min <= d.moda && d.moda <= d.max) return d.min === d.max ? sempre(d.min) : `${faixa(d.min, d.max, op)}, mais comum ${t(d.moda)}`; break;
      case 'exponencial': if (ok(d.media) && d.media > 0) return `em média ${t(d.media)}, variando muito: vários curtos e alguns bem longos`; break;
      case 'normal': if (ok(d.media, d.desvio)) return d.desvio ? `em torno de ${t(d.media)}, variando uns ${t(d.desvio)} para mais ou para menos` : sempre(d.media); break;
      case 'lognormal': if (ok(d.media, d.desvio) && d.media > 0) return d.desvio ? `em média ${t(d.media)}, variando uns ${t(d.desvio)}, com alguns casos bem mais demorados` : sempre(d.media); break;
      case 'amostra': {
        const v = lista(d.valores);
        if (!v.length || !v.every((x) => ok(x))) break;
        if (v.length === 1) return `1 medição, de ${t(v[0])}`;
        let a = Infinity, b = -Infinity, s = 0;
        for (const x of v) { if (x < a) a = x; if (x > b) b = x; s += x; }
        return `${br(v.length)} medições, ${a === b ? 'todas de ' + t(a) : `${faixa(a, b, op)}, em média ${t(s / v.length)}`}`;
      }
    }
    return 'tempo mal preenchido';
  }

  // ---------- Desenho e nomes ----------
  const nosDe = (g) => objetos(obj(g).nos).filter((n) => typeof n.id === 'string');
  const fluxosDe = (g) => objetos(obj(g).fluxos).filter((f) => typeof f.de === 'string' && typeof f.para === 'string');
  const PADRAO = { inicio: 'início', fim: 'fim', fimTotal: 'fim de tudo', xor: 'decisão', or: 'decisão com vários caminhos', and: 'caminhos ao mesmo tempo', espera: 'espera', borda: 'desvio', sub: 'subprocesso', passa: 'evento' };
  function rotulo(n) {
    const s = linha(obj(n).nome), x = extrair(), c = (x && x.semTempo(s)) || s;
    return c.length > 120 ? c.slice(0, 117) + '...' : c;
  }
  const nomeNo = (n) => rotulo(n) || (Object.hasOwn(PADRAO, obj(n).tipo) ? `${PADRAO[n.tipo]} sem nome` : 'passo sem nome');
  const nomeCurto = (v, vazio) => { const s = linha(v) || vazio; return s.length > 120 ? s.slice(0, 117) + '...' : s; };

  /** Nós na ordem em que um caso passa por eles; quem o fluxo não alcança vai para o fim. */
  function ordem(g) {
    const nos = nosDe(g), por = new Map(nos.map((n) => [n.id, n])), segue = new Map(nos.map((n) => [n.id, []])), entra = new Set();
    for (const f of fluxosDe(g)) if (por.has(f.para)) entra.add(f.para);
    const inicial = (n) => n.tipo === 'inicio' || (!entra.has(n.id) && n.tipo !== 'borda');
    for (const n of nos) if (n.pai && segue.has(n.pai) && inicial(n)) segue.get(n.pai).push(n.id);
    for (const n of nos) if (n.tipo === 'borda' && segue.has(n.anexadoA)) segue.get(n.anexadoA).push(n.id);
    for (const f of [...fluxosDe(g), ...objetos(obj(g).mensagens)]) if (segue.has(f.de) && segue.has(f.para)) segue.get(f.de).push(f.para);
    const raizes = nos.filter((n) => !por.has(n.pai) && inicial(n));
    const vistos = new Set(), saida = [], comeco = [...raizes.filter((n) => n.tipo === 'inicio'), ...raizes.filter((n) => n.tipo !== 'inicio')].map((n) => n.id);
    // Busca em profundidade de trás para a frente: a ordem de saída invertida respeita o fluxo. Sem recursão, para desenho grande não estourar.
    for (const r of comeco.reverse()) {
      if (vistos.has(r)) continue;
      vistos.add(r);
      const pilha = [[r, segue.get(r).length]];
      while (pilha.length) {
        const topo = pilha[pilha.length - 1];
        if (topo[1] === 0) { saida.push(por.get(topo[0])); pilha.pop(); continue; }
        const p = segue.get(topo[0])[--topo[1]];
        if (!vistos.has(p)) { vistos.add(p); pilha.push([p, segue.get(p).length]); }
      }
    }
    return [...saida.reverse(), ...nos.filter((n) => !vistos.has(n.id))];
  }

  // ---------- Conclusões ----------
  const SEM_TEMPO = ' está sem tempo. Contou como zero.';
  const USO_ALTO = 0.8, CONCENTRADA = 0.5, MARGEM_RUIM = 0.15;
  /** Os fatos por trás das frases, para a tela e o relatório nunca discordarem. */
  function fatos(r, c, g) {
    r = obj(r); c = obj(c);
    const recs = objetos(r.recursos), elem = Object.entries(obj(r.elementos)).filter(([, e]) => e && typeof e === 'object').map(([id, e]) => ({ id, e }));
    const avisos = lista(r.avisos).filter((a) => typeof a === 'string');
    const nos = nosDe(g), semTempo = avisos.filter((a) => a.endsWith(SEM_TEMPO)).map((a) => { const q = a.slice(1, -SEM_TEMPO.length - 1), n = nos.find((x) => (x.nome || x.id) === q); return { id: n ? n.id : null, nome: n ? nomeNo(n) : rotulo({ nome: q }) || 'passo sem nome' }; });
    const caps = objetos(c.recursos).filter((x) => num(x.carga) != null).sort((a, b) => b.carga - a.carga);
    const chegam = media(r.chegam), terminam = media(r.terminam), folga = Math.hypot(margem(r.chegam) || 0, margem(r.terminam) || 0);
    const vaza = chegam > 0 && terminam != null && terminam < 0.95 * chegam && chegam - terminam > folga;
    const presos = num(r.presos) || 0, cheias = recs.filter((x) => media(x.uso) >= 0.9);
    const estouradas = c.desiste === true && r.cresce === false ? [] : caps.filter((x) => x.carga >= 1); // quem desiste segura a fila
    const saturada = estouradas.length > 0 || (typeof r.cresce === 'boolean' ? r.cresce : vaza && !presos && cheias.length > 0);
    const P = obj(r.partes), partes = Object.fromEntries(['trabalho', 'fila', 'fora', 'espera', 'sinc'].map((k) => [k, media(P[k]) || 0]));
    const total = Object.values(partes).reduce((a, b) => a + b, 0), aberto = total - partes.fora;
    const filaPesa = saturada || (aberto > 0 && partes.fila / aberto >= 0.1);
    const porFila = recs.filter((x) => num(x.parteDaFila) > 0 && media(x.uso) != null).sort((a, b) => b.parteDaFila - a.parteDaFila);
    const cargaDe = (x) => { const k = x && caps.find((y) => y.id === x.id); return k ? k.carga : 0; };
    const cheio = filaPesa ? porFila.find((x) => media(x.uso) >= USO_ALTO && x.parteDaFila >= CONCENTRADA) || null : null;
    // Quem usa mais do próprio limite manda, mesmo com menos fila: a espera pelo horário do passo não conta como fila.
    const maisCheia = caps[0] && caps[0].carga > 0.85 ? recs.find((x) => x.id === caps[0].id) || null : null;
    const presa = maisCheia && media(maisCheia.uso) < USO_ALTO && porFila[0] && maisCheia !== porFila[0] && caps[0].carga - cargaDe(porFila[0]) > 0.05 ? maisCheia : null;
    const empate = cheio && porFila.some((x) => x !== cheio && media(x.uso) >= USO_ALTO && x.parteDaFila >= 0.25 && Math.abs(cargaDe(x) - cargaDe(cheio)) <= 0.05);
    const gargalo = empate || (presa && presa !== cheio) ? null : cheio;
    return { r, c, recs, elem, avisos, semTempo, caps, chegam, terminam, vaza, presos, cheias, estouradas, saturada, partes, total, aberto, filaPesa, porFila, gargalo, presa, cargaDe, temResultado: Object.hasOwn(r, 'ciclo') || recs.length > 0 };
  }

  /** Conclusões do estudo: [{ tipo, texto, id }], das que mudam a decisão para as de detalhe. */
  function frases(resultado, capacidade, grafo) {
    const F = fatos(resultado, capacidade, grafo), { r, recs, partes, total } = F, saida = [];
    const diz = (tipo, texto, id) => saida.push({ tipo, texto, id: typeof id === 'string' ? id : null });
    const nr = (x) => nomeCurto(x.nome, 'Equipe sem nome'), porId = new Map(nosDe(grafo).map((n) => [n.id, n]));
    const ne = (x) => `"${nomeNo(porId.get(x.id) || x.e)}"`;
    if (F.estouradas.length) {
      const x = F.estouradas[0], ch = num(F.c.chegam), outras = F.estouradas.slice(1).map(nr);
      diz('alerta', `${ch != null && num(x.porSemana) != null ? `Chegam ${qtd(ch)} casos por semana, mas ${nr(x)} só aguenta cerca de ${qtd(x.porSemana)}.` : `${nr(x)} recebe mais trabalho do que aguenta.`} A fila cresce sem parar, e os tempos deste estudo pioram quanto mais longa for a simulação.${outras.length ? ` ${alguns(outras)} também ${outras.length > 1 ? 'passam' : 'passa'} do limite.` : ''}`, x.id);
    } else if (F.saturada) { const x = F.cheias[0] || F.porFila[0]; diz('alerta', `${F.chegam != null && F.terminam != null ? `Entram ${qtd(F.chegam)} casos por semana e saem ${qtd(F.terminam)}${x ? `, com ${nr(x)} em uso ${pct(media(x.uso))} do tempo` : ''}. ` : ''}A fila cresce sem parar, e os tempos deste estudo pioram quanto mais longa for a simulação.`, x && x.id); }
    if (!F.temResultado) return saida;
    const nenhum = F.terminam === 0 || (F.terminam == null && media(r.ciclo) == null);
    if (nenhum) diz('alerta', 'Nenhum caso terminou no período medido, então não há tempo nem custo por caso. Aumente a duração do estudo ou procure um caminho que não chega ao fim.');
    if (F.presos > 0) {
      const x = F.elem.filter((y) => num(y.e.presos) > 0).sort((a, b) => b.e.presos - a.e.presos)[0];
      const porque = !x ? '' : x.e.tipo === 'and' ? ' Esse encontro espera todos os caminhos, e algum deles nunca chega.' : ' Falta chegar algo que o desenho não garante, como uma resposta ou outro caminho.';
      diz('alerta', `${F.presos === 1 ? '1 caso ficou preso' : `${br(F.presos)} casos ficaram presos`}${x ? ` em ${ne(x)}` : ''} e nunca ${F.presos === 1 ? 'termina' : 'terminam'}, somando todas as rodadas.${porque} Corrija o desenho antes de usar os números.`, x && x.id);
    } else if (F.vaza && !F.saturada && !nenhum) diz('alerta', `Entram ${qtd(F.chegam)} casos por semana e saem ${qtd(F.terminam)}, mas nenhuma equipe está cheia. O estudo deve ser curto para o tempo que cada caso leva: aumente a duração e o aquecimento.`);
    if (r.cortado === true) diz('alerta', 'A simulação parou antes do fim por ter casos demais. Os números estão incompletos: encurte a duração ou diminua o movimento.');
    if (F.semTempo.length) diz('alerta', `${F.semTempo.length === 1 ? 'Falta tempo em 1 passo' : `Faltam tempos em ${F.semTempo.length} passos`}: ${alguns(F.semTempo.map((x) => `"${x.nome}"`))}. ${F.semTempo.length === 1 ? 'Ele contou' : 'Eles contaram'} como zero, então o processo real demora mais do que aparece aqui.`, F.semTempo[0].id);
    for (const a of F.avisos) if (!a.endsWith(SEM_TEMPO)) { const t = linha(a); if (t) diz('alerta', t.length > 300 ? t.slice(0, 297) + '...' : t); }
    const cm = media(r.ciclo), cg = margem(r.ciclo);
    if (num(r.rodadas) === 1) diz('alerta', 'O estudo teve uma rodada só, então não dá para saber quanto o resultado depende da sorte. Use 10 ou mais.');
    else if (cm > 0 && cg != null && cg / cm > MARGEM_RUIM) diz('alerta', `A margem do tempo médio é de ${pct(cg / cm)} do próprio valor, grande demais para decidir. Aumente as rodadas ou a duração.`);
    for (const x of F.elem) { const v = media(x.e.desistiu); if (v >= 0.01) diz('alerta', `Em ${ne(x)}, ${pct(v)} dos casos estouram o prazo e saem antes de terminar.`, x.id); }

    const ressalva = F.semTempo.length ? ' Como faltam tempos, confirme antes de agir.' : '';
    const usadas = recs.filter((x) => media(x.uso) > 0).sort((a, b) => media(b.uso) - media(a.uso)), topo = usadas[0], tf = F.presa || F.porFila[0];
    // Equipe perto do limite sem estar ocupada o tempo todo: quem segura é o horário do passo ou a gente que ele pede junta.
    const cargaDe = F.cargaDe;
    const PRESA = 'O que segura não é a quantidade de horas da equipe: é o horário em que o passo pode ser feito, ou precisar de mais gente ao mesmo tempo.';
    const porque = (id) => {
      const k = F.caps.find((y) => y.id === id), x = recs.find((y) => y.id === id), h = x && media(x.disponivel), ch = num(F.c.chegam), min = k && num(k.minutosPorCaso);
      if (!(h > 0) || ch == null || min == null) return PRESA;
      const propria = (ch * min) / 60 / h;
      if (propria > 0.9 * k.carga) return 'Faltam horas de equipe: o uso medido só ficou menor porque o período é curto ou teve poucos casos. Meça mais semanas e teste com mais uma pessoa ali.';
      return propria >= 0.85 ? 'Faltam horas de equipe e, além disso, limita o horário em que o passo pode ser feito, ou precisar de mais gente ao mesmo tempo.' : PRESA;
    };
    // Casos que desistem com fila que pesa: não é folga, mesmo com a fila parada.
    const perde = F.elem.filter((x) => (x.e.tipo === 'tarefa' || x.e.tipo === 'sub') && media(x.e.desistiu) - (num(obj(F.c.desistemLivre)[x.id]) || 0) >= 0.05).sort((a, b) => media(b.e.desistiu) - media(a.e.desistiu))[0];
    const PERDE = perde && `Não é folga: ${pct(media(perde.e.desistiu))} dos casos saem de ${ne(perde)} sem terminar, e a espera pela vez pesa nisso. Teste mais gente ou outro horário ali.`;
    if (F.gargalo) {
      const x = F.gargalo, k = F.caps.find((y) => y.id === x.id), ch = num(F.c.chegam);
      diz('gargalo', `${nr(x)} é o gargalo: fica ${pct(media(x.uso))} do tempo em uso e concentra ${pct(x.parteDaFila)} da fila.${k && k.carga < 1 && num(k.porSemana) != null && ch != null ? ` Aguenta cerca de ${qtd(k.porSemana)} casos por semana, e chegam ${qtd(ch)}.` : ''}${ressalva}`, x.id);
    } else if (!topo) { if (!nenhum) diz('alerta', 'Nenhuma equipe aparece nos passos, então não dá para procurar gargalo. Diga quem faz cada passo.'); }
    else if (F.filaPesa && tf) {
      const apertadas = F.porFila.filter((x) => media(x.uso) >= USO_ALTO && x.parteDaFila >= 0.25);
      if (apertadas.length > 1) diz('espera', `Não há um gargalo único: ${eList(apertadas.map((x) => `${nr(x)} (${pct(media(x.uso))} em uso, ${pct(x.parteDaFila)} da fila)`))} dividem o aperto. Aliviar só um lado tende a passar a fila para o outro.${ressalva}`, apertadas[0].id);
      else if (cargaDe(tf) > 0.85 && media(tf.uso) < USO_ALTO) diz('gargalo', `${nr(tf)} concentra ${pct(tf.parteDaFila)} da fila e já ${cargaDe(tf) >= 1 ? 'passou do que aguenta' : `usa ${pct(cargaDe(tf))} do que aguenta`}, mesmo ficando só ${pct(media(tf.uso))} do tempo em uso. ${porque(tf.id)}${ressalva}`, tf.id);
      else if (media(tf.uso) >= 0.65 && media(tf.uso) < USO_ALTO) diz('espera', `Ainda não há um gargalo claro. Quem mais segura é ${nr(tf)}, com ${pct(tf.parteDaFila)} da fila e ${pct(media(tf.uso))} do tempo em uso. Teste um cenário com mais uma pessoa ali antes de decidir.${ressalva}`, tf.id);
      else if (PERDE && media(tf.uso) < USO_ALTO) diz('espera', PERDE + ressalva, perde.id);
      else if (media(tf.uso) < USO_ALTO) diz('espera', `Há fila, mas falta de gente não explica sozinha: ${nr(tf)}, com ${pct(tf.parteDaFila)} da fila, fica só ${pct(media(tf.uso))} do tempo em uso. A causa costuma ser caso chegando junto, tempo que varia muito ou passo que só pode ser feito em parte do dia.${ressalva}`, tf.id);
      else diz('espera', `A fila está espalhada: ${nr(tf)} tem a maior parte, ${pct(tf.parteDaFila)}, o que é pouco para apontar um gargalo.${ressalva}`, tf.id);
    } else if (!nenhum) {
      if (media(topo.uso) >= USO_ALTO) diz('alerta', `Não há gargalo agora, mas ${nr(topo)} já fica ${pct(media(topo.uso))} do tempo em uso. Com um pouco mais de movimento, a fila aparece.${ressalva}`, topo.id);
      else if (F.caps.length && F.caps[0].carga > 0.85) diz('alerta', `Não há gargalo agora, mas ${nr(F.caps[0])} já usa ${pct(F.caps[0].carga)} do que aguenta. ${porque(F.caps[0].id)}${ressalva}`, F.caps[0].id);
      else if (PERDE) diz('espera', PERDE + ressalva, perde.id);
      else diz('folga', `Não há gargalo neste cenário. A equipe mais ocupada, ${nr(topo)}, fica ${pct(media(topo.uso))} do tempo em uso, e a fila soma ${duracao(partes.fila, { horas: true })} por caso.${ressalva}`, topo.id);
    }

    if (F.filaPesa) {
      const x = F.elem.filter((y) => media(y.e.fila) > 0 && num(y.e.parteDaFila) > 0).sort((a, b) => b.e.parteDaFila - a.e.parteDaFila)[0];
      if (x) diz('espera', `O passo com mais fila é ${ne(x)}: em média, ${duracao(media(x.e.fila), { horas: true })} esperando a vez, sem contar o expediente fechado.`, x.id);
    }
    if (total > 0) {
      const p = (k) => partes[k] / total;
      if (p('fora') >= 0.1) diz('espera', `Em média, ${duracao(partes.fora)} de cada caso são com o expediente fechado (${pct(p('fora'))} do tempo somado). ${F.saturada || PERDE || (F.caps[0] && F.caps[0].carga > 0.7) ? 'Parte disso é caso que não coube no dia e ficou para o seguinte: melhora com mais gente ou com outro horário.' : 'Isso não é fila: melhora principalmente com outro horário, ou se o caso terminar antes de fechar.'}`);
      if (p('espera') >= 0.1) diz('espera', `Em média, ${duracao(partes.espera)} de cada caso são espera do próprio processo, como prazo ou juntar um lote (${pct(p('espera'))} do tempo somado). Mais gente não muda isso.`);
      if (p('sinc') >= 0.1) diz('espera', `Em média, ${duracao(partes.sinc)} de cada caso são um caminho pronto esperando o outro (${pct(p('sinc'))} do tempo somado).`);
    }
    for (const x of recs) {
      const u = media(x.uso);
      if (u === 0) diz('folga', `${nr(x)} não trabalhou em nenhum passo deste estudo.`, x.id);
      else if (u > 0 && u < 0.3 && x !== F.gargalo && cargaDe(x) <= 0.85 && !PERDE) diz('folga', `${nr(x)} fica só ${pct(u)} do tempo em uso neste processo. Se não tiver outras tarefas, há folga.`, x.id);
    }
    const cc = media(r.custoCaso);
    if (cc > 0) diz('custo', `Cada caso custa ${medida(r.custoCaso, reais)}.`);
    const soma = (k) => recs.reduce((s, x) => s + (media(x[k]) || 0), 0), pago = soma('custoPago'), usado = soma('custoUsado');
    if (pago > 0 && pago - usado > 0.05 * pago) diz('custo', `A equipe custa ${reais(pago)} por semana, e ${reais(usado)} são trabalho neste processo. O resto é tempo livre ou usado em outras coisas.`);
    const custos = F.elem.map((x) => ({ x, v: media(x.e.custo) || 0 })), tot = custos.reduce((s, y) => s + y.v, 0), caro = custos.sort((a, b) => b.v - a.v)[0];
    if (tot > 0 && custos.filter((y) => y.v > 0).length > 1 && caro.v / tot >= 0.4) diz('custo', `O passo que mais custa é ${ne(caro.x)}, com ${pct(caro.v / tot)} do custo dos passos.`, caro.x.id);
    return saida;
  }
  /** "4 h 10 min, com margem de 12 min" */
  function medida(m, f, fm = f) {
    const v = media(m), e = margem(m);
    if (v == null) return '';
    return f(v) + (e == null ? '' : e < 1e-9 ? ', igual em todas as rodadas' : `, com margem de ${/^0(,0+)?$/.test(fm(e)) ? 'menos de 0,1' : fm(e)}`);
  }

  // ---------- Desenho: lista de permitidos ----------
  const PODE = new Set(['svg', 'g', 'defs', 'marker', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'text', 'tspan']);
  const MEDIDAS = new Set('transform d points x y x1 y1 x2 y2 cx cy r rx ry dx dy width height viewBox markerWidth markerHeight markerUnits refX refY orient preserveAspectRatio'.split(' '));
  const ESTILO = new Set('fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit opacity display visibility font-family font-size font-weight font-style text-anchor text-decoration dominant-baseline alignment-baseline letter-spacing marker-start marker-mid marker-end'.split(' '));
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
  const decodifica = (s) => s.replace(/&(?:#(\d{1,7})|#[xX]([\da-fA-F]{1,6})|(amp|lt|gt|quot|apos|nbsp));/g, (t, d, h, n) => { if (n) return ENT[n]; const c = d ? parseInt(d, 10) : parseInt(h, 16); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; });
  function valorCss(v) {
    v = v.replace(/!\s*important/i, '').trim();
    if (!v || v.length > 300) return '';
    const u = /^url\(\s*["']?#([\w.:-]+)["']?\s*\)$/.exec(v);
    if (u) return `url(#d-${u[1]})`;
    v = v.replace(/["']/g, '');
    if (!/^[\w\s#.,%()+-]+$/.test(v) || v.split('(').length !== v.split(')').length) return '';
    for (const f of v.matchAll(/([\w-]*)\s*\(/g)) if (!/^(rgba?|hsla?)$/i.test(f[1])) return '';
    return v;
  }
  /** Refaz o SVG do zero só com formas, textos e estilos conhecidos. Devolve '' se não sobrar desenho. */
  function limparSvg(s) {
    if (typeof s !== 'string' || s.length > 2e7) return '';
    let i = s.search(/<svg[\s>]/), caixa = null, formas = 0;
    if (i < 0) return '';
    const pilha = [], out = [];
    let fora = 0;
    const texto = (t) => { const topo = pilha[pilha.length - 1]; if (t && !fora && topo && (topo.nome === 'text' || topo.nome === 'tspan')) out.push(cru(t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/g, ''))); };
    for (;;) {
      const a = s.indexOf('<', i);
      if (a < 0) break;
      texto(decodifica(s.slice(i, a)));
      if (s.startsWith('<!--', a)) { const f = s.indexOf('-->', a + 4); if (f < 0) break; i = f + 3; continue; }
      if (s.startsWith('<![CDATA[', a)) { const f = s.indexOf(']]>', a); if (f < 0) break; texto(s.slice(a + 9, f)); i = f + 3; continue; }
      if (s[a + 1] === '!' || s[a + 1] === '?') { const f = s.indexOf('>', a); if (f < 0) break; i = f + 1; continue; }
      let f = a + 1, aspa = '';
      for (; f < s.length; f++) { const c = s[f]; if (aspa) { if (c === aspa) aspa = ''; } else if (c === '"' || c === "'") aspa = c; else if (c === '>' || c === '<') break; }
      if (s[f] !== '>') break; // XML quebrado: fica com o que já leu
      const miolo = s.slice(a + 1, f);
      i = f + 1;
      if (miolo[0] === '/') {
        const topo = pilha.pop();
        if (!topo || topo.nome !== miolo.slice(1).trim()) { if (topo) pilha.push(topo); break; }
        if (topo.ok) out.push(`</${topo.nome}>`); else fora--;
        if (!pilha.length) break;
        continue;
      }
      const m = /^([A-Za-z][\w:.-]*)/.exec(miolo);
      if (!m) break;
      const nome = m[1], sozinho = miolo.endsWith('/'), ok = !fora && PODE.has(nome) && (nome === 'svg') === !pilha.length && pilha.length < 200;
      if (!ok) { if (!sozinho) { pilha.push({ nome, ok }); fora++; } continue; }
      const at = new Map();
      for (const x of miolo.slice(nome.length).matchAll(/(?:^|\s)([\w:.-]+)\s*=\s*("[^"]*"|'[^']*')/g)) if (!at.has(x[1])) at.set(x[1], decodifica(x[2].slice(1, -1)));
      if (nome === 'svg') {
        const n = (at.get('viewBox') || `0 0 ${parseFloat(at.get('width'))} ${parseFloat(at.get('height'))}`).trim().split(/[\s,]+/).map(Number);
        if (n.length !== 4 || !n.every(Number.isFinite) || !(n[2] > 0 && n[3] > 0) || sozinho) return '';
        caixa = n;
        pilha.push({ nome, ok });
        continue;
      }
      let t = '<' + nome;
      const css = [];
      for (const [k, v] of at) {
        if (k === 'id') { if (/^[\w.:-]{1,200}$/.test(v)) t += ` id="d-${v}"`; }
        else if (MEDIDAS.has(k)) { if (/^[\w\s.,()%+-]*$/.test(v)) t += ` ${k}="${v}"`; }
        else if (ESTILO.has(k)) { const c = valorCss(v); if (c) t += ` ${k}="${c}"`; }
        else if (k === 'style') for (const p of v.split(';')) { const q = p.indexOf(':'), pk = p.slice(0, q).trim().toLowerCase(), c = q > 0 && ESTILO.has(pk) ? valorCss(p.slice(q + 1)) : ''; if (c) css.push(`${pk}:${c}`); }
      }
      if (css.length) t += ` style="${css.join(';')}"`;
      if (!pilha.some((x) => x.nome === 'defs') && nome !== 'g' && nome !== 'defs' && nome !== 'marker') formas++;
      out.push(sozinho ? `${t}/>` : `${t}>`);
      if (!sozinho) pilha.push({ nome, ok });
    }
    while (pilha.length) { const x = pilha.pop(); if (x.ok) out.push(`</${x.nome}>`); }
    if (!caixa || !formas) return '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${caixa.join(' ')}" role="img" aria-label="Desenho do processo">${out.join('')}`;
  }

  // ---------- Peças do documento ----------
  const p = (t, c) => (t ? `<p${c ? ` class="${c}"` : ''}>${t}</p>` : '');
  const itens = (v, c) => (v.length ? `<ul${c ? ` class="${c}"` : ''}>${v.map((x) => `<li>${x}</li>`).join('')}</ul>` : '');
  // Palavra gigante ganha ponto de quebra; as normais ficam inteiras e não estreitam a coluna.
  const quebra = (h) => h.replace(/[^\s<>&;"]{25}/g, '$&<wbr>');
  /** Tabela que deixa de fora a coluna sem nenhum dado. Células já em HTML; título com ">" na frente alinha à direita. */
  function tabela(cab, linhas, classe = (() => '')) {
    if (!linhas.length) return '';
    const usa = cab.map((_, i) => linhas.some((l) => l[i])), dir = cab.map((c) => c[0] === '>');
    const cel = (l, tag) => l.map((x, i) => (usa[i] ? `<${tag}${tag === 'th' ? ' scope="col"' : ''}${dir[i] ? ' class="d"' : ''}>${tag === 'th' ? x.replace(/^>/, '') : quebra(x)}</${tag}>` : '')).join('');
    return `<table><thead><tr>${cel(cab, 'th')}</tr></thead><tbody>${linhas.map((l, i) => `<tr${classe(i) ? ` class="${classe(i)}"` : ''}>${cel(l, 'td')}</tr>`).join('')}</tbody></table>`;
  }
  const junto = (h) => (h && h.length < 25 ? `<span class="j">${h}</span>` : h);
  const barra = (v) => `<span class="barra"><i style="width:${Math.max(0, Math.min(100, v * 100)).toFixed(1)}%"></i></span>`;
  const DIAS = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado', 'domingo'];
  /** Faixas da semana em "segunda a sexta, das 8h às 12h e das 13h às 18h". */
  function horario(faixas) {
    const f = lista(faixas).filter((x) => Array.isArray(x) && num(x[0]) != null && num(x[1]) != null).map((x) => [Math.max(0, x[0]), Math.min(SEMANA, x[1])]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
    const j = [];
    for (const x of f) { const u = j[j.length - 1]; if (u && x[0] <= u[1]) u[1] = Math.max(u[1], x[1]); else j.push(x); }
    if (!j.length) return 'nenhuma hora aberta';
    const h = (m) => { m = Math.round(m); return `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`; };
    const dia = DIAS.map((_, d) => { const v = j.map(([a, b]) => [Math.max(a, d * DIA) - d * DIA, Math.min(b, (d + 1) * DIA) - d * DIA]).filter(([a, b]) => b > a); return v.length === 1 && v[0][0] === 0 && v[0][1] === DIA ? 'o dia todo' : eList(v.map(([a, b]) => `das ${h(a)} às ${h(b)}`)); });
    if (dia.every((x) => x === 'o dia todo')) return '24 horas por dia, todos os dias';
    const grupos = [];
    dia.forEach((t, d) => { const u = grupos[grupos.length - 1]; if (!t) return; if (u && u.t === t && u.ate === d - 1) u.ate = d; else grupos.push({ t, de: d, ate: d }); });
    return grupos.map((x) => `${DIAS[x.de]}${x.ate > x.de ? (x.ate === x.de + 1 ? ' e ' : ' a ') + DIAS[x.ate] : ''}, ${x.t}`).join('; ');
  }
  function dataBr(v) {
    if (v instanceof Date) return Number.isNaN(v.getTime()) ? '' : v.toLocaleDateString('pt-BR');
    const s = linha(v), m = /^(\d{4})-(\d\d)-(\d\d)(?:T|$)/.exec(s);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : s;
  }
  const primeiro = (o, ...ks) => { for (const k of ks) { const t = limpo(pega(o, k)); if (t) return t; } return ''; };

  // ---------- Seções ----------
  function secDesenho(E) {
    const s = limparSvg(E.svg);
    if (!s) return '';
    const [, , w, h] = /viewBox="([^"]*)"/.exec(s)[1].split(' ').map(Number);
    E.deitado = w / h > 1.5;
    return `<figure>${s}</figure>${w > (E.deitado ? 1900 : 1300) ? p('O desenho é largo. Para ler os nomes, amplie na tela ou imprima em papel maior.', 'nota') : ''}`;
  }
  function secPassos(E) {
    const temDados = E.el || E.recursos.length, M = motor();
    const rec = new Map(E.recursos.map((x) => [x.id, x]));
    const DOC = [['sistema', 'Sistema'], ['entradas', 'Entra'], ['saidas', 'Sai'], ['regra', 'Regra'], ['risco', 'Risco']];
    let k = 0;
    const linhas = E.ordem.filter((n) => ['tarefa', 'espera', 'sub'].includes(n.tipo) || (n.tipo === 'borda' && (n.nome || n.gatilho === 'tempo'))).map((n) => {
      const e = obj(pega(E.el, n.id)), doc = obj(pega(E.docs, n.id)), t = n.tipo === 'tarefa', tempo = e.tempo;
      const pede = t ? objetos(e.recursos).filter((q) => rec.has(q.id)).map((q) => ({ r: rec.get(q.id), q: Math.max(1, Math.floor(num(q.qtd) || 1)) })) : [], ou = e.modo === 'qualquer';
      const quem = eList(pede.map((x) => esc(nomeCurto(x.r.nome, 'Equipe sem nome')) + (x.q > 1 ? ` (${br(x.q)} pessoas)` : '')), ou ? 'ou' : 'e') || (t || n.tipo === 'sub' ? esc(linha(n.raia)) : '');
      const lote = obj(e.lote), rep = n.multi && e.repeticoes, repM = rep && M && !M.defeito(rep) ? M.mediaDe(rep) : null;
      const extra = [
        n.tipo === 'espera' ? 'Espera do processo, sem ninguém ocupado.' : '', n.tipo === 'borda' && n.gatilho === 'tempo' ? `Prazo: se passar deste tempo, ${n.interrompe === false ? 'segue também por outro caminho' : 'sai por outro caminho'}.` : '',
        num(lote.tamanho) > 1 ? `Feito em lotes de ${br(Math.floor(lote.tamanho))}${num(lote.esperaMax) > 0 ? `, esperando no máximo ${duracao(lote.esperaMax)}` : ''}.` : '',
        repM != null ? `Repete em média ${br(repM, 1)} ${repM === 1 ? 'vez' : 'vezes'} por caso${n.multi === 'paralelo' ? ', ao mesmo tempo' : ''}.` : '', e.prioridade === 0 && t ? 'Passa na frente na fila.' : e.prioridade === 2 && t ? 'Fica para depois na fila.' : '',
      ].filter(Boolean).join(' ');
      let custo = '';
      if (t && M && (pede.length || num(e.custoFixo))) {
        const min = tempo && !M.defeito(tempo) ? M.mediaDe(tempo) * (repM ?? 1) : null;
        const de = pede.map((x) => ((min || 0) / 60 * (num(x.r.custoHora) || 0) + (num(x.r.custoUso) || 0)) * x.q), fixo = num(e.custoFixo) || 0;
        const a = fixo + (ou ? (de.length ? Math.min(...de) : 0) : de.reduce((s, v) => s + v, 0)), b = fixo + (ou && de.length ? Math.max(...de) : 0);
        if (min != null || fixo) custo = ou && b > a ? `${reais(a)} a ${reais(b)}` : a > 0 ? reais(a) : '';
      }
      const d = DOC.map(([c, r]) => { const v = esc(doc[c]); return v && `<div><b>${r}:</b> ${v}</div>`; }).join('');
      return [String(++k), `<strong>${esc(nomeNo(n))}</strong>${esc(doc.descricao) ? `<div>${esc(doc.descricao)}</div>` : ''}${extra ? `<div>${extra}</div>` : ''}${d}`, quem, temDados && n.tipo !== 'sub' ? (n.tipo === 'borda' && n.gatilho !== 'tempo' ? '' : distribuicao(tempo, { horas: t })) : '', custo];
    });
    const t = tabela(['', 'Passo', 'Quem faz', 'Tempo', '>Custo médio por vez'], linhas);
    return t && t.replace('<table>', '<table class="passos">');
  }
  function secDecisoes(E) {
    const por = new Map(E.ordem.map((n) => [n.id, n])), blocos = [], F = obj(E.r.fluxos);
    const saidas = new Map();
    for (const f of fluxosDe(E.grafo)) { if (!saidas.has(f.de)) saidas.set(f.de, []); saidas.get(f.de).push(f); }
    for (const n of E.ordem) {
      const s = saidas.get(n.id) || [];
      if (!((n.tipo === 'xor' || n.tipo === 'or') && s.length > 1)) continue;
      const prob = s.map((f) => { const v = num(obj(pega(E.fl, f.id)).prob); return v >= 0 && v != null ? v : null; }), soma = prob.reduce((a, b) => a + (b || 0), 0), falta = prob.filter((v) => v == null).length;
      const final = n.tipo === 'or' ? prob.map((v) => v ?? 50) : prob.map((v) => v ?? Math.max(0, 100 - soma) / falta), base = n.tipo === 'or' ? 100 : final.reduce((a, b) => a + b, 0);
      const passou = s.map((f) => media(pega(F, f.id)) || 0), tot = n.tipo === 'or' ? media(obj(pega(E.r.elementos, n.id)).vezes) || 0 : passou.reduce((a, b) => a + b, 0);
      blocos.push(...s.map((f, i) => [
        i ? '' : `<strong>${esc(nomeNo(n))}</strong>${n.tipo === 'or' ? '<div>Pode seguir por mais de um caminho.</div>' : ''}`, esc(linha(f.nome)) || `Caminho ${i + 1}`, por.has(f.para) ? esc(nomeNo(por.get(f.para))) : '',
        E.fl ? (base > 0 ? br((final[i] / base) * 100, 1) : br(100 / s.length, 1)) + '%' + (prob[i] == null ? '<div>não informada, dividida por igual</div>' : '') : '', tot > 0 ? pct(passou[i] / tot) : '',
      ]));
    }
    for (const n of E.ordem) if (n.tipo === 'borda' && n.gatilho !== 'tempo' && E.el) blocos.push([`<strong>${esc(nomeNo(n))}</strong>`, por.has(n.anexadoA) ? `Desvio ao fazer ${esc(nomeNo(por.get(n.anexadoA)))}` : 'Desvio', '', br(num(obj(pega(E.el, n.id)).prob) || 0, 1) + '%', '']);
    return tabela(['Decisão', 'Resposta', 'Vai para', '>Chance usada', '>Saiu na simulação'], blocos);
  }
  function secPremissas(E) {
    if (!E.temDados && !E.temResultado) return '';
    const L = [], cal = new Map(E.calendarios.map((c) => [c.id, c])), nomeCal = (c) => esc(nomeCurto(c.nome, 'horário sem nome')), op = { ...obj(E.dados.execucao), ...obj(E.r.op) }, rod = num(E.r.rodadas) ?? num(op.rodadas);
    const ini = E.ordem.filter((n) => n.tipo === 'inicio' && pega(E.chegadas, n.id)), usados = new Set();
    for (const n of ini) {
      const c = obj(pega(E.chegadas, n.id)), d = obj(c.intervalo), j = Math.floor(num(c.juntos) || 1), quem = j > 1 ? `${br(j)} casos novos juntos` : 'um caso novo';
      const m = num(d.media), ab = { horas: cal.has(c.calendario) }; // com horário, o relógio da chegada só anda de porta aberta
      let t = d.tipo === 'exponencial' && m > 0 ? `Chega ${quem} a cada ${duracao(m, ab)}, em média, sem hora marcada, como cliente entrando na loja` : d.tipo === 'constante' && num(d.valor) > 0 ? `Chega ${quem} a cada ${duracao(d.valor, ab)}, sempre no mesmo ritmo` : `Entre uma chegada e outra${j > 1 ? ` (${quem})` : ''}: ${distribuicao(c.intervalo, ab)}`;
      if (j > 1) t = t.replace(/^Chega /, 'Chegam ');
      if (ini.length > 1) t = `Em "${esc(nomeNo(n))}": ${t[0].toLowerCase()}${t.slice(1)}`;
      if (cal.has(c.calendario)) { usados.add(c.calendario); t += `. Só chega caso no horário ${nomeCal(cal.get(c.calendario))}, e o intervalo conta só esse tempo`; }
      const h = lista(c.porHora).map((v, i) => [num(v) || 0, i]), topo = h.length === 24 ? Math.max(...h.map((x) => x[0])) : 0;
      if (topo > 0 && h.some((x) => x[0] !== topo)) t += `. O movimento muda durante o dia, com mais gente ${eList(h.filter((x) => x[0] === topo).slice(0, 4).map((x) => `às ${x[1]}h`))}`;
      L.push(t + '.');
    }
    if (num(op.demanda) > 0 && op.demanda !== 1) L.push(`O movimento foi multiplicado por ${br(op.demanda, 2)}.`);
    const gente = E.recursos.map((x) => {
      const q = Math.max(0, Math.floor(num(x.qtd) ?? 1)), c = cal.get(x.calendario);
      if (c) usados.add(x.calendario);
      return `${esc(nomeCurto(x.nome, 'Equipe sem nome'))}: ${br(q)} ${q === 1 ? 'pessoa' : 'pessoas'}, ${c ? `horário ${nomeCal(c)}` : 'sem horário definido, contando como 24 horas por dia'}${num(x.custoHora) > 0 ? `, ${reais(x.custoHora)} por hora` : ''}${num(x.custoUso) > 0 ? `, ${reais(x.custoUso)} por uso` : ''}.`;
    });
    if (E.el) for (const k of Object.keys(E.el)) usados.add(obj(E.el[k]).calendario);
    for (const c of E.calendarios) if (usados.has(c.id)) L.push(`Horário ${nomeCal(c)}: ${horario(c.faixas)}.`);
    if (gente.length) { L.push(...gente); L.push(E.dados.execucao && op.fimDoTurno === 'termina' ? 'No fim do expediente, quem está no meio de um passo termina antes de parar.' : 'No fim do expediente o trabalho para e continua na próxima abertura.'); }
    if (num(op.duracao) > 0) L.push(`O computador simulou ${periodo(op.duracao)} de funcionamento${rod > 1 ? `, em ${br(rod)} rodadas, cada uma com uma sorte diferente` : rod === 1 ? ', em uma rodada só' : ''}.`);
    if (num(op.aquecimento) > 0) L.push(`O começo, de ${periodo(op.aquecimento)}, serve para o processo encher e não entra nas contas (aquecimento).`);
    if (num(op.meta) > 0) L.push(`A meta é terminar cada caso em até ${duracao(op.meta)}.`);
    return itens(L);
  }
  function secResultados(E) {
    const r = E.r, op = obj(r.op), W = obj(r.wip), h = { horas: true };
    const avisos = E.frases.filter((f) => f.tipo === 'alerta').map((f) => esc(f.texto));
    const pago = objetos(r.recursos).reduce((s, x) => s + (media(x.custoPago) || 0), 0), pontos = (v) => `${br(v * 100, 1)} pontos`;
    const L = [
      ['Tempo total de um caso, em média', medida(r.ciclo, duracao)], ['Metade dos casos termina em até', medida(r.mediana, duracao)], ['Nove em cada dez terminam em até', medida(r.p90, duracao)],
      ['Casos que entram por semana', medida(r.chegam, qtd)], ['Casos que saem por semana', medida(r.terminam, qtd)], ['Casos em andamento ao mesmo tempo', medida(W, qtd) + (media(W) != null && num(r.wipMax) != null ? `; no pico, ${br(r.wipMax)}` : '')],
      [num(op.meta) > 0 ? `Terminam dentro da meta de ${duracao(op.meta)}` : 'Terminam dentro da meta', medida(r.noPrazo, pct, pontos)], ['Custo de cada caso', media(r.custoCaso) > 0 ? medida(r.custoCaso, reais) : ''], ['Custo da equipe por semana', pago > 0 ? reais(pago) : ''],
    ].filter((l) => l[1]);
    if (!L.length) return itens(avisos, 'avisos');
    const P = E.F.partes, NOMES = [['trabalho', 'Alguém trabalhando', h], ['fila', 'Na fila, com a equipe ocupada', h], ['fora', 'Expediente fechado'], ['espera', 'Espera do processo (prazo, lote)'], ['sinc', 'Um caminho esperando o outro']];
    const partes = E.F.total > 0 ? NOMES.filter(([k]) => P[k] > 0).map(([k, n, o]) => [n, duracao(P[k], o), pct(P[k] / E.F.total), barra(P[k] / E.F.total)]) : [];
    const fins = Object.entries(obj(r.fins)).filter(([, v]) => num(v) > 0).map(([k, v]) => [esc(nomeCurto(k, 'Fim')), pct(v), barra(v)]);
    return (avisos.length ? `<h3>Antes de usar estes números</h3>${itens(avisos, 'avisos')}` : '') + tabela(['Medida', 'Resultado'], L).replace('<table>', '<table class="chave">')
      + (L.some((l) => /margem/.test(l[1])) ? p('A margem é de 95% de confiança: a média de verdade deste modelo deve estar entre o valor menos a margem e o valor mais a margem. Ela mede a sorte do sorteio, não erro nos tempos informados.', 'nota') : '')
      + (partes.length ? `<h3>Para onde vai o tempo de um caso</h3>${tabela(['Parte', '>Tempo médio', '>Parte do total', ''], partes)}${p('Quando há caminhos ao mesmo tempo, as partes somam mais do que o tempo total. Trabalho e fila estão em horas de expediente; um dia, nos outros, tem 24 horas.', 'nota')}` : '')
      + (fins.length > 1 ? `<h3>Como os casos terminam</h3>${tabela(['Fim', '>Casos', ''], fins)}` : '');
  }
  function secGargalo(E) {
    const de = (t) => E.frases.filter((f) => f.tipo === t).map((f) => esc(f.texto));
    // Sem gargalo mas com equipe quase cheia, a resposta veio como alerta: repete aqui, senão a seção não responde à própria pergunta.
    const resposta = E.frases.filter((f) => f.tipo === 'alerta' && /^(Não há gargalo|Nenhuma equipe)/.test(f.texto)).map((f) => esc(f.texto));
    return de('gargalo').map((t) => p(t, 'gargalo')).join('') + resposta.map((t) => p(t)).join('') + itens([...de('espera'), ...de('folga')]) + (de('custo').length ? `<h3>Custo</h3>${itens(de('custo'))}` : '');
  }
  function secEquipe(E) {
    const recs = objetos(E.r.recursos), caps = objetos(E.c.recursos);
    const base = recs.length ? recs : caps, g = E.F.gargalo;
    const t = tabela(['Equipe', '>Pessoas', '>Tempo em uso', '', '>Esperando, em média', '>Parte da fila', '>Aguenta por semana'], base.map((x) => {
      const k = caps.find((y) => y.id === x.id) || {}, u = media(x.uso) ?? (recs.length ? null : num(x.carga));
      return [esc(nomeCurto(x.nome, 'Equipe sem nome')), num(x.qtd) == null ? '' : br(x.qtd), u == null ? '' : pct(u) + (margem(x.uso) > 0 ? `<div>margem de ${br(margem(x.uso) * 100, 1)} pontos</div>` : ''), u == null ? '' : barra(u), media(x.naFila) == null ? '' : qtd(media(x.naFila)), recs.length && num(x.parteDaFila) != null ? pct(x.parteDaFila) : '', num(k.porSemana) == null ? '' : `${qtd(k.porSemana)} casos`];
    }), (i) => (g && base[i] === g ? 'marcado' : ''));
    if (!t) return '';
    const ex = recs.filter((x) => media(x.extra) >= 0.05).map((x) => `${esc(nomeCurto(x.nome, 'Equipe sem nome'))} faz ${br(media(x.extra), 1)} h extras por semana.`);
    return t + (g ? p('Em amarelo, o gargalo.', 'nota') : '') + itens(ex) + p(`O tempo em uso conta só o trabalho deste processo, dentro do expediente.${caps.length ? ' O que cada equipe aguenta é o teto, sem folga nenhuma; na prática, a fila aparece bem antes.' : ''}`, 'nota');
  }
  function secCarga(E) {
    const K = obj(E.carga), pts = objetos(K.pontos).filter((x) => num(x.fator) > 0).sort((a, b) => a.fator - b.fator);
    if (!pts.length) return '';
    const lim = num(K.fatorLimite), sat = pts.find((x) => x.estado === 'saturado'), ap = pts.find((x) => x.estado === 'apertado'), vezes = (f) => (f === 1 ? 'o movimento de hoje' : `${br(f, 2)} ${f < 2 ? 'vez' : 'vezes'} o movimento de hoje`);
    const fr = [];
    const Kc = obj(K.capacidade), conta = num(Kc.fatorConta), foge = Kc.desiste === true && lim >= 1 && conta > 0 && conta < 0.95 * lim;
    const hojeOk = pts.some((x) => x.fator === 1 && x.estado !== 'saturado');
    if (lim > 0 && lim < 1 && hojeOk) fr.push('Hoje a fila não cresce só porque muita gente desiste antes. A equipe não atende todo mundo.');
    else if (foge) fr.push(`A fila só cresce sem parar com cerca de ${vezes(Math.round(lim * 100) / 100)}, mas porque quem espera demais desiste.${Kc.extra ? ' Bem antes disso, mais gente vai embora.' : ` A equipe só tem horas para atender todo mundo até ${vezes(Math.round(conta * 100) / 100)}.`}`);
    else if (lim > 0) fr.push(lim < 1 ? `A equipe de hoje não dá conta: aguenta no máximo ${pct(lim)} do movimento atual.` : `No limite, a equipe de hoje aguenta cerca de ${vezes(Math.round(lim * 100) / 100)}.`);
    if (ap && (!sat || ap.fator < sat.fator)) fr.push(ap.fator === 1 ? 'Hoje o processo já está apertado.' : `Nos níveis testados, o aperto aparece com ${br(ap.fator, 2)} ${ap.fator < 2 ? 'vez' : 'vezes'}.`);
    if (sat) fr.push(sat.fator === 1 ? 'Já com o movimento de hoje, a fila cresce sem parar.' : `Com ${br(sat.fator, 2)} ${sat.fator < 2 ? 'vez' : 'vezes'}, a fila cresce sem parar.`); else fr.push(`Até ${vezes(pts[pts.length - 1].fator)}, o maior nível testado, o processo não travou.`);
    const NOME = { folga: 'Com folga', apertado: 'Apertado', saturado: 'Não dá conta' };
    return p(fr.join(' ')) + tabela(['Movimento', '>Entram por semana', '>Saem por semana', '>Tempo médio', '>Equipe mais ocupada', '>Custo por caso', 'Situação'], pts.map((x) => [
      x.fator === 1 ? '<strong>Hoje</strong>' : `${br(x.fator, 2)} ${x.fator < 2 ? 'vez' : 'vezes'}`, media(x.chegam) == null ? '' : qtd(media(x.chegam)), media(x.terminam) == null ? '' : qtd(media(x.terminam)), x.estado === 'saturado' ? 'só cresce' : media(x.ciclo) == null ? '' : duracao(media(x.ciclo)),
      num(x.usoMax) == null ? '' : `${esc(nomeCurto(x.gargalo, 'Equipe sem nome'))}, ${pct(x.usoMax)}`, x.estado !== 'saturado' && media(x.custoCaso) > 0 ? reais(media(x.custoCaso)) : '', Object.hasOwn(NOME, x.estado) ? junto(NOME[x.estado]) : '',
    ])) + p('O teste usa até 8 repetições por nível, então a linha de hoje pode variar um pouco do resultado principal.', 'nota');
  }
  /** Diferença média entre dois resultados. Com as mesmas rodadas, compara uma a uma; senão, soma as margens. */
  function diferenca(a, b, k) {
    const M = motor(), x = lista(obj(a.amostras)[k]), y = lista(obj(b.amostras)[k]), oa = obj(a.op), ob = obj(b.op);
    if (M && x.length > 1 && x.length === y.length && oa.semente === ob.semente && oa.duracao === ob.duracao && oa.aquecimento === ob.aquecimento) {
      const d = M.resumo(x.map((v, i) => (num(v) == null || num(y[i]) == null ? NaN : y[i] - v)));
      if (num(d.media) != null) return { v: d.media, m: num(d.margem) };
    }
    const ma = media(a[k]), mb = media(b[k]);
    return ma == null || mb == null ? null : { v: mb - ma, m: margem(a[k]) == null || margem(b[k]) == null ? null : Math.hypot(margem(a[k]), margem(b[k])) };
  }
  function secComparacao(E) {
    const cs = objetos(Array.isArray(E.comparacao) ? E.comparacao : obj(E.comparacao).cenarios).map((c, i) => ({ nome: nomeCurto(c.nome, `Cenário ${i + 1}`), desc: esc(primeiro(c, 'descricao', 'mudancas')), r: obj(c.resultado || c) })).filter((c) => media(c.r.ciclo) != null || media(c.r.terminam) != null);
    if (cs.length < 2) return '';
    const sobra = (r) => media(r.chegam) > 0 && media(r.terminam) != null && media(r.terminam) < 0.95 * media(r.chegam), a = cs[0], q = (c) => `"${esc(c.nome)}"`;
    const paga = (r) => media(r.custoPago) ?? (Array.isArray(r.recursos) ? objetos(r.recursos).reduce((s, x) => s + (media(x.custoPago) || 0), 0) : null);
    const fr = cs.slice(1).map((c) => {
      const d = diferenca(a.r, c.r, 'ciclo');
      if (!d) return '';
      if (d.m == null) return `Entre ${q(a)} e ${q(c)}, o tempo médio muda ${duracao(Math.abs(d.v))}, mas sem margem não dá para saber se é sorte.`;
      if (Math.abs(d.v) <= d.m) return `Entre ${q(a)} e ${q(c)}, a diferença no tempo médio cabe na margem de ${duracao(d.m)}. Não dá para dizer qual é melhor.`;
      const dc = paga(a.r) != null && paga(c.r) != null ? paga(c.r) - paga(a.r) : 0;
      return `Com ${q(c)}, o tempo médio de cada caso ${d.v < 0 ? 'cai' : 'sobe'} ${duracao(Math.abs(d.v))} em relação a ${q(a)}${d.m < 1e-9 ? '' : `, com margem de ${duracao(d.m)}`}.${Math.abs(dc) >= 0.01 ? ` A equipe custa ${reais(Math.abs(dc))} a ${dc > 0 ? 'mais' : 'menos'} por semana.` : ''}`;
    }).filter(Boolean);
    const cheios = cs.filter((c) => sobra(c.r));
    if (cheios.length) fr.push(`Em ${eList(cheios.map(q))}, saem menos casos do que entram. O tempo médio ali depende da duração do estudo, então a diferença exata não vale.`);
    return itens(fr) + tabela(['Cenário', '>Tempo médio', '>Nove em dez até', '>Saem por semana', '>Dentro da meta', '>Custo por caso', '>Equipe por semana'], cs.map(({ nome, desc, r }) => [
      `<strong>${esc(nome)}</strong>${desc ? `<div>${desc}</div>` : ''}`, media(r.ciclo) == null ? '' : duracao(media(r.ciclo)) + (margem(r.ciclo) > 0 ? `<div>margem de ${duracao(margem(r.ciclo))}</div>` : ''), media(r.p90) == null ? '' : duracao(media(r.p90)), media(r.terminam) == null ? '' : qtd(media(r.terminam)), media(r.noPrazo) == null ? '' : pct(media(r.noPrazo)), media(r.custoCaso) > 0 ? reais(media(r.custoCaso)) : '', paga(r) > 0 ? reais(paga(r)) : '',
    ]));
  }
  function secMelhorias(E) {
    const m = E.melhorias, v = Array.isArray(m) ? m : obj(m).itens || obj(m).acoes, L = [];
    for (const x of lista(v)) {
      const o = typeof x === 'string' ? { titulo: x } : obj(x), titulo = esc(primeiro(o, 'titulo', 'oque', 'acao', 'texto', 'nome')), detalhe = esc(primeiro(o, 'como', 'descricao'));
      if (titulo || detalhe) L.push([String(L.length + 1), `${titulo && `<strong>${titulo}</strong>`}${detalhe && `<div>${detalhe}</div>`}`, esc(primeiro(o, 'problema', 'porque', 'motivo')), esc(primeiro(o, 'ganho', 'medida')), esc(primeiro(o, 'responsavel', 'quem')), junto(esc(dataBr(primeiro(o, 'prazo', 'quando')))), esc(primeiro(o, 'situacao', 'status'))]);
    }
    return tabela(['', 'O que fazer', 'Problema que resolve', 'Ganho esperado', 'Quem', 'Prazo', 'Situação'], L);
  }
  function secRevisao(E) {
    const v = Array.isArray(E.revisao) ? E.revisao : obj(E.revisao).itens || obj(E.revisao).problemas, por = new Map(E.ordem.map((n) => [n.id, n]));
    const NIVEL = { erro: [0, 'Corrigir'], aviso: [1, 'Conferir'], alerta: [1, 'Conferir'], dica: [2, 'Sugestão'], sugestao: [2, 'Sugestão'] };
    const L = lista(v).map((x) => (typeof x === 'string' ? { texto: x } : obj(x))).map((x) => {
      const n = primeiro(x, 'nivel', 'gravidade', 'tipo').toLowerCase(), k = Object.hasOwn(NIVEL, n) ? NIVEL[n] : [1, ''], como = esc(primeiro(x, 'comoResolver', 'como', 'sugestao')), t = esc(primeiro(x, 'texto', 'mensagem', 'titulo'));
      return { k: k[0], l: [k[1], por.has(x.id) ? esc(nomeNo(por.get(x.id))) : '', t + (como ? `<div>${como}</div>` : '')] };
    }).filter((x) => x.l[2]).sort((a, b) => a.k - b.k);
    return tabela(['', 'Onde', 'O que foi visto'], L.map((x) => x.l));
  }
  function secLimites(E) {
    if (!E.temResultado) return E.ordem.length ? p('Este documento descreve o processo como foi desenhado. Não houve simulação, então ele não diz quanto tempo leva nem onde está o gargalo.') : '';
    const L = ['O resultado vale para o processo desenhado e para os tempos informados. Se eles estiverem errados, a conta sai errada, mesmo com margem pequena.'];
    const tempos = E.el ? E.ordem.filter((n) => n.tipo === 'tarefa').map((n) => obj(pega(E.el, n.id)).tempo).filter(Boolean) : [], med = tempos.filter((t) => t.tipo === 'amostra').length;
    if (tempos.length) L.push(med === tempos.length ? 'Todos os tempos vieram de medições.' : med ? `De ${br(tempos.length)} passos com tempo, só ${br(med)} ${med === 1 ? 'veio' : 'vieram'} de medições. Os outros são estimativas.` : 'Os tempos são estimativas, não medições. Cronometrar os passos que mais pesam é o melhor jeito de confirmar.');
    if (E.F.semTempo.length) L.push(`Sem tempo informado: ${E.F.semTempo.map((x) => `"${esc(x.nome)}"`).join(', ')}.`);
    if (E.temDados && E.recursos.some((x) => !E.calendarios.some((c) => c.id === x.calendario))) L.push('Há equipe sem horário definido, que contou como disponível 24 horas por dia.');
    L.push('Falta, atraso, retrabalho e quebra só entram se estiverem no desenho. As pessoas não cansam nem mudam de ritmo quando a fila cresce.', 'A equipe trabalha só neste processo. Se ela divide o dia com outras tarefas, sobra menos gente do que o estudo supõe.', 'Cada decisão é um sorteio com a chance informada, sem olhar o tipo do caso. Na fila, passa primeiro a maior prioridade e, depois, quem chegou antes.');
    return itens(L);
  }

  const CSS = `
@page{size:A4;margin:16mm 15mm 18mm;@bottom-right{content:counter(page);font:9pt "Segoe UI",system-ui,sans-serif;color:#55626e}}
@page deitada{size:A4 landscape;margin:14mm}
*{box-sizing:border-box}
html{background:#e9ecee;-webkit-text-size-adjust:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0 auto;max-width:210mm;padding:16mm 15mm;background:#fff;color:#16202a;font:10.5pt/1.5 "Segoe UI",system-ui,-apple-system,Roboto,"Helvetica Neue",Arial,sans-serif;overflow-wrap:anywhere}
p,ul{margin:0 0 3.5mm;max-width:165mm}ul{padding-left:5mm}li{margin-bottom:1.4mm}
h1{margin:0;font-size:30pt;line-height:1.1;font-weight:700;letter-spacing:-.01em;text-wrap:balance}
h2{margin:12mm 0 4mm;padding-top:2.5mm;border-top:1.5pt solid #16202a;font-size:15pt;line-height:1.25;break-after:avoid}
h2 .n{display:inline-block;min-width:9mm;color:#0a5c63}
h3{margin:6mm 0 2mm;font-size:11pt;break-after:avoid}
a{color:inherit;text-decoration:none}
.capa{border-top:5mm solid #0a5c63;padding-top:12mm}
.capa .projeto{margin:0 0 3mm;font-size:13pt;color:#0a5c63}
.capa .sobre{margin:4mm 0 0;font-size:12pt;color:#55626e}
.capa .resumo{margin-top:12mm;font-size:12pt}
.capa .indice{margin-top:10mm;padding:0;list-style:none;columns:2;column-gap:10mm;font-size:10pt}
.indice li{break-inside:avoid;padding:1.2mm 0;margin:0;border-bottom:.5pt solid #c9d0d6}.indice b{display:inline-block;min-width:7mm;color:#0a5c63}
.carimbo{display:flex;flex-wrap:wrap;margin:12mm 0 0;border:1pt solid #16202a}
.carimbo div{flex:1 1 35mm;padding:2mm 3mm;border-right:.5pt solid #16202a;margin-right:-.5pt}.carimbo div:last-child{border-right:0;margin-right:0}.carimbo dt{font-size:8.5pt;color:#55626e}.carimbo dd{margin:0;font-weight:600}
table{width:100%;margin:0 0 4mm;border-collapse:collapse;font-size:9.5pt;line-height:1.4;font-variant-numeric:tabular-nums}
table:not(.passos):not(:has(tbody tr:nth-child(11))){break-inside:avoid}
thead{display:table-header-group}tr{break-inside:avoid}
th{padding:1.5mm 2mm;text-align:left;vertical-align:bottom;font-weight:600;color:#55626e;border-bottom:1pt solid #16202a;overflow-wrap:normal}
td{padding:1.8mm 2mm;vertical-align:top;border-bottom:.5pt solid #c9d0d6}
th:first-child,td:first-child{padding-left:0}th:last-child,td:last-child{padding-right:0}
td{overflow-wrap:normal}.d{text-align:right}.d div,.j{white-space:nowrap}td div{color:#55626e;white-space:pre-line}td div b{font-weight:600;color:#16202a}
.passos td:nth-child(2){width:46%}.passos td:first-child{color:#0a5c63;font-weight:600}.passos .d{white-space:nowrap}.passos th.d{white-space:normal}
.chave td:first-child{width:45%;color:#55626e}.chave td:last-child{font-weight:600}
.barra{display:block;width:32mm;height:3mm;margin-top:1.1mm;background:#e4e9eb}.barra i{display:block;height:100%;background:#0a5c63}
.marcado td{background:#ffc21a}.marcado td div{color:#16202a}.marcado .barra{background:#fff}.marcado .barra i{background:#16202a}.marcado td:first-child{padding-left:2mm;font-weight:600}.marcado td:last-child{padding-right:2mm}
.gargalo{max-width:none;padding:4mm 5mm;background:#ffc21a;font-size:12pt;font-weight:600;break-inside:avoid}
.nota{font-size:9pt;color:#55626e}.avisos li{font-weight:600}
figure{margin:0 0 3mm;padding:4mm;border:.5pt solid #c9d0d6}figure svg{display:block;width:100%;height:auto;max-height:225mm}
@media screen and (max-width:700px){body{padding:6mm 5mm}h1{font-size:22pt}.capa .indice{columns:1}table{display:block;overflow-x:auto}td.d,th{white-space:nowrap}.passos td:nth-child(2){min-width:55mm}}
@media print{html{background:#fff}body{max-width:none;padding:0}
.capa{display:flex;flex-direction:column;min-height:258mm;break-after:page}.capa .carimbo{margin-top:auto}
.deitada{page:deitada}.deitada h2{margin-top:0}.deitada svg{max-height:140mm}h2{margin-top:9mm}}
`;

  /** Documento completo em HTML. Cada parte que faltar, ou vier sem nada útil, some junto com o título. */
  function montar(entrada) {
    const X = obj(entrada), dados = obj(X.dados), r = obj(X.resultado), c = obj(X.capacidade), F = fatos(r, c, X.grafo), mapa = (v) => (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length ? v : null);
    const E = {
      svg: X.svg, grafo: X.grafo, dados, docs: X.docs, revisao: X.revisao, r, c, carga: X.carga, comparacao: X.comparacao, melhorias: X.melhorias, F, frases: frases(r, c, X.grafo), ordem: ordem(X.grafo),
      el: mapa(dados.elementos), fl: mapa(dados.fluxos) || (mapa(dados.elementos) ? {} : null), chegadas: obj(dados.chegadas), recursos: objetos(dados.recursos), calendarios: objetos(dados.calendarios), temDados: Object.keys(dados).length > 0, temResultado: F.temResultado,
    };
    const partes = [
      ['Desenho do processo', secDesenho(E)], ['Quem faz o quê', secPassos(E)], ['Decisões e chances', secDecisoes(E)], ['Pontos a revisar', secRevisao(E)], ['Como a simulação foi feita', secPremissas(E)], ['Resultados', E.temResultado ? secResultados(E) : itens(E.frases.map((f) => esc(f.texto)), 'avisos')],
      [F.gargalo ? 'Onde está o gargalo e por quê' : 'Gargalo, esperas e folgas', secGargalo(E)], ['Equipe e tempo em uso', secEquipe(E)], ['Teste de carga', secCarga(E)], ['Comparação de cenários', secComparacao(E)], ['Plano de melhorias', secMelhorias(E)], ['Limites do estudo', secLimites(E)],
    ].filter((x) => x[1]);
    const po = obj(X.projeto), projeto = esc(linha(X.projeto)) || esc(linha(po.nome)), sobre = esc(X.objetivo) || esc(primeiro(po, 'objetivo', 'descricao')), nome = esc(linha(X.nome)) || projeto || 'Processo sem nome';
    const resumo = [];
    if (E.temResultado) {
      const grave = F.saturada || F.presos ? E.frases[0].tipo === 'alerta' && E.frases[0] : null, g = E.frases.find((f) => f.tipo === 'gargalo' || /^(Não há (um )?gargalo|Há fila,|Ainda não há|A fila está)/.test(f.texto)), n = E.frases.filter((f) => f.tipo === 'alerta' && f !== grave && f !== g).length;
      if (grave) resumo.push(esc(grave.texto)); else if (media(r.ciclo) != null) resumo.push(`Cada caso leva ${medida(r.ciclo, duracao)}, do começo ao fim.`);
      if (g) resumo.push(esc(g.texto));
      if (n) resumo.push(`Há ${n === 1 ? '1 aviso' : `${n} avisos`} em "Resultados" para ler antes de decidir.`);
    }
    const carimbo = [['Projeto', projeto !== nome ? projeto : ''], ['Cenário', esc(linha(X.cenario))], ['Feito por', esc(linha(X.autor))], ['Data', esc(dataBr(X.data))]].filter((x) => x[1]).map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join('');
    return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${nome}: estudo do processo</title><style>${CSS}</style></head>
<body><header class="capa"><p class="projeto">Estudo do processo</p><h1>${nome}</h1>${p(sobre, 'sobre')}${resumo.length ? `<div class="resumo">${resumo.map((t) => p(t)).join('')}</div>` : ''}${partes.length > 1 ? `<ol class="indice">${partes.map(([t], i) => `<li><a href="#s${i + 1}"><b>${i + 1}</b>${t}</a></li>`).join('')}</ol>` : ''}${carimbo ? `<dl class="carimbo">${carimbo}</dl>` : ''}</header>
<main>${partes.map(([t, h], i) => `<section${t === 'Desenho do processo' && E.deitado ? ' class="deitada"' : ''}><h2 id="s${i + 1}"><span class="n">${i + 1}</span>${t}</h2>${h}</section>`).join('\n')}</main></body></html>`;
  }

  // ---------- CSV ----------
  /** Tabelas do resultado para o Excel em português. O grafo é opcional: com ele, saem também os caminhos com nome. */
  function csv(resultado, grafo) {
    const r = obj(resultado), blocos = [];
    // Apóstrofo na frente impede o Excel de tratar texto como fórmula.
    const t = (v) => { const s = typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u202a-\u202e\u2066-\u2069]/g, '') : ''; return `"${(/^\s*[=+\-@\uff1d\uff0b\uff0d\uff20]/.test(s) ? "'" : '') + s.replace(/\s+/g, ' ').trim().replace(/"/g, '""')}"`; };
    const n = (v, casas = 4) => (num(v) == null ? '' : v.toLocaleString('pt-BR', { useGrouping: false, maximumFractionDigits: casas }));
    const bloco = (titulo, cab, linhas) => { if (linhas.length) blocos.push([t(titulo), cab.map(t).join(';'), ...linhas.map((l) => l.join(';'))].join('\r\n')); };
    const P = obj(r.partes), mm = (m, f = 1) => [n(media(m) == null ? null : media(m) * f), n(margem(m) == null ? null : margem(m) * f)];
    bloco('Resumo', ['Medida', 'Média', 'Margem 95%'], [['Tempo médio por caso (min)', r.ciclo], ['Metade termina em até (min)', r.mediana], ['Nove em dez terminam em até (min)', r.p90], ['95 em 100 terminam em até (min)', r.p95], ['Entram por semana', r.chegam], ['Saem por semana', r.terminam], ['Em andamento ao mesmo tempo', r.wip], ['Dentro da meta (%)', r.noPrazo, 100], ['Custo por caso (R$)', r.custoCaso], ['Trabalho por caso (min)', P.trabalho], ['Fila por caso (min)', P.fila], ['Expediente fechado por caso (min)', P.fora], ['Espera do processo por caso (min)', P.espera], ['Um caminho esperando o outro, por caso (min)', P.sinc]].filter((x) => media(x[1]) != null).map(([k, m, f]) => [t(k), ...mm(m, f)]));
    const TIPO = { inicio: 'início', fim: 'fim', fimTotal: 'fim', tarefa: 'tarefa', sub: 'subprocesso', xor: 'decisão', and: 'paralelo', or: 'decisão múltipla', espera: 'espera', passa: 'evento', borda: 'desvio' };
    bloco('Passos', ['Passo', 'Tipo', 'Vezes por semana', 'Trabalho por vez (min)', 'Fila por vez (min)', 'Expediente fechado por vez (min)', 'Espera por vez (min)', 'Maior fila (min)', 'Casos na fila, média', 'Casos na fila, pico', 'Parte da fila (%)', 'Custo por semana (R$)', 'Casos presos'],
      Object.values(obj(r.elementos)).filter((e) => e && typeof e === 'object').map((e) => [t(e.nome), t(Object.hasOwn(TIPO, e.tipo) ? TIPO[e.tipo] : ''), ...[e.vezes, e.servico, e.fila, e.fora, e.espera].map((m) => n(media(m))), n(e.filaMax), n(media(e.naFila)), n(e.naFilaMax), n(num(e.parteDaFila) == null ? null : e.parteDaFila * 100), n(media(e.custo)), n(e.presos)]));
    bloco('Equipe', ['Equipe', 'Pessoas', 'Tempo em uso (%)', 'Margem (pontos)', 'Horas usadas por semana', 'Horas disponíveis por semana', 'Horas extras por semana', 'Esperando, média', 'Esperando, pico', 'Parte da fila (%)', 'Custo do trabalho por semana (R$)', 'Custo pago por semana (R$)'],
      objetos(r.recursos).map((x) => [t(x.nome), n(x.qtd), ...mm(x.uso, 100), ...[x.horas, x.disponivel, x.extra, x.naFila].map((m) => n(media(m))), n(x.naFilaMax), n(num(x.parteDaFila) == null ? null : x.parteDaFila * 100), n(media(x.custoUsado)), n(media(x.custoPago))]));
    const por = new Map(nosDe(grafo).map((x) => [x.id, x])), fl = obj(r.fluxos);
    bloco('Caminhos', ['De', 'Resposta', 'Para', 'Casos por semana', 'Margem 95%'], fluxosDe(grafo).filter((f) => por.has(f.de) && por.has(f.para) && media(pega(fl, f.id)) != null).map((f) => [t(nomeNo(por.get(f.de))), t(f.nome), t(nomeNo(por.get(f.para))), ...mm(pega(fl, f.id))]));
    bloco('Como terminam', ['Fim', 'Casos (%)'], Object.entries(obj(r.fins)).filter(([, v]) => num(v) != null).map(([k, v]) => [t(k), n(v * 100)]));
    return '\uFEFF' + blocos.join('\r\n\r\n') + (blocos.length ? '\r\n' : '');
  }

  const Relatorio = { montar, frases, duracao, distribuicao, csv, limparSvg, ordem, horario };
  if (typeof module !== 'undefined' && module.exports) module.exports = Relatorio;
  else globalThis.Relatorio = Relatorio;
})();
