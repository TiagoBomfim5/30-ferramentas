(function () {
  'use strict';
  const { el, $ } = Base, P = Prompter;
  const EXEMPLO = `[mostre o celular na mão]
Você perde tempo procurando *a mesma mensagem* no grupo do trabalho?

[pausa 1]
Então guarda esta ideia. Todo dia, no fim da tarde, copie as mensagens importantes e cole na inteligência artificial.

Peça só três coisas:
*o que foi decidido*, [pausa 0,5]
*quem vai fazer*, [pausa 0,5]
e *até quando*. [pausa 1]

[mostre a tela com a lista]
Em um minuto você sai com uma lista que dá para cobrar. Sem reunião, sem planilha nova.

Mas confira antes de mandar. A inteligência artificial *erra nome e data*, e quem assina é você. [pausa 1]

Salva este vídeo e testa hoje. Depois me conta como ficou.`;
  const PADRAO = { roteiro: '', ritmo: P.RITMO.padrao, meta: 0, letra: 12, contar: 3, largura: 13, altura: 36, veu: 45, espelho: false };

  let g = ler(), r = P.analisar(g.roteiro), est = P.irPara(0, r), pontos = [{ pos: 0, y: 0 }], palavras = [];
  let rodando = false, contando = 0, yAtual = 0, antes = 0, linhaMarcada = -1, trilha = null, trava = null, quadro = 0;
  const palco = $('palco'), folha = $('folha');

  function ler() {
    const s = Base.ler('teleprompter') || {}, o = { ...PADRAO };
    for (const k in o) if (typeof s[k] === typeof o[k] && (typeof s[k] !== 'number' || Number.isFinite(s[k]))) o[k] = s[k];
    const limitar = (k, a, b) => (o[k] = Math.min(b, Math.max(a, o[k])));
    limitar('ritmo', P.RITMO.min, P.RITMO.max);
    limitar('letra', 6, 24);
    limitar('veu', 10, 90);
    return o;
  }
  let relogio, avisou = false;
  function guardar() {
    clearTimeout(relogio);
    relogio = setTimeout(() => {
      if (Base.guardar('teleprompter', g) || avisou) return;
      avisou = true;
      Base.recado('O navegador não deixou guardar. Copie o roteiro antes de fechar.');
    }, 300);
  }

  // ---------- roteiro ----------
  function montar() {
    r = P.analisar(g.roteiro);
    palavras = [];
    folha.replaceChildren(...(r.linhas.length ? r.linhas.map((l) => el('p', { class: l.vazia && 'vazia' }, l.itens.map((x) => {
      if (x.tipo === 'espaco') return ' ';
      if (x.tipo === 'nota') return el('span', { class: 'anota' }, x.t);
      const s = x.tipo === 'pausa' ? el('span', { class: 'parada', title: `pausa de ${x.seg} s` }) : el('span', { class: 'w' + (x.d ? ' d' : '') }, x.t);
      palavras.push({ s, i: x.tipo === 'pausa' ? x.em - 0.5 : x.i, conta: x.tipo === 'palavra' });
      return s;
    }))) : [el('p', { class: 'w' }, 'Seu roteiro aparece aqui.')]));
    $('avisos').replaceChildren(...r.avisos.map((a) => el('p', { class: 'nota alerta' }, a)));
    $('roteiro').setAttribute('aria-invalid', String(r.avisos.length > 0));
    est = P.irPara(est.pos >= r.total ? 0 : est.pos, r);
    medir();
    tempo();
  }
  /** Descobre em que altura cada linha visual ficou e com que palavra ela começa. */
  function medir() {
    pontos = [];
    let topo = -1;
    for (const p of palavras) {
      const y = p.s.offsetTop + p.s.offsetHeight / 2;
      if (p.conta && Math.abs(p.s.offsetTop - topo) > 4) {
        topo = p.s.offsetTop;
        const ult = pontos[pontos.length - 1];
        if (ult && ult.pos === p.i) ult.y = y; else pontos.push({ pos: p.i, y });
      }
      p.linha = pontos.length - 1;
    }
    if (!pontos.length) pontos.push({ pos: 0, y: folha.offsetHeight / 2 });
    else pontos.push({ pos: r.total, y: folha.offsetHeight + parseFloat(getComputedStyle(folha).fontSize) * 0.6 });
    linhaMarcada = -1;
    yAtual = P.alturaDe(pontos, est.pos);
    desenhar();
  }
  function desenhar() {
    folha.style.transform = `translate3d(0, ${(palco.clientHeight * g.altura) / 100 - yAtual}px, 0)`;
    let linha = 0;
    while (linha < pontos.length - 1 && pontos[linha + 1].pos <= est.pos) linha++;
    if (linha !== linhaMarcada) {
      linhaMarcada = linha;
      for (const p of palavras) {
        p.s.classList.toggle('lida', p.linha < linha);
        p.s.classList.toggle('agora', p.linha === linha);
      }
    }
    const falta = P.relogio(P.restante(est, g.ritmo, r));
    if ($('falta').textContent !== falta) $('falta').textContent = falta;
    $('esperando').hidden = !(rodando && est.pausa > 0);
    if (est.pausa > 0) $('esperando').textContent = 'pausa ' + Base.decimal(est.pausa, 1) + ' s';
    const cursor = $('regua').querySelector('.cursor'), total = P.duracao(r, g.ritmo);
    if (cursor && total) cursor.style.left = `calc(${(1 - P.restante(est, g.ritmo, r) / total) * 100}% - 1px)`;
  }

  // ---------- tempo ----------
  function tempo() {
    const seg = P.duracao(r, g.ritmo), nota = g.ritmo < 115 ? 'calmo' : g.ritmo <= 165 ? 'de conversa' : 'acelerado';
    $('ritmo').value = g.ritmo;
    $('ritmoTexto').textContent = `${g.ritmo} palavras por minuto, ${nota}`;
    $('ritmoPalco').textContent = `${g.ritmo}/min`;
    $('total').textContent = P.porExtenso(seg);
    const n = r.pausas.length;
    $('resumo').textContent = r.total ? `${r.total} ${r.total === 1 ? 'palavra' : 'palavras'}${n ? ` e ${n} ${n === 1 ? 'pausa' : 'pausas'}` : ''}. É uma estimativa.` : 'Cole o roteiro para ver o tempo.';
    const bl = P.blocos(r, g.ritmo), regua = $('regua'), meta = g.meta;
    regua.hidden = !bl.length;
    const escala = Math.max(seg, meta);
    regua.replaceChildren(...bl.map((b, i) => el('button', { type: 'button', style: `flex-grow:${b.seg}`, title: b.texto, 'aria-label': `Parte ${i + 1}, ${P.porExtenso(b.seg)}: ${b.texto}`, onclick: () => ir(b.ini, true) },
      el('span', { class: 'fala' }, b.seg / escala > 0.07 ? Math.round(b.seg) + ' s' : ''), b.pausa ? el('span', { class: 'silencio', style: `width:${(b.pausa / b.seg) * 100}%` }) : null)), el('i', { class: 'cursor' }));
    regua.style.width = escala ? (seg / escala) * 100 + '%' : '';
    if (meta && seg) regua.append(el('i', { class: 'alvo', style: `left:${(meta / seg) * 100}%` }));
    const passo = [5, 10, 15, 30, 60, 120, 300, 600].find((p) => escala / p <= 8) || 1200, marcas = [];
    if (seg) for (let t = 0; t <= escala; t += passo) marcas.push(el('span', { style: `left:${(t / escala) * 100}%` }, P.relogio(t)));
    $('eixo').replaceChildren(...marcas);
    $('metaTexto').hidden = !(meta && r.total);
    if (meta && r.total) {
      const { dif, palavras: q } = P.contraMeta(seg, meta, g.ritmo);
      $('metaTexto').className = 'nota ' + (dif > 3 ? 'alerta' : 'certo');
      $('metaTexto').textContent = Math.abs(dif) <= 3 ? 'No tempo certo para a sua meta.' : dif > 0 ? `Passou ${P.porExtenso(dif)} da meta. Corte umas ${q} palavras.` : `Sobram ${P.porExtenso(-dif)}. Cabem mais umas ${q} palavras.`;
    }
    desenhar();
  }

  // ---------- rolagem ----------
  function laco(agora) {
    quadro = 0;
    // Aba escondida fica sem quadros: sem o limite, o texto daria um salto na volta.
    const dt = Math.min(0.25, Math.max(0, (agora - antes) / 1000));
    antes = agora;
    if (rodando) est = P.avancar(est, dt, g.ritmo, r);
    const alvo = P.alturaDe(pontos, est.pos);
    yAtual += (alvo - yAtual) * (1 - Math.exp(-dt / 0.22));
    if (Math.abs(alvo - yAtual) < 0.5) yAtual = alvo;
    desenhar();
    if (est.fim && rodando) { parar(); Base.recado('Fim do roteiro. Espaço ou toque começa de novo.'); }
    if (rodando || yAtual !== alvo) girar();
  }
  function girar() { if (!quadro) quadro = requestAnimationFrame(laco); }
  function ir(pos, comPausa) { est = P.irPara(pos, r); if (comPausa && pos) { const k = r.pausas.findIndex((p) => p.em >= pos); if (k >= 0 && r.pausas[k].em === pos && k === est.prox - 1) est.prox = k; } antes = performance.now(); girar(); }

  let contagem;
  function comecar() {
    if (!r.total) { Base.recado('Cole um roteiro primeiro.'); return; }
    if (est.fim || est.pos >= r.total) { est = P.irPara(0, r); yAtual = P.alturaDe(pontos, 0); }
    const doInicio = est.pos === 0 && est.pausa === 0;
    if (!doInicio || !g.contar) return rolar();
    contando = g.contar;
    $('contagem').hidden = false;
    const bater = () => {
      if (!contando) { $('contagem').hidden = true; return rolar(); }
      $('contagem').textContent = contando--;
      contagem = setTimeout(bater, 1000);
    };
    estado();
    bater();
    segurarTela();
  }
  function rolar() { rodando = true; antes = performance.now(); estado(); segurarTela(); girar(); }
  function parar() { rodando = false; contando = 0; clearTimeout(contagem); $('contagem').hidden = true; estado(); desenhar(); if (!palco.classList.contains('cheia')) soltarTela(); }
  const ativo = () => rodando || !$('contagem').hidden;
  const alternar = () => (ativo() ? parar() : comecar());
  let sossego;
  function estado() {
    palco.classList.toggle('rolando', rodando);
    $('tocar').textContent = ativo() ? 'Pausar' : est.fim ? 'De novo' : est.pos > 0 ? 'Continuar' : 'Começar';
    mexeu();
  }
  function mexeu() { palco.classList.remove('quieto'); clearTimeout(sossego); sossego = setTimeout(() => palco.classList.add('quieto'), 2200); }

  async function segurarTela() {
    if (trava || !navigator.wakeLock) return;
    try {
      trava = await navigator.wakeLock.request('screen');
      trava.addEventListener('release', () => (trava = null));
      if (!ativo() && !palco.classList.contains('cheia')) soltarTela();
    } catch { trava = null; }
  }
  function soltarTela() { trava?.release().catch(() => {}); trava = null; }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (ativo() || palco.classList.contains('cheia'))) segurarTela(); });

  // ---------- comandos ----------
  function ritmo(v) { g.ritmo = Math.min(P.RITMO.max, Math.max(P.RITMO.min, v)); tempo(); guardar(); }
  function letra(d) { g.letra = Math.min(24, Math.max(6, g.letra + d)); visual(); guardar(); }
  function espelhar() { g.espelho = !g.espelho; visual(); guardar(); }
  function visual() {
    palco.style.setProperty('--letra', g.letra);
    palco.style.setProperty('--colunas', g.largura);
    palco.style.setProperty('--linha', g.altura);
    $('janela').classList.toggle('espelho', g.espelho);
    $('espelhar').setAttribute('aria-pressed', String(g.espelho));
    $('camera').style.opacity = g.veu / 100;
    $('veuTexto').textContent = g.veu + '%';
    medir();
  }
  const cheia = () => palco.classList.contains('cheia');
  function telaCheia(sim) {
    if (sim === cheia()) return;
    palco.classList.toggle('cheia', sim);
    document.body.classList.toggle('com-tela-cheia', sim);
    // O resto da página some para o teclado e para o leitor de tela enquanto a leitura cobre tudo.
    for (const e of [document.querySelector('.topo'), $('blocoRoteiro'), document.querySelector('.rodape'), ...[...palco.parentElement.children].filter((x) => x !== palco)]) e.inert = sim;
    $('cheia').textContent = sim ? 'Sair' : 'Tela cheia';
    // iPhone não tem tela cheia para página: ali o palco só cobre a janela.
    if (sim) palco.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
    else { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (!ativo()) soltarTela(); }
    if (sim) { segurarTela(); if (!navigator.wakeLock) Base.recado('Este navegador não segura a tela acesa. Aumente o tempo de bloqueio nos ajustes do aparelho.'); }
    palco.focus({ preventScroll: sim });
    medir();
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && cheia()) { parar(); telaCheia(false); } });

  $('tocar').addEventListener('click', alternar);
  $('voltar').addEventListener('click', () => ir(P.voltar(est.pos, r.trechos)));
  $('devagar').addEventListener('click', () => ritmo(g.ritmo - 5));
  $('rapido').addEventListener('click', () => ritmo(g.ritmo + 5));
  $('menor').addEventListener('click', () => letra(-1));
  $('maior').addEventListener('click', () => letra(1));
  $('espelhar').addEventListener('click', espelhar);
  $('cheia').addEventListener('click', () => { if (cheia()) parar(); telaCheia(!cheia()); });
  palco.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const noBotao = e.target.tagName === 'BUTTON';
    const fazer = {
      ' ': noBotao ? null : alternar, Enter: noBotao ? null : alternar, PageDown: alternar,
      ArrowUp: () => ritmo(g.ritmo + 5), ArrowDown: () => ritmo(g.ritmo - 5),
      ArrowLeft: () => ir(P.voltar(est.pos, r.trechos)), PageUp: () => ir(P.voltar(est.pos, r.trechos)), ArrowRight: () => ir(P.seguinte(est.pos, r)),
      '+': () => letra(1), '=': () => letra(1), '-': () => letra(-1), e: espelhar, f: () => telaCheia(!cheia()),
      Escape: () => { if (cheia()) { parar(); telaCheia(false); } },
    }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!fazer) return;
    e.preventDefault();
    if (!e.repeat || /Arrow|[+=-]/.test(e.key)) fazer();
    mexeu();
  });
  // Toque pausa; arrastar leva o texto para onde a pessoa quiser.
  let dedo = null;
  palco.addEventListener('pointerdown', (e) => {
    if (e.target.closest('#painel') || e.button) return;
    dedo = { y: e.clientY, inicio: yAtual, arrastou: false };
    palco.setPointerCapture(e.pointerId);
  });
  palco.addEventListener('pointermove', (e) => {
    mexeu();
    if (!dedo) return;
    const d = e.clientY - dedo.y;
    if (!dedo.arrastou && Math.abs(d) < 10) return;
    if (!dedo.arrastou) { dedo.arrastou = true; if (ativo()) parar(); }
    est = P.irPara(P.posicaoDe(pontos, dedo.inicio - d), r);
    yAtual = P.alturaDe(pontos, est.pos);
    desenhar();
  });
  palco.addEventListener('pointerup', () => { const d = dedo; dedo = null; if (!d) return; if (d.arrastou) estado(); else alternar(); });
  palco.addEventListener('pointercancel', () => (dedo = null));

  $('roteiro').addEventListener('input', (e) => { if (ativo()) parar(); g.roteiro = e.target.value; montar(); estado(); guardar(); });
  function inserir(fazer) {
    const t = $('roteiro'), a = t.selectionStart, b = t.selectionEnd, novo = fazer(t.value.slice(a, b), t.value, a, b);
    if (novo === null) return;
    t.setRangeText(novo, a, b, 'end');
    t.focus();
    t.dispatchEvent(new Event('input'));
  }
  $('porPausa').addEventListener('click', () => inserir((sel, tudo, a) => `${sel}${(sel ? /\s$/.test(sel) : !a || /\s/.test(tudo[a - 1])) ? '' : ' '}[pausa 2] `));
  $('porDestaque').addEventListener('click', () => inserir((sel) => {
    if (!sel.trim()) { Base.recado('Selecione a palavra no roteiro primeiro.'); return null; }
    return sel.replace(/^(\s*)([\s\S]*?)(\s*)$/, (_, i, m, f) => i + m.split('\n').map((l) => (l.trim() ? '*' + l.trim().replace(/\*/g, '') + '*' : l)).join('\n') + f);
  }));
  $('ritmo').addEventListener('input', (e) => ritmo(Number(e.target.value)));
  $('meta').addEventListener('change', (e) => { g.meta = Number(e.target.value); tempo(); guardar(); });
  for (const k of ['contar', 'largura', 'altura']) $(k).addEventListener('change', (e) => { g[k] = Number(e.target.value); visual(); guardar(); });
  $('veu').addEventListener('input', (e) => { g.veu = Number(e.target.value); visual(); guardar(); });

  // ---------- câmera ----------
  const falar = (texto, erro) => { const p = $('cameraTexto'); p.className = erro ? 'nota erro' : ''; p.replaceChildren(erro ? texto : el('small', {}, texto)); };
  function desligar() {
    trilha?.getTracks().forEach((t) => t.stop());
    trilha = null;
    $('camera').srcObject = null;
    $('camera').hidden = $('campoVeu').hidden = true;
    palco.classList.remove('com-camera');
    $('ligarCamera').setAttribute('aria-pressed', 'false');
    $('ligarCamera').textContent = 'Ver a câmera por trás';
    falar('Serve para conferir o enquadramento. Só mostra: não grava nem envia nada.');
  }
  $('ligarCamera').addEventListener('click', async () => {
    if (trilha) return desligar();
    if (!navigator.mediaDevices?.getUserMedia) return falar('Este navegador não libera a câmera para arquivo aberto do aparelho. O teleprompter funciona igual sem ela.', true);
    $('ligarCamera').disabled = true;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false });
      trilha = s;
      s.getVideoTracks()[0].addEventListener('ended', desligar);
      $('camera').srcObject = s;
      $('camera').hidden = $('campoVeu').hidden = false;
      await $('camera').play();
      palco.classList.add('com-camera');
      $('ligarCamera').setAttribute('aria-pressed', 'true');
      $('ligarCamera').textContent = 'Desligar a câmera';
      falar('Câmera ligada só para você se ver. Nada é gravado. Para gravar, use outro aparelho ou o aplicativo da câmera.');
    } catch (erro) {
      desligar();
      falar({
        NotAllowedError: 'A câmera foi negada. Libere no cadeado ou no ícone de câmera ao lado do endereço e tente de novo. Em arquivo aberto do aparelho alguns navegadores sempre negam.',
        NotFoundError: 'Não achei câmera neste aparelho.',
        NotReadableError: 'A câmera está em uso por outro programa. Feche o outro programa e tente de novo.',
      }[erro.name] || 'Não deu para abrir a câmera. O teleprompter funciona igual sem ela.', true);
    }
    $('ligarCamera').disabled = false;
  });
  addEventListener('pagehide', () => { if (trilha) desligar(); });

  // ---------- geral ----------
  function tudo() {
    $('roteiro').value = g.roteiro;
    $('meta').value = g.meta;
    for (const k of ['contar', 'largura', 'altura', 'veu']) $(k).value = g[k];
    for (const [k, v] of [['meta', 0], ['contar', 3], ['largura', 13], ['altura', 36]]) if (!$(k).value) { g[k] = v; $(k).value = v; }
    montar();
    visual();
    estado();
  }
  $('exemplo').addEventListener('click', () => {
    if (g.roteiro.trim() && g.roteiro !== EXEMPLO && !confirm('Trocar o seu roteiro pelo exemplo?')) return;
    parar();
    g.roteiro = EXEMPLO;
    g.meta = 60;
    est = P.irPara(0, r);
    tudo();
    guardar();
  });
  $('limpar').addEventListener('click', () => {
    if (!confirm('Apagar o roteiro e os ajustes? Não dá para desfazer.')) return;
    parar();
    desligar();
    clearTimeout(relogio);
    Base.esquecer('teleprompter');
    g = { ...PADRAO };
    est = P.irPara(0, r);
    tudo();
    $('roteiro').focus();
  });
  new ResizeObserver(medir).observe(palco);
  tudo();
  document.fonts?.ready.then(medir);
})();
