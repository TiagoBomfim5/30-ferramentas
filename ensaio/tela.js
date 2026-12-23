(function () {
  'use strict';
  const { $, el, recado, decimal } = Base, E = Ensaio, { Audios } = Som;
  const CHAVE = 'ensaio:dados', JEITO = 'ensaio:jeito', GRANDE = 15 * 60, LIMITE = 90 * 60, GRAVA_MAX = 600;
  const pct = (v) => Math.round(v * 100) + '%';
  const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const agora = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const copiar = (x) => JSON.parse(JSON.stringify(x));
  const prende = (v, a, b) => Math.min(b, Math.max(a, v));
  const avisar = (t) => { $('aviso').hidden = !t; $('aviso').textContent = t || ''; if (t) $('aviso').scrollIntoView({ block: 'nearest' }); };

  // ---- o que fica guardado ----
  let memoria = null, naoGuarda = false;
  function ler() {
    if (memoria) return memoria;
    let bruto;
    try { bruto = localStorage.getItem('30f:' + CHAVE); } catch { return (memoria = E.vazio()); }
    if (bruto == null) return E.vazio();
    let x = null;
    try { x = E.limpar(JSON.parse(bruto)); } catch { /* tratado abaixo */ }
    if (!x || x.perdidos) {
      // guarda o original de lado antes de seguir sem a parte estragada
      Base.guardar('ensaio:estragado', bruto);
      const d = x ? x.dados : E.vazio();
      Base.guardar(CHAVE, d);
      avisar(x ? 'Uma parte dos trechos guardados estava estragada e ficou de fora. O resto está aqui.' : 'Os trechos guardados neste navegador estavam estragados e não deu para ler. Se você tem uma cópia, use Trazer cópia.');
      return d;
    }
    return x.dados;
  }
  /** Lê de novo antes de gravar, para não passar por cima do que outra aba guardou. */
  function alterar(fn) {
    const d = ler();
    fn(d);
    const ok = Base.guardar(CHAVE, d);
    if (ok) memoria = null; else {
      memoria = d;
      if (!naoGuarda) avisar('O navegador não deixou guardar: falta espaço ou o armazenamento está bloqueado. Os trechos valem só até fechar esta página. Baixe a cópia para não perder.');
    }
    naoGuarda = !ok;
    desenharCaderno();
    return ok;
  }
  const jeito = Object.assign({ repetir: true, contar: false, subir: false, cada: 3, vMusica: 100, vClique: 60, vVoz: 100, la: 440, acerto: 0 }, (() => {
    const j = Base.ler(JEITO, {}), n = (k, a, b) => (Number.isFinite(j[k]) && j[k] >= a && j[k] <= b ? { [k]: j[k] } : {}), s = (k) => (typeof j[k] === 'boolean' ? { [k]: j[k] } : {});
    return j && typeof j === 'object' ? { ...s('repetir'), ...s('contar'), ...s('subir'), ...n('cada', 1, 8), ...n('vMusica', 0, 150), ...n('vClique', 0, 100), ...n('vVoz', 0, 200), ...n('la', 400, 480), ...n('acerto', -500, 500) } : {};
  })());
  const guardarJeito = () => Base.guardar(JEITO, jeito);

  // ---- música aberta ----
  let M = null; // { id, nome, arquivo, exemplo, som, resumo, dur, trechos }
  const S = { a: 0, b: 0, ativo: null, tom: 0, vel: 1, original: '', bpm: 90, centro: false, tocando: false, contando: 0, voltas: 0, pos: 0, quando: 0, vista: 'tudo', modo: '' };
  const inteiro = () => S.a <= 0.001 && S.b >= M.dur - 0.002; // A e B são guardados em milésimos
  const trechoAtivo = () => (S.ativo ? M.trechos.find((t) => t.nome === S.ativo) : null);
  const mudado = () => { const t = trechoAtivo(); return !!t && (Math.abs(t.a - S.a) > 0.005 || Math.abs(t.b - S.b) > 0.005); };
  const am = (s) => Math.round(s * M.som.taxa);
  const som = new Som(receber, caiu);
  const cfgTudo = () => ({ tom: S.tom, vel: S.vel, a: am(S.a), b: Math.min(am(S.b), M.som.canais[0].length), repetir: jeito.repetir, contar: jeito.contar, bpm: S.bpm, subir: jeito.subir, cada: jeito.cada, volume: jeito.vMusica / 100, volClique: jeito.vClique / 100, volVoz: jeito.vVoz / 100, centro: S.centro ? 1 : 0 });

  let abrindo = 0;
  async function abrirArquivo(arq) {
    if (!arq || !largarGravacao()) return;
    const vez = ++abrindo;
    parar(); avisar('');
    const falha = (t) => { if (vez === abrindo) { ocupado(false); avisar(t); } };
    if (!arq.size) return falha('Esse arquivo está vazio. Escolha outro.');
    if (arq.size > 700 * 1048576) return falha('Esse arquivo passa de 700 MB e não cabe na memória do navegador. Escolha um arquivo de música, não a gravação do show inteiro.');
    ocupado(true, 'Abrindo a música...');
    try {
      const dur = await Som.duracaoRapida(arq);
      if (vez !== abrindo) return;
      if (dur > LIMITE) return falha(`Esse arquivo tem ${E.tempo(dur, 0)} de duração. O Ensaio abre até 90 minutos, porque o som inteiro fica na memória. Corte a parte que você quer e tente de novo.`);
      const provavel = dur || arq.size / 16000; // sem duração, supõe 128 kbit/s
      if (provavel > GRANDE && !confirm(`${dur ? `Esse arquivo tem ${E.tempo(dur, 0)}` : 'Esse arquivo é grande'} e vai ocupar perto de ${E.memoria(provavel)} MB de memória. Num celular a página pode fechar sozinha. Abrir mesmo assim?`)) return falha('');
      const parte = async (de) => new Uint8Array(await arq.slice(de, de + 65536).arrayBuffer());
      const id = E.impressao(arq.size, [await parte(0), await parte(arq.size >> 1), await parte(Math.max(0, arq.size - 65536))]);
      let aberto;
      try { aberto = await Som.decodificar(await arq.arrayBuffer()); } catch {
        return falha(`Este navegador não conseguiu ler "${arq.name}". Pode ser um formato que ele não conhece, um arquivo incompleto ou música protegida de aplicativo. Tente em MP3, M4A ou WAV.`);
      }
      if (vez !== abrindo) return;
      if (aberto.duration > LIMITE) return falha('Esse arquivo passa de 90 minutos. Corte a parte que você quer e tente de novo.');
      if (aberto.duration < 0.05) return falha('Esse arquivo não tem som para tocar.');
      ocupado(true, 'Desenhando a onda...');
      await new Promise((r) => setTimeout(r, 30));
      const dados = ler(), canais = []; for (let c = 0; c < Math.min(2, aberto.numberOfChannels); c++) canais.push(aberto.getChannelData(c));
      const conv = E.converter(canais), achado = E.achar(dados.musicas, { id, nome: arq.name, dur: aberto.duration });
      let g = achado && achado.musica;
      if (g && !achado.certeza && !confirm(`Parece a mesma música que você já ensaiou: "${g.nome}". O arquivo mudou um pouco. Usar os trechos que estão guardados?`)) g = null;
      if (vez !== abrindo) return;
      montar({ id: g ? g.id : id, nome: g ? g.nome : E.tituloDoArquivo(arq.name), arquivo: arq, som: { ...conv, taxa: 44100 }, dur: aberto.length / 44100, trechos: g ? copiar(g.trechos) : [] }, g);
      alterar((d) => {
        const x = d.musicas.find((m) => m.id === M.id);
        if (x) x.visto = agora(); else if (d.musicas.length < E.MAX_MUSICAS) d.musicas.push({ id, nome: M.nome, arquivo: arq.name.slice(0, 200), dur: M.dur, tom: 0, vel: 1, original: '', bpm: 90, trechos: [], visto: agora() });
        else avisar(`O caderno está cheio (${E.MAX_MUSICAS} músicas). Dá para ensaiar, mas os trechos desta não ficam guardados. Exclua alguma da lista.`);
      });
      if (conv.mudo) avisar('Esse arquivo abriu, mas só tem silêncio.');
      else if (g && g.trechos.length) recado(`Música reconhecida: ${plural(g.trechos.length, 'trecho guardado', 'trechos guardados')}.`);
    } catch (e) { falha(e && e.name === 'NotReadableError' ? 'O navegador não conseguiu ler o arquivo. Se ele está na nuvem, baixe para o aparelho e tente de novo.' : 'Não deu para abrir: ' + ((e && e.message) || 'faltou memória') + '. Feche outras abas e tente de novo.'); }
  }
  function ocupado(sim, texto) {
    $('escolher').disabled = sim;
    $('escolher').textContent = sim ? texto : 'Escolher uma música';
    if (sim && M) recado(texto);
  }
  function montar(m, g) {
    M = m;
    M.som.ataques = Motor.acharAtaques(M.som.canais, 44100);
    M.resumo = E.resumir(M.som.canais);
    M.topo = Math.max(0.05, ...E.colunas(M.resumo, 0, M.som.canais[0].length, 400));
    Object.assign(S, { a: 0, b: M.dur, ativo: null, tom: g ? g.tom : 0, vel: g ? g.vel : 1, original: g ? g.original : '', bpm: g ? g.bpm : 90, centro: false, tocando: false, contando: 0, voltas: 0, pos: 0, vista: 'tudo', modo: '' });
    M.velTudo = S.vel;
    som.carregar(M.som);
    som.mudar(cfgTudo());
    ocupado(false);
    $('inicio').hidden = true; $('palco').hidden = false; $('comandos').hidden = false; $('d-copia').hidden = true;
    document.body.classList.add('aberto');
    $('novo-trecho').hidden = true;
    $('nome').textContent = M.nome;
    $('original').value = S.original; $('bpm').value = S.bpm;
    const duplo = M.som.canais.length > 1;
    $('centro').disabled = !duplo; $('centro').checked = false;
    $('diz-centro').textContent = duplo ? 'Abaixa o que está igual nos dois lados, onde a voz costuma ficar. Nem sempre funciona: pode sobrar voz e sumir bateria ou solo.' : 'Esta gravação é igual nos dois lados (mono). Sem diferença entre eles, não dá para separar a voz.';
    desenharTudo(); desenharSom();
    scrollTo(0, 0);
  }
  function fecharMusica() {
    if (!largarGravacao()) return;
    parar(); som.carregar({ canais: [new Int16Array(1)], taxa: 44100, ganho: 1, ataques: new Int32Array(0) });
    M = null; abrindo++;
    $('inicio').hidden = false; $('palco').hidden = true; $('comandos').hidden = true; $('d-copia').hidden = false;
    document.body.classList.remove('aberto');
    desenharCaderno();
    $('escolher').focus();
  }

  // ---- tocar ----
  let trava = null, sono;
  async function acordado(sim) {
    clearTimeout(sono);
    if (!sim) sono = setTimeout(() => { if (!S.tocando && !som.osc && !som.fonte && som.ctx) som.ctx.suspend().catch(() => {}); }, 30000);
    try {
      if (sim && !trava && navigator.wakeLock) { trava = await navigator.wakeLock.request('screen'); trava.onrelease = () => (trava = null); if (!S.tocando) trava.release(); } else if (!sim && trava) trava.release();
    } catch { /* sem trava de tela: segue tocando */ }
  }
  async function comecar(pos, op = {}) {
    if (!M) return;
    const vez = M;
    calar();
    S.pos = pos; S.voltas = 0; S.contando = 0; S.tocando = true; S.modo = op.modo || ''; S.quando = 0;
    acordado(true); desenharTocando();
    const umaVez = op.umaVez ?? (!jeito.repetir && !inteiro() && pos < S.b);
    try {
      const o = await som.iniciar(pos, { contagem: !!op.contagem, umaVez, gravar: !!op.gravar, voz: op.voz });
      if (vez === M && o === som.ordem) quadro();
    } catch (e) { S.tocando = false; S.modo = ''; acordado(false); desenharTocando(); recado(e.message || 'O som não começou. Toque em Tocar de novo.'); return false; }
    return true;
  }
  function parar() {
    if (!S.tocando) return;
    S.tocando = false; S.contando = 0; som.parar(); acordado(false);
    if (S.modo === 'junto') S.pos = S.a;
    if (S.modo !== 'gravando') S.modo = '';
    if (M) desenharTocando();
  }
  function tocarOuPausar() {
    if (!M) return;
    if (S.tocando) return parar();
    if (S.modo === 'gravando') { if (!G) { S.modo = ''; desenharTocando(); } return; } // esperando a permissão, ou fechando a gravação
    let p = S.pos;
    if (p < S.a - 0.01 || p >= S.b - 0.05) p = S.a;
    comecar(p, { contagem: jeito.contar && p - S.a < 0.05 });
  }
  const doA = () => { if (!M) return; if (S.modo === 'gravando') return parar(); if (S.tocando) comecar(S.a, { contagem: jeito.contar }); else { S.pos = S.a; desenharAgulha(); } };
  function irPara(t) {
    if (!M || S.modo === 'gravando') return;
    t = prende(t, 0, M.dur - 0.05);
    if (S.tocando) comecar(t, { umaVez: false }); else { S.pos = t; desenharAgulha(); }
  }
  function receber(m) {
    if (m.t === 'gravado') return chegouVoz(m);
    if (!M || m.ordem !== som.ordem) return;
    if (m.t === 'pos') {
      if (m.fase === 'parado' || !S.tocando) return;
      if (m.fase === 'tocando') { S.contando = 0; S.pos = m.p / M.som.taxa; S.quando = performance.now(); S.velSom = m.vel; }
      return;
    }
    if (m.tipo === 'tempo') { S.contando = m.qual; S.pos = S.a; S.quando = 0; desenharTocando(); }
    else if (m.tipo === 'comecou') { S.contando = 0; desenharTocando(); }
    else if (m.tipo === 'volta') { S.voltas = m.voltas; if (m.vel !== S.vel) { S.vel = m.vel; som.cfg.vel = m.vel; lembrarVel(); desenharSom(); } desenharTocando(); }
    else if (m.tipo === 'fim') { S.tocando = false; S.pos = S.a; S.contando = 0; if (S.modo !== 'gravando') S.modo = ''; acordado(false); desenharTocando(); }
  }
  /** Ligação, outro app ou aba suspensa: o navegador parou o som por conta própria. */
  function caiu(estado) {
    if (!S.tocando) return;
    if (S.modo === 'gravando') cancelarVoz();
    S.tocando = false; S.contando = 0; S.modo = ''; som.parar(); acordado(false);
    if (estado === 'erro') som.desligar();
    desenharTocando();
    recado('O som foi interrompido. Toque em Tocar para continuar daqui.');
  }
  /** Lugar que está sendo ouvido agora, descontando o atraso da saída. */
  function ouvindo() {
    if (!S.tocando || !S.quando) return S.pos;
    const at = (som.ctx && som.ctx.outputLatency) || 0, dt = Math.min(0.25, (performance.now() - S.quando) / 1000);
    const p = S.pos + (dt - Math.min(0.4, at)) * (S.velSom || S.vel);
    return prende(p, 0, M.dur);
  }

  // ---- trecho ----
  function marcar(a, b, { fixo = 'a', ouvir, manter = true } = {}) {
    if (S.modo === 'gravando') return;
    if (S.modo === 'junto') parar();
    const t = E.ajustar(a, b, M.dur, fixo);
    S.a = t.a; S.b = t.b;
    if (!manter) S.ativo = null;
    som.mudar({ a: am(S.a), b: Math.min(am(S.b), M.som.canais[0].length) });
    if (S.tocando) {
      const p = ouvindo();
      if (ouvir != null) comecar(prende(ouvir, S.a, S.b)); else if (jeito.repetir && (p < S.a || p >= S.b - 0.03)) comecar(S.a, { contagem: jeito.contar });
    } else S.pos = S.a;
    desenharTudo();
  }
  function escolher(t) {
    if (S.modo === 'gravando') return;
    S.ativo = t ? t.nome : null;
    mudarVel(t ? t.vel : M.velTudo, false);
    S.vista = t && t.b - t.a < M.dur * 0.6 ? 'trecho' : 'tudo';
    $('novo-trecho').hidden = true;
    marcar(t ? t.a : 0, t ? t.b : M.dur, { ouvir: t ? t.a : null });
  }
  function aqui(ponta) {
    if (!M) return;
    const p = ouvindo();
    if (ponta === 'a') marcar(p, S.b > p + E.MINIMO ? S.b : M.dur, { fixo: 'a', manter: !!S.ativo });
    else marcar(S.a < p - E.MINIMO ? S.a : 0, p, { fixo: 'b', manter: !!S.ativo });
    recado(`${ponta.toUpperCase()} marcado em ${E.tempo(ponta === 'a' ? S.a : S.b)}.`);
  }
  const naMusica = (fn) => { if (!M.exemplo) return alterar((d) => { const m = d.musicas.find((x) => x.id === M.id); if (m) fn(m, d); }); return true; };
  let esperaVel;
  function lembrarVel() {
    const t = trechoAtivo();
    if (t) t.vel = S.vel; else if (inteiro()) M.velTudo = S.vel; else return;
    const quem = M, nome = t && t.nome, vel = S.vel;
    clearTimeout(esperaVel);
    esperaVel = setTimeout(() => { if (quem !== M || M.exemplo) return; naMusica((m) => { if (nome) { const x = m.trechos.find((y) => y.nome === nome); if (x) x.vel = vel; } else m.vel = vel; }); }, 500);
    desenharTrechos();
  }
  let editando = null;
  function abrirNome(t) {
    editando = t || null;
    $('novo-trecho').hidden = false; $('apagar-trecho').hidden = !t;
    $('nome-trecho').value = t ? t.nome : E.sugerirNome(M.trechos);
    $('nome-trecho').removeAttribute('aria-invalid');
    $('nome-trecho').focus(); $('nome-trecho').select();
  }
  function mudarTrechos(fn, dito) {
    const antes = JSON.stringify(M.trechos);
    let ficou = true, cheio = false;
    fn(M.trechos);
    if (!M.exemplo) ficou = alterar((d) => {
      let m = d.musicas.find((x) => x.id === M.id);
      if (!m) { if (d.musicas.length >= E.MAX_MUSICAS) { cheio = true; return; } d.musicas.push((m = { id: M.id, nome: M.nome, arquivo: M.arquivo.name.slice(0, 200), dur: M.dur, tom: S.tom, vel: M.velTudo, original: S.original, bpm: S.bpm, trechos: JSON.parse(antes), visto: agora() })); }
      fn(m.trechos); d.desde = d.desde || agora();
      M.trechos = copiar(m.trechos);
    });
    M.trechos.sort((x, y) => x.a - y.a);
    desenharTudo();
    recado(!ficou || cheio ? 'Está na tela, mas não ficou guardado neste navegador: vale só até fechar a página.' : dito + (M.exemplo ? ' O exemplo não fica guardado depois de fechar.' : ''));
  }

  // ---- tom e velocidade ----
  function mudarTom(n) {
    if (!M || S.modo === 'gravando') return;
    S.tom = prende(n, -6, 6); som.mudar({ tom: S.tom }); naMusica((m) => (m.tom = S.tom)); desenharSom();
  }
  function mudarVel(v, lembrar = true) {
    if (!M || S.modo === 'gravando') return;
    v = Math.round(prende(v, 0.5, 1.2) * 100) / 100;
    if (S.modo === 'junto' && v !== S.vel) { parar(); recado('A sua voz foi gravada em outra velocidade. Parei de tocar junto.'); }
    S.vel = v; som.mudar({ vel: v }); if (lembrar) lembrarVel(); desenharSom();
  }
  const passoVel = (d) => mudarVel(d > 0 ? Math.floor(S.vel * 20 + 1.001) / 20 : Math.ceil(S.vel * 20 - 1.001) / 20);

  // ---- desenho ----
  const vista = () => {
    if (S.vista !== 'trecho') return [0, M.dur];
    const f = Math.max(0.3, (S.b - S.a) * 0.12);
    return [Math.max(0, S.a - f), Math.min(M.dur, S.b + f)];
  };
  const onda = $('onda'), tela = $('tela-onda');
  let V = [0, 1], larg = 1;
  const xDe = (t) => ((t - V[0]) / (V[1] - V[0])) * larg, tDe = (x) => V[0] + (x / larg) * (V[1] - V[0]);
  function desenharOnda(mostra) {
    if (!M) return;
    const r = onda.getBoundingClientRect(), dpr = Math.min(3, devicePixelRatio || 1);
    if (!r.width) return;
    larg = r.width; if (!mostra) V = vista();
    const [a, b] = mostra || [S.a, S.b], h = r.height, c = tela.getContext('2d'), est = getComputedStyle(onda);
    if (tela.width !== Math.round(larg * dpr) || tela.height !== Math.round(h * dpr)) { tela.width = Math.round(larg * dpr); tela.height = Math.round(h * dpr); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, larg, h);
    const xa = xDe(a), xb = xDe(b), passo = 4, n = Math.floor(larg / passo), alt = E.colunas(M.resumo, am(V[0]), am(V[1]), n), meio = h / 2 + 11, max = h / 2 - 15;
    c.fillStyle = est.getPropertyValue('--dentro'); c.fillRect(xa, 22, xb - xa, h - 22);
    const dentro = est.getPropertyValue('--tinta'), fora = est.getPropertyValue('--apagada');
    for (let i = 0; i < n; i++) { const x = i * passo, y = Math.max(1, (alt[i] / M.topo) * max); c.fillStyle = x + 2 >= xa && x <= xb ? dentro : fora; c.fillRect(x, meio - y, 3, y * 2); }
    if (S.vista === 'trecho' || M.dur < 40) { // riscos de tempo só quando cabem
      const v = V[1] - V[0], de = [0.5, 1, 2, 5, 10, 30].find((s) => (s / v) * larg > 56) || 60;
      c.fillStyle = est.getPropertyValue('--apagada'); for (let t = Math.ceil(V[0] / de) * de; t < V[1]; t += de) c.fillRect(xDe(t), h - 5, 1, 5);
    }
    for (const [id, x] of [['band-a', xa], ['band-b', xb]]) { $(id).style.transform = `translateX(${x}px)`; $(id).hidden = x < -1 || x > larg + 1; }
    tela.setAttribute('aria-label', `Forma da onda. Trecho de ${E.tempo(a)} a ${E.tempo(b)}, numa música de ${E.tempo(M.dur)}.`);
    desenharAgulha();
  }
  function desenharAgulha() {
    if (!M) return;
    const p = ouvindo(), x = xDe(p);
    $('agulha').style.transform = `translateX(${x}px)`; $('agulha').hidden = x < 0 || x > larg;
    $('onde').textContent = E.tempo(p);
  }
  let rodando = 0;
  function quadro() { cancelAnimationFrame(rodando); if (!M || !S.tocando) return; desenharAgulha(); rodando = requestAnimationFrame(quadro); }
  function desenharTrechos() {
    const ativo = S.ativo, mud = mudado(), botao = (nome, extra, press, fn) => el('button', { type: 'button', 'aria-pressed': String(press), onclick: fn }, nome, extra && el('small', null, ' ' + extra));
    const itens = [botao('Música toda', '', inteiro(), () => escolher(null)), ...M.trechos.map((t) => botao(t.nome, t.vel === 1 ? '' : pct(t.vel), t.nome === ativo, () => escolher(t)))];
    const mais = (texto, fn) => el('button', { type: 'button', class: 'mais', onclick: fn }, texto);
    if (ativo && mud) itens.push(mais(`Atualizar ${ativo}`, () => { const { a, b } = S; mudarTrechos((l) => { const t = l.find((x) => x.nome === ativo); if (t) { t.a = a; t.b = b; } }, `${ativo} atualizado.`); }), mais('Guardar como novo', () => abrirNome(null)));
    else if (ativo) itens.push(mais(`Editar ${ativo}`, () => abrirNome(trechoAtivo())));
    else if (!inteiro()) itens.push(mais('Guardar trecho', () => abrirNome(null)));
    $('trechos').replaceChildren(...itens);
    $('resumo').textContent = `${E.tempo(M.dur, 0)} de duração${M.som.canais.length > 1 ? '' : ', mono'}`;
  }
  function desenharTudo() {
    desenharOnda(); desenharTrechos(); desenharTocando();
    $('zoom').textContent = S.vista === 'trecho' ? 'Ver tudo' : 'Ver trecho'; $('zoom').disabled = inteiro() && S.vista !== 'trecho';
    $('t-a').textContent = E.tempo(S.a, 2); $('t-b').textContent = E.tempo(S.b, 2);
    desenharWav();
  }
  function desenharTocando() {
    $('tocar').textContent = S.modo === 'gravando' ? 'Parar' : S.contando ? String(S.contando) : S.tocando ? 'Pausar' : 'Tocar';
    $('tocar').setAttribute('aria-label', S.tocando ? (S.modo === 'gravando' ? 'Parar gravação' : 'Pausar') : 'Tocar');
    const nome = S.ativo || (inteiro() ? 'a música' : 'o trecho'), falta = jeito.cada - (S.voltas % jeito.cada);
    let t = inteiro() ? 'Arraste na onda para marcar um trecho.' : `${E.tempo(S.a)} a ${E.tempo(S.b)}`;
    if (S.modo === 'gravando') t = S.contando ? 'Vai gravar...' : 'Gravando sua voz';
    else if (S.modo === 'junto') t = 'Tocando com a sua voz';
    else if (S.contando) t = 'Contagem';
    else if (S.tocando && jeito.repetir) t = `Repetindo ${nome}, vez ${S.voltas + 1}` + (jeito.subir ? (S.vel < 1 ? `. ${falta === 1 ? 'Na próxima' : `Em ${falta} vezes`} vai a ${pct(Math.min(1, S.vel + 0.05))}` : '. Chegou a 100%') : '');
    $('estado').textContent = t;
    if (S.tocando) quadro(); else desenharAgulha();
    desenharGravar();
  }
  function desenharSom() {
    const novo = E.transpor(S.original, S.tom);
    $('tom').replaceChildren(el('b', null, novo || E.comSinal(S.tom)), el('small', null, novo ? (S.tom ? `${S.original} ${E.comSinal(S.tom)}` : 'original') : S.tom ? (Math.abs(S.tom) === 1 ? 'meio tom' : 'meios tons') : 'original'));
    $('vel').replaceChildren(el('b', null, pct(S.vel)), el('small', null, S.vel === 1 ? 'original' : S.vel < 1 ? 'lenta' : 'rápida'));
    $('vel-barra').value = Math.round(S.vel * 100); $('vel-barra').setAttribute('aria-valuetext', pct(S.vel));
    $('tom-menos').disabled = S.tom <= -6; $('tom-mais').disabled = S.tom >= 6; $('vel-menos').disabled = S.vel <= 0.5; $('vel-mais').disabled = S.vel >= 1.2;
    $('nota-do-tom').hidden = !novo;
    desenharWav(); desenharTocando();
  }
  function desenharModos() {
    for (const k of ['repetir', 'contar', 'subir']) $(k).checked = jeito[k];
    $('op-contar').hidden = !jeito.contar; $('op-subir').hidden = !jeito.subir; $('cada').value = jeito.cada;
    if (!$('cada').value) { jeito.cada = 3; $('cada').value = '3'; }
    $('v-musica').value = jeito.vMusica; $('v-clique').value = jeito.vClique; $('la').value = jeito.la;
  }

  // ---- dedo e mouse na onda ----
  let gesto = null;
  onda.addEventListener('pointerdown', (e) => {
    if (!M || e.button || gesto || S.modo === 'gravando') return;
    const x = e.clientX - onda.getBoundingClientRect().left, perto = e.pointerType === 'mouse' ? 10 : 24, da = Math.abs(x - xDe(S.a)), db = Math.abs(x - xDe(S.b));
    gesto = { id: e.pointerId, x0: x, quem: Math.min(da, db) > perto ? 'novo' : da <= db ? 'a' : 'b', andou: false, a: S.a, b: S.b };
    onda.setPointerCapture(e.pointerId);
  });
  onda.addEventListener('pointermove', (e) => {
    if (!gesto || e.pointerId !== gesto.id) return;
    const x = prende(e.clientX - onda.getBoundingClientRect().left, 0, larg);
    if (!gesto.andou && Math.abs(x - gesto.x0) < 7) return;
    gesto.andou = true;
    const t = tDe(x);
    if (gesto.quem === 'novo') { const o = tDe(gesto.x0); gesto.a = Math.min(o, t); gesto.b = Math.max(o, t); }
    else if (gesto.quem === 'a') { gesto.a = Math.min(t, S.b - E.MINIMO); } else gesto.b = Math.max(t, S.a + E.MINIMO);
    desenharOnda([gesto.a, gesto.b]);
    $('estado').textContent = `${E.tempo(Math.max(0, gesto.a))} a ${E.tempo(gesto.b)}`;
  });
  onda.addEventListener('pointerup', (e) => {
    if (!gesto || e.pointerId !== gesto.id) return;
    const g = gesto; gesto = null;
    if (!g.andou) return irPara(tDe(g.x0));
    marcar(g.a, g.b, { fixo: g.quem === 'b' ? 'a' : 'b', manter: g.quem !== 'novo' });
  });
  onda.addEventListener('pointercancel', () => { if (gesto) { gesto = null; desenharTudo(); } });
  for (const p of ['a', 'b']) {
    const mexer = (d) => { if (!M) return; if (p === 'a') marcar(Math.min(S.a + d, S.b - E.MINIMO), S.b, { fixo: 'b', ouvir: Math.max(0, S.a + d) }); else marcar(S.a, Math.max(S.b + d, S.a + E.MINIMO), { fixo: 'a', ouvir: S.b + d - 2 }); };
    $('ajustes').append(el('div', { class: 'ajuste', role: 'group', 'aria-label': `Ponto ${p.toUpperCase()}` }, el('b', { class: 'ficha-' + p }, p.toUpperCase()), el('span', { id: 't-' + p, class: 'onde' }),
      ...[[-1, '-1 s'], [-0.05, '-0,05'], [0.05, '+0,05'], [1, '+1 s']].map(([d, t]) => el('button', { type: 'button', 'aria-label': `${p.toUpperCase()} ${d < 0 ? 'para trás' : 'para a frente'} ${String(Math.abs(d)).replace('.', ',')} segundo`, onclick: () => mexer(d) }, t))));
  }

  // ---- gravar a voz ----
  let G = null; // { partes, n, taxa, cfg, atraso } durante; { voz, ... } depois
  const largarGravacao = () => {
    if (G && G.voz && !G.salva && !confirm('Você tem uma gravação da sua voz que não foi baixada. Seguir e descartar?')) return false;
    if (S.modo === 'gravando') { cancelarVoz(); parar(); }
    G = null; S.modo = '';
    return true;
  };
  function cancelarVoz() { G = null; som.fecharMicrofone(); }
  async function gravarVoz() {
    if (!M || !largarGravacao()) return;
    if ((S.b - S.a) / S.vel > GRAVA_MAX) return recado('A gravação vai até 10 minutos. Marque um trecho menor na onda.');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return recado('O navegador só libera o microfone no endereço https. O resto funciona aqui.');
    parar(); S.modo = 'gravando'; desenharTocando();
    let trilha;
    try { trilha = await som.abrirMicrofone(); } catch (e) {
      S.modo = ''; desenharTocando();
      return recado(e.name === 'NotAllowedError' || e.name === 'SecurityError' ? 'O microfone está bloqueado. Libere nas permissões do navegador para esta página e tente de novo.' : e.name === 'NotFoundError' ? 'Não achei microfone neste aparelho.' : 'O microfone não abriu. Veja se outro aplicativo está usando.');
    }
    if (!M || S.modo !== 'gravando') return cancelarVoz();
    G = { partes: [], n: 0, taxa: som.ctx.sampleRate, a: S.a, b: S.b, tom: S.tom, vel: S.vel, centro: S.centro, pico: 0, atraso: 0, trilha, nome: S.ativo };
    trilha.onended = () => { if (S.modo === 'gravando') { parar(); recado('O microfone foi desligado. Guardei o que deu.'); } };
    if (!(await comecar(S.a, { contagem: jeito.contar, umaVez: true, gravar: true, modo: 'gravando' }))) cancelarVoz();
  }
  function chegouVoz(m) {
    if (!G || G.voz) return;
    G.partes.push(m.som); G.n += m.som.length;
    for (let i = 0; i < m.som.length; i += 4) G.pico = Math.max(G.pico, Math.abs(m.som[i]) / 32768);
    if (m.pico != null) { const b = $('nivel'); if (b) b.value = m.pico; }
    if (!m.fim) return;
    G.atraso = som.ctx ? som.atraso(G.trilha) : 0.05;
    G.trilha = null; som.fecharMicrofone(); S.modo = '';
    if (G.n < G.taxa * 0.4) { G = null; recado('A gravação ficou curta demais e foi descartada.'); return desenharTocando(); }
    const v = new Int16Array(G.n); let p = 0; for (const x of G.partes) { v.set(x, p); p += x.length; }
    G.voz = v; G.partes = null;
    if (G.pico < 0.004) recado('O microfone só ouviu silêncio. Confira se ele não está mudo.');
    desenharTocando();
  }
  const vozNaTaxa = (taxa) => { if (taxa === G.taxa) return G.voz.slice(); const k = G.taxa / taxa, s = new Int16Array(Math.floor(G.voz.length / k)); for (let i = 0; i < s.length; i++) { const x = i * k, j = Math.floor(x); s[i] = G.voz[j] + ((G.voz[j + 1] || 0) - G.voz[j]) * (x - j); } return s; };
  const atrasoTotal = () => G.atraso + jeito.acerto / 1000;
  async function ouvirJunto() {
    if (S.modo === 'junto') return parar();
    parar();
    Object.assign(S, { a: G.a, b: G.b, tom: G.tom, vel: G.vel, ativo: G.nome && M.trechos.some((t) => t.nome === G.nome && Math.abs(t.a - G.a) < 0.02) ? G.nome : null });
    som.mudar({ ...cfgTudo(), atrasoVoz: atrasoTotal() });
    desenharTudo(); desenharSom();
    try { await som.ligar(); } catch (e) { return recado(e.message); }
    comecar(S.a, { umaVez: true, voz: vozNaTaxa(som.ctx.sampleRate), modo: 'junto' });
  }
  let desenhoG = '';
  function desenharGravar() {
    const chave = [S.modo, !!(G && G.voz), location.protocol].join();
    if (chave === desenhoG) return;
    desenhoG = chave;
    const c = $('gravar'), foco = c.contains(document.activeElement) ? document.activeElement.id : '';
    const falta = !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia;
    const n = [];
    if (S.modo === 'gravando') n.push(el('p', { class: 'nota' }, 'Cante ou toque. A gravação para sozinha no fim do trecho.'), el('label', { for: 'nivel' }, 'Som do microfone', el('progress', { id: 'nivel', max: '1', value: '0' })), el('button', { type: 'button', id: 'g-parar', class: 'principal', onclick: tocarOuPausar }, 'Parar'));
    else if (G && G.voz) n.push(
      el('div', { class: 'linha' }, el('button', { type: 'button', id: 'g-junto', class: 'principal', onclick: ouvirJunto }, S.modo === 'junto' ? 'Parar' : 'Ouvir junto'), el('button', { type: 'button', id: 'g-mix', onclick: () => baixarVoz(true) }, 'Baixar a mistura'), el('button', { type: 'button', id: 'g-voz', onclick: () => baixarVoz(false) }, 'Baixar só a voz')),
      el('label', { for: 'acerto' }, 'Acertar o atraso da voz: ', el('span', { id: 'diz-acerto' }, dizAcerto()), el('input', { id: 'acerto', type: 'range', min: '-300', max: '500', step: '5', value: String(jeito.acerto), oninput: (e) => { jeito.acerto = +e.target.value; $('diz-acerto').textContent = dizAcerto(); som.mudar({ atrasoVoz: atrasoTotal() }); guardarJeito(); } })),
      el('p', { class: 'fraco' }, 'Se a voz chega depois da música, arraste para a direita. O acerto fica guardado para este aparelho.'),
      el('label', { for: 'v-voz' }, 'Volume da voz', el('input', { id: 'v-voz', type: 'range', min: '0', max: '200', value: String(jeito.vVoz), oninput: (e) => { jeito.vVoz = +e.target.value; som.mudar({ volVoz: jeito.vVoz / 100 }); guardarJeito(); } })),
      el('div', { class: 'linha' }, el('button', { type: 'button', id: 'g-novo', onclick: gravarVoz }, 'Gravar de novo'), el('button', { type: 'button', id: 'g-fora', class: 'perigo', onclick: () => { if (largarGravacao()) { parar(); desenharTocando(); } } }, 'Descartar')));
    else {
      n.push(el('p', null, 'Use fones, para o microfone não gravar a música junto. Grava uma passada do trecho marcado; a gravação some ao fechar a página, a não ser que você baixe.'));
      if (location.protocol === 'file:' || falta) n.push(el('p', { class: 'nota alerta' }, falta ? 'O navegador só libera o microfone no endereço https. Aberto deste jeito, gravar não funciona; o resto sim.' : 'Você abriu o arquivo direto do aparelho. Alguns navegadores não liberam o microfone assim. Se não funcionar, use o endereço https da ferramenta.'));
      n.push(el('button', { type: 'button', id: 'g-gravar', disabled: falta, onclick: gravarVoz }, 'Gravar do começo do trecho'));
    }
    c.replaceChildren(...n);
    if (foco) ($(foco) || c.querySelector('button:not(:disabled)') || c).focus();
  }
  const dizAcerto = () => `${jeito.acerto > 0 ? '+' : jeito.acerto < 0 ? '-' : ''}${Math.abs(jeito.acerto)} ms`;
  async function baixarVoz(mistura) {
    const taxa = 44100, g = G, voz = vozNaTaxa(taxa), nome = Base.nomeArquivo(`${M.nome} ${mistura ? 'com minha voz' : 'minha voz'}`, 'minha-voz') + '.wav';
    let blob;
    if (mistura) {
      recado('Preparando a mistura...');
      blob = await Som.gerarWav({ musica: M.som, taxa, voz, cfg: { ...cfgTudo(), a: am(g.a), b: am(g.b), tom: g.tom, vel: g.vel, centro: g.centro ? 1 : 0, atrasoVoz: atrasoTotal() } });
    } else blob = new Blob([E.cabecalhoWav(voz.length, 1, taxa), voz.buffer], { type: 'audio/wav' });
    if (blob) { Base.baixar(nome, blob); g.salva = true; recado('Gravação pronta para baixar.'); }
  }

  // ---- nota, WAV, cópia, lista ----
  const hzAgora = () => { const la = Number($('la').value); if (!(la >= 400 && la <= 480)) { $('la').setAttribute('aria-invalid', 'true'); $('hz').textContent = 'O lá vai de 400 a 480 hertz.'; return null; } $('la').removeAttribute('aria-invalid'); jeito.la = la; guardarJeito(); const hz = E.frequencia(+$('nota').value, +$('oitava').value, la); $('hz').textContent = decimal(hz, 1) + ' Hz'; return hz; };
  function calar() { if (som.osc) { som.calarNota(); $('tocar-nota').textContent = 'Tocar a nota'; $('tocar-nota').setAttribute('aria-pressed', 'false'); acordado(S.tocando); } }
  async function tocarNota() {
    const hz = hzAgora(); if (!hz) return;
    if (S.tocando) parar();
    try { await som.nota(hz); $('tocar-nota').textContent = 'Parar a nota'; $('tocar-nota').setAttribute('aria-pressed', 'true'); } catch (e) { recado(e.message); }
  }
  function mexeuNota() { const hz = hzAgora(); if (som.osc && hz) tocarNota(); else if (!hz) calar(); }
  const nomeTom = () => E.transpor(S.original, S.tom) || (S.tom ? `tom ${E.comSinal(S.tom)}` : 'tom original');
  function desenharWav() {
    const s = (S.b - S.a) / S.vel, mb = (s * 44100 * 4) / 1048576;
    $('diz-wav').textContent = `${S.ativo || (inteiro() ? 'Música toda' : `De ${E.tempo(S.a)} a ${E.tempo(S.b)}`)}, em ${nomeTom()}, a ${pct(S.vel)}${S.centro ? ', com o centro atenuado' : ''}: ${E.tempo(s, 0)} de som, ${decimal(mb, 1)} MB.`;
  }
  let sinalWav = null;
  async function baixarWav() {
    if (sinalWav) return;
    const mb = ((S.b - S.a) / S.vel) * 44100 * 4 / 1048576, m = M, cfg = { ...cfgTudo(), volume: 1 };
    if (mb > 250 && !confirm(`O arquivo vai ter perto de ${Math.round(mb)} MB. Num celular pode não caber na memória. Continuar?`)) return;
    const nome = Base.nomeArquivo(`${m.nome} ${S.ativo || (inteiro() ? '' : 'trecho')} ${nomeTom().replace('#', ' sustenido').replace('+', 'mais ').replace('-', 'menos ')} ${pct(S.vel)}`, 'trecho') + '.wav';
    const sinal = (sinalWav = { cancelado: false });
    $('wav').disabled = true; $('wav-parar').hidden = $('wav-barra').hidden = false; $('wav-barra').value = 0;
    try { const b = await Som.gerarWav({ musica: m.som, cfg, sinal, aoAndar: (x) => ($('wav-barra').value = x) }); if (b) { Base.baixar(nome, b); recado('WAV pronto.'); } else recado('Cancelado.'); } catch { recado('Faltou memória para gerar o WAV. Marque um trecho menor.'); }
    sinalWav = null; $('wav').disabled = false; $('wav-parar').hidden = $('wav-barra').hidden = true;
  }

  let guardadas = new Set(), semBanco = false, esperada = null;
  const verGuardadas = async () => { try { guardadas = new Set(await Audios.lista()); } catch { semBanco = true; } desenharCaderno(); };
  function desenharCaderno() {
    const d = ler(), n = d.musicas.reduce((s, m) => s + m.trechos.length, 0), hoje = agora();
    const quando = (v) => { const x = E.diasEntre(v, hoje); return x <= 0 ? 'hoje' : x === 1 ? 'ontem' : x < 60 ? `há ${x} dias` : 'em ' + v.split('-').reverse().join('/'); };
    $('caderno').hidden = !d.musicas.length; $('diz-abrir').hidden = !!d.musicas.length;
    $('musicas').replaceChildren(...[...d.musicas].sort((x, y) => y.visto.localeCompare(x.visto)).map((m) => el('li', null,
      el('div', { class: 'qual' }, el('b', null, m.nome), el('span', { class: 'fraco' }, [m.trechos.length ? m.trechos.slice(0, 4).map((t) => t.nome + (t.vel === 1 ? '' : ` ${pct(t.vel)}`)).join(', ') + (m.trechos.length > 4 ? ` e mais ${m.trechos.length - 4}` : '') : 'nenhum trecho', m.tom || m.original ? `tom ${E.transpor(m.original, m.tom) || E.comSinal(m.tom)}` : '', quando(m.visto)].filter(Boolean).join(' · '))),
      el('div', { class: 'linha' }, el('button', { type: 'button', class: guardadas.has(m.id) && 'principal', 'aria-label': `Abrir ${m.nome}`, onclick: () => abrirDaLista(m) }, guardadas.has(m.id) ? 'Abrir' : 'Escolher o arquivo'), el('button', { type: 'button', class: 'perigo', 'aria-label': `Excluir ${m.nome}`, onclick: () => excluir(m) }, 'Excluir')))));
    $('diz-copia').textContent = n ? `${plural(d.musicas.length, 'música', 'músicas')} e ${plural(n, 'trecho', 'trechos')} neste navegador. ${d.copia ? `Última cópia: ${quando(d.copia)}.` : 'Você ainda não baixou uma cópia.'} A cópia leva nomes, tempos, tons e velocidades, não leva o som.` : 'Aqui você baixa os trechos guardados ou traz de outro aparelho. Ainda não há trecho guardado.';
    const lembra = E.lembrarCopia(d, hoje);
    $('lembrete').hidden = !lembra;
    if (lembra) $('lembrete').replaceChildren(d.copia ? `Faz ${E.diasEntre(d.copia, hoje)} dias que você não baixa a cópia dos trechos. ` : 'Seus trechos só existem neste navegador. ', el('button', { type: 'button', onclick: baixarCopia }, 'Baixar cópia'));
    if (M) { $('guardar-som').hidden = !!M.exemplo; const g = guardadas.has(M.id); $('guardar-som').textContent = g ? 'Guardada no aparelho' : 'Guardar no aparelho'; $('guardar-som').setAttribute('aria-pressed', String(g)); }
  }
  async function abrirDaLista(m) {
    if (guardadas.has(m.id)) try { const g = await Audios.pegar(m.id); if (g && g.som) return abrirArquivo(g.som instanceof File ? g.som : new File([g.som], g.nome)); } catch { avisar('Não deu para ler a música guardada. Escolha o arquivo de novo.'); }
    esperada = m; $('arquivo').click();
  }
  async function excluir(m) {
    if (!confirm(`Excluir "${m.nome}"${m.trechos.length ? ` e ${plural(m.trechos.length, 'trecho', 'trechos')}` : ''} deste navegador? O arquivo original não é apagado.`)) return;
    alterar((d) => (d.musicas = d.musicas.filter((x) => x.id !== m.id)));
    try { await Audios.apagar(m.id); guardadas.delete(m.id); } catch { /* sem banco, nada guardado */ }
    desenharCaderno(); recado('Música excluída.');
  }
  async function alternarGuardada() {
    const m = M, b = $('guardar-som');
    b.disabled = true;
    try {
      if (guardadas.has(m.id)) { await Audios.apagar(m.id); guardadas.delete(m.id); recado('A música saiu do aparelho. Os trechos continuam.'); } else {
        if (semBanco) throw new Error('sem banco');
        await Audios.guardar(m.id, m.arquivo); guardadas.add(m.id);
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
        recado(`Guardada (${decimal(m.arquivo.size / 1048576, 1)} MB). Da próxima vez abre com um toque.`);
      }
    } catch { recado('Não deu para guardar: falta espaço ou o navegador bloqueou. Os trechos continuam guardados.'); }
    b.disabled = false; desenharCaderno();
  }
  function baixarCopia() {
    const d = ler();
    if (!d.musicas.length) return recado('Ainda não há nada para copiar.');
    Base.baixar(`ensaio-trechos-${agora()}.json`, JSON.stringify({ ...d, copia: agora() }, null, 1), 'application/json');
    alterar((x) => (x.copia = agora()));
    recado('Cópia baixada.');
  }
  async function trazerCopia(arq) {
    let x = null;
    if (arq.size > 5 * 1048576) return avisar('Esse arquivo é grande demais para ser uma cópia do Ensaio.');
    try { x = E.limpar(JSON.parse(await arq.text())); } catch { /* cai no aviso */ }
    if (!x) return avisar('Esse arquivo não é uma cópia do Ensaio, ou está estragado. Nada foi mudado.');
    const j = E.juntar(ler(), x.dados);
    avisar('');
    const ficou = alterar((d) => { const c = d.copia; Object.assign(d, j.dados); d.copia = c; d.desde = d.desde || (j.trechos ? agora() : null); });
    if (!ficou) return avisar('O navegador não deixou guardar a cópia: falta espaço ou o armazenamento está bloqueado. Os trechos dela valem só até fechar esta página. O arquivo continua com você.');
    recado(`${j.musicas || j.trechos ? `Entraram ${plural(j.musicas, 'música', 'músicas')} e ${plural(j.trechos, 'trecho', 'trechos')}.` : 'Tudo o que estava na cópia já estava aqui.'}${x.perdidos + j.fora ? ` ${plural(x.perdidos + j.fora, 'item ficou', 'itens ficaram')} de fora por estar com defeito ou não caber.` : ''}`);
  }

  // ---- ligações ----
  const clique = (id, fn) => $(id).addEventListener('click', fn);
  clique('escolher', () => { esperada = null; $('arquivo').click(); });
  $('arquivo').addEventListener('change', async (e) => { const f = e.target.files[0], era = esperada; esperada = null; e.target.value = ''; if (!f) return; await abrirArquivo(f); if (era && M && M.id !== era.id && !M.exemplo) recado(`Este arquivo não é o de "${era.nome}". Abri como outra música.`); });
  clique('trocar', fecharMusica);
  clique('exemplo', () => {
    if (!largarGravacao()) return;
    abrindo++; parar(); avisar('');
    const x = E.exemplo(), c = E.converter(x.canais);
    montar({ id: 'exemplo', exemplo: true, nome: E.EXEMPLO.nome, arquivo: null, som: { ...c, taxa: 44100 }, dur: x.dur, trechos: E.trechosExemplo() }, { tom: 2, vel: 1, original: E.EXEMPLO.original, bpm: E.EXEMPLO.bpm });
    escolher(M.trechos[1]); S.vista = 'tudo'; desenharTudo(); desenharCaderno();
  });
  clique('tocar', tocarOuPausar); clique('voltar', doA); clique('marca-a', () => aqui('a')); clique('marca-b', () => aqui('b'));
  clique('tom-menos', () => mudarTom(S.tom - 1)); clique('tom-mais', () => mudarTom(S.tom + 1)); clique('vel-menos', () => passoVel(-1)); clique('vel-mais', () => passoVel(1));
  $('vel-barra').addEventListener('input', (e) => mudarVel(e.target.value / 100));
  clique('zoom', () => { S.vista = S.vista === 'trecho' ? 'tudo' : 'trecho'; desenharTudo(); });
  $('original').append(el('option', { value: '' }, 'não sei'), ...E.TONS.map((t) => el('option', { value: t }, `${t} (${E.nomeFalado(t)})`)));
  $('original').addEventListener('change', (e) => { S.original = e.target.value; naMusica((m) => (m.original = S.original)); desenharSom(); });
  for (const k of ['repetir', 'contar', 'subir']) $(k).addEventListener('change', (e) => {
    jeito[k] = e.target.checked; guardarJeito(); desenharModos(); som.mudar({ [k]: jeito[k] });
    if (k === 'repetir' && S.tocando && !S.modo) comecar(ouvindo()); else desenharTocando();
  });
  $('cada').addEventListener('change', (e) => { jeito.cada = +e.target.value; guardarJeito(); som.mudar({ cada: jeito.cada }); desenharTocando(); });
  $('bpm').addEventListener('input', (e) => { const v = Number(e.target.value), ok = v >= 30 && v <= 260; e.target.setAttribute('aria-invalid', String(!ok)); $('diz-bpm').textContent = ok ? 'Com a música tocando, toque neste botão em cada batida.' : 'Escreva um número de 30 a 260.'; if (ok) porBpm(Math.round(v)); });
  const porBpm = (v) => { S.bpm = v; som.mudar({ bpm: v }); if (M) naMusica((m) => (m.bpm = v)); };
  let toques = [];
  clique('bater', () => {
    const t = performance.now();
    if (toques.length && t - toques[toques.length - 1] > 2500) toques = [];
    toques.push(t);
    const v = E.bpmDosToques(toques);
    if (!v) return ($('diz-bpm').textContent = `Continue: ${toques.length} de 4 toques.`);
    // o ritmo que a pessoa ouve está na velocidade de agora; o guardado é o do original
    const original = prende(Math.round(v / (S.tocando ? S.vel : 1)), 30, 260);
    $('bpm').value = original; $('bpm').removeAttribute('aria-invalid'); $('diz-bpm').textContent = `${original} batidas por minuto no original.`; porBpm(original);
  });
  $('novo-trecho').addEventListener('submit', (e) => {
    e.preventDefault();
    const i = $('nome-trecho'), nome = i.value.trim().replace(/\s+/g, ' '), era = editando && editando.nome;
    if (!nome) { i.setAttribute('aria-invalid', 'true'); i.focus(); return recado('Dê um nome ao trecho, como Refrão.'); }
    if (!era && M.trechos.length >= E.MAX_TRECHOS) return recado(`Cabem ${E.MAX_TRECHOS} trechos por música. Apague algum.`);
    if (M.trechos.some((t) => t.nome !== era && t.nome.toLowerCase() === nome.toLowerCase())) { i.setAttribute('aria-invalid', 'true'); i.focus(); return recado(`Já existe um trecho chamado ${nome}. Use outro nome.`); }
    $('novo-trecho').hidden = true;
    const { a, b, vel } = S;
    S.ativo = nome;
    if (era) mudarTrechos((l) => { const t = l.find((x) => x.nome === era); if (t) t.nome = nome; }, 'Nome mudado.');
    else mudarTrechos((l) => { l.push({ nome: E.nomeLivre(l, nome), a, b, vel }); }, `${nome} guardado.`);
    $('tocar').focus({ preventScroll: true });
  });
  clique('cancelar-trecho', () => { $('novo-trecho').hidden = true; });
  clique('apagar-trecho', () => { const n = editando && editando.nome; if (!n || !confirm(`Apagar o trecho ${n}?`)) return; $('novo-trecho').hidden = true; S.ativo = null; mudarTrechos((l) => { const i = l.findIndex((x) => x.nome === n); if (i >= 0) l.splice(i, 1); }, `${n} apagado.`); });
  $('v-musica').addEventListener('input', (e) => { jeito.vMusica = +e.target.value; som.mudar({ volume: jeito.vMusica / 100 }); guardarJeito(); });
  $('v-clique').addEventListener('input', (e) => { jeito.vClique = +e.target.value; som.mudar({ volClique: jeito.vClique / 100 }); guardarJeito(); });
  $('centro').addEventListener('change', (e) => { S.centro = e.target.checked; som.mudar({ centro: S.centro ? 1 : 0 }); desenharWav(); });
  $('nota').append(...E.SUST.map((n, i) => el('option', { value: String(i) }, `${n} (${E.FALA[i]})`))); $('nota').value = '9';
  for (const id of ['nota', 'oitava', 'la']) $(id).addEventListener('input', mexeuNota);
  clique('tocar-nota', () => (som.osc ? calar() : tocarNota()));
  clique('nota-do-tom', () => { const t = E.transpor(S.original, S.tom); if (t) { $('nota').value = String(E.TONS.indexOf(t) % 12); mexeuNota(); if (!som.osc) tocarNota(); } });
  clique('wav', baixarWav); clique('wav-parar', () => { if (sinalWav) sinalWav.cancelado = true; });
  clique('guardar-som', alternarGuardada); clique('baixar-copia', baixarCopia); clique('trazer-copia', () => $('arquivo-copia').click());
  $('arquivo-copia').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) trazerCopia(f); });
  clique('limpar', async () => {
    if (!confirm('Apagar todas as músicas da lista, os trechos e o som guardado neste navegador? Não dá para desfazer.')) return;
    memoria = null; Base.esquecer(CHAVE); Base.esquecer('ensaio:estragado'); Base.esquecer(JEITO);
    guardadas = new Set(); avisar(''); desenharCaderno();
    try { await Audios.apagarTodos(); } catch { /* sem banco */ }
    desenharCaderno(); recado('Tudo apagado.');
  });
  addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); if (/\.json$/i.test(f.name)) trazerCopia(f); else abrirArquivo(f); });
  addEventListener('storage', (e) => {
    if (e.key && e.key !== '30f:' + CHAVE) return;
    desenharCaderno();
    if (!M || M.exemplo) return;
    const m = ler().musicas.find((x) => x.id === M.id);
    if (m) { M.trechos = copiar(m.trechos); if (S.ativo && !trechoAtivo()) S.ativo = null; desenharTudo(); }
  });
  addEventListener('beforeunload', (e) => { if (S.modo === 'gravando' || (G && G.voz && !G.salva)) e.preventDefault(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && S.tocando) acordado(true); });
  new ResizeObserver(() => desenharOnda()).observe(onda);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => desenharOnda());

  const texto = (t) => t.matches('textarea, select, input:not([type=checkbox], [type=range])');
  let engolir = false, porTeclado = false; // depois de clicar com o mouse, espaço toca a música em vez de repetir o botão clicado
  addEventListener('pointerdown', () => (porTeclado = false), true);
  addEventListener('keydown', (e) => { if (e.key === 'Tab') porTeclado = true; }, true);
  addEventListener('keydown', (e) => {
    if (!M || e.ctrlKey || e.metaKey || e.altKey || texto(e.target)) return;
    const k = e.key, foco = porTeclado && e.target.matches('button, summary, input'), t = k.toLowerCase();
    if ((k === ' ' || k === 'Enter') && foco) return; // quem navega por teclado aciona o botão em foco
    if (k.startsWith('Arrow') && e.target.matches('input[type=range]')) return;
    const f = { ' ': () => !e.repeat && tocarOuPausar(), enter: doA, a: () => !e.repeat && aqui('a'), b: () => !e.repeat && aqui('b'), r: () => !e.repeat && $('repetir').click(), arrowleft: () => irPara(ouvindo() - 2), arrowright: () => irPara(ouvindo() + 2), arrowup: () => mudarTom(S.tom + 1), arrowdown: () => mudarTom(S.tom - 1), '+': () => passoVel(1), '=': () => passoVel(1), '-': () => passoVel(-1) }[t];
    if (f) { e.preventDefault(); engolir = k === ' '; f(); } else if (/^[1-9]$/.test(k) && M.trechos[k - 1]) { e.preventDefault(); escolher(M.trechos[k - 1]); }
  });
  // o Firefox aciona o botão quando a tecla sobe
  addEventListener('keyup', (e) => { if (e.key === ' ' && engolir) { engolir = false; e.preventDefault(); } });

  desenharModos(); desenharCaderno(); verGuardadas(); hzAgora();
})();
