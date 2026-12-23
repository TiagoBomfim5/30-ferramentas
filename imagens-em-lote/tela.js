(function () {
  'use strict';
  const { el, $ } = Base, L = Lote;
  const PADRAO = { formato: 'feed', tipo: 'jpg', lado: 1600, qualidade: 82, fundo: '#ffffff', aumentar: false, manterNome: false, prefixo: 'foto', comeco: 1, marca: '', marcaTexto: '', marcaCor: '#ffffff', marcaPos: 'bd', marcaTam: 34, marcaForca: 85 };
  let op = ler(), fotos = [], escolhida = null, logo = null, versao = 1, trabalhando = false, exemplo = false, montagem = 0, seq = 0;

  function ler() {
    const g = Base.ler('imagens') || {}, o = { ...PADRAO };
    for (const k in o) if (typeof g[k] === typeof o[k] && (typeof g[k] !== 'number' || Number.isFinite(g[k]))) o[k] = g[k];
    if (!Object.hasOwn(L.FORMATOS, o.formato)) o.formato = PADRAO.formato;
    if (!Object.hasOwn(L.TIPOS, o.tipo)) o.tipo = PADRAO.tipo;
    for (const k of ['fundo', 'marcaCor']) if (!/^#[0-9a-f]{6}$/i.test(o[k])) o[k] = PADRAO[k];
    if (!/^[cmb][ecd]$/.test(o.marcaPos)) o.marcaPos = 'bd';
    if (!['', 'texto', 'imagem'].includes(o.marca)) o.marca = '';
    return o;
  }
  const ajustes = () => op;
  const guardar = () => Base.guardar('imagens', op);
  const regra = (f, o = op) => { const x = L.FORMATOS[o.formato]; return { ...x, lado: o.lado, aumentar: o.aumentar, foco: f?.foco }; };
  const boas = () => fotos.filter((f) => !f.erro);
  const nomeDe = (f) => { const b = boas(); return L.nomeSaida(f.nome, b.indexOf(f), b.length, op); };

  // ---------- entrada ----------
  const recusada = (nome, motivo) => $('recusadas').append(el('p', { class: 'nota erro' }, el('b', {}, nome + ': '), motivo));
  const motivoHeic = 'É HEIC, formato do iPhone que este navegador não abre. No iPhone, em Ajustes, Câmera, Formatos, escolha Mais Compatível. Para as fotos que já existem, exporte em JPG pelo aplicativo Fotos.';
  async function receber(lista) {
    $('recusadas').replaceChildren();
    if (exemplo) { montagem++; soltar(); exemplo = false; }
    for (const file of lista) {
      if (fotos.length >= L.LIMITES.fotos) { recusada('Parei em ' + L.LIMITES.fotos + ' fotos', 'faça o resto em outra leva, para não faltar memória.'); break; }
      await incluir(file);
    }
    if (!fotos.length && !$('recusadas').childElementCount) recusada('Nada chegou', 'solte arquivos de foto, não links ou pastas.');
  }
  async function incluir(file, vale = () => true) {
    if (file.size > L.LIMITES.arquivo) return recusada(file.name, L.recusar({ tipo: 'x', largura: 0, altura: 0 }, file.size));
    let info;
    try { info = L.reconhecer(new Uint8Array(await file.arrayBuffer())); } catch { return recusada(file.name, 'Não consegui ler o arquivo. Se ele está na nuvem, baixe para o aparelho antes.'); }
    const motivo = L.recusar(info, file.size);
    if (motivo) return recusada(file.name, motivo);
    if (!vale()) return;
    const f = { id: ++seq, file, nome: file.name, info, foco: { x: 0.5, y: 0.5 }, versao: 0, saida: null, erro: '' };
    fotos.push(f);
    escolhida ??= f;
    mostrar();
    trabalhar();
  }

  // ---------- processamento, uma foto por vez ----------
  const respirar = () => new Promise((ok) => setTimeout(ok));
  async function trabalhar() {
    if (trabalhando) return;
    trabalhando = true;
    for (;;) {
      const v = versao, f = [escolhida, ...fotos].find((x) => x && !x.erro && x.versao !== v);
      if (!f) break;
      const marcaFoco = f.foco;
      try {
        const s = await converter(f);
        if (!fotos.includes(f)) { URL.revokeObjectURL(s.url); continue; }
        // Se a pessoa mexeu no meio, este resultado já nasceu velho: não aparece e a foto volta para a fila.
        if (v !== versao || f.foco !== marcaFoco) { URL.revokeObjectURL(s.url); continue; }
        if (f.saida) URL.revokeObjectURL(f.saida.url);
        f.saida = s;
        f.versao = v;
      } catch (e) {
        if (e.message === 'tipo') continue;
        f.erro = f.info.tipo === 'heic' ? motivoHeic : e.message === 'grande' ? 'O resultado ficou grande demais para a memória do navegador. Escolha um tamanho menor.' : 'O navegador não abriu esta foto. O arquivo pode estar com defeito: abra e salve de novo em outro programa.';
        if (f.saida) URL.revokeObjectURL(f.saida.url);
        f.saida = null;
        recusada(f.nome, f.erro);
        if (escolhida === f) escolhida = null;
        fotos = fotos.filter((x) => x !== f);
        escolhida ??= fotos[0] || null;
      }
      mostrar();
      await respirar();
    }
    trabalhando = false;
    mostrar();
  }
  async function converter(f) {
    // Cópia dos ajustes: a pessoa pode mudar o tipo enquanto esta foto está no meio do caminho.
    const op = { ...ajustes() };
    const bitmap = await createImageBitmap(f.file, { imageOrientation: 'from-image' });
    try {
      f.largura = bitmap.width;
      f.altura = bitmap.height;
      const p = L.planejar(bitmap.width, bitmap.height, regra(f, op));
      if (p.l * p.a > 60e6) throw new Error('grande');
      const canvas = el('canvas'), ctx = canvas.getContext('2d');
      canvas.width = p.l;
      canvas.height = p.a;
      // JPG não tem transparência: sem pintar, o vazio sairia preto.
      if (op.tipo === 'jpg' || L.FORMATOS[op.formato].modo === 'encaixar') { ctx.fillStyle = op.fundo; ctx.fillRect(0, 0, p.l, p.a); }
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, p.sx, p.sy, p.sw, p.sh, p.dx, p.dy, p.dw, p.dh);
      marcar(ctx, p.l, p.a, op);
      const blob = await new Promise((ok) => canvas.toBlob(ok, L.TIPOS[op.tipo], op.qualidade / 100));
      canvas.width = canvas.height = 0;
      if (!blob) throw new Error('grande');
      if (blob.type !== L.TIPOS[op.tipo]) { trocarTipo(); throw new Error('tipo'); }
      const bytes = new Uint8Array(await blob.arrayBuffer()), novo = L.reconhecer(bytes);
      return { blob, url: URL.createObjectURL(blob), crc: Zip.crc32(bytes), tamanho: blob.size, l: p.l, a: p.a, pequena: p.pequena, limpa: !novo.gps && !novo.extras };
    } finally { bitmap.close(); }
  }
  /** Safari não grava WebP e devolve PNG calado: volta para JPG e avisa. */
  function trocarTipo() { if (op.tipo !== 'webp') return; op.tipo = 'jpg'; guardar(); campos(); $('tipo').value = 'jpg'; Base.recado('Este navegador não grava WebP. Voltei para JPG.'); versao++; }
  function marcar(ctx, l, a, op) {
    if (!op.marca || (op.marca === 'texto' ? !op.marcaTexto.trim() : !logo)) return;
    const largura = (l * op.marcaTam) / 100, maximo = l - 2 * Math.round(Math.min(l, a) * 0.035);
    ctx.globalAlpha = op.marcaForca / 100;
    if (op.marca === 'imagem') {
      const k = Math.min(largura / logo.width, maximo / logo.width, (a * 0.5) / logo.height), w = logo.width * k, h = logo.height * k;
      const { x, y } = L.lugarDaMarca(l, a, w, h, op.marcaPos);
      ctx.drawImage(logo, x, y, w, h);
    } else {
      const fonte = (t) => `semi-condensed 700 ${t}px Archivo, "Segoe UI", sans-serif`, texto = op.marcaTexto.trim();
      ctx.font = fonte(100);
      const t = Math.min((Math.min(largura, maximo) / ctx.measureText(texto).width) * 100, a * 0.3);
      ctx.font = fonte(t);
      const { x, y } = L.lugarDaMarca(l, a, ctx.measureText(texto).width, t, op.marcaPos);
      const clara = parseInt(op.marcaCor.slice(1, 3), 16) * 0.3 + parseInt(op.marcaCor.slice(3, 5), 16) * 0.59 + parseInt(op.marcaCor.slice(5, 7), 16) * 0.11 > 128;
      ctx.textBaseline = 'alphabetic';
      ctx.lineJoin = 'round';
      ctx.lineWidth = t * 0.09;
      ctx.strokeStyle = clara ? 'rgb(0 0 0 / .45)' : 'rgb(255 255 255 / .6)';
      ctx.strokeText(texto, x, y + t * 0.8);
      ctx.fillStyle = op.marcaCor;
      ctx.fillText(texto, x, y + t * 0.8);
    }
    ctx.globalAlpha = 1;
  }

  // ---------- tela ----------
  let pedido = 0;
  const mostrar = () => { cancelAnimationFrame(pedido); pedido = requestAnimationFrame(mostrarJa); };
  function mostrarJa() {
    document.body.classList.toggle('sem', !fotos.length);
    if (!fotos.length) return;
    const prontas = fotos.filter((f) => f.saida && f.versao === versao), n = fotos.length;
    const antes = fotos.reduce((s, f) => s + f.file.size, 0), depois = prontas.reduce((s, f) => s + f.saida.tamanho, 0);
    const tudo = prontas.length === n, cheio = depois > L.LIMITES.resultado;
    $('pesoAntes').textContent = L.peso(antes);
    $('pesoDepois').textContent = tudo ? L.peso(depois) : '...';
    $('barraDepois').style.width = tudo ? Math.min(100, (depois / antes) * 100) + '%' : '0';
    document.querySelector('.barra.antes').style.width = tudo && depois > antes ? (antes / depois) * 100 + '%' : '';
    $('baixar').disabled = !tudo || cheio;
    const gps = fotos.filter((f) => f.info.gps).length, r = L.reducao(antes, depois);
    $('situacao').textContent = !tudo ? `Convertendo ${prontas.length + 1} de ${n}...`
      : cheio ? 'O resultado passou de 1,5 GB. Tire algumas fotos ou reduza o tamanho, para não faltar memória.'
      : `${r > 0 ? r + '% mais leve' : r < 0 ? -r + '% mais pesado: baixe a qualidade ou o tamanho' : 'Mesmo peso'}.` + (gps ? ` ${gps} ${gps === 1 ? 'foto tinha' : 'fotos tinham'} a localização gravada${prontas.every((f) => f.saida.limpa) ? ', e ela foi retirada' : ''}.` : '');
    // Fundo só importa quando a foto não preenche tudo ou pode ter transparência.
    $('campoFundo').hidden = op.formato !== 'catalogo' && !(op.tipo === 'jpg' && fotos.some((f) => f.info.tipo !== 'jpeg'));
    lista();
    comparar();
  }
  function lista() {
    const ol = $('lista'), foco = document.activeElement?.closest?.('#lista li')?.dataset.id, qual = document.activeElement?.className;
    ol.replaceChildren(...fotos.map((f) => {
      const s = f.saida, velha = f.versao !== versao, r = s && L.reducao(f.file.size, s.tamanho);
      return el('li', { class: f === escolhida && 'escolhida', 'data-id': f.id },
        el('button', { type: 'button', class: 'abrir', 'aria-pressed': String(f === escolhida), onclick: () => { escolhida = f; mostrarJa(); } },
          s ? el('img', { class: 'mini', src: s.url, alt: '' }) : el('span', { class: 'mini' }),
          el('span', {}, el('strong', {}, nomeDe(f)), el('small', {}, f.nome),
            f.info.gps && el('small', { class: 'limpa' }, s?.limpa ? 'Tinha localização. Foi tirada.' : 'Tem localização gravada.'),
            s?.pequena && el('small', { class: 'aviso' }, op.aumentar ? 'Foto pequena: foi esticada e perde nitidez.' : `Foto pequena: saiu com ${s.l} x ${s.a}, sem esticar.`),
            f.info.tipo === 'gif' && el('small', { class: 'aviso' }, 'GIF: fica só o primeiro quadro.')),
          el('span', { class: 'pesos' }, s && !velha ? [el('b', {}, L.peso(s.tamanho)), el('small', {}, `era ${L.peso(f.file.size)}, ${r >= 0 ? r + '% a menos' : -r + '% a mais'}`)] : el('small', {}, 'na fila'))),
        el('span', { class: 'botoes' },
          el('button', { type: 'button', class: 'um', disabled: !s || velha, 'aria-label': 'Baixar ' + nomeDe(f), onclick: () => Base.baixar(nomeDe(f), f.saida.blob) }, 'Baixar'),
          el('button', { type: 'button', class: 'tirar perigo', 'aria-label': 'Tirar ' + f.nome + ' da lista', onclick: () => tirar(f) }, 'Tirar')));
    }));
    if (foco) ol.querySelector(`[data-id="${foco}"] .${(qual || 'abrir').split(' ')[0]}`)?.focus();
  }
  function tirar(f) {
    const i = fotos.indexOf(f);
    if (f.saida) URL.revokeObjectURL(f.saida.url);
    fotos.splice(i, 1);
    if (escolhida === f) escolhida = fotos[Math.min(i, fotos.length - 1)] || null;
    mostrarJa();
    (document.querySelectorAll('#lista .tirar')[Math.min(i, fotos.length - 1)] || $('arquivos')).focus();
  }
  let aberta = null;
  function comparar() {
    const f = escolhida;
    $('comparar').hidden = !f?.largura;
    if (!f?.largura) return;
    if (aberta?.f !== f) {
      if (aberta) URL.revokeObjectURL(aberta.url);
      aberta = { f, url: URL.createObjectURL(f.file) };
      $('imgOriginal').src = aberta.url;
      $('imgOriginal').alt = 'Original: ' + f.nome;
    }
    if (f.saida) { $('imgSaida').src = f.saida.url; $('imgSaida').alt = 'Resultado: ' + nomeDe(f); }
    $('medOriginal').textContent = `${f.largura} x ${f.altura}, ${L.peso(f.file.size)}`;
    $('medSaida').textContent = f.saida ? `${f.saida.l} x ${f.saida.a}, ${L.peso(f.saida.tamanho)}` : '';
    const p = L.planejar(f.largura, f.altura, regra(f)), corta = p.sw < f.largura - 1 || p.sh < f.altura - 1;
    $('janela').hidden = $('foco').hidden = !corta;
    $('palcoFoto').classList.toggle('corta', corta);
    if (!corta) return;
    const pc = (v, t) => (v / t) * 100 + '%';
    Object.assign($('janela').style, { left: pc(p.sx, f.largura), top: pc(p.sy, f.altura), width: pc(p.sw, f.largura), height: pc(p.sh, f.altura) });
    $('focoX').disabled = p.sw >= f.largura - 1;
    $('focoY').disabled = p.sh >= f.altura - 1;
    if (document.activeElement !== $('focoX')) $('focoX').value = f.foco.x * 100;
    if (document.activeElement !== $('focoY')) $('focoY').value = f.foco.y * 100;
  }
  let espera;
  function focar(x, y) {
    const f = escolhida;
    if (!f) return;
    f.foco = { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
    f.versao = 0;
    comparar();
    clearTimeout(espera);
    espera = setTimeout(trabalhar, 120);
  }
  let arrastando = false;
  const doPonteiro = (e) => { const r = $('palcoFoto').getBoundingClientRect(); focar((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  $('palcoFoto').addEventListener('pointerdown', (e) => { if (!$('palcoFoto').classList.contains('corta')) return; e.preventDefault(); arrastando = true; $('palcoFoto').setPointerCapture(e.pointerId); doPonteiro(e); });
  $('palcoFoto').addEventListener('pointermove', (e) => arrastando && doPonteiro(e));
  for (const t of ['pointerup', 'pointercancel']) $('palcoFoto').addEventListener(t, () => (arrastando = false));
  $('focoX').addEventListener('input', (e) => focar(e.target.value / 100, escolhida.foco.y));
  $('focoY').addEventListener('input', (e) => focar(escolhida.foco.x, e.target.value / 100));

  // ---------- ajustes ----------
  let atraso;
  function mudou(refazer = true) {
    campos();
    guardar();
    if (refazer) { versao++; clearTimeout(atraso); atraso = setTimeout(trabalhar, 250); }
    mostrar();
  }
  function campos() {
    for (const b of $('formatos').children) { const s = b.dataset.f === op.formato; b.setAttribute('aria-checked', String(s)); b.tabIndex = s ? 0 : -1; }
    $('campoLado').hidden = op.formato !== 'reduzir';
    $('campoQualidade').hidden = op.tipo === 'png';
    $('qualidadeTexto').textContent = op.qualidade + '%';
    $('camposNome').hidden = op.manterNome;
    $('opMarca').hidden = !op.marca;
    $('campoMarcaTexto').hidden = $('campoMarcaCor').hidden = op.marca !== 'texto';
    $('campoMarcaImagem').hidden = op.marca !== 'imagem';
    $('marcaTamTexto').textContent = op.marcaTam + '% da largura';
    $('marcaForcaTexto').textContent = op.marcaForca + '%';
  }
  function preencher() {
    for (const k of ['tipo', 'lado', 'qualidade', 'fundo', 'prefixo', 'comeco', 'marca', 'marcaTexto', 'marcaCor', 'marcaPos', 'marcaTam', 'marcaForca']) $(k).value = op[k];
    for (const k of ['aumentar', 'manterNome']) $(k).checked = op[k];
    campos();
  }
  $('formatos').append(...Object.entries(L.FORMATOS).map(([id, x]) => {
    const alto = 62, l = x.l ? (x.l / x.a) * alto : 74, a = x.l ? alto : 50;
    // Miolo pintado: cheio quando corta, com folga quando a foto cabe inteira.
    const [dl, da] = x.modo === 'cortar' ? ['100%', '100%'] : x.modo === 'encaixar' ? ['100%', '62%'] : ['58%', '58%'];
    return el('button', { type: 'button', role: 'radio', 'data-f': id, onclick: () => { op.formato = id; mudou(); } },
      el('i', { style: `width:${l}px;height:${a}px;--dl:${dl};--da:${da}`, 'aria-hidden': 'true' }), el('span', {}, x.nome, el('small', {}, x.l ? `${x.l} x ${x.a}` : 'sem cortar')));
  }));
  $('formatos').addEventListener('keydown', (e) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!passo) return;
    e.preventDefault();
    const b = [...$('formatos').children], novo = b[(b.indexOf(document.activeElement) + passo + b.length) % b.length];
    op.formato = novo.dataset.f;
    mudou();
    novo.focus();
  });
  for (const k of ['tipo', 'marca', 'marcaPos']) $(k).addEventListener('change', (e) => { op[k] = e.target.value; mudou(); });
  for (const k of ['qualidade', 'marcaTam', 'marcaForca']) $(k).addEventListener('input', (e) => { op[k] = Number(e.target.value); mudou(); });
  for (const k of ['fundo', 'marcaTexto', 'marcaCor']) $(k).addEventListener('input', (e) => { op[k] = e.target.value; mudou(); });
  $('aumentar').addEventListener('change', (e) => { op.aumentar = e.target.checked; mudou(); });
  $('manterNome').addEventListener('change', (e) => { op.manterNome = e.target.checked; mudou(false); });
  $('prefixo').addEventListener('input', (e) => { op.prefixo = e.target.value; mudou(false); });
  const inteiro = (id, erro, min, max, refazer) => $(id).addEventListener('input', (e) => {
    const t = e.target.value.trim(), n = Number(t), ok = /^\d+$/.test(t) && n >= min && n <= max;
    e.target.setAttribute('aria-invalid', String(!ok));
    $(erro).hidden = ok;
    $(erro).textContent = `Escreva um número inteiro de ${Base.decimal(min, 0)} a ${Base.decimal(max, 0)}. Por enquanto vale ${op[id]}.`;
    if (ok) { op[id] = n; mudou(refazer); }
  });
  inteiro('lado', 'erroLado', 50, 8000, true);
  inteiro('comeco', 'erroComeco', 0, 99999, false);
  $('marcaImagem').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const novo = await createImageBitmap(f);
      logo?.close();
      logo = novo;
      $('marcaNome').textContent = f.name;
      mudou();
    } catch { Base.recado('Este navegador não abriu o logo. Use PNG, JPG ou WebP.'); }
  });

  $('arquivos').addEventListener('change', (e) => { const l = [...e.target.files]; e.target.value = ''; receber(l); });
  addEventListener('dragover', (e) => { e.preventDefault(); $('solte').classList.add('sobre'); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('solte').classList.remove('sobre'); });
  addEventListener('drop', (e) => { e.preventDefault(); $('solte').classList.remove('sobre'); receber([...e.dataTransfer.files]); });
  addEventListener('paste', (e) => { if (e.clipboardData.files.length) receber([...e.clipboardData.files]); });

  function soltar() {
    for (const f of fotos) if (f.saida) URL.revokeObjectURL(f.saida.url);
    if (aberta) URL.revokeObjectURL(aberta.url);
    fotos = [];
    escolhida = aberta = null;
    mostrarJa();
  }
  $('limpar').addEventListener('click', () => { if (fotos.length && !exemplo && !confirm('Tirar todas as fotos da lista? Os originais continuam no seu aparelho.')) return; montagem++; soltar(); exemplo = false; $('recusadas').replaceChildren(); $('arquivos').focus(); });
  $('exemplo').addEventListener('click', async (e) => {
    if (fotos.length && !exemplo && !confirm('Tirar as suas fotos da lista e mostrar o exemplo?')) return;
    const b = e.currentTarget;
    b.disabled = true;
    soltar();
    $('recusadas').replaceChildren();
    b.textContent = 'Preparando...';
    // Marcado desde já: se a pessoa soltar fotos no meio da montagem, o exemplo sai e as dela ficam sozinhas.
    exemplo = true;
    const esta = ++montagem, vale = () => esta === montagem;
    try { for await (const f of Exemplo.fotos()) { if (!vale()) break; await incluir(f, vale); } } catch { Base.recado('Não deu para montar o exemplo neste aparelho. Solte fotos suas.'); }
    b.textContent = 'Ver exemplo';
    b.disabled = false;
  });
  $('baixar').addEventListener('click', () => {
    try {
      const partes = Zip.montar(fotos.map((f) => ({ nome: nomeDe(f), crc: f.saida.crc, tamanho: f.saida.tamanho, conteudo: f.saida.blob })));
      Base.baixar(`${op.manterNome ? 'fotos' : Base.nomeArquivo(op.prefixo, 'fotos')}-${op.formato}.zip`, new Blob(partes, { type: 'application/zip' }));
      Base.recado(`${fotos.length} ${fotos.length === 1 ? 'foto' : 'fotos'} no ZIP. Extraia para usar.`);
    } catch (e) { Base.recado(e.message); }
  });

  preencher();
  document.fonts?.load('700 40px Archivo').then(() => { if (op.marca === 'texto' && fotos.length) mudou(); });
})();
