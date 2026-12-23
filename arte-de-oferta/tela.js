(function () {
  'use strict';
  const { $, el, recado } = Base, O = Oferta, D = Desenho;
  const CAMPOS = ['nome', 'detalhe', 'de', 'preco', 'forma', 'parcelas', 'valorParcela', 'entrada', 'loja', 'corA', 'corB', 'chamada', 'validade', 'obs'];
  const PALETAS = [['#0a5c63', '#ffc21a'], ['#b3161b', '#ffd21f'], ['#14181c', '#ffc21a'], ['#123c8c', '#ff8a1f'], ['#1c6b3a', '#f4e04d'], ['#6b1f4a', '#f7c6a3']];
  const PADRAO = { forma: 'à vista', corA: '#0a5c63', corB: '#ffc21a' };
  const hojeIso = (dias = 0) => { const d = new Date(); d.setDate(d.getDate() + dias); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
  const EXEMPLOS = [
    { nome: 'Poltrona Aurora', detalhe: 'Veludo terracota, pés de madeira', de: '1.890,00', preco: '1.490,00', forma: 'à vista no Pix', parcelas: '10', valorParcela: '164,90', entrada: '', loja: 'Loja Modelo', corA: '#0a5c63', corB: '#ffc21a', chamada: 'Oferta da semana', obs: 'Frete e montagem não incluídos.', desenho: 'poltrona' },
    { nome: 'Geladeira Polar 400 litros', detalhe: 'Duas portas, inox', de: '3.799,00', preco: '3.299,00', forma: 'à vista', parcelas: '12', valorParcela: '289,90', entrada: '300,00', loja: 'Loja Modelo', corA: '#b3161b', corB: '#ffd21f', chamada: 'Só esta semana', obs: '', desenho: 'geladeira' },
  ];
  let foto = null, logo = null, composicao = 'cartaz', exemplo = null, tocados = new Set(), nExemplo = 0, oferta = null, relogio;

  const ler = () => Object.fromEntries(CAMPOS.map((k) => [k, $(k).value]));
  const escrever = (d) => { for (const k of CAMPOS) $(k).value = d[k] ?? PADRAO[k] ?? ''; };
  const ajuste = () => ({ zoom: +$('zoom').value, x: +$('lado').value, y: +$('altura').value });
  function porAjuste(a = {}) { $('zoom').value = a.zoom ?? 1; $('lado').value = a.x ?? 0; $('altura').value = a.y ?? 0; }

  /** Olha a borda da imagem: transparente, branca ou foto comum. Decide como ela entra na arte. */
  function tipoDaFoto(img) {
    const n = 40, t = el('canvas', { width: n, height: n }), c = t.getContext('2d', { willReadFrequently: true });
    c.drawImage(img, 0, 0, n, n);
    const px = c.getImageData(0, 0, n, n).data;
    let limpo = 0, branco = 0, total = 0;
    for (let i = 0; i < n; i++) for (const [x, y] of [[i, 0], [i, n - 1], [0, i], [n - 1, i]]) {
      const p = (y * n + x) * 4; total++;
      if (px[p + 3] < 25) limpo++; else if (Math.min(px[p], px[p + 1], px[p + 2]) > 238) branco++;
    }
    return limpo / total > 0.6 ? 'recortado' : (branco + limpo) / total > 0.8 ? 'branco' : 'foto';
  }
  function daImagem(img, maximo) {
    const k = Math.min(1, maximo / Math.max(img.width, img.height)), t = el('canvas', { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
    t.getContext('2d').drawImage(img, 0, 0, t.width, t.height);
    return t;
  }
  const carregar = (url) => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = url; });
  async function abrirArquivo(arquivo, maximo) {
    const url = URL.createObjectURL(arquivo);
    try { return daImagem(await carregar(url), maximo); } finally { URL.revokeObjectURL(url); }
  }
  const fazerFoto = (img) => ({ img, w: img.width, h: img.height, tipo: tipoDaFoto(img) });
  // Transparência só sobrevive em PNG; foto comum em JPEG cabe no espaço do navegador.
  const paraGuardar = (f) => (f.tipo === 'recortado' ? f.img.toDataURL('image/png') : f.img.toDataURL('image/jpeg', 0.88));

  let avisouEspaco = false;
  function guardar() {
    if (exemplo != null) return;
    const d = { ...ler(), ajuste: ajuste(), composicao, foto: foto ? (foto.url ||= paraGuardar(foto)) : '', logo: logo ? (logo.url ||= logo.img.toDataURL('image/png')) : '' };
    if (Base.guardar('arte-de-oferta', d)) return;
    Base.guardar('arte-de-oferta', { ...d, foto: '' });
    if (!avisouEspaco) recado('A foto é grande demais para ficar guardada. Escolha de novo na próxima vez.');
    avisouEspaco = true;
  }

  function erroNoCampo(id, texto) {
    const campo = $(id), ident = 'erro-' + id;
    $(ident)?.remove();
    if (texto) { campo.setAttribute('aria-invalid', 'true'); campo.setAttribute('aria-describedby', ident); campo.after(el('span', { class: 'erro-campo', id: ident }, texto)); }
    else { campo.removeAttribute('aria-invalid'); campo.removeAttribute('aria-describedby'); }
  }

  const NOMES = { nome: 'o nome do produto', preco: 'o preço à vista' };
  function atualizar() {
    const d = ler(), r = O.conferir(d, hojeIso());
    oferta = r.oferta;
    // Nome e preço vazios não são erro antes de a pessoa passar por eles; os outros só dão erro quando falta o par.
    for (const k of CAMPOS) erroNoCampo(k, r.erros[k] && (d[k].trim() || tocados.has(k) || !NOMES[k]) ? r.erros[k] : '');
    $('ajustes').hidden = !foto;
    $('tirarLogo').hidden = !logo;
    for (const b of $('paletas').children) b.setAttribute('aria-pressed', String(b.dataset.par === d.corA + d.corB));
    const p = oferta?.prazo;
    $('resumoPrazo').textContent = p ? `Total a prazo ${O.reais(p.total)}. ` + (p.semJuros ? 'Sem juros.' : `${O.reais(p.acrescimo)} a mais que à vista.`) : '';
    $('pronto').hidden = !oferta; $('vazio').hidden = !!oferta;
    if (!oferta) {
      const falta = Object.keys(r.erros).filter((k) => !d[k].trim() && NOMES[k]).map((k) => NOMES[k]), ruim = Object.keys(r.erros).some((k) => d[k].trim() || !NOMES[k]);
      $('vazio').replaceChildren(el('strong', {}, ruim ? 'A arte volta quando os valores fecharem.' : 'Sua arte aparece aqui.'), ruim ? 'Veja o campo marcado em vermelho.' : `Falta ${falta.join(' e ')}.`);
      return;
    }
    $('avisos').replaceChildren(...[...r.avisos, ...(foto ? [] : ['Escolha a foto do produto: sem ela, a arte sai com um espaço vazio.'])].map((a) => el('p', { class: 'nota alerta' }, a)));
    pintar();
  }
  const dadosArte = () => ({ t: O.textos(oferta), a: $('corA').value, b: $('corB').value, foto: foto || SEM_FOTO, ajuste: foto ? ajuste() : { zoom: 1, x: 0, y: 0 }, logo: logo?.img });
  const SEM_FOTO = (() => { const t = el('canvas', { width: 900, height: 700 }), c = t.getContext('2d'); c.strokeStyle = '#8b969f'; c.lineWidth = 5; c.setLineDash([22, 16]); c.strokeRect(20, 20, 860, 660); return { img: t, w: 900, h: 700, tipo: 'recortado' }; })();
  function pintar() {
    const d = dadosArte();
    for (const f of Object.keys(D.FORMATOS)) { const t = $('arte-' + f); D.desenhar(t, composicao, f, d); t.setAttribute('aria-label', `Arte ${D.FORMATOS[f].nome}: ${d.t.nome}, R$ ${d.t.inteiro},${d.t.cent} ${d.t.forma}`); }
    for (const b of $('modelos').children) { D.desenhar(b.firstChild, b.dataset.c, 'feed', d, 0.16); b.setAttribute('aria-checked', String(b.dataset.c === composicao)); b.tabIndex = b.dataset.c === composicao ? 0 : -1; }
  }
  const mudou = () => { clearTimeout(relogio); relogio = setTimeout(() => { atualizar(); guardar(); }, 90); };

  const paraBlob = (t) => new Promise((ok) => t.toBlob(ok, 'image/png'));
  async function baixar(f) {
    const b = await paraBlob($('arte-' + f));
    if (!b) return recado('O navegador não conseguiu montar a imagem. Tente uma foto menor.');
    Base.baixar(`${Base.nomeArquivo(oferta.nome, 'oferta')}-${f}.png`, b);
  }

  // Montagem
  for (const [k, [nome]] of Object.entries(D.COMPOSICOES)) $('modelos').append(el('button', { type: 'button', role: 'radio', 'data-c': k, onclick: () => { composicao = k; pintar(); guardar(); } }, el('canvas', { 'aria-hidden': 'true' }), nome));
  $('modelos').addEventListener('keydown', (e) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], l = [...$('modelos').children];
    if (!passo) return;
    e.preventDefault();
    const b = l[(l.indexOf(document.activeElement) + passo + l.length) % l.length];
    b.focus(); b.click();
  });
  const LUGAR = { feed: '1080 x 1440', story: 'Instagram, 1080 x 1920', status: 'WhatsApp, 1080 x 1920' };
  for (const [f, { nome }] of Object.entries(D.FORMATOS)) $('artes').append(el('figure', {}, el('canvas', { id: 'arte-' + f, role: 'img' }), el('figcaption', {}, el('span', {}, el('strong', {}, nome), el('small', {}, LUGAR[f])), el('button', { type: 'button', 'aria-label': 'Baixar ' + nome, onclick: () => baixar(f) }, 'Baixar'))));
  PALETAS.forEach(([a, b], i) => $('paletas').append(el('button', { type: 'button', 'data-par': a + b, 'aria-label': 'Par de cores ' + (i + 1), onclick: () => { $('corA').value = a; $('corB').value = b; mudou(); } }, el('i', { style: 'background:' + a }), el('i', { style: 'background:' + b }))));

  $('ficha').addEventListener('submit', (e) => e.preventDefault());
  $('ficha').addEventListener('input', (e) => {
    if (e.target.type === 'file') return;
    if (CAMPOS.includes(e.target.id)) tocados.add(e.target.id);
    exemplo = null; // mexeu no exemplo: passa a ser trabalho da pessoa
    mudou();
  });
  $('ficha').addEventListener('focusout', (e) => { if (['nome', 'preco'].includes(e.target.id) && e.target.value.trim() === '' && [...tocados].length) { tocados.add(e.target.id); atualizar(); } });

  const RUIM = 'Não consegui abrir esta imagem. Use JPG, PNG ou WebP.';
  async function receberFoto(arquivo) {
    if (!arquivo) return;
    try { foto = fazerFoto(await abrirArquivo(arquivo, 1400)); } catch { return erroNoCampo('arquivoFoto', RUIM); }
    erroNoCampo('arquivoFoto', ''); exemplo = null; porAjuste(); atualizar(); guardar();
    if (!oferta) recado('Foto pronta. Agora o nome e o preço.');
  }
  $('arquivoFoto').addEventListener('change', (e) => receberFoto(e.target.files[0]));
  $('arquivoLogo').addEventListener('change', async (e) => {
    if (!e.target.files[0]) return;
    try { logo = { img: await abrirArquivo(e.target.files[0], 500) }; } catch { return erroNoCampo('arquivoLogo', RUIM); }
    erroNoCampo('arquivoLogo', ''); exemplo = null; atualizar(); guardar();
  });
  $('tirarFoto').onclick = () => { foto = null; $('arquivoFoto').value = ''; exemplo = null; atualizar(); guardar(); };
  $('tirarLogo').onclick = () => { logo = null; $('arquivoLogo').value = ''; exemplo = null; atualizar(); guardar(); };
  const alvo = $('soltar');
  for (const ev of ['dragover', 'drop']) addEventListener(ev, (e) => e.preventDefault()); // solto fora do lugar, o navegador abriria a foto por cima da página
  alvo.addEventListener('dragover', () => alvo.classList.add('em-cima'));
  alvo.addEventListener('dragleave', () => alvo.classList.remove('em-cima'));
  alvo.addEventListener('drop', (e) => { alvo.classList.remove('em-cima'); receberFoto(e.dataTransfer.files[0]); });

  $('baixarTudo').onclick = async () => {
    for (const f of Object.keys(D.FORMATOS)) { await baixar(f); await new Promise((r) => setTimeout(r, 350)); }
    recado('Três artes baixadas. Se veio só uma, permita vários downloads no aviso do navegador.');
  };
  const temTrabalho = () => exemplo == null && (foto || logo || ['nome', 'detalhe', 'de', 'preco', 'parcelas', 'valorParcela', 'entrada', 'loja', 'obs'].some((k) => $(k).value.trim()));
  $('exemplo').onclick = () => {
    if (temTrabalho() && !confirm('O exemplo ocupa o lugar do que você preencheu. Continuar?')) return;
    const e = EXEMPLOS[nExemplo++ % EXEMPLOS.length];
    escrever({ ...e, validade: hojeIso(7) }); porAjuste();
    foto = fazerFoto(D[e.desenho]()); logo = null; exemplo = e; tocados.clear();
    $('exemplo').textContent = 'Ver outro exemplo';
    atualizar();
    if (innerWidth <= 860) $('resultado').scrollIntoView();
  };
  $('limpar').onclick = () => {
    if ((temTrabalho() || Base.ler('arte-de-oferta')) && !confirm('Apagar tudo o que você preencheu, com foto e logo?')) return;
    foto = logo = exemplo = null; tocados.clear(); $('ficha').reset(); escrever({}); porAjuste(); Base.esquecer('arte-de-oferta');
    for (const k of ['arquivoFoto', 'arquivoLogo']) erroNoCampo(k, '');
    atualizar();
  };

  async function iniciar() {
    // Canvas não espera a fonte sozinho: sem isto a primeira arte sai em Arial.
    await Promise.all(['900 condensed 40px Archivo', '900 extra-condensed 40px Archivo', '500 40px Archivo'].map((f) => document.fonts.load(f))).catch(() => {});
    const g = Base.ler('arte-de-oferta') || {};
    escrever(g); porAjuste(g.ajuste);
    if (D.COMPOSICOES[g.composicao]) composicao = g.composicao;
    try { if (g.foto) foto = fazerFoto(daImagem(await carregar(g.foto), 1400)); } catch { /* foto guardada estragou: segue sem ela */ }
    try { if (g.logo) logo = { img: daImagem(await carregar(g.logo), 500) }; } catch { /* idem */ }
    atualizar();
  }
  iniciar();
})();
