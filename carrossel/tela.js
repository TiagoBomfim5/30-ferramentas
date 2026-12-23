(function () {
  'use strict';
  const { el, $ } = Base, C = Carrossel;
  const CHAMADA = '*Salve* para usar depois\nE me conta nos comentários: por qual você vai começar?';
  const EXEMPLO = [
    '5 pedidos para a IA que *destravam* o seu dia\nCopie, troque o assunto e use hoje.',
    'Resuma com *dono e prazo*\nLeia esta conversa e devolva só três coisas: o que foi decidido, quem faz e até quando.',
    'Peça a *versão curta*\nReescreva esta mensagem em até 4 linhas, com tom educado, e termine com uma pergunta clara.',
    'Mande *duvidar* de você\nAponte 3 falhas neste plano. Diga qual delas pode dar errado primeiro e por quê.',
    'Transforme em *lista de conferência*\n- Um passo por linha\n- Verbo no começo\n- O que conferir antes de passar adiante',
    'Peça para *perguntar antes*\nAntes de responder, faça até 5 perguntas sobre o que falta saber. Só depois escreva.',
  ];
  const inicial = () => ({ slides: [], chamada: { ligada: true, texto: CHAMADA }, estilo: 'cartaz', cores: Object.fromEntries(Object.entries(C.ESTILOS).map(([k, e]) => [k, { ...e.paletas[0] }])), perfil: '', formato: '3x4', numerar: true, forca: 78, soCapa: false });

  let e = ler(), atual = 0, foto = null, amostra = null;

  function ler() {
    const g = Base.ler('carrossel'), p = inicial();
    if (!g || typeof g !== 'object') return p;
    const cor = (v) => /^#[0-9a-f]{6}$/i.test(v);
    if (Array.isArray(g.slides)) p.slides = g.slides.filter((s) => typeof s === 'string');
    if (typeof g.chamada?.texto === 'string') p.chamada = { ligada: !!g.chamada.ligada, texto: g.chamada.texto };
    if (Object.hasOwn(C.ESTILOS, g.estilo)) p.estilo = g.estilo;
    if (Object.hasOwn(C.FORMATOS, g.formato)) p.formato = g.formato;
    if (typeof g.perfil === 'string') p.perfil = g.perfil;
    if (g.forca >= 30 && g.forca <= 95) p.forca = g.forca;
    p.soCapa = !!g.soCapa;
    p.numerar = g.numerar !== false;
    for (const k in p.cores) for (const c in p.cores[k]) if (cor(g.cores?.[k]?.[c])) p.cores[k][c] = g.cores[k][c];
    return p;
  }
  let relogio, avisouGuardar = false;
  function guardar() {
    clearTimeout(relogio);
    relogio = setTimeout(() => {
      if (Base.guardar('carrossel', e) || avisouGuardar) return;
      avisouGuardar = true;
      Base.recado('O navegador não deixou guardar. Copie o texto antes de fechar.');
    }, 300);
  }

  const todos = () => (e.chamada.ligada && e.slides.length ? [...e.slides, e.chamada.texto] : e.slides);
  const tipo = (i, n) => (i === 0 ? 'capa' : e.chamada.ligada && i === n - 1 ? 'fim' : 'miolo');
  const arroba = () => { const p = e.perfil.trim().replace(/^@+/, '').replace(/\s+/g, ''); return p ? '@' + p : ''; };
  const opcoes = (estilo = e.estilo) => ({ estilo, cores: e.cores[estilo], formato: e.formato, perfil: arroba(), numerar: e.numerar, foto, forca: e.forca / 100, fotoSoNaCapa: e.soCapa });
  const nomeSlide = (i, n) => ({ capa: 'Capa', miolo: 'Slide ' + (i + 1), fim: 'Chamada' })[tipo(i, n)];

  // ---------- desenho da tela ----------
  let pedido = 0;
  const pintar = () => { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(pintarJa); };
  function pintarJa() {
    const lista = todos(), n = lista.length;
    document.body.classList.toggle('sem', !n);
    if (!n) return;
    atual = Math.min(atual, n - 1);
    const tira = $('tira'), cortados = [];
    tira.classList.toggle('emendada', e.estilo === 'geometria');
    while (tira.children.length > n) tira.lastChild.remove();
    while (tira.children.length < n) {
      const i = tira.children.length;
      tira.append(el('button', { type: 'button', onclick: () => escolher(i) }, el('span', { class: 'quadro' }, el('canvas', { 'aria-hidden': 'true' })), el('span', { class: 'nome' }, el('span'), el('span'))));
    }
    lista.forEach((s, i) => {
      const b = tira.children[i], quadro = b.firstChild;
      if (Desenho.desenhar(quadro.firstChild, s, i, n, tipo(i, n), opcoes(), 0.5)) cortados.push(i);
      b.setAttribute('aria-pressed', String(i === atual));
      b.setAttribute('aria-label', `${nomeSlide(i, n)}, ${i + 1} de ${n}: ${C.semMarca(C.partes(s).titulo || s).slice(0, 80)}`);
      b.lastChild.firstChild.textContent = nomeSlide(i, n);
      b.lastChild.lastChild.textContent = `${i + 1}/${n}`;
      guias(quadro);
    });
    for (const b of $('estilos').children) {
      b.setAttribute('aria-checked', String(b.dataset.estilo === e.estilo));
      b.tabIndex = b.dataset.estilo === e.estilo ? 0 : -1;
      Desenho.desenhar(b.firstChild, lista[0], 0, n, 'capa', opcoes(b.dataset.estilo), 0.17);
    }
    $('baixarUm').textContent = 'Baixar slide ' + (atual + 1);
    painelSlide(lista, n);
    avisos(lista, n, cortados);
  }
  function guias(quadro) {
    while (quadro.children.length > 1) quadro.lastChild.remove();
    if (!$('margem').checked) return;
    const { l, a } = C.FORMATOS[e.formato], corte = Math.max(0, (l - (a * 3) / 4) / 2 / l) * 100;
    if (corte) quadro.append(el('span', { class: 'fora', style: `inset:0 auto 0 0;width:${corte}%` }), el('span', { class: 'fora', style: `inset:0 0 0 auto;width:${corte}%` }));
    quadro.append(el('span', { class: 'guia', style: `inset:0 ${corte}%` }));
  }
  function avisos(lista, n, cortados) {
    const caixa = $('avisos'), nota = (texto, ...botoes) => el('div', { class: 'nota alerta' }, el('span', {}, texto), botoes.length ? el('span', { class: 'linha' }, botoes) : null);
    const novos = cortados.map((i) => nota(`${nomeSlide(i, n)}: tem texto demais e o final não coube. Encurte ou divida.`,
      el('button', { type: 'button', onclick: () => { escolher(i); $('edTexto').focus(); } }, 'Editar'),
      tipo(i, n) !== 'fim' && C.dividir(lista[i]) ? el('button', { type: 'button', onclick: () => { e.slides.splice(i, 1, ...C.dividir(lista[i])); atual = i; mudouSlides(); } }, 'Dividir em dois') : null));
    if (n > C.LIMITE) novos.push(nota(`São ${n} slides. O Instagram aceita até ${C.LIMITE} por publicação: junte ou exclua ${n - C.LIMITE}.`));
    const ruins = C.avisosDeCor(e.estilo, e.cores[e.estilo]);
    if (ruins.length) novos.push(nota(`Cores difíceis de ler: ${ruins.map((r) => `${r.nome} (contraste ${Base.decimal(r.valor, 1)})`).join(' e ')}. O recomendado é 4,5 ou mais.`));
    else if (amostra && e.estilo !== 'etiqueta') {
      const cores = e.cores[e.estilo], pior = C.contrasteNaFoto(cores.texto, cores.fundo, e.forca / 100, amostra);
      if (pior < 4.5) novos.push(nota(`A foto atrapalha a leitura em algumas partes (contraste ${Base.decimal(pior, 1)}). Aumente a cor por cima da foto.`));
    }
    // Só troca se mudou, para o leitor de tela não repetir a cada letra.
    const chave = novos.map((x) => x.textContent).join('|');
    if (caixa.dataset.chave !== chave || cortados.length) { if (caixa.dataset.chave !== chave || !caixa.contains(document.activeElement)) caixa.replaceChildren(...novos); caixa.dataset.chave = chave; }
  }
  function painelSlide(lista, n) {
    const t = tipo(atual, n), fim = t === 'fim';
    $('edNome').textContent = fim ? 'Slide de chamada' : t === 'capa' ? 'Capa' : `Slide ${atual + 1} de ${n}`;
    if (document.activeElement !== $('edTexto')) $('edTexto').value = lista[atual];
    $('antes').disabled = fim || atual === 0;
    $('depois').disabled = fim || atual >= e.slides.length - 1;
    $('duplicar').disabled = $('novo').disabled = fim;
  }
  function painelCores() {
    const est = C.ESTILOS[e.estilo], cores = e.cores[e.estilo];
    $('paletas').replaceChildren(...est.paletas.map((p, i) => el('button', { type: 'button', 'aria-label': 'Combinação ' + (i + 1), 'aria-pressed': String(Object.keys(p).every((k) => p[k] === cores[k])), onclick: () => { e.cores[e.estilo] = { ...p }; painelCores(); mudou(); } },
      [p.fundo, est.apoio ? p.apoio : null, p.destaque, p.texto].filter(Boolean).map((c) => el('span', { style: 'background:' + c })))));
    $('cores').replaceChildren(...[['fundo', 'Fundo'], ['texto', 'Texto'], ['destaque', 'Destaque'], ['apoio', est.apoio]].filter((x) => x[1]).map(([k, nome]) =>
      el('label', {}, nome, el('input', { type: 'color', value: cores[k], oninput: (ev) => { cores[k] = ev.target.value; for (const b of $('paletas').children) b.setAttribute('aria-pressed', 'false'); mudou(); } }))));
  }
  function mudou() { pintar(); guardar(); }
  function mudouSlides() { $('texto').value = C.juntar(e.slides); mudou(); }
  function escolher(i) {
    atual = i;
    $('edTexto').value = todos()[i];
    pintarJa();
    const b = $('tira').children[i], t = $('tira');
    t.scrollTo({ left: b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function tudo() {
    $('texto').value = C.juntar(e.slides);
    $('comChamada').checked = e.chamada.ligada;
    $('perfil').value = e.perfil;
    $('formato').value = e.formato;
    $('forca').value = e.forca;
    $('forcaTexto').textContent = e.forca + '%';
    $('soCapa').checked = e.soCapa;
    $('numerar').checked = e.numerar;
    painelCores();
    pintarJa();
  }

  // ---------- ligações ----------
  for (const [id, est] of Object.entries(C.ESTILOS)) $('estilos').append(el('button', { type: 'button', role: 'radio', 'data-estilo': id, onclick: () => trocarEstilo(id) }, el('canvas', { 'aria-hidden': 'true' }), est.nome));
  function trocarEstilo(id) { e.estilo = id; painelCores(); mudou(); }
  $('estilos').addEventListener('keydown', (ev) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!passo) return;
    ev.preventDefault();
    const b = [...$('estilos').children], novo = b[(b.indexOf(document.activeElement) + passo + b.length) % b.length];
    trocarEstilo(novo.dataset.estilo);
    novo.focus();
  });
  $('texto').addEventListener('input', () => { e.slides = C.separar($('texto').value); mudou(); });
  $('comChamada').addEventListener('change', (ev) => { e.chamada.ligada = ev.target.checked; mudou(); });
  $('edTexto').addEventListener('input', (ev) => {
    const v = ev.target.value;
    if (tipo(atual, todos().length) === 'fim') e.chamada.texto = v;
    else { e.slides[atual] = v; $('texto').value = C.juntar(e.slides); }
    mudou();
  });
  // Slide apagado até ficar vazio sai da lista só quando a pessoa deixa o campo.
  $('edTexto').addEventListener('blur', (ev) => {
    // Indo para o Excluir, quem tira é ele: tirar aqui faria o clique apagar o slide seguinte.
    if (ev.relatedTarget === $('excluir')) return;
    tirarVazios();
  });
  const tirarVazios = () => { if (e.slides.some((s) => !s.trim())) { e.slides = e.slides.filter((s) => s.trim()); mudouSlides(); } };
  $('excluir').addEventListener('blur', () => tirarVazios()); // passou pelo botão com o teclado e desistiu
  const mover = (d) => { const s = e.slides; [s[atual], s[atual + d]] = [s[atual + d], s[atual]]; mudouSlides(); escolher(atual + d); };
  $('antes').addEventListener('click', () => mover(-1));
  $('depois').addEventListener('click', () => mover(1));
  const inserir = (t) => { e.slides.splice(atual + 1, 0, t); mudouSlides(); escolher(atual + 1); };
  $('duplicar').addEventListener('click', () => inserir(e.slides[atual]));
  $('novo').addEventListener('click', () => { inserir('Novo slide\nEscreva aqui.'); $('edTexto').focus(); $('edTexto').select(); });
  $('excluir').addEventListener('click', () => {
    if (tipo(atual, todos().length) === 'fim') { e.chamada.ligada = false; $('comChamada').checked = false; } else {
      if (e.slides[atual].trim() && !confirm('Excluir este slide?')) return;
      e.slides.splice(atual, 1);
    }
    atual = Math.max(0, atual - 1);
    tirarVazios();
    mudouSlides();
  });
  $('perfil').addEventListener('input', (ev) => { e.perfil = ev.target.value; mudou(); });
  $('formato').addEventListener('change', (ev) => { e.formato = ev.target.value; ajudaMargem(); mudou(); });
  $('forca').addEventListener('input', (ev) => { e.forca = Number(ev.target.value); $('forcaTexto').textContent = e.forca + '%'; mudou(); });
  $('soCapa').addEventListener('change', (ev) => { e.soCapa = ev.target.checked; mudou(); });
  $('numerar').addEventListener('change', (ev) => { e.numerar = ev.target.checked; mudou(); });
  $('margem').addEventListener('change', () => { ajudaMargem(); pintar(); });
  function ajudaMargem() {
    $('ajudaMargem').hidden = !$('margem').checked;
    $('ajudaMargem').firstChild.textContent = e.formato === '3x4' ? 'Em 3:4 a grade do perfil mostra o slide inteiro.' : 'Em 4:5 a grade do perfil corta a faixa escura dos lados. O texto já fica fora dela.';
  }
  $('foto').addEventListener('change', async (ev) => {
    const f = ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    try {
      const velha = foto, b = await createImageBitmap(f);
      const k = Math.min(1, 2200 / Math.max(b.width, b.height));
      foto = k < 1 ? await createImageBitmap(b, { resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: 'high' }) : b;
      if (foto !== b) b.close();
      velha?.close?.(); // só agora: fechada antes, a tela tentaria pintar uma foto que não existe mais
      const t = el('canvas', { width: 24, height: 32 }), x = t.getContext('2d', { willReadFrequently: true });
      x.drawImage(foto, 0, 0, 24, 32);
      const d = x.getImageData(0, 0, 24, 32).data;
      amostra = Array.from({ length: 768 }, (_, i) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]);
    } catch {
      Base.recado('Este navegador não abriu a foto. Use JPG, PNG ou WebP (foto HEIC de iPhone precisa ser convertida antes).');
    }
    $('tirarFoto').hidden = $('opFoto').hidden = !foto;
    pintar();
  });
  $('tirarFoto').addEventListener('click', () => { foto?.close?.(); foto = amostra = null; $('tirarFoto').hidden = $('opFoto').hidden = true; $('foto').focus(); pintar(); });

  $('exemplo').addEventListener('click', () => {
    const seu = (e.slides.length && C.juntar(e.slides) !== C.juntar(EXEMPLO)) || e.chamada.texto !== CHAMADA;
    if (seu && !confirm('Trocar o seu texto pelo exemplo?')) return;
    e.slides = [...EXEMPLO];
    e.chamada = { ligada: true, texto: CHAMADA };
    e.perfil ||= '@seuperfil';
    atual = 0;
    tudo();
    guardar();
    scrollTo({ top: 0 });
  });
  $('limpar').addEventListener('click', () => {
    if (!confirm('Apagar o texto, as cores e o perfil? Não dá para desfazer.')) return;
    clearTimeout(relogio);
    Base.esquecer('carrossel');
    e = inicial();
    atual = 0;
    $('tirarFoto').click();
    tudo();
    $('texto').focus();
  });

  // ---------- baixar ----------
  const nomePng = (i, n) => `${Base.nomeArquivo(C.semMarca(C.partes(e.slides[0]).titulo || 'carrossel').slice(0, 40), 'carrossel')}-${String(i + 1).padStart(n > 9 ? 2 : 1, '0')}.png`;
  function png(canvas, i, lista) {
    Desenho.desenhar(canvas, lista[i], i, lista.length, tipo(i, lista.length), opcoes());
    return new Promise((ok, erro) => canvas.toBlob((b) => (b ? ok(b) : erro(new Error('sem memória'))), 'image/png'));
  }
  const falhou = () => Base.recado('Não deu para gerar a imagem. Feche outras abas para liberar memória e tente de novo.');
  $('baixarUm').addEventListener('click', async () => {
    const lista = todos();
    try { Base.baixar(nomePng(atual, lista.length), await png(el('canvas'), atual, lista)); } catch { falhou(); }
  });
  $('baixarZip').addEventListener('click', async (ev) => {
    const b = ev.currentTarget, lista = todos(), canvas = el('canvas'), arquivos = [];
    b.disabled = true;
    try {
      for (let i = 0; i < lista.length; i++) {
        b.textContent = `Gerando ${i + 1} de ${lista.length}`;
        const blob = await png(canvas, i, lista);
        arquivos.push({ nome: nomePng(i, lista.length), crc: Zip.crc32(new Uint8Array(await blob.arrayBuffer())), tamanho: blob.size, conteudo: blob });
      }
      Base.baixar(nomePng(0, 1).replace(/-1\.png$/, '.zip'), new Blob(Zip.montar(arquivos), { type: 'application/zip' }));
      Base.recado(`${lista.length} imagens no ZIP. Extraia antes de publicar.`);
    } catch { falhou(); }
    b.disabled = false;
    b.textContent = 'Baixar tudo em ZIP';
  });

  tudo();
  // O canvas não espera a fonte sozinho: sem isto a primeira pintura sai na fonte reserva.
  Promise.all(['900 60px Archivo', '500 60px Archivo'].map((f) => document.fonts.load(f))).then(pintar, pintar);
})();
