/* Confere o desenho e os dados antes de simular, e diz o que está errado e como resolver.
   Caso preso e passo repetido não são adivinhados pela forma do desenho: o revisor anda com as fichas por todos os
   estados possíveis de cada nível, como o motor faria, e só acusa o que de fato pode acontecer. */
(function () {
  'use strict';
  const LIMITE = 40000; // estados visitados por revisão
  const MAX_NOS = 3000; // acima disso, não explora os estados
  const NIVEL = { erro: 0, aviso: 1, dica: 2 };
  const SEMANA = 10080, PADRAO = { duracao: 4 * SEMANA, aquecimento: SEMANA, rodadas: 10 }; // iguais aos do motor
  const motor = () => globalThis.Motor || (typeof require === 'function' ? require('./motor.js') : null);

  // ---------- Leitura desconfiada ----------
  const obj = (x) => (x && typeof x === 'object' ? x : {});
  const lista = (x) => (Array.isArray(x) ? x.filter((y) => y && typeof y === 'object') : []);
  const pega = (o, k) => (o && typeof o === 'object' && Object.hasOwn(o, k) ? o[k] : undefined);
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
  const limpo = (s) => (typeof s === 'string' ? s.slice(0, 400).replace(/\p{C}/gu, ' ').replace(/\s+/g, ' ').trim() : '');
  const curto = (s) => { const c = [...limpo(s)]; return c.length > 60 ? c.slice(0, 57).join('') + '...' : c.join(''); };
  const chave = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  // ---------- Nomes ----------
  const semTempo = (s) => s.replace(/\(\s?\d+(?:[.,]\d+)?\s?(?:segundos?|seg|s|minutos?|min|horas?|h|dias?|semanas?)\s?\)\s?$/i, '').trim();
  const conjunto = (s) => new Set(s.split(' '));
  // Terminam como verbo, mas são nomes ou adjetivos.
  const NAO_VERBO = conjunto('ar lar mar bar par lugar celular hangar exemplar titular auxiliar familiar escolar particular similar circular popular regular irregular militar solar hospitalar pilar radar altar polegar acucar dolar modular tubular angular nuclear linear preliminar pomar colar jantar webinar ímpar impar elixir souvenir porvir');
  const VERBO_ER = conjunto('receber vender fazer refazer desfazer atender responder preencher escolher recolher devolver resolver escrever ler ver rever mover remover promover fornecer trazer manter obter conter reter encher descer acender prender suspender estender entender defender esclarecer estabelecer oferecer reconhecer abastecer vencer convencer converter inserir percorrer socorrer submeter prometer remeter bater varrer torcer cozer moer');
  const VERBO_OR = conjunto('por compor propor repor dispor expor impor depor');
  // Terceira pessoa que não se confunde com nome de coisa.
  const VERBO_3 = conjunto('faz envia recebe confere emite paga separa embala imprime assina aprova avisa liga verifica analisa preenche lanca registra cadastra despacha carrega descarrega monta solicita escolhe define fecha abre atualiza arquiva calcula agenda responde devolve encaminha libera digita guarda leva busca coloca retira prepara gera corta solda pinta limpa testa mede organiza informa negocia instala inspeciona');
  const palavras = (s) => chave(s).match(/\p{L}+/gu) || [];
  const verbo = (p) => !!p && (VERBO_3.has(p) || VERBO_ER.has(p) || VERBO_OR.has(p) || (/^.{2,}[ai]r$/.test(p) && !NAO_VERBO.has(p)));
  const SUBSTANTIVO = conjunto('pedido pedidos nota notas cliente clientes fornecedor fornecedores produto produtos estoque relatorio relatorios contrato contratos boleto boletos documento documentos cadastro orcamento orcamentos reuniao material materiais mercadoria mercadorias planilha formulario email triagem');
  const VERBO_AGEM = conjunto('agem reagem interagem');
  function comecaComNome(s) { // na dúvida, fica quieto
    const m = /\p{L}+/u.exec(s);
    if (!m) return false;
    const p = m[0].toLowerCase(), q = chave(p);
    return SUBSTANTIVO.has(q) || /(^análise|.{2,}(ção|ções|cao|coes|são|sões|ência|ância))$/.test(p) || /.{3,}(mento|mentos|dade|dades)$/.test(q) || (/.{2,}agem$/.test(q) && !VERBO_AGEM.has(q));
  }
  function duasCoisas(s) {
    if (!verbo(palavras(s)[0])) return false;
    return chave(s).split(/ e |;/).slice(1).some((parte) => verbo(palavras(parte.replace(/^\s*(depois|entao|em seguida|ja|tambem)\s+/, ''))[0]));
  }

  // ---------- Desenho em forma de rede ----------
  const ATIV = new Set(['tarefa', 'sub', 'espera']), PORTAO = new Set(['xor', 'and', 'or']);
  const COMO = { inicio: 'o início sem nome', fim: 'o fim sem nome', fimTotal: 'o fim sem nome', tarefa: 'a tarefa sem nome', sub: 'o subprocesso sem nome', xor: 'a decisão sem nome', or: 'a decisão "um ou mais" sem nome', and: 'o paralelo sem nome', espera: 'a espera sem nome', borda: 'o evento de borda sem nome' };

  function montar(grafo) {
    const g = obj(grafo), nos = [], por = new Map(), setas = [];
    for (const n of lista(g.nos)) {
      if (typeof n.id !== 'string' || !n.id || por.has(n.id)) continue;
      const nome = limpo(n.nome), x = { i: nos.length, id: n.id, tipo: typeof n.tipo === 'string' ? n.tipo : 'passa', bpmn: n.bpmn, multi: n.multi, gatilho: n.gatilho, interrompe: n.interrompe !== false, nome, raia: limpo(n.raia), anexadoA: n.anexadoA, paiId: n.pai, pai: null, casa: null, ent: [], sai: [], bordas: [], msgs: [], vem: [] };
      x.diz = nome ? `"${curto(nome)}"` : COMO[x.tipo] || 'o evento sem nome';
      nos.push(x); por.set(n.id, x);
    }
    for (const n of nos) if (n.paiId !== undefined && n.paiId !== null) n.pai = por.get(n.paiId) || null;
    for (const n of nos) { const v = new Set([n]); for (let p = n.pai; p; p = p.pai) { if (v.has(p)) { n.pai = null; break; } v.add(p); } }
    for (const f of lista(g.fluxos)) {
      const a = por.get(f.de), b = por.get(f.para);
      if (!a || !b || a.pai !== b.pai) continue;
      const s = { i: setas.length, id: typeof f.id === 'string' ? f.id : null, nome: limpo(f.nome), a, b };
      setas.push(s); b.ent.push(s);
      if (a.tipo !== 'fim' && a.tipo !== 'fimTotal') a.sai.push(s);
    }
    for (const n of nos) if (n.tipo === 'borda') { const c = por.get(n.anexadoA); if (c && c !== n && c.pai === n.pai && ATIV.has(c.tipo)) { n.casa = c; c.bordas.push(n); } }
    for (const m of lista(g.mensagens)) { const a = por.get(m.de), b = por.get(m.para); if (a && b) { a.msgs.push(b); b.vem.push(a); } }
    for (const n of nos) n.ouve = n.vem.length > 0 && (n.tipo === 'tarefa' || n.tipo === 'espera'); // só estes param até a mensagem chegar

    const memo = new Map();
    /** Tudo o que vem depois de um nó (o próprio só entra se houver volta). */
    const depois = (n) => {
      let v = memo.get(n);
      if (v) return v;
      memo.set(n, (v = new Set()));
      const q = [n];
      while (q.length) { const x = q.pop(); for (const s of x.sai) if (!v.has(s.b)) { v.add(s.b); q.push(s.b); } for (const b of x.bordas) if (!v.has(b)) { v.add(b); q.push(b); } }
      return v;
    };
    const filhos = new Map([[null, []]]);
    for (const n of nos) { if (!filhos.has(n.pai)) filhos.set(n.pai, []); filhos.get(n.pai).push(n); if (n.tipo === 'sub' && !filhos.has(n)) filhos.set(n, []); }
    /** Onde as fichas nascem em um nível. Subprocesso sem início começa por tudo que não tem entrada. */
    const entradas = (pai) => { const f = filhos.get(pai) || [], ini = f.filter((n) => n.tipo === 'inicio'); return ini.length ? ini.map((n) => [n]) : pai ? [f.filter((n) => !n.ent.length && n.tipo !== 'borda')] : []; };
    return { nos, por, setas, depois, filhos, entradas };
  }
  const abre = (n) => (n.tipo === 'and' || !PORTAO.has(n.tipo)) && n.sai.length > 1; // sai por todos os caminhos ao mesmo tempo
  const escolhe = (n) => (n.tipo === 'xor' || n.tipo === 'or') && n.sai.length > 1;

  /** Divisão mais próxima de uma junção cujos caminhos chegam por entradas diferentes. */
  function origem(R, j, serve) {
    const chega = (s, e) => s === e || s.b === e.a || R.depois(s.b).has(e.a), v = new Set([j]), q = [j];
    let olhados = 0;
    for (let k = 0; k < q.length; k++) for (const x of [...q[k].ent.map((s) => s.a), ...(q[k].casa ? [q[k].casa] : [])]) {
      if (v.has(x)) continue;
      v.add(x); q.push(x);
      const saidas = [...x.sai, ...x.bordas.flatMap((b) => b.sai)];
      if (!serve(x) || saidas.length < 2 || ++olhados > 60) continue;
      const por = saidas.slice(0, 20).map((s) => j.ent.slice(0, 20).filter((e) => chega(s, e)));
      if (por.some((a, i) => por.some((b, l) => i < l && a.length && b.length && (a.length > 1 || b.length > 1 || a[0] !== b[0])))) return x;
    }
    return null;
  }

  const sincroniza = (n) => (n.tipo === 'and' || n.tipo === 'or') && n.ent.length > 1;
  /** Daqui em diante só há fim: chegar duas vezes não repete nenhum passo. */
  function soFim(R, n) {
    const ok = (x) => !x.msgs.length && !sincroniza(x) && (['xor', 'fim', 'fimTotal'].includes(x.tipo) || (x.tipo === 'passa' && x.sai.length < 2));
    return ok(n) && [...R.depois(n)].every(ok);
  }

  // ---------- Exploração dos estados ----------
  /* Cada seta é um lugar com um único dono (o nó para onde ela aponta), então nós diferentes nunca disputam a mesma ficha e a
     ordem entre eles não muda onde o caso pode travar. Basta andar com um nó por vez, abrindo todas as escolhas dele. A exceção
     são as junções simples: elas ficam para o fim, em todas as ordens, porque é nelas que duas fichas podem se encontrar.
     Um caminho que se separa e nunca mais encontra os outros (destacada) é conferido à parte: ele não interfere, e se nasce
     dentro de uma volta pode existir várias vezes sem que isso seja um defeito.
     Com mensagens = true, segue o caso inteiro pelos processos ligados por mensagem e só procura quem espera para sempre. */
  function explorar(R, inicio, orc, mensagens, destacada) {
    const E = R.setas.length, N = R.nos.length, CAIXA = E + N;
    const alvo = (k) => (k < E ? R.setas[k].b : R.nos[(k - E) % N]);
    const ids = new Map(), est = [], vai = [], presos = new Set(), repetidos = new Set(), dispara = [], avulsos = new Set();
    let completo = true;
    const juncao = new Map(), inocuo = new Map(), antes = new Map(), alts = new Map();
    const mescla = (n) => { let v = juncao.get(n); if (v === undefined) juncao.set(n, (v = n.tipo !== 'and' && n.ent.length + (n.tipo === 'inicio' ? 1 : 0) > 1)); return v; };
    const semEfeito = (n) => { let v = inocuo.get(n); if (v === undefined) inocuo.set(n, (v = soFim(R, n))); return v; };
    const chegamAntes = (s) => { // quem ainda pode mandar ficha por esta entrada sem passar pela própria junção
      let v = antes.get(s);
      if (v) return v;
      antes.set(s, (v = new Set([s.a])));
      const q = [s.a];
      while (q.length) { const x = q.pop(); for (const p of [...x.ent.map((e) => e.a), ...(x.casa ? [x.casa] : [])]) if (p !== s.b && !v.has(p)) { v.add(p); q.push(p); } }
      return v;
    };
    function escolhas(n) { // cada escolha: { e: setas que recebem ficha, m: quem manda mensagem }
      let v = alts.get(n);
      if (v) return v;
      const tudo = { e: n.sai.map((s) => s.i), m: [n] };
      if (n.tipo === 'fim' || n.tipo === 'fimTotal') v = [{ e: [], m: [n] }];
      else if (n.tipo === 'xor' && n.sai.length > 1) v = n.sai.map((s) => ({ e: [s.i], m: [n] }));
      else if (n.tipo === 'or' && n.sai.length > 1) {
        const s = tudo.e, q = s.length;
        v = q <= 5 ? Array.from({ length: 2 ** q - 1 }, (_, b) => s.filter((_, i) => ((b + 1) >> i) & 1)) : [...s.map((x) => [x]), ...(q <= 40 ? s.flatMap((x, i) => s.slice(i + 1).map((y) => [x, y])) : []), s];
        v = v.map((e) => ({ e, m: [n] }));
      } else if (n.bordas.length) {
        const de = (b) => ({ e: b.sai.map((s) => s.i), m: [b] }), corre = n.bordas.filter((b) => !b.interrompe).map(de);
        const base = [tudo, ...n.bordas.filter((b) => b.interrompe).map(de)];
        const sub = corre.length <= 3 ? Array.from({ length: 2 ** corre.length }, (_, b) => corre.filter((_, i) => (b >> i) & 1)) : [[], ...corre.map((c) => [c]), corre];
        v = base.flatMap((a) => sub.map((c) => ({ e: a.e.concat(...c.map((x) => x.e)), m: a.m.concat(...c.map((x) => x.m)) })));
      } else v = [tudo];
      if (!mensagens) for (const a of v) if (a.e.length > 1) a.e = a.e.filter((k) => { if (!destacada(R.setas[k])) return true; avulsos.add(R.setas[k]); return false; });
      alts.set(n, v);
      return v;
    }
    function novo(m) {
      m.sort((a, b) => a - b);
      m = m.filter((k, i) => k !== m[i - 1] || k >= CAIXA || !(alvo(k).tipo === 'fimTotal' || (!mensagens && (alvo(k).ent.length < 2 || semEfeito(alvo(k))))));
      const ch = m.join();
      if (ids.has(ch)) return ids.get(ch);
      if (--orc.resta < 0) { completo = false; return -1; }
      ids.set(ch, est.length); est.push(m); vai.push(null); dispara.push(null);
      return est.length - 1;
    }
    function anda(m, n, usa, qual) {
      const saiu = [];
      for (const a of qual || escolhas(n)) {
        const x = m.slice();
        for (const k of usa) x.splice(x.indexOf(k), 1);
        x.push(...a.e);
        if (mensagens) for (const q of a.m) manda(q, x);
        const k = novo(x);
        saiu.push(k);
      }
      return saiu;
    }
    function manda(q, x) {
      for (const d of q.msgs) {
        if (d.tipo === 'inicio' && !d.pai) x.push(E + d.i);
        else if (d.ouve && !d.pai && x.filter((k) => k === CAIXA + d.i).length < 2) x.push(CAIXA + d.i); // com duas na caixa, conta como sempre cheia
      }
    }
    const confia = (n) => !mensagens || n.vem.some((q) => q.pai); // mensagem que sai de dentro de um subprocesso: supõe que chega

    novo(inicio.map((x) => (x.a ? x.i : E + x.i)));
    for (let c = 0; c < est.length && completo; c++) {
      const m = est[c], fichas = new Map(), caixa = new Map();
      for (const k of m) { const q = k >= CAIXA ? caixa : fichas, n = alvo(k); if (!q.has(n)) q.set(n, []); q.get(n).push(k); }
      let ruim = false;
      for (const [n, v] of fichas) {
        if (n.tipo === 'fim' || n.tipo === 'fimTotal' || semEfeito(n)) continue;
        if (sincroniza(n) || mensagens ? v.some((k, i) => k === v[i - 1]) : v.length > 1) { if (!mensagens) repetidos.add(n); ruim = true; }
      }
      if (ruim) { vai[c] = []; continue; } // daqui em diante tudo sairia em dobro
      const prontos = [], parados = [], prazos = [];
      let encerra = null;
      for (const [n, v] of fichas) {
        if (n.tipo === 'fimTotal') { encerra = n; continue; }
        let usa = [v[0]];
        if (n.tipo === 'and' && n.ent.length > 1) { usa = [...new Set(v)]; if (usa.length < n.ent.length) { parados.push(n); continue; } }
        else if (n.tipo === 'or' && n.ent.length > 1) {
          usa = [...new Set(v)];
          if (n.ent.some((s) => !usa.includes(s.i) && [...fichas.keys()].some((x) => x !== n && chegamAntes(s).has(x)))) { parados.push(n); continue; }
        } else if (n.ouve && !confia(n)) {
          const cx = caixa.get(n);
          if (!cx) { const b = n.bordas.filter((x) => x.interrompe && x.gatilho === 'tempo'); if (b.length) prazos.push([n, usa, b]); else parados.push(n); continue; }
          if (cx.length < 2) usa = [v[0], cx[0]];
        }
        prontos.push([n, usa]);
      }
      // Um nó por vez: primeiro quem não é junção simples, depois a junção que nenhuma outra ficha alcança. Se nem assim, todas.
      const passo = prontos.find(([n]) => mensagens || !mescla(n) || semEfeito(n)) || prontos.find(([n]) => ![...fichas.keys()].some((x) => x !== n && R.depois(x).has(n)));
      if (prontos.length) {
        const antesDisso = est.length, faz = (x) => { dispara[c] = x.map((y) => y[0]); vai[c] = x.flatMap((y) => anda(m, ...y)); };
        faz(passo ? [passo] : prontos);
        if (passo && prontos.length > 1 && est.length === antesDisso) faz(prontos); // só voltou a lugares conhecidos: não deixa ninguém esquecido
        continue;
      }
      if (prazos.length) { vai[c] = anda(m, prazos[0][0], prazos[0][1], prazos[0][2].map((b) => ({ e: b.sai.map((s) => s.i), m: [b] }))); continue; }
      if (encerra) {
        vai[c] = [];
        if (!mensagens) continue;
        const perto = vizinhos(encerra), x = m.filter((k) => k >= CAIXA || !perto.has(alvo(k))); // encerra só o processo dele; os outros seguem
        manda(encerra, x);
        vai[c] = [novo(x)];
        continue;
      }
      // Tudo parado. Pela norma, a junção "um ou mais" segue se quem falta também poderia chegar por uma entrada que já tem ficha
      // (acontece dentro de voltas).
      const destrava = parados.filter((n) => n.tipo === 'or' && [...fichas.keys()].every((x) => x === n || !n.ent.some((s) => !fichas.get(n).includes(s.i) && chegamAntes(s).has(x)) || n.ent.some((s) => fichas.get(n).includes(s.i) && chegamAntes(s).has(x))));
      if (destrava.length) {
        dispara[c] = destrava;
        vai[c] = destrava.flatMap((n) => anda(m, n, [...new Set(fichas.get(n))]));
        continue;
      }
      vai[c] = [];
      // Quem depende de outro parado não é o culpado.
      for (const n of parados) if (!parados.some((x) => x !== n && R.depois(x).has(n) && !R.depois(n).has(x))) presos.add(n);
    }
    let eterno = null;
    if (completo && !mensagens) { // estados de onde nenhum final é alcançável
      const volta = est.map(() => []), bom = new Uint8Array(est.length), q = [];
      vai.forEach((v, i) => { for (const k of v) volta[k].push(i); if (!v.length) { bom[i] = 1; q.push(i); } });
      while (q.length) for (const k of volta[q.pop()]) if (!bom[k]) { bom[k] = 1; q.push(k); }
      const nos = new Set();
      let isento = false;
      est.forEach((m, i) => { if (bom[i]) return; for (const n of dispara[i] || []) nos.add(n); if (m.some((k) => alvo(k).tipo === 'fimTotal' || [...R.depois(alvo(k))].some((x) => x.tipo === 'fimTotal'))) isento = true; });
      if (nos.size && !isento) { const v = [...nos].filter((n) => R.depois(n).has(n)); eterno = v.find(abre) || v[0] || null; }
    }
    return { presos, repetidos, eterno, completo, avulsos };
  }
  /** Nós ligados por setas, em qualquer sentido. */
  function vizinhos(n) {
    if (n.perto) return n.perto;
    const v = new Set([n]), q = [n];
    while (q.length) { const x = q.pop(); for (const y of [...x.sai.map((s) => s.b), ...x.ent.map((s) => s.a), ...x.bordas, ...(x.casa ? [x.casa] : [])]) if (!v.has(y)) { v.add(y); q.push(y); } }
    for (const x of v) x.perto = v;
    return v;
  }
  /** Tudo o que pode acontecer em um caso, contando que toda escolha é possível. chegou: a ficha parou ali; fez: conseguiu passar. */
  function alcance(R, inicios, exigeTodas) {
    const chegou = new Set(), fez = new Set(), veio = new Map(), q = [];
    const entra = (n, s) => { if (!veio.has(n)) veio.set(n, new Set()); if (!veio.get(n).has(s)) { veio.get(n).add(s); q.push(n); } };
    const solta = (n) => { fez.add(n); for (const s of n.sai) entra(s.b, s); for (const d of n.msgs) if (d.tipo === 'inicio' && !d.pai) entra(d, null); else if (chegou.has(d)) q.push(d); };
    for (const n of inicios) entra(n, null);
    while (q.length) {
      const n = q.pop();
      if (fez.has(n) || (exigeTodas && n.tipo === 'and' && n.ent.length > 1 && veio.get(n).size < n.ent.length)) continue;
      chegou.add(n);
      for (const b of n.bordas) if (b.gatilho === 'tempo' && !fez.has(b)) { chegou.add(b); solta(b); }
      if (n.ouve && !n.vem.some((x) => fez.has(x))) continue;
      solta(n);
      for (const b of n.bordas) if (!fez.has(b)) { chegou.add(b); solta(b); }
      if (n.tipo === 'sub') for (const v of R.entradas(n)) for (const x of v) entra(x, null);
    }
    return { chegou, fez };
  }

  // ---------- Conferência do desenho ----------
  function desenho(R, diz) {
    const { nos, filhos, depois } = R;
    if (!nos.length) return diz(null, 'erro', 'O desenho está vazio.', 'Comece com um evento de início, as tarefas e um evento de fim.');
    const topo = filhos.get(null), inicios = topo.filter((n) => n.tipo === 'inicio'), ehFim = (n) => n.tipo === 'fim' || n.tipo === 'fimTotal';
    if (!inicios.length) diz(null, 'erro', 'O processo não tem um evento de início.', 'Coloque um círculo de início e ligue ao primeiro passo.');
    const temFim = topo.some(ehFim);
    if (!temFim) diz(null, 'erro', 'O processo não tem um evento de fim.', 'Coloque um círculo de fim depois do último passo.');

    // Solto, inalcançável e sem continuação
    const alcancados = new Set(), marca = (n, v) => { const q = [n]; while (q.length) { const x = q.pop(); if (v.has(x)) continue; v.add(x); for (const s of x.sai) q.push(s.b); q.push(...x.bordas); } };
    for (const [pai, f] of filhos) for (const v of pai || inicios.length ? R.entradas(pai) : []) for (const n of v) if (f.length) marca(n, alcancados);
    for (const [pai, f] of filhos) {
      const temInicio = f.some((n) => n.tipo === 'inicio'), sozinho = (n) => !n.ent.length && !n.sai.length && !n.casa && !n.bordas.some((b) => b.sai.length);
      if (pai && !temInicio) continue;
      const resto = f.filter((n) => !alcancados.has(n));
      for (const n of f) if (sozinho(n) && f.length > 1 && (n.tipo === 'inicio' || !alcancados.has(n))) diz(n.id, 'erro', `${maiuscula(n.diz)} está solto no desenho, sem nenhuma seta.`, 'Ligue ao resto do processo ou apague.');
      if (temInicio) { // só o começo de cada pedaço; o que vem depois dele é consequência
        const visto = new Set(), acusa = (n) => { if (visto.has(n)) return; marca(n, visto); diz(n.id, 'erro', `${maiuscula(n.diz)} nunca acontece: não há caminho do início até aqui.`, 'Puxe uma seta de um passo anterior até este ponto, ou apague o que sobrou.'); };
        const r = resto.filter((n) => !sozinho(n));
        for (const n of r) if (!n.ent.length && !n.casa) acusa(n);
        for (const n of r) acusa(n);
      }
      const fimAqui = pai ? f.some(ehFim) : temFim;
      if (fimAqui) for (const n of f) if (!ehFim(n) && !n.sai.length && !sozinho(n) && (alcancados.has(n) || n.ent.length)) diz(n.id, 'aviso', `${maiuscula(n.diz)} não vai para lugar nenhum. O caso acaba ali, sem passar por um fim.`, 'Ligue ao próximo passo ou a um evento de fim.');
      const ini = f.filter((n) => n.tipo === 'inicio');
      if (pai && ini.length > 1) diz(ini[1].id, 'aviso', `O subprocesso ${pai.diz} tem ${ini.length} inícios. A simulação usa só o primeiro.`, 'Deixe um início só e separe os caminhos com uma decisão.');
    }

    // Portões
    for (const n of nos) {
      const escolha = n.tipo === 'xor' || n.tipo === 'or';
      if (PORTAO.has(n.tipo) && n.sai.length === 1 && n.ent.length < 2 && n.ent.length) diz(n.id, 'aviso', `${maiuscula(n.diz)} tem uma saída só, então não ${escolha ? 'decide' : 'divide'} nada.`, escolha ? 'Desenhe a outra resposta ou apague a decisão.' : 'Desenhe o outro caminho ou apague este símbolo.');
      if (escolha && n.sai.length > 1 && n.bpmn !== 'EventBasedGateway') {
        const sem = n.sai.filter((s) => !s.nome);
        if (sem.length === 1 && sem[0].id) diz(sem[0].id, 'aviso', `Uma das saídas de ${n.diz} está sem nome.`, 'Escreva na seta a resposta que leva por esse caminho, por exemplo Sim ou Não.');
        else if (sem.length) diz(n.id, 'aviso', `${sem.length} saídas de ${n.diz} estão sem nome.`, 'Escreva em cada seta a resposta que leva por ela, por exemplo Sim ou Não.');
        if (!n.nome) diz(n.id, 'dica', 'Há uma decisão sem pergunta.', 'Dê à decisão um nome em forma de pergunta, por exemplo "Crédito aprovado?".');
      }
    }

    // Laço de onde não se sai
    const lacos = new Set();
    // Um caminho paralelo que encerra tudo também tira o caso de onde estiver.
    const encerrado = (f, n) => { const totais = f.filter((x) => x.tipo === 'fimTotal' && alcancados.has(x)); return totais.length > 0 && f.some((s) => (abre(s) || s.tipo === 'or' || s.bordas.some((b) => !b.interrompe)) && depois(s).has(n) && totais.some((x) => depois(s).has(x))); };
    const vigiado = (pai) => { for (let p = pai; p; p = p.pai) if (p.bordas.some((b) => b.interrompe) || (filhos.get(p.pai) || []).some((n) => n.tipo === 'fimTotal' && alcancados.has(n))) return true; return false; };
    for (const [pai, f] of filhos) {
      const totais = f.filter((n) => n.tipo === 'fimTotal' && alcancados.has(n)), sai = new Set(), q = f.filter((n) => !n.sai.length);
      while (q.length) { const x = q.pop(); if (sai.has(x)) continue; sai.add(x); q.push(...x.ent.map((s) => s.a)); if (x.casa && (x.interrompe || totais.some((t) => t === x || depois(x).has(t)))) q.push(x.casa); }
      const presos = f.filter((n) => alcancados.has(n) && !sai.has(n)), visto = new Set();
      if (!presos.length || vigiado(pai)) { if (presos.length) lacos.add(pai); continue; }
      for (const n of presos) {
        const d = depois(n);
        if (visto.has(n) || !d.has(n) || [...d].some((x) => x.casa !== n && !sai.has(x) && !depois(x).has(n))) continue;
        for (const x of d) visto.add(x);
        if (encerrado(f, n)) { lacos.add(pai); continue; }
        lacos.add(pai);
        const c = [n, ...d].find((x) => PORTAO.has(x.tipo) && x.sai.length > 1) || n;
        diz(c.id, 'erro', `O caso entra em uma volta por ${c.diz} e nunca termina, porque não há saída.`, 'Coloque na volta uma decisão com um caminho que siga até o fim.');
      }
    }

    // Caso preso e passo repetido, nível por nível
    const orc = { resta: LIMITE }, presos = new Set(), repetidos = new Set(), eternos = new Set();
    let completo = nos.length <= MAX_NOS && nos.reduce((s, n) => s + n.sai.length, 0) <= 2 * MAX_NOS;
    if (completo) for (const [pai, f] of filhos) for (const v of R.entradas(pai)) {
      if (!v.length || !f.length || (pai && !alcancados.has(pai))) continue;
      const memo = new Map(), destacada = (s) => { // só se chega ao que vem depois desta seta passando por ela
        let r = memo.get(s);
        if (r === undefined) {
          const fora = new Set(), q = [...v];
          while (q.length) { const x = q.pop(); if (fora.has(x)) continue; fora.add(x); for (const e of x.sai) if (e !== s) q.push(e.b); q.push(...x.bordas); }
          memo.set(s, (r = [s.b, ...depois(s.b)].every((x) => !fora.has(x) || soFim(R, x))));
        }
        return r;
      };
      const vistas = new Set(), fila = [v];
      while (fila.length) {
        const r = explorar(R, fila.pop(), orc, false, destacada);
        if (!r.completo) completo = false;
        for (const s of r.avulsos) if (!vistas.has(s)) { vistas.add(s); fila.push([s]); }
        for (const n of r.presos) if (!vistas.size || !encerrado(f, n)) presos.add(n);
        for (const n of r.repetidos) repetidos.add(n);
        if (r.eterno && !lacos.has(pai) && !vigiado(pai) && !encerrado(f, r.eterno)) eternos.add(r.eterno);
      }
    }
    for (const j of presos) {
      const d = origem(R, j, escolhe) || origem(R, j, (x) => x.bordas.length > 0);
      diz(j.id, 'erro', `O caso fica preso em ${j.diz}: a junção espera todos os caminhos, mas ${d ? `${d.diz} pode seguir por um só` : 'um deles pode nunca chegar'}.`, d && d.tipo !== 'and' && PORTAO.has(d.tipo) ? 'Para juntar caminhos de uma decisão, use outra decisão (losango com X) no lugar do paralelo (losango com +).' : 'Confira se todo caminho que entra nesta junção sempre acontece. Se não, junte os caminhos com uma decisão (losango com X).');
    }
    for (const j of repetidos) {
      const d = origem(R, j, (x) => abre(x) || x.tipo === 'or') || origem(R, j, (x) => x.bordas.some((b) => !b.interrompe));
      diz(j.id, 'erro', `${maiuscula(j.diz)} pode acontecer mais de uma vez para o mesmo caso${d ? `, porque ${d.diz} abre caminhos ao mesmo tempo e ninguém espera por todos` : ', porque recebe caminhos que correm ao mesmo tempo'}.`, d && d.tipo === 'or' ? 'Junte esses caminhos com o mesmo tipo de losango que os abriu (um ou mais, com O) antes de continuar.' : 'Junte esses caminhos com um paralelo (losango com +) antes de continuar.');
    }
    for (const n of eternos) diz(n.id, 'erro', `O caso nunca termina: ${n.diz} sempre manda um caminho de volta.`, 'Troque por uma decisão, para o caso voltar ou seguir, e não os dois.');
    if (!completo) diz(null, 'dica', 'O desenho tem combinações demais de caminhos ao mesmo tempo, e só uma parte foi conferida.', 'Separe partes do processo em subprocessos. Cada um é conferido sozinho.');

    // Paralelo que abre e não fecha (a norma aceita: o caso só acaba quando todos acabam)
    const juncoes = nos.filter((n) => (n.tipo === 'and' || n.tipo === 'or') && n.ent.length > 1);
    if (!repetidos.size) for (const s of nos) if (abre(s) && s.tipo !== 'inicio' && alcancados.has(s) && !eternos.has(s)) {
      const ramos = s.sai.map((x) => new Set([x.b, ...depois(x.b)]));
      if (ramos.some((r) => [...r].some((n) => n.tipo === 'fimTotal'))) continue;
      const junta = juncoes.some((j) => { const por = s.sai.map((x, k) => j.ent.filter((e) => e === x || ramos[k].has(e.a))); return por.filter((v) => v.length).length > 1; });
      if (!junta) diz(s.id, 'dica', s.tipo === 'and' ? `Os caminhos que começam em ${s.diz} não se encontram mais. O caso só acaba quando todos acabam.` : `${maiuscula(s.diz)} tem ${s.sai.length} saídas, que acontecem ao mesmo tempo e não se encontram mais.`, s.tipo === 'and' ? 'Se o processo precisa esperar por todos, junte os caminhos com outro paralelo (losango com +).' : 'Se só um caminho deve acontecer, coloque uma decisão. Se são todos, mostre isso com um paralelo.');
    }

    if (nos.some((n) => n.vem.length)) mensagens(R, diz, inicios, presos.size || repetidos.size ? null : orc);

    // Nomes
    const tarefas = nos.filter((n) => n.tipo === 'tarefa' || n.tipo === 'sub'), nomes = new Map();
    for (const n of tarefas) {
      const nome = semTempo(n.nome);
      if (!nome) { diz(n.id, 'aviso', n.tipo === 'sub' ? 'Há um subprocesso sem nome.' : 'Há uma tarefa sem nome.', 'Escreva o que é feito, começando com um verbo, por exemplo "Conferir pedido".'); continue; }
      const c = chave(nome);
      nomes.set(c, [...(nomes.get(c) || []), n]);
      if (duasCoisas(nome)) diz(n.id, 'dica', `${n.diz} parece fazer duas coisas.`, 'Se cada parte tem tempo ou responsável próprio, separe em duas tarefas.');
      else if (comecaComNome(nome)) diz(n.id, 'dica', `${n.diz} não começa com verbo.`, 'Prefira dizer a ação, por exemplo "Analisar crédito" no lugar de "Análise de crédito".');
    }
    for (const v of nomes.values()) if (v.length > 1) diz(v[1].id, 'dica', `${v.length} passos têm o mesmo nome: ${v[0].diz}.`, 'Se são passos diferentes, diga no nome o que muda. Se é o mesmo, veja se os caminhos podem se juntar antes dele.');

    // Tamanho e trocas de responsável
    for (const [pai, f] of filhos) if (f.length > 30) diz(pai ? pai.id : null, 'dica', `${pai ? `O subprocesso ${pai.diz}` : 'O desenho'} tem ${f.length} elementos em um nível só.`, 'Agrupe passos seguidos em subprocessos, para caber em uma olhada.');
    const seguinte = (n) => { for (let k = 0, x = n; k < nos.length; k++) { if (x.sai.length !== 1 || x.sai[0].b.ent.length !== 1) return null; x = x.sai[0].b; if (x.tipo === 'tarefa' || x.tipo === 'sub') return x; if (x.tipo !== 'espera' && x.tipo !== 'passa') return null; } return null; };
    const prox = new Map(tarefas.map((n) => [n, seguinte(n)])), temAntes = new Set(prox.values());
    for (const c of tarefas) if (!temAntes.has(c)) {
      let de = c, trocas = 0;
      const fecha = () => { if (trocas >= 4) diz(de.id, 'dica', `A partir de ${de.diz}, o trabalho muda de mãos ${trocas} vezes seguidas.`, 'Cada troca costuma gerar espera. Veja se a mesma pessoa pode fazer passos vizinhos.'); };
      for (let x = c; x; x = prox.get(x)) {
        const y = prox.get(x);
        if (y && x.raia && y.raia && x.raia !== y.raia) { if (!trocas) de = x; trocas++; } else { fecha(); trocas = 0; }
      }
    }
  }

  function mensagens(R, diz, inicios, orc) {
    const espera = (n) => n.ouve || (n.tipo === 'inicio' && !n.pai && n.vem.length > 0);
    const raizes = inicios.filter((n) => !n.vem.length), junto = alcance(R, raizes, !!orc), quem = (n) => n.vem[0].diz, nunca = new Set();
    if (!raizes.length) { if (inicios.length) diz(inicios[0].id, 'erro', 'Todo início espera por uma mensagem, então nenhum processo começa.', 'Deixe um dos processos começar sozinho, sem mensagem chegando no início.'); return; }
    for (const n of R.nos) {
      if (!espera(n) || (n.tipo === 'inicio' ? junto.fez.has(n) : !junto.chegou.has(n) || junto.fez.has(n))) continue;
      nunca.add(n);
      const prazo = n.bordas.some((b) => b.interrompe && b.gatilho === 'tempo');
      if (n.tipo === 'inicio') diz(n.id, 'erro', `${maiuscula(n.diz)} espera uma mensagem que nunca chega, então este processo não começa.`, `Confira se ${quem(n)} faz parte de um caminho que acontece.`);
      else diz(n.id, prazo ? 'aviso' : 'erro', `${maiuscula(n.diz)} espera uma mensagem que nunca chega: ${quem(n)} só pode mandar depois.`, 'Mude a ordem: quem manda a mensagem precisa acontecer antes, ou em outro caminho ao mesmo tempo.');
    }
    if (nunca.size) return;
    const avisados = new Set();
    for (const r of raizes.slice(0, 40)) {
      const so = alcance(R, [r], !!orc);
      for (const n of so.chegou) if (n.ouve && !so.fez.has(n) && !avisados.has(n)) { avisados.add(n); diz(n.id, 'aviso', `${maiuscula(n.diz)} espera uma mensagem de ${quem(n)}, que está em um processo com início próprio. Na simulação são casos diferentes, e a mensagem não chega.`, 'Faça o outro processo começar com uma mensagem deste, em vez de começar sozinho.'); }
    }
    if (avisados.size || !orc || R.nos.length > MAX_NOS) return;
    for (const r of raizes.slice(0, 40)) for (const n of explorar(R, [r], orc, true).presos) if (n.ouve && !avisados.has(n)) {
      avisados.add(n);
      diz(n.id, 'aviso', `${maiuscula(n.diz)} espera uma mensagem que pode não chegar, porque nem todo caminho do outro lado passa por ${quem(n)}.`, 'Mande uma mensagem em todos os caminhos, ou ponha um prazo na borda de quem espera.');
    }
  }

  // ---------- Conferência dos dados ----------
  function dados(R, d, diz) {
    const M = motor();
    if (!M) throw new Error('O revisor precisa do motor.js.');
    const defeito = (t) => (t && typeof t === 'object' ? M.defeito(t) : 'falta o tempo');
    const el = (n) => obj(pega(d.elementos, n.id));
    const cals = new Map();
    for (const c of lista(d.calendarios)) {
      if (c.faixas === undefined || c.faixas === null) { cals.set(c.id, null); continue; } // sem faixas: aberto sempre
      const f = (Array.isArray(c.faixas) ? c.faixas : []).filter((x) => Array.isArray(x) && num(x[0]) < num(x[1])).map(([a, b]) => [a, b]);
      const cal = M.calendario(f);
      cals.set(c.id, cal);
      if (cal && !cal.total) diz(null, 'erro', `O horário "${curto(c.nome) || 'sem nome'}" não tem nenhuma hora aberta.`, 'Marque pelo menos um dia e um intervalo, ou apague o horário.');
    }
    const cal = (id) => cals.get(id) || null;
    const recursos = new Map(), usos = new Map();
    for (const r of lista(d.recursos)) if (!recursos.has(r.id)) recursos.set(r.id, { nome: `"${curto(r.nome) || 'sem nome'}"`, qtd: r.qtd === undefined || r.qtd === null ? 1 : Math.floor(num(r.qtd)), custo: num(r.custoHora) > 0 || num(r.custoUso) > 0, cal: cal(r.calendario), obrigatorio: false });

    for (const n of R.nos) {
      const e = el(n), pede = lista(e.recursos).filter((q) => recursos.has(q.id)), nome = maiuscula(n.diz);
      const pedeTempo = (n.tipo === 'tarefa' || n.tipo === 'espera') ? !n.ouve : n.tipo === 'borda' && n.gatilho === 'tempo';
      const usaTempo = n.tipo === 'tarefa' || pedeTempo;
      if (!e.tempo) { if (pedeTempo) diz(n.id, 'aviso', `${nome} está sem tempo. Na simulação, conta como zero.`, 'Informe quanto demora. Um palpite de mínimo, mais comum e máximo já serve.'); } else if (usaTempo) {
        const x = defeito(e.tempo);
        if (x) diz(n.id, 'erro', `O tempo de ${n.diz} não fecha: ${x}.`, 'Corrija os números do tempo deste passo.');
      }
      if (n.multi && !e.repeticoes) diz(n.id, 'aviso', `${nome} está marcado para repetir, mas falta dizer quantas vezes. Na simulação, acontece uma vez.`, 'Informe o número de repetições ou tire a marca de repetição.');
      else if (n.multi && defeito(e.repeticoes)) diz(n.id, 'aviso', `As repetições de ${n.diz} não fecham: ${defeito(e.repeticoes).replace('o tempo', 'o número')}. Na simulação, acontece uma vez.`, 'Corrija o número de repetições.');
      if (n.tipo === 'borda' && n.gatilho !== 'tempo') { const p = num(e.prob); if (!(p > 0 && p <= 100)) diz(n.id, 'aviso', p === 0 ? `${nome} tem chance zero e nunca acontece na simulação.` : `${nome} está sem a chance de acontecer. Na simulação, nunca acontece.`, 'Informe em quantos de cada 100 casos isso acontece.'); }
      if (n.tipo === 'tarefa') {
        const qualquer = e.modo === 'qualquer';
        for (const q of pede) { usos.set(q.id, true); if (!qualquer) recursos.get(q.id).obrigatorio = true; }
        if (!pede.length) { if (!/^(Service|Script|BusinessRule|Receive|Send)Task$/.test(n.bpmn)) diz(n.id, 'aviso', `Falta dizer quem faz ${n.diz}. Na simulação, nunca há fila aqui.`, 'Escolha a pessoa ou equipe. Se for automático, marque o passo como tarefa de serviço.'); } else {
          const quer = (q) => Math.max(1, Math.floor(num(q.qtd) || 1)), falta = pede.filter((q) => recursos.get(q.id).qtd < quer(q));
          if (qualquer) { if (falta.length === pede.length) diz(n.id, 'erro', `Não há ninguém disponível para fazer ${n.diz}.`, 'Aumente a quantidade de uma das equipes ou escolha outra.'); } else {
            for (const q of falta) if (recursos.get(q.id).qtd > 0) diz(n.id, 'erro', `${nome} precisa de ${quer(q)} de ${recursos.get(q.id).nome}, mas só há ${recursos.get(q.id).qtd}.`, 'Diminua o que o passo pede ou aumente a equipe.');
            const junto = pede.reduce((c, q) => M.cruzar(c, recursos.get(q.id).cal), null);
            if (junto && !junto.total && pede.every((q) => { const c = recursos.get(q.id).cal; return !c || c.total; })) diz(n.id, 'erro', `${nome} pede pessoas que nunca trabalham no mesmo horário.`, 'Ajuste os horários para haver pelo menos um período em comum.');
          }
        }
      }
      if (escolhe(n)) {
        const p = n.sai.map((s) => num(obj(pega(d.fluxos, s.id)).prob)), falta = p.filter((x) => !(x >= 0)).length, soma = p.reduce((s, x) => s + (x >= 0 ? x : 0), 0);
        const como = 'Diga em quantos de cada 100 casos o processo segue por cada caminho.';
        if (falta) diz(n.id, 'aviso', `${falta === p.length ? 'Faltam as chances' : `Falta a chance de ${falta} dos caminhos`} de ${n.diz}. ${n.tipo === 'or' ? 'Na simulação, conta como 50%.' : 'Na simulação, o que falta é dividido por igual.'}`, como);
        else if (n.tipo === 'xor' && Math.abs(soma - 100) > 0.5) diz(n.id, 'aviso', `As chances de ${n.diz} somam ${String(Math.round(soma * 10) / 10).replace('.', ',')}%, e não 100%. A simulação ajusta na proporção.`, 'Acerte os números para somarem 100%.');
        else if (n.tipo === 'or' && p.some((x) => x > 100)) diz(n.id, 'aviso', `Uma das chances de ${n.diz} passa de 100%.`, como);
      }
      if (n.tipo === 'inicio' && !n.pai && !n.vem.length) {
        const c = obj(pega(d.chegadas, n.id)), x = defeito(c.intervalo), como = 'Informe o intervalo entre um caso e outro, por exemplo um a cada 30 minutos.';
        const onde = n.nome ? `em ${n.diz}` : 'no início';
        if (!c.intervalo) diz(n.id, 'erro', `Falta dizer de quanto em quanto tempo chega um caso novo ${onde}.`, como);
        else if (x) diz(n.id, 'erro', `O intervalo com que chega um caso novo ${onde} não fecha: ${x}.`, como);
        else if (!(M.mediaDe(c.intervalo) > 0)) diz(n.id, 'erro', `O intervalo com que chega um caso novo ${onde} não pode ser zero.`, como);
        const h = cal(c.calendario);
        if (Array.isArray(c.porHora) && c.porHora.length === 24 && c.porHora.some((v) => v > 0) && h && h.total && !h.faixas.some(([a, b]) => { for (let m = Math.floor(a / 60); m * 60 < b; m++) if (c.porHora[m % 24] > 0) return true; return false; })) diz(n.id, 'erro', 'O movimento por hora está zerado dentro do horário em que os casos chegam.', 'Coloque movimento em alguma hora aberta ou mude o horário de chegada.');
      }
    }

    const semCusto = [];
    for (const [id, r] of recursos) {
      const usado = usos.has(id);
      if (Number.isNaN(r.qtd) || r.qtd < 0) diz(null, 'erro', `A quantidade de ${r.nome} não é um número válido.`, 'Informe quantas pessoas ou máquinas existem.');
      else if (!r.qtd) diz(null, r.obrigatorio ? 'erro' : 'aviso', `${r.nome} está com quantidade zero.`, r.obrigatorio ? 'Há passos que dependem dessa equipe. Informe pelo menos 1 ou troque quem faz.' : 'Informe quantas pessoas existem ou apague o cadastro.');
      else if (!usado) diz(null, 'aviso', `${r.nome} não faz nenhum passo do processo, mas entra no custo da equipe.`, 'Escolha os passos que essa equipe faz ou apague o cadastro.');
      if (usado && !r.custo) semCusto.push(r.nome);
    }
    if (semCusto.length) diz(null, 'dica', semCusto.length === 1 ? `${semCusto[0]} está sem custo por hora.` : `${semCusto.length} equipes estão sem custo por hora: ${semCusto.slice(0, 3).join(', ')}${semCusto.length > 3 ? ' e outras' : ''}.`, 'Informe o custo por hora, com encargos, para o custo por caso fazer sentido.');

    const x = { ...PADRAO }, ex = obj(d.execucao);
    for (const k in x) if (ex[k] !== undefined) x[k] = num(ex[k]);
    if (!(x.duracao > 0)) diz(null, 'erro', 'A duração da simulação precisa ser maior que zero.', 'Informe por quanto tempo simular, por exemplo 4 semanas.');
    else if (!(x.aquecimento >= 0)) diz(null, 'erro', 'O aquecimento precisa ser zero ou mais.', 'Informe o aquecimento, por exemplo 1 semana, ou deixe zero.');
    else if (x.aquecimento >= x.duracao) diz(null, 'erro', 'O aquecimento ocupa a simulação inteira, e não sobra tempo para medir.', 'Aumente a duração ou diminua o aquecimento.');
    if (!(x.rodadas >= 1)) diz(null, 'erro', 'O número de rodadas precisa ser pelo menos 1.', 'Use 10 rodadas para começar.');
    else if (x.rodadas < 5) diz(null, 'aviso', `Com menos de 5 rodadas, a margem de erro fica grande demais para confiar no resultado.`, 'Use 10 rodadas ou mais.');
  }

  /** Confere tudo. Sem dados (undefined ou null), confere só o desenho. */
  function revisar(grafo, d) {
    const achados = [], R = montar(grafo);
    const diz = (grupo) => (id, nivel, texto, comoResolver) => achados.push({ id, nivel, grupo, texto, comoResolver });
    desenho(R, diz('desenho'));
    if (d !== undefined && d !== null) dados(R, obj(d), diz('dados'));
    return achados.sort((a, b) => NIVEL[a.nivel] - NIVEL[b.nivel]);
  }

  const Revisor = { revisar };
  if (typeof module !== 'undefined' && module.exports) module.exports = Revisor;
  else globalThis.Revisor = Revisor;
})();
