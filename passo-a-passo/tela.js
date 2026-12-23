(function () {
  'use strict';
  const { el, $, recado } = Base, P = Passo, CHAVE = 'passo-a-passo', EXEC = CHAVE + ':execucao';
  let e = Base.ler(CHAVE);
  if (!e || !Array.isArray(e.passos) || !e.passos.length) e = P.novo();
  let ex = Base.ler(EXEC, { feitos: [], inicio: null, fim: null }), vez = 0, espera, alvoFoto = null;

  /* ---- Guardar ---- */
  function guardar() { clearTimeout(espera); espera = setTimeout(guardarJa, 300); }
  function guardarJa() {
    clearTimeout(espera); espera = null;
    const ok = Base.guardar(CHAVE, e);
    $('aviso').hidden = ok;
    if (!ok) $('aviso').textContent = 'Não coube neste navegador: a última mudança ainda não está guardada. Use "Baixar arquivo" agora, ou tire alguma foto.';
    const mb = P.escrever(e).length / 1e6;
    $('tamanho').textContent = mb < 0.05 ? '' : `Este procedimento ocupa ${Base.decimal(mb, 1)} MB. O navegador costuma guardar até uns 5 MB, somando as outras ferramentas.`;
  }
  addEventListener('pagehide', () => espera && guardarJa());
  document.addEventListener('visibilitychange', () => document.hidden && espera && guardarJa());
  addEventListener('beforeunload', (ev) => { if (espera) guardarJa(); if (!$('aviso').hidden) ev.preventDefault(); });

  /* ---- Fotos ---- */
  async function reduzir(arquivo) {
    if (!arquivo.type.startsWith('image/')) throw new Error(`"${arquivo.name}" não é uma imagem.`);
    let img;
    try { img = await createImageBitmap(arquivo); } catch { throw new Error(`O navegador não abriu "${arquivo.name}". Salve a foto como JPEG ou PNG e tente de novo.`); }
    const m = P.medidaReduzida(img.width, img.height), c = el('canvas', { width: m.largura, height: m.altura }), x = c.getContext('2d');
    x.fillStyle = '#fff'; // PNG transparente viraria preto no JPEG
    x.fillRect(0, 0, m.largura, m.altura);
    x.drawImage(img, 0, 0, m.largura, m.altura);
    img.close();
    return c.toDataURL('image/jpeg', 0.78);
  }
  /** A primeira foto vai para o passo indicado; as outras criam passos novos, em seguida. */
  async function porFotos(arquivos, id) {
    const erros = [];
    let i = id ? e.passos.findIndex((p) => p.id === id) : -1, postas = 0;
    if (i >= 0 && e.passos[i].foto && !confirm(`Trocar a foto do passo ${i + 1}?`)) return;
    for (const a of arquivos) {
      try {
        const foto = await reduzir(a);
        if (i >= 0 && !postas) e.passos[i].foto = foto;
        else {
          if (e.passos.length >= P.LIMITE_PASSOS) throw new Error(`O limite é ${P.LIMITE_PASSOS} passos.`);
          const novo = P.novoPasso({ foto }), so = e.passos.length === 1 && !P.temConteudo(e.passos[0]);
          if (so) { e.passos = [novo]; i = 0; } else { i = i < 0 ? e.passos.length : i + 1; e.passos.splice(i, 0, novo); }
        }
        postas++;
      } catch (err) { erros.push(err.message); }
    }
    desenharPassos(); guardarJa();
    if (erros.length) recado(erros[0]);
    else if (postas > 1) recado(postas + ' fotos colocadas.');
  }
  const pegar = (input) => { const l = [...input.files]; input.value = ''; return l; };
  $('foto').onchange = () => { const l = pegar($('foto')); if (l.length) porFotos(l, alvoFoto); };
  $('fotos').onchange = () => { const l = pegar($('fotos')); if (l.length) porFotos(l); };
  $('varias').onclick = () => $('fotos').click();

  document.addEventListener('paste', (ev) => {
    if ($('p-montar').hidden) return;
    const fotos = [...ev.clipboardData.files].filter((f) => f.type.startsWith('image/'));
    // Word e planilha põem texto e imagem juntos: num campo de texto, quem manda é o texto.
    if (!fotos.length || (ev.clipboardData.getData('text/plain') && ev.target.closest?.('input, textarea'))) return;
    ev.preventDefault();
    const daqui = document.activeElement?.closest?.('.passo')?.dataset.id;
    porFotos(fotos, daqui || e.passos.find((p) => !p.foto)?.id);
  });
  const alvoDe = (ev) => ev.target.closest?.('.passo');
  const limparAlvo = () => document.querySelectorAll('.alvo').forEach((x) => x.classList.remove('alvo'));
  document.addEventListener('dragover', (ev) => { if (![...ev.dataTransfer.types].includes('Files')) return; ev.preventDefault(); limparAlvo(); alvoDe(ev)?.classList.add('alvo'); });
  document.addEventListener('dragleave', (ev) => { if (!ev.relatedTarget) limparAlvo(); });
  document.addEventListener('drop', (ev) => {
    limparAlvo();
    if (!ev.dataTransfer.files.length) return;
    ev.preventDefault(); // senão o navegador sai da página para abrir a foto
    if (!$('p-montar').hidden) porFotos([...ev.dataTransfer.files], alvoDe(ev)?.dataset.id);
  });

  /* ---- Montar ---- */
  for (const [k, max] of Object.entries(P.TEXTOS)) {
    $(k).maxLength = max;
    $(k).addEventListener('input', () => { e[k] = $(k).value; guardar(); });
  }
  function desenharPassos(focar) {
    $('passos').replaceChildren(...e.passos.map((p, i) => {
      const n = i + 1, texto = el('textarea', { value: p.texto, rows: 2, maxlength: 1000, oninput: () => { p.texto = texto.value; guardar(); } }), atencao = el('input', { value: p.atencao, maxlength: 400, autocomplete: 'off', oninput: () => { p.atencao = atencao.value; guardar(); } });
      const mover = (d) => { e.passos = P.mover(e.passos, i, d); guardar(); desenharPassos(); $('passos').children[i + d].querySelector(d < 0 ? '.sobe' : '.desce').focus(); };
      return el('li', { class: 'passo', 'data-id': p.id },
        el('div', { class: 'n' }, n),
        el('div', {}, el('button', { type: 'button', class: 'quadro' + (p.foto ? ' tem' : ''), 'aria-label': (p.foto ? 'Trocar' : 'Escolher') + ' foto do passo ' + n, onclick: () => { alvoFoto = p.id; $('foto').click(); } }, p.foto ? el('img', { src: p.foto, alt: '' }) : 'Escolher foto')),
        el('div', { class: 'textos' },
          el('label', {}, 'O que fazer', texto), el('label', {}, 'Atenção (se houver)', atencao),
          el('div', { class: 'linha acoes' },
            el('button', { type: 'button', class: 'sobe', disabled: i === 0, 'aria-label': 'Subir passo ' + n, onclick: () => mover(-1) }, '↑'),
            el('button', { type: 'button', class: 'desce', disabled: i === e.passos.length - 1, 'aria-label': 'Descer passo ' + n, onclick: () => mover(1) }, '↓'),
            p.foto && el('button', { type: 'button', 'aria-label': 'Tirar a foto do passo ' + n, onclick: () => { if (!confirm(`Tirar a foto do passo ${n}?`)) return; p.foto = null; guardarJa(); desenharPassos(); } }, 'Tirar foto'),
            el('button', { type: 'button', class: 'perigo', 'aria-label': 'Excluir passo ' + n, onclick: () => { if (P.temConteudo(p) && !confirm(`Excluir o passo ${n}?`)) return; e.passos.splice(i, 1); if (!e.passos.length) e.passos.push(P.novoPasso()); guardarJa(); desenharPassos(); $('mais').focus(); } }, 'Excluir'))));
    }));
    if (focar) $('passos').lastChild.querySelector('textarea').focus();
  }
  $('mais').onclick = () => { if (e.passos.length >= P.LIMITE_PASSOS) return recado(`O limite é ${P.LIMITE_PASSOS} passos.`); e.passos.push(P.novoPasso()); guardar(); desenharPassos(true); };
  function desenharMontar() { for (const k of Object.keys(P.TEXTOS)) $(k).value = e[k]; desenharPassos(); }

  /* ---- Folha ---- */
  const passosCheios = () => e.passos.filter(P.temConteudo);
  function desenharFolha() {
    const f = P.faltas(e), mat = P.itens(e.materiais), par = (a, b) => el('div', {}, el('dt', {}, a), el('dd', {}, b));
    $('faltas').textContent = f.join(' ');
    $('imprimir').disabled = !passosCheios().length;
    $('folha').replaceChildren(
      el('div', { class: 'cab' }, el('div', {}, el('p', {}, 'Procedimento operacional padrão'), el('h2', { class: 'nome' }, e.titulo.trim() || 'Sem título')),
        el('dl', {}, par('Versão', e.versao.trim() || '-'), par('Data', P.dataBr(e.data) || '-'), par('Passos', passosCheios().length))),
      (e.paraQuem.trim() || e.quando.trim()) && el('dl', { class: 'sobre' }, par('Para quem', e.paraQuem.trim() || '-'), par('Quando fazer', e.quando.trim() || '-')),
      ...(mat.length ? [el('h3', {}, 'Separe antes de começar'), el('ul', { class: 'materiais' }, mat.map((m) => el('li', {}, m)))] : []),
      el('h3', {}, 'O que fazer'),
      el('ol', { class: 'lista' }, passosCheios().map((p, i) => el('li', {},
        p.foto && el('img', { src: p.foto, alt: 'Foto do passo ' + (i + 1) }),
        el('div', { class: 'fala' }, el('b', {}, i + 1), el('p', {}, p.texto.trim())),
        p.atencao.trim() && el('p', { class: 'cuidado' }, el('strong', {}, 'Atenção: '), p.atencao.trim())))),
      el('div', { class: 'assina' }, [['Elaborado por', e.responsavel.trim()], ['Conferido por', ''], ['Aprovado por', '']].map(([a, b]) => el('div', {}, el('span', {}, a), el('small', {}, b), el('small', {}, 'Data: ____/____/______')))));
  }
  $('imprimir').onclick = () => print();
  addEventListener('beforeprint', desenharFolha);

  /* ---- Executar ---- */
  const guardarExec = () => Base.guardar(EXEC, ex);
  function marcar(id, sim) {
    if (!ex.inicio) ex.inicio = Date.now();
    ex.feitos = sim ? [...new Set([...ex.feitos, id])] : ex.feitos.filter((x) => x !== id);
    const lista = passosCheios(), acabou = P.progresso(lista, ex.feitos).acabou;
    ex.fim = acabou ? ex.fim || Date.now() : null;
    guardarExec();
  }
  function recomecar() { ex = { feitos: [], inicio: null, fim: null }; vez = 0; guardarExec(); desenharExecutar(); }
  function desenharExecutar(focar) {
    const lista = passosCheios();
    if (!lista.length) return $('executar').replaceChildren(el('div', { class: 'vazio' }, 'Escreva os passos na aba Montar, ou veja o exemplo. Depois é só seguir por aqui.'));
    const pr = P.progresso(lista, ex.feitos), mat = P.itens(e.materiais);
    vez = Math.min(vez, lista.length - 1);
    const p = lista[vez], feito = pr.feito[vez], ir = (i) => { vez = i; desenharExecutar(true); };
    const risca = el('div', { class: 'risca', 'aria-hidden': 'true' }, lista.map((_, i) => el('i', { class: pr.feito[i] ? 'feita' : i === vez ? 'vez' : '' })));
    const principal = pr.acabou
      ? el('div', { class: 'bloco fim' }, el('p', { class: 'numerao', tabindex: -1 }, 'Pronto'), el('p', {}, `${pr.n} de ${pr.total} passos feitos` + (ex.inicio ? ' em ' + P.duracao(ex.fim - ex.inicio) + '.' : '.')), el('button', { type: 'button', class: 'principal', onclick: recomecar }, 'Começar de novo'))
      : [el('div', { class: 'bloco agora' + (p.foto ? ' com-foto' : '') }, p.foto && el('img', { src: p.foto, alt: 'Foto do passo ' + (vez + 1) }),
          el('div', { class: 'fala' }, el('b', { 'aria-label': 'Passo ' + (vez + 1) }, vez + 1), el('p', { tabindex: -1 }, p.texto.trim() || 'Veja a foto.')),
          p.atencao.trim() && el('p', { class: 'nota alerta' }, el('strong', {}, 'Atenção: '), p.atencao.trim())),
        el('button', { type: 'button', class: 'principal feito', onclick: () => { if (!feito) marcar(p.id, true); const j = P.proximo(lista, ex.feitos, vez); if (j >= 0) vez = j; desenharExecutar(true); } }, feito ? 'Ir para o próximo por fazer' : 'Marcar como feito')];
    $('executar').replaceChildren(el('div', { class: 'pilha' },
      el('div', {}, risca, el('p', { class: 'fraco', style: 'margin:0', role: 'status' }, `${e.titulo.trim() || 'Procedimento'}: ${pr.n} de ${pr.total} feitos`)),
      vez === 0 && !pr.n && mat.length > 0 && el('p', { class: 'nota', style: 'margin:0' }, el('strong', {}, 'Separe antes: '), mat.join(', ') + '.'),
      principal,
      el('div', { class: 'bloco' }, el('h2', {}, 'Todos os passos'), el('ol', { class: 'checar' }, lista.map((x, i) => el('li', { class: pr.feito[i] ? 'ok' : i === vez && !pr.acabou ? 'vez' : '' },
        el('label', { class: 'marca' }, el('input', { type: 'checkbox', checked: pr.feito[i], 'aria-label': 'Passo ' + (i + 1) + ' feito', onchange: (ev) => { marcar(x.id, ev.target.checked); if (!ev.target.checked) vez = i; desenharExecutar(); $('executar').querySelectorAll('.checar input')[i].focus(); } })),
        el('button', { type: 'button', onclick: () => { if (pr.acabou) return; ir(i); } }, `${i + 1}. ${x.texto.trim() || 'Passo com foto'}`)))),
        pr.n > 0 && !pr.acabou && el('div', { class: 'linha', style: 'margin-top:12px' }, el('button', { type: 'button', onclick: () => confirm('Desmarcar tudo e começar de novo?') && recomecar() }, 'Começar de novo')))));
    if (focar) { $('executar').querySelector('[tabindex="-1"]')?.focus({ preventScroll: true }); $('t-executar').scrollIntoView({ block: 'start' }); }
  }

  /* ---- Geral ---- */
  const abrirAba = Base.abas(document.querySelector('.abas'), (id) => { if (id === 'p-folha') desenharFolha(); if (id === 'p-executar') desenharExecutar(); });
  function trocar(novo, aba) { e = novo; ex = { feitos: [], inicio: null, fim: null }; vez = 0; guardarExec(); guardarJa(); desenharMontar(); abrirAba(aba); }
  $('exemplo').onclick = () => { if (!P.temTrabalho(e) || confirm('Trocar o seu procedimento pelo exemplo? O que está na tela será apagado.')) trocar(exemploPasso(), 'p-folha'); };
  $('limpar').onclick = () => { if (confirm('Apagar o procedimento inteiro, com as fotos? Não dá para desfazer.')) { trocar(P.novo(), 'p-montar'); Base.esquecer(CHAVE); Base.esquecer(EXEC); } };
  $('salvar').onclick = () => Base.baixar(Base.nomeArquivo(e.titulo, 'procedimento') + '.json', P.escrever(e), 'application/json');
  $('abrir').onclick = () => $('arquivo').click();
  $('arquivo').onchange = async () => {
    const [f] = pegar($('arquivo'));
    if (!f) return;
    try {
      const { procedimento, semFoto } = P.lerArquivo(await f.text());
      if (P.temTrabalho(e) && !confirm('Trocar o procedimento da tela pelo do arquivo?')) return;
      trocar(procedimento, 'p-folha');
      recado(semFoto ? `Aberto, mas ${semFoto} foto(s) do arquivo estavam estragadas e ficaram de fora.` : 'Procedimento aberto.');
    } catch (err) { recado(err.message); }
  };

  desenharMontar(); guardarTamanho();
  function guardarTamanho() { if (P.temTrabalho(e)) guardarJa(); }
  const lista = passosCheios(), falta = lista.findIndex((p) => !ex.feitos.includes(p.id));
  vez = Math.max(0, falta);
  abrirAba(ex.inicio && !ex.fim && lista.length ? 'p-executar' : 'p-montar');
})();
