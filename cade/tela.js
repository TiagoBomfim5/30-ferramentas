(function () {
  'use strict';
  const { el, $, numero, decimal, moeda } = Base;
  const { TIPOS, br, prazo, criarItem, novoId } = Cade;
  const IPHONE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform || '') && navigator.maxTouchPoints > 1);
  const NA_REDE = /^https?:$/.test(location.protocol), PDF_MAX = 60e6, MIDIA = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'application/pdf': 'pdf' };
  let itens = [], naMemoria = false, limite = 20, filtro = '', gravando = 0;
  const hoje = () => Cade.hojeLocal();
  const ativos = () => itens.filter((i) => !i.apagado);
  const janela = $('janela'), visor = $('visor');
  const quantos = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  const tamanho = (b) => (b < 1e6 ? `${Math.max(1, Math.round(b / 1000))} KB` : b < 1e9 ? `${decimal(b / 1e6, b < 1e7 ? 1 : 0)} MB` : `${decimal(b / 1e9, 0)} GB`);
  const dataHora = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const botao = (nome, fazer, classe) => el('button', { type: 'button', class: classe, onclick: fazer }, nome);
  const marcas = (ps) => ps.map((p) => (p.marca ? el('mark', null, p.t) : p.t));

  // ---- recado com botão ----
  let relogio;
  function avisar(texto, acoes = [], tempo = acoes.length ? 12000 : 5000) {
    clearTimeout(relogio);
    document.querySelector('.recado')?.remove();
    const r = el('div', { class: 'recado', role: 'status' }), sair = () => r.remove();
    (visor.open ? visor : janela.open ? janela : document.body).append(r);
    r.append(el('span', null, texto), ...acoes.map(([nome, f]) => botao(nome, () => { sair(); f(); })));
    relogio = setTimeout(sair, tempo);
  }
  function porque(e) {
    if (e?.name === 'QuotaExceededError') return 'Não coube: o navegador ficou sem espaço para guardar. Baixe uma cópia, exclua o que não usa e tente de novo.';
    return e?.codigo ? e.message : 'O navegador não deixou gravar. Recarregue a página e tente de novo.';
  }
  /** Grava e redesenha. Devolve undefined se deu errado, já com o aviso na tela. */
  async function gravar(fazer) {
    gravando++;
    try { const r = await fazer(); await carregar(); return r ?? true; } catch (e) { avisar(porque(e), [], 10000); } finally { gravando--; }
  }
  addEventListener('beforeunload', (e) => { if (gravando || (naMemoria && ativos().some((i) => !i.exemplo))) e.preventDefault(); });

  // ---- foto ----
  async function abrirImagem(blob) {
    const url = URL.createObjectURL(blob), img = new Image();
    img.src = url;
    try { await img.decode(); } catch { URL.revokeObjectURL(url); return null; }
    return { img, w: img.naturalWidth, h: img.naturalHeight, soltar: () => URL.revokeObjectURL(url) };
  }
  function desenhar(img, w, h, recorte) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    if (!x) throw Object.assign(new Error('Faltou memória para abrir esta foto. Feche outras abas e tente de novo.'), { codigo: 'memoria' });
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = 'high';
    recorte ? x.drawImage(img, 0, 0, recorte.w, recorte.h, 0, 0, w, h) : x.drawImage(img, 0, 0, w, h);
    return c;
  }
  const emJpeg = (c, q) => new Promise((ok, nao) => c.toBlob((b) => { c.width = c.height = 0; b ? ok(b) : nao(Object.assign(new Error('Faltou memória para guardar esta foto. Feche outras abas e tente de novo.'), { codigo: 'memoria' })); }, 'image/jpeg', q));
  /** Miniatura: o alto do papel, que é onde fica o nome. */
  function miniatura(img, w, h) { const usa = Math.min(h, w * 1.25), l = Math.min(168, w); return desenhar(img, l, Math.max(1, Math.round((l * usa) / w)), { w, h: usa }).toDataURL('image/jpeg', 0.7); }
  /** Deixa o arquivo pronto para guardar: { bytes, tipo, mini, leitura }. A foto é reduzida, virada para o lado certo e perde os dados escondidos, como o lugar onde foi tirada. */
  async function preparar(arquivo) {
    const erro = (m) => Object.assign(new Error(m), { codigo: 'arquivo' });
    const bytes = await arquivo.arrayBuffer().catch(() => { throw erro('não consegui ler o arquivo. Se ele está na nuvem, baixe para o aparelho antes'); }), tipo = Cade.tipoReal(bytes);
    if (tipo === 'application/pdf') {
      if (bytes.byteLength > PDF_MAX) throw erro('o PDF passa de 60 MB');
      return { bytes, tipo, mini: '', leitura: 'nao' };
    }
    if (!tipo && (!arquivo.type.startsWith('image/') || /svg/.test(arquivo.type))) throw erro('só guardo foto e PDF');
    const a = await abrirImagem(new Blob([bytes], { type: tipo || arquivo.type }));
    if (!a) {
      if (tipo === 'image/heic' && bytes.byteLength < PDF_MAX) return { bytes, tipo, mini: '', leitura: 'nao' };
      throw erro('a foto não abriu. Use JPG, PNG ou um print');
    }
    try {
      const m = Cade.medida(a.w, a.h), comDados = /Exif\0\0|ns\.adobe\.com\/xap|eXIf|EXIF|XMP |adobe\.xmp/.test(new TextDecoder('latin1').decode(bytes.slice(0, 131072)) + (tipo === 'image/jpeg' ? '' : new TextDecoder('latin1').decode(bytes.slice(-131072))));
      const mini = miniatura(a.img, a.w, a.h);
      if (!m.reduziu && !comDados && ['image/jpeg', 'image/png', 'image/webp'].includes(tipo) && bytes.byteLength < 2.5e6) return { bytes, tipo, mini, leitura: 'fila' };
      return { bytes: await (await emJpeg(desenhar(a.img, m.w, m.h), 0.86)).arrayBuffer(), tipo: 'image/jpeg', mini, leitura: 'fila' };
    } finally { a.soltar(); }
  }

  /** Cada arquivo vira um item. Com paraItem, todos entram naquele item. */
  async function receber(lista, paraItem) {
    const arquivos = [...lista], ruins = [], feitos = [];
    if (!arquivos.length) return;
    let parou = '';
    for (const [k, arquivo] of arquivos.entries()) {
      andamento(arquivos.length > 1 ? `Guardando ${k + 1} de ${arquivos.length}...` : 'Guardando...');
      gravando++;
      try {
        const f = await preparar(arquivo), id = novoId(), nome = arquivo.name || '', semExt = nome.replace(/\.\w{2,5}$/, '').replace(/[_-]+/g, ' ').trim();
        const anexo = { id, nome, tipo: f.tipo, tamanho: f.bytes.byteLength, mini: f.mini, leitura: f.leitura }, por = [{ id, bytes: f.bytes, tipo: f.tipo }];
        if (paraItem) {
          const r = await Banco.alterar(paraItem, (i) => { if (i.anexos.length >= 100) throw Object.assign(new Error('Cada item guarda até 100 arquivos. Crie outro item.'), { codigo: 'cheio' }); return Cade.arrumarItem({ ...i, anexos: [...i.anexos, anexo], mudado: Date.now() }); }, { por });
          if (!r) throw Object.assign(new Error('Este item foi excluído em outra aba.'), { codigo: 'sumiu' });
          feitos.push(paraItem);
        } else {
          const auto = f.tipo !== 'application/pdf' || !semExt, item = criarItem({ nome: auto ? `Foto de ${dataHora(Date.now())}` : semExt, nomeAuto: auto, anexos: [anexo] });
          await Banco.criar(item, por);
          feitos.push(item.id);
        }
      } catch (e) {
        if (e?.codigo === 'arquivo') ruins.push(`${arquivo.name || 'arquivo'}: ${e.message}`);
        else { parou = porque(e); break; }
      } finally { gravando--; }
    }
    andamento('');
    await carregar();
    pedirProtecao();
    if (parou || ruins.length) {
      const partes = [feitos.length && `${quantos(feitos.length, 'arquivo guardado', 'arquivos guardados')}.`, ruins.length && `Não entrou ${ruins.slice(0, 3).join('; ')}${ruins.length > 3 ? ` e mais ${ruins.length - 3}` : ''}.`, parou];
      avisar(partes.filter(Boolean).join(' '), [], 12000);
    } else if (!paraItem && feitos.length > 1) avisar(`${feitos.length} guardados, um item para cada.`, [['É tudo a mesma coisa: juntar', () => gravar(() => Banco.juntar(feitos)).then((r) => r && avisar(r.sobraram > 0 ? `Juntei 100 em um item, que é o limite. ${r.sobraram === 1 ? 'A outra ficou separada.' : `As outras ${r.sobraram} ficaram separadas.`}` : 'Juntei tudo em um item.'))]]);
    else avisar(paraItem ? 'Foto acrescentada.' : 'Guardado.');
    if (paraItem && janela.open) verItem(paraItem);
    else if (!paraItem) { if ($('q').value) { $('q').value = ''; mostrar(); } }
    lerFila();
  }
  const andamento = (t) => { $('andamento').hidden = !t; $('andamento').textContent = t; };

  // ---- leitura do texto, em segundo plano ----
  let lendo = false, semLeitor = '', parteLida = 0;
  const pendentes = () => ativos().flatMap((i) => i.anexos.filter((a) => a.leitura === 'fila').map((a) => ({ item: i, anexo: a })));
  const carregarLeitor = () => (globalThis.Ocr ? Promise.resolve() : new Promise((ok, nao) => { const s = el('script', { src: 'vendor/ocr/ocr.js', onload: ok, onerror: () => { s.remove(); nao(new Error('leitor')); } }); document.head.append(s); }));
  const mudarAnexo = (item, id, novo) => Banco.alterar(item, (i) => { const a = i.anexos.find((x) => x.id === id); if (!a) return null; Object.assign(a, typeof novo === 'function' ? novo(a, i) : novo); return Cade.arrumarItem(i); });
  function lerFila() {
    if (lendo || semLeitor || !pendentes().length) return;
    lendo = true;
    // duas abas abertas: só uma lê de cada vez, e a outra confere o que sobrou
    const vez = navigator.locks ? (f) => navigator.locks.request('30f-cade-leitura', f) : (f) => f();
    vez(async () => {
      await carregar();
      for (let p; (p = pendentes()[0]); ) {
        const { item, anexo } = p;
        parteLida = 0;
        if (anexo.tentou >= 3) { await mudarAnexo(item.id, anexo.id, { leitura: 'erro' }); await carregar(); continue; } // travou a página antes: não insiste
        await mudarAnexo(item.id, anexo.id, (a) => ({ tentou: a.tentou + 1 }));
        const dados = await Banco.arquivo(anexo.id);
        let r = null;
        if (dados) try {
          await carregarLeitor();
          r = await Ocr.ler(new Blob([dados.bytes], { type: dados.tipo }), { aoAndar: ({ parte }) => { parteLida = Math.round(parte * 100); const n = $('lendo-' + anexo.id); if (n) n.textContent = `${parteLida}%`; } });
        } catch (e) {
          if (!['imagem', 'memoria'].includes(e?.codigo)) {
            await mudarAnexo(item.id, anexo.id, { tentou: 0 });
            if (e?.codigo === 'cancelado') break;
            semLeitor = e?.codigo === 'navegador' ? 'Este navegador não lê texto de foto. A foto está guardada: escreva o nome e procure por ele.' : 'O leitor de texto não carregou. A foto está guardada, e tento ler de novo quando você abrir a página com internet.';
            break;
          }
        }
        await mudarAnexo(item.id, anexo.id, (a, i) => {
          if (!r) return { leitura: 'erro' };
          if (r.texto) i.sugestao = Cade.juntarSugestao(i, Cade.sugerir(r.texto, { hoje: hoje(), confianca: r.confianca }));
          return { leitura: r.texto ? 'feita' : 'vazia', texto: r.texto, confianca: r.confianca };
        });
        await carregar();
      }
    }).catch((e) => avisar(porque(e))).finally(() => { lendo = false; mostrar(); });
  }

  // ---- campos que servem na conferência e na edição ----
  const CAMPOS = {
    nome: ['Nome', () => el('input', { type: 'text', maxlength: 80, autocomplete: 'off' })],
    lugar: ['Onde está', () => el('input', { type: 'text', maxlength: 160, autocomplete: 'off', placeholder: 'pasta verde, gaveta...' })],
    tipo: ['O que é', () => el('select', null, Object.entries(TIPOS).map(([v, t]) => el('option', { value: v }, t)))],
    vence: ['Vence em', () => el('input', { type: 'date', min: '1900-01-01', max: '2199-12-31' })],
    compra: ['Data da compra', () => el('input', { type: 'date', min: '1900-01-01', max: '2199-12-31' })],
    garantia: ['Garantia, em meses', () => el('input', { type: 'text', inputmode: 'numeric', maxlength: 3, autocomplete: 'off' })],
    valor: ['Valor', () => el('input', { type: 'text', inputmode: 'decimal', maxlength: 16, autocomplete: 'off' })],
    nota: ['Anotação', () => el('textarea', { maxlength: 4000, rows: 3 })],
  };
  let contador = 0;
  function campo(chave, valor) {
    const [rotulo, criar] = CAMPOS[chave], id = `c${++contador}-${chave}`, c = criar();
    c.id = id; c.dataset.campo = chave;
    c.value = chave === 'valor' ? (valor ? decimal(valor / 100) : '') : valor ?? '';
    const erro = el('span', { class: 'erro-campo', id: id + '-erro', hidden: true });
    const no = el('label', { for: id, class: 'c-' + chave }, rotulo, c, erro);
    const reclamar = (m) => { erro.hidden = !m; erro.textContent = m || ''; m ? (c.setAttribute('aria-invalid', 'true'), c.setAttribute('aria-describedby', erro.id)) : (c.removeAttribute('aria-invalid'), c.removeAttribute('aria-describedby')); };
    c.addEventListener('input', () => reclamar(''));
    /** Devolve o valor pronto, ou undefined com o erro marcado no campo. */
    function ler() {
      reclamar('');
      const t = c.value.trim();
      const ruim = (m) => { reclamar(m); return undefined; };
      if (chave === 'nome') return t || ruim('Dê um nome, como "nota da geladeira".');
      if (chave === 'vence' || chave === 'compra') return c.validity.badInput || (t && !Cade.eData(t)) ? ruim('Escreva a data completa, com um ano de 1900 a 2199.') : t;
      if (chave === 'garantia') { if (!t) return null; return /^\d+$/.test(t) && +t >= 1 && +t <= 240 ? +t : ruim('Só o número de meses, de 1 a 240. Um ano é 12.'); }
      if (chave === 'valor') { if (!t) return null; const v = numero(t); return v >= 0 && v <= 1e9 ? Math.round(v * 100) : ruim('Escreva como 1.299,90.'); }
      return t;
    }
    return { chave, no, c, ler };
  }
  /** Lê todos. Com erro, leva o foco ao primeiro e devolve null. */
  function lerCampos(cs) {
    const r = {};
    let ruim = null;
    for (const c of cs) { const v = c.ler(); if (v === undefined) ruim ||= c; else r[c.chave] = v; }
    if (r.garantia && !r.compra && cs.some((c) => c.chave === 'compra')) { const c = cs.find((x) => x.chave === 'compra'); c.no.closest('details')?.setAttribute('open', ''); c.no.querySelector('.erro-campo').hidden = false; c.no.querySelector('.erro-campo').textContent = 'Para contar a garantia, falta a data da compra.'; c.c.setAttribute('aria-invalid', 'true'); ruim ||= c; }
    if (ruim) { ruim.no.closest('details')?.setAttribute('open', ''); ruim.c.focus(); return null; }
    return r;
  }

  // ---- para conferir ----
  const cartoes = new Map();
  function cartao(item) {
    const chave = JSON.stringify([item.sugestao, item.nome, item.lugar, item.anexos.length]), velho = cartoes.get(item.id);
    // outra foto do mesmo item foi lida enquanto a pessoa escrevia aqui: o que ela escreveu manda
    if (velho && (velho.chave === chave || velho.mexeu())) return velho.no;
    const s = item.sugestao, foto = item.anexos.find((a) => a.mini);
    const cs = [campo('nome', s.nome || (item.nomeAuto ? '' : item.nome)), campo('lugar', item.lugar), ...['tipo', 'compra', 'garantia', 'valor', 'vence'].filter((k) => s[k]).map((k) => campo(k, s[k]))];
    if (s.garantia && !s.compra && !item.compra) cs.push(campo('compra', ''));
    if (item.nomeAuto && !s.nome) cs[0].c.placeholder = item.nome;
    const inicio = cs.map((c) => c.c.value), mexeu = () => cs.some((c, i) => c.c.value !== inicio[i]);
    const certo = async () => {
      if (!cs[0].c.value.trim()) cs[0].c.value = item.nome;
      const v = lerCampos(cs);
      if (!v) return;
      const r = await gravar(() => Banco.alterar(item.id, (i) => Cade.arrumarItem({ ...i, ...v, nomeAuto: i.nomeAuto && v.nome === i.nome, sugestao: null, mudado: Date.now() })));
      if (!r) return;
      const vs = r === true ? [] : Cade.vencimentos(r).filter((x) => Cade.faltam(x.data, hoje()) >= 0);
      if (vs.length) avisar(`${vs[0].que === 'Garantia' ? 'Garantia até' : 'Vence em'} ${br(vs[0].data)}. A página fechada não avisa.`, [['Pôr na agenda', () => baixarAgenda(vs.map((x) => ({ ...x, item: r })))]]);
      else avisar('Guardado.');
      ($('conferir').hidden ? $('t-lista') : $('conferir')).focus({ preventScroll: true });
    };
    const no = el('form', { class: 'ficha conferir', novalidate: true, 'aria-label': `Conferir ${item.nome}`, onsubmit: (e) => { e.preventDefault(); certo(); } },
      el('div', { class: 'conferir-topo' }, foto && el('button', { type: 'button', class: 'mini', 'aria-label': 'Ver a foto grande', onclick: () => abrirVisor(item.id, foto.id) }, el('img', { src: foto.mini, alt: '' })), el('div', null, el('h2', null, 'Li isto na foto. Está certo?'), el('p', { class: 'fraco' }, 'O leitor erra número. Compare com a foto.'))),
      el('div', { class: 'campos' }, cs.map((c) => c.no)),
      el('div', { class: 'linha' }, el('button', { type: 'submit', class: 'principal' }, 'Está certo'), botao('Ignorar', () => gravar(() => Banco.alterar(item.id, (i) => ({ ...i, sugestao: null }))))));
    cartoes.set(item.id, { chave, no, mexeu });
    return no;
  }
  /** Troca os filhos sem mexer nos que continuam: quem está digitando não perde o foco. */
  function encaixar(pai, nos) {
    for (const f of [...pai.children]) if (!nos.includes(f)) f.remove();
    nos.forEach((n, i) => { if (pai.children[i] !== n) pai.insertBefore(n, pai.children[i] || null); });
  }
  function mostrarConferir() {
    const l = ativos().filter((i) => i.sugestao), fila = pendentes(), nos = l.slice(0, 5).map(cartao);
    for (const id of cartoes.keys()) if (!l.some((i) => i.id === id)) cartoes.delete(id);
    if (l.length > 5) nos.push(el('p', { class: 'fraco' }, `E mais ${l.length - 5} para conferir depois destas.`));
    if (fila.length && !semLeitor) nos.unshift(el('p', { class: 'lendo nota' }, 'Lendo o texto da foto', fila.length > 1 && ` (faltam ${fila.length})`, ' ', el('span', { id: 'lendo-' + fila[0].anexo.id }, `${parteLida}%`)));
    if (semLeitor && fila.length) nos.unshift(el('p', { class: 'nota alerta' }, semLeitor));
    encaixar($('conferir'), nos);
    $('conferir').hidden = !nos.length;
  }

  // ---- vencimentos ----
  const antes = () => { const n = Base.ler('cade:antes', 30); return [7, 15, 30, 60].includes(n) ? n : 30; };
  async function baixarAgenda(vs) {
    const r = Cade.ics(vs, { hoje: hoje(), antes: antes() });
    if (!r.eventos) return avisar('Essa data já passou, então não há o que avisar.');
    Base.baixar('cade-avisos.ics', r.arquivo, 'text/calendar;charset=utf-8');
    await gravar(async () => { for (const v of vs) await Banco.alterar(v.item.id, (i) => ({ ...i, agenda: [...new Set([...i.agenda, v.data])].slice(-30) })); });
    avisar(`Baixei o arquivo com ${quantos(r.eventos, 'aviso', 'avisos')}. Abra o arquivo e confirme na sua agenda.`, [], 10000);
  }
  const textoVence = (v) => (v.que === 'Garantia' ? (v.faltam < 0 ? 'Garantia acabou em ' : 'Garantia até ') : v.faltam < 0 ? 'Venceu em ' : 'Vence em ') + br(v.data);
  function linhaVence(v) {
    const n = Math.abs(v.faltam);
    return el('li', { class: v.faltam < 0 ? 'passou' : v.faltam <= 15 ? 'perto' : null },
      el('span', { class: 'dias', 'aria-hidden': 'true' }, v.faltam === 0 ? el('b', null, 'hoje') : [el('b', null, n), n === 1 ? 'dia' : 'dias', v.faltam < 0 && ' atrás']),
      el('div', { class: 'oque' }, botao(v.item.nome, () => verItem(v.item.id), 'elo'), el('span', null, textoVence(v), el('span', { class: 'so-leitor' }, `, ${prazo(v.faltam)}`))),
      v.faltam < 0 ? botao('Já resolvi', () => gravar(() => Banco.alterar(v.item.id, (i) => ({ ...i, dispensados: [...i.dispensados, v.data], mudado: Date.now() }))).then((r) => r && avisar(`${v.item.nome} saiu desta lista.`, [['Desfazer', () => gravar(() => Banco.alterar(v.item.id, (i) => ({ ...i, dispensados: i.dispensados.filter((d) => d !== v.data) })))]])))
        : botao(v.item.agenda.includes(v.data) ? 'Baixar de novo' : 'Pôr na agenda', () => baixarAgenda([v])));
  }
  function mostrarVencem() {
    const s = $('vencem'), { perto, passou } = Cade.vencendo(itens, hoje()), aberto = s.querySelector('details')?.open;
    s.hidden = !ativos().length;
    if (s.hidden) return s.replaceChildren();
    const recente = passou.filter((v) => v.faltam >= -30), antigo = passou.filter((v) => v.faltam < -30);
    const escolha = el('select', { id: 'antes', onchange: (e) => { Base.guardar('cade:antes', +e.target.value); } }, [7, 15, 30, 60].map((n) => el('option', { value: n }, `${n} dias antes e no dia`)));
    escolha.value = antes();
    s.replaceChildren(el('h2', { id: 't-vencem' }, 'O que vence'),
      ...(recente.length ? [el('ul', { class: 'prazos', 'aria-label': 'Já venceu' }, recente.map(linhaVence))] : []),
      ...(perto.length ? [el('ul', { class: 'prazos', 'aria-label': 'Nos próximos 90 dias' }, perto.map(linhaVence)),
        el('div', { class: 'agenda' }, el('p', null, el('strong', null, 'Com a página fechada, ela não avisa.'), ' Quem avisa é a agenda do seu celular.'), el('label', { for: 'antes' }, 'Avisar', escolha), perto.length > 1 && botao(`Pôr os ${perto.length} na agenda`, () => baixarAgenda(perto)))]
        : [el('p', { class: 'fraco' }, 'Nada com data para os próximos 90 dias.')]),
      ...(antigo.length ? [el('details', { open: aberto }, el('summary', null, `Venceu há mais de um mês: ${antigo.length}`), el('ul', { class: 'prazos' }, antigo.map(linhaVence)))] : []));
  }

  // ---- lista e resultado ----
  function linhaItem(item, r) {
    const foto = item.anexos.find((a) => a.mini), v = Cade.vencimentos(item).map((x) => ({ ...x, faltam: Cade.faltam(x.data, hoje()) })).sort((a, b) => a.faltam - b.faltam)[0];
    const pe = [item.sugestao ? 'Para conferir' : item.nomeAuto && item.anexos.every((a) => a.leitura !== 'fila') && 'Toque para dar um nome', item.tipo !== 'outro' && TIPOS[item.tipo], item.anexos.length > 1 && quantos(item.anexos.length, 'arquivo', 'arquivos'), !foto && item.anexos.some((a) => a.tipo === 'application/pdf') && 'PDF', v && !item.dispensados.includes(v.data) && textoVence(v).toLowerCase()].filter(Boolean).join(', ');
    return el('li', null, el('button', { type: 'button', class: 'ficha item', 'data-id': item.id, onclick: () => verItem(item.id) },
      foto && el('img', { src: foto.mini, alt: '', class: 'mini' }),
      el('span', { class: 'corpo' }, el('span', { class: 'nome' }, r ? marcas(r.nome) : item.nome), item.lugar && el('span', { class: 'lugar' }, r ? marcas(r.lugar) : item.lugar),
        r?.trecho && el('span', { class: 'trecho' }, `${r.trecho.rotulo}: `, marcas(r.trecho.pedacos)), el('span', { class: 'pe' }, item.exemplo && 'Exemplo. ', pe))));
  }
  function mostrarLista() {
    const todos = ativos().sort((a, b) => b.criado - a.criado), s = $('lista');
    s.hidden = !todos.length;
    if (filtro && !todos.some((i) => i.tipo === filtro)) filtro = '';
    const foco = s.contains(document.activeElement) && document.activeElement.dataset.id;
    const l = todos.filter((i) => !filtro || i.tipo === filtro), usados = [...new Set(todos.map((i) => i.tipo))];
    const escolha = todos.length > 5 && usados.length > 1 && el('select', { 'aria-label': 'Mostrar só um tipo', id: 'filtro', onchange: (e) => { filtro = e.target.value; limite = 20; mostrarLista(); $('filtro')?.focus(); } }, el('option', { value: '' }, 'Tudo'), Object.keys(TIPOS).filter((t) => usados.includes(t)).map((t) => el('option', { value: t }, TIPOS[t])));
    if (escolha) escolha.value = filtro;
    s.replaceChildren(el('div', { class: 'cabeca' }, el('h2', { id: 't-lista', tabindex: '-1' }, `Guardados: ${todos.length}`), escolha), el('ul', { class: 'fichas' }, l.slice(0, limite).map((i) => linhaItem(i))), ...(l.length > limite ? [botao(`Mostrar mais ${Math.min(20, l.length - limite)}`, () => { limite += 20; mostrarLista(); })] : []));
    if (foco) s.querySelector(`[data-id="${foco}"]`)?.focus({ preventScroll: true });
  }
  /** Anotação escrita no campo de procurar: "passaporte: gaveta de cima". */
  function ofertaAnotar(t) {
    if (/^\s*(cad[eê]|onde|qual|quando)\b/i.test(t)) return null;
    const a = Cade.separar(t, hoje());
    return a.nome && (a.lugar || a.vence || a.semData) ? a : null;
  }
  async function anotar(a, id) {
    const dados = { nome: a.nome, lugar: a.lugar, vence: a.vence };
    const r = id ? await gravar(() => Banco.alterar(id, (i) => Cade.arrumarItem({ ...i, lugar: a.lugar || i.lugar, vence: a.vence || i.vence, mudado: Date.now() }))) : await gravar(() => Banco.criar(criarItem({ ...dados, tipo: a.lugar && !a.vence ? 'lugar' : 'outro' })));
    if (!r) return false;
    $('q').value = '';
    $('q').blur();
    mostrar();
    avisar(`${id ? 'Mudei' : 'Anotei'}: ${a.nome}${a.lugar ? ', ' + a.lugar.charAt(0).toLowerCase() + a.lugar.slice(1) : ''}${a.vence ? `, vence em ${br(a.vence)}` : ''}.`);
    pedirProtecao();
    return true;
  }
  const mesmo = (nome) => ativos().find((i) => !i.exemplo && Cade.mesmoNome(i.nome, nome));
  function mostrarResultado(t) {
    // uma foto lida ao fundo não apaga o que está sendo escrito aqui
    if (document.activeElement === $('achei') && $('resultado').dataset.t === t) return;
    $('resultado').dataset.t = t;
    const s = $('resultado'), { achados, parcial } = Cade.procurar(itens, t), a = ofertaAnotar(t), nos = [];
    if (a?.semData) nos.push(el('p', { class: 'nota alerta' }, 'Não entendi a data do vencimento. Escreva assim: ', el('strong', null, 'CNH vence 10/03/2027'), '.'));
    else if (a) {
      const m = mesmo(a.nome);
      nos.push(el('div', { class: 'ficha oferta' }, el('p', null, 'Anotar ', el('strong', null, a.nome), a.lugar && [': ', el('strong', null, a.lugar)], a.vence && [', vence em ', el('strong', null, br(a.vence))], '?'), m && el('p', { class: 'fraco' }, m.lugar ? `Hoje está anotado em: ${m.lugar}.` : 'Você já tem um item com esse nome.'),
        el('div', { class: 'linha' }, m && botao(a.lugar ? 'Mudar o lugar' : 'Mudar a data', () => anotar(a, m.id), 'principal'), botao(m ? 'Guardar como outro' : 'Guardar', () => anotar(a), m ? null : 'principal'))));
    }
    // anotação nova: um pedaço de palavra parecido só atrapalha
    if (achados.length && !(a && parcial)) {
      const [um, ...resto] = achados;
      if (parcial) nos.push(el('p', { class: 'fraco' }, 'Nenhum item tem todas essas palavras. Estes têm uma parte:'));
      nos.push(el('ul', { class: 'fichas' + (parcial ? '' : ' primeiro') }, linhaItem(um.item, um)));
      if (resto.length) nos.push(el('ul', { class: 'fichas', 'aria-label': 'Outros' }, resto.slice(0, 40).map((r) => linhaItem(r.item, r))));
      if (resto.length > 40) nos.push(el('p', { class: 'fraco' }, `E mais ${resto.length - 40}. Escreva outra palavra para apertar.`));
    } else if (!a) {
      const nome = Cade.separar(t.replace(/^\s*(cad[eê]|onde (est[aá]|guardei|coloquei|deixei|ficou))\s*/i, '').replace(/[?!.\s]+$/, ''), hoje()).nome || t.trim();
      const lugar = el('input', { type: 'text', id: 'achei', maxlength: 160, autocomplete: 'off', placeholder: 'gaveta, pasta, armário...' });
      nos.push(el('form', { class: 'ficha oferta', novalidate: true, onsubmit: (e) => { e.preventDefault(); if (!lugar.value.trim()) return lugar.focus(); anotar({ nome, lugar: lugar.value.trim(), vence: '' }); } }, el('p', null, 'Nada guardado com ', el('strong', null, t.trim()), '.'), el('label', { for: 'achei' }, 'Quando achar, anote onde está', lugar), el('div', { class: 'linha' }, el('button', { type: 'submit', class: 'principal' }, 'Guardar o lugar'))));
    }
    s.replaceChildren(...nos);
    clearTimeout(falar.t);
    falar.t = setTimeout(() => ($('fala').textContent = achados.length ? `${quantos(achados.length, 'item encontrado', 'itens encontrados')}. Primeiro: ${achados[0].item.nome}${achados[0].item.lugar ? ', em ' + achados[0].item.lugar : ''}` : 'Nada encontrado.'), 700);
  }
  const falar = {};

  // ---- avisos do alto ----
  let danificados = 0;
  function mostrarAvisos() {
    const nos = [], copia = Base.ler('cade:copia'), l = Cade.lembrarCopia({ itens, copia: copia && Number.isFinite(copia.quando) ? copia : null, adiado: +Base.ler('cade:depois', 0) || 0, agora: Date.now(), iphone: IPHONE });
    if (naMemoria) nos.push(el('p', { class: 'nota erro' }, 'Este navegador não está deixando guardar nada. O que você puser aqui some ao fechar a página. Saia da janela anônima ou libere os dados do site e recarregue.'));
    if (danificados) nos.push(el('p', { class: 'nota erro' }, `${quantos(danificados, 'item guardado está danificado e não aparece', 'itens guardados estão danificados e não aparecem')}. Os outros estão bem. Se você tem uma cópia, traga em "Cópia e segurança".`));
    if (ativos().some((i) => i.exemplo)) nos.push(el('div', { class: 'nota exemplo' }, el('span', null, 'Isto é um exemplo, com dados inventados. Procure:'), ...['passaporte', 'geladeira', 'pasta verde'].map((q) => botao(q, () => { $('q').value = q; mostrar(); scrollTo(0, 0); })), botao('Tirar o exemplo', tirarExemplo)));
    if (l && !naMemoria) nos.push(el('div', { class: 'nota copia' }, el('span', null, l.dias == null ? `Você ainda não tem cópia. Se o navegador for limpo, ${quantos(l.novos, 'item some', 'itens somem')}.` : `Faz ${quantos(l.dias, 'dia', 'dias')} da última cópia, e ${quantos(l.novos, 'item mudou', 'itens mudaram')} depois dela.`), botao('Baixar cópia', () => abrirCopia()), botao('Depois', () => { Base.guardar('cade:depois', Date.now() + 7 * 864e5); mostrarAvisos(); })));
    $('avisos').replaceChildren(...nos);
  }

  function mostrar() {
    const t = $('q').value, procurando = !!t.trim();
    $('limpar-q').hidden = !t;
    $('resultado').hidden = !procurando;
    $('casa').hidden = procurando;
    document.body.classList.toggle('procurando', procurando);
    mostrarAvisos();
    const tem = ativos().length > 0;
    $('comeco').hidden = tem || procurando;
    document.body.classList.toggle('tem', tem);
    $('exemplo').hidden = tem;
    if (procurando) mostrarResultado(t);
    else { $('resultado').replaceChildren(); $('fala').textContent = ''; }
    if (procurando) return; // o resto está escondido: digitar não refaz a tela inteira
    mostrarConferir(); mostrarVencem(); mostrarLista();
  }
  async function carregar() {
    const l = await Banco.listar(), bons = l.map(Cade.arrumarItem).filter(Boolean), antigos = new Map(itens.map((i) => [i.id, i]));
    danificados = l.length - bons.length;
    // o mesmo objeto continua, para o índice da procura não ser refeito
    itens = bons.map((i) => { const a = antigos.get(i.id); return a && JSON.stringify(a) === JSON.stringify(i) ? a : i; });
    mostrar();
  }

  // ---- janelas ----
  let aoFechar = null, sujo = null, aberto = '';
  function abrirJanela(titulo, ...dentro) {
    const topo = el('div', { class: 'janela-topo' }, el('h2', { id: 't-janela', tabindex: '-1' }, titulo), botao('Fechar', () => fecharJanela()));
    janela.replaceChildren(topo, el('div', { class: 'janela-corpo pilha' }, dentro));
    sujo = null;
    if (!janela.open) janela.showModal();
    janela.scrollTop = 0;
    $('t-janela').focus();
  }
  const podeFechar = () => !sujo?.() || confirm('Fechar sem guardar o que você mudou?');
  function fecharJanela(jaGuardou) { if (!jaGuardou && !podeFechar()) return; sujo = null; janela.close(); }
  janela.addEventListener('cancel', (e) => { if (e.target === janela && !podeFechar()) e.preventDefault(); });
  janela.addEventListener('close', () => {
    janela.replaceChildren(); aoFechar?.(); aoFechar = null;
    if (document.activeElement === document.body && aberto) document.querySelector(`main [data-id="${aberto}"]`)?.focus({ preventScroll: true });
    aberto = '';
  });
  janela.addEventListener('click', (e) => { if (e.target === janela) fecharJanela(); });

  const urls = new Set();
  const comUrl = (d) => { const u = URL.createObjectURL(new Blob([d.bytes], { type: MIDIA[d.tipo] ? d.tipo : 'application/octet-stream' })); urls.add(u); return u; };
  const nomeDe = (item, a, k = item.anexos.indexOf(a)) => Base.nomeArquivo(item.nome, 'cade') + (item.anexos.length > 1 ? '-' + (k + 1) : '') + '.' + (MIDIA[a.tipo] || 'bin');
  async function pegar(a) {
    const d = await Banco.arquivo(a.id).catch(() => null);
    if (!d) avisar('Este arquivo não está mais neste navegador. Se você tem uma cópia, traga em "Cópia e segurança".', [], 9000);
    return d;
  }
  async function baixarAnexo(item, a) { const d = await pegar(a); if (d) Base.baixar(nomeDe(item, a), new Blob([d.bytes], { type: MIDIA[a.tipo] ? a.tipo : 'application/octet-stream' })); }
  const dividir = () => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] }); } catch { return false; } };
  async function compartilhar(item) {
    const files = [];
    for (const [k, a] of item.anexos.entries()) { const d = await pegar(a); if (!d) return; files.push(new File([d.bytes], nomeDe(item, a, k), { type: a.tipo })); }
    if (!navigator.canShare?.({ files })) return avisar('Este navegador não deixa compartilhar este arquivo. Use Baixar.');
    try { await navigator.share({ files, title: item.nome }); } catch (e) { if (e?.name !== 'AbortError') avisar('Não deu para compartilhar. Use Baixar.'); }
  }

  const LEITURA = { fila: 'Ainda vou ler o texto desta foto.', vazia: 'Não achei texto nesta foto.', erro: 'Não consegui ler o texto desta foto.' };
  function verItem(id) {
    const item = itens.find((i) => i.id === id && !i.apagado);
    if (!item) return avisar('Este item não está mais aqui.');
    const vs = Cade.vencimentos(item).map((v) => ({ ...v, item, faltam: Cade.faltam(v.data, hoje()) }));
    const fatos = [['O que é', TIPOS[item.tipo]], item.valor != null && ['Valor', moeda(item.valor / 100)], item.compra && ['Compra', br(item.compra)], item.garantia && ['Garantia', quantos(item.garantia, 'mês', 'meses')]].filter(Boolean);
    const lidos = item.anexos.filter((a) => a.texto), semTexto = item.anexos.filter((a) => LEITURA[a.leitura] && a.leitura !== 'nao');
    const fotos = item.anexos.map((a, k) => (a.mini ? el('button', { type: 'button', class: 'foto', 'aria-label': `Ver foto ${k + 1} grande`, onclick: () => abrirVisor(id, a.id) }, el('img', { src: a.mini, alt: '', 'data-anexo': a.id }))
      : el('div', { class: 'arquivo' }, el('span', null, a.nome || 'Arquivo', el('small', null, ` ${MIDIA[a.tipo]?.toUpperCase() || ''} ${tamanho(a.tamanho)}`)), botao('Baixar', () => baixarAnexo(item, a)))));
    const mais = el('input', { type: 'file', accept: 'image/*,application/pdf', multiple: true, 'aria-label': 'Acrescentar foto ou PDF', hidden: true, onchange: (e) => { const l = [...e.target.files]; receber(l, id); } });
    abrirJanela(item.nome,
      item.lugar ? el('div', { class: 'onde' }, el('span', { class: 'fraco' }, 'Está em'), el('p', { class: 'numerao' }, item.lugar)) : el('div', { class: 'linha' }, el('span', { class: 'fraco' }, 'Você não disse onde está.'), botao('Dizer onde', () => editar(id, 'lugar'))),
      fotos.length > 0 && el('div', { class: 'fotos' + (item.anexos.filter((a) => a.mini).length === 1 ? ' uma' : '') }, fotos),
      vs.length > 0 && el('ul', { class: 'prazos' }, vs.map((v) => { const l = linhaVence(v); l.querySelector('.elo').remove(); if (v.faltam < 0 && item.dispensados.includes(v.data)) l.querySelector('button').remove(); return l; })),
      el('dl', { class: 'fatos' }, fatos.map(([r, v]) => el('div', null, el('dt', null, r), el('dd', null, v)))),
      item.nota && el('p', { class: 'anotado' }, item.nota),
      el('div', { class: 'linha' }, botao('Editar', () => editar(id), 'principal'), item.anexos.length > 0 && dividir() && botao('Compartilhar', () => compartilhar(item)), item.anexos.some((a) => a.mini) && botao(item.anexos.length > 1 ? 'Baixar todas' : 'Baixar foto', async () => { for (const a of item.anexos) await baixarAnexo(item, a); }), botao('Acrescentar foto', () => mais.click()), mais, botao('Excluir', () => excluir(item), 'perigo')),
      lidos.length > 0 && el('details', null, el('summary', null, 'Texto lido na foto'), el('p', { class: 'fraco' }, 'Serve para a procura e pode ter erro.'), lidos.map((a) => el('pre', { tabindex: '0' }, a.texto))),
      semTexto.map((a) => el('p', { class: 'fraco linha' }, LEITURA[a.leitura], ' ', a.leitura === 'erro' && botao('Ler de novo', async () => { semLeitor = ''; await gravar(() => mudarAnexo(id, a.id, { leitura: 'fila', tentou: 0 })); verItem(id); lerFila(); }))),
      el('p', { class: 'fraco' }, `Guardado em ${dataHora(item.criado)}.`));
    // a miniatura aparece na hora; a foto de verdade entra em seguida
    for (const img of janela.querySelectorAll('[data-anexo]')) Banco.arquivo(img.dataset.anexo).then((d) => { if (d && img.isConnected) img.src = comUrl(d); }).catch(() => {});
    aoFechar = soltarUrls;
    aberto = id;
  }
  const soltarUrls = () => { if (!visor.open) { for (const u of urls) URL.revokeObjectURL(u); urls.clear(); } };

  function editar(id, foco) {
    const item = id ? itens.find((i) => i.id === id) : null, base = item ? { ...item, ...(item.sugestao || {}) } : { tipo: 'lugar' };
    const cs = Object.fromEntries(['nome', 'lugar', 'vence', 'tipo', 'compra', 'garantia', 'valor', 'nota'].map((k) => [k, campo(k, base[k])]));
    if (item?.nomeAuto && !item.sugestao?.nome) { cs.nome.c.value = ''; cs.nome.c.placeholder = item.nome; }
    const ate = el('p', { class: 'fraco', role: 'status' }), contar = () => { const m = +cs.garantia.c.value, d = cs.compra.c.value; ate.textContent = Cade.eData(d) && Number.isInteger(m) && m >= 1 && m <= 240 ? `Garantia até ${br(Cade.somarMeses(d, m))}.` : ''; };
    cs.garantia.c.addEventListener('input', contar); cs.compra.c.addEventListener('input', contar);
    contar();
    const lista = Object.values(cs), inicio = lista.map((c) => c.c.value).join('\u0001');
    const guardar = async (porCima) => {
      if (item && !cs.nome.c.value.trim()) cs.nome.c.value = item.nome;
      const v = lerCampos(lista);
      if (!v) return;
      if (!item) { if (await gravar(() => Banco.criar(criarItem(v)))) { fecharJanela(true); avisar('Guardado.'); pedirProtecao(); } return; }
      let outra = false;
      const r = await gravar(() => Banco.alterar(id, (i) => { if (i.apagado || (i.mudado !== item.mudado && porCima !== true)) { outra = true; return null; } return Cade.arrumarItem({ ...i, ...v, nomeAuto: i.nomeAuto && v.nome === i.nome, sugestao: item.sugestao ? null : Cade.juntarSugestao({ ...i, ...v, nomeAuto: false }, {}), mudado: Date.now() }); }));
      if (outra) { conflito.hidden = false; conflito.scrollIntoView({ block: 'nearest' }); return; }
      if (r) { verItem(id); avisar('Guardado.'); }
    };
    const conflito = el('div', { class: 'nota alerta', role: 'alert', hidden: true }, el('p', null, 'Este item mudou em outra aba depois que você abriu.'), el('div', { class: 'linha' }, botao('Guardar o meu', () => guardar(true)), botao('Ver como está agora', () => verItem(id))));
    abrirJanela(item ? 'Editar' : 'Anotar um lugar', el('form', { class: 'pilha', novalidate: true, onsubmit: (e) => { e.preventDefault(); guardar(); } },
      item?.sugestao && el('p', { class: 'nota' }, 'Preenchi com o que li na foto. Confira antes de guardar.'),
      cs.nome.no, cs.lugar.no, el('div', { class: 'campos' }, cs.vence.no, cs.tipo.no),
      el('details', { open: !!(base.compra || base.garantia || base.valor || ['nota', 'garantia'].includes(base.tipo)) }, el('summary', null, 'Compra e garantia'), el('div', { class: 'campos tres' }, cs.compra.no, cs.garantia.no, cs.valor.no), ate),
      el('details', { open: !!base.nota }, el('summary', null, 'Anotação'), cs.nota.no), conflito,
      el('div', { class: 'linha' }, el('button', { type: 'submit', class: 'principal' }, 'Guardar'), botao('Cancelar', () => (item ? podeFechar() && verItem(id) : fecharJanela())))));
    sujo = () => lista.map((c) => c.c.value).join('\u0001') !== inicio;
    if (foco || !item) cs[foco || 'nome'].c.focus(); // ao editar, o teclado do celular não sobe sozinho
  }

  async function excluir(item) {
    if (!(await gravar(() => Banco.alterar(item.id, (i) => ({ ...i, apagado: Date.now() }))))) return;
    fecharJanela(true);
    const t = setTimeout(() => Banco.expurgar(item.id).catch(() => {}), 13000);
    avisar(`Excluí ${item.nome}.`, [['Desfazer', () => { clearTimeout(t); gravar(() => Banco.alterar(item.id, (i) => ({ ...i, apagado: 0 }))).then((r) => r && avisar('Voltou.')); }]]);
  }

  // ---- foto grande ----
  async function abrirVisor(id, anexoId) {
    const item = itens.find((i) => i.id === id), fotos = item?.anexos.filter((a) => a.mini) || [], k = fotos.findIndex((a) => a.id === anexoId), a = fotos[k];
    if (!a) return;
    const d = await pegar(a);
    if (!d) return;
    const img = el('img', { alt: `Foto de ${item.nome}`, draggable: 'false' }), area = el('div', { class: 'visor-area', tabindex: '0', role: 'group', 'aria-label': 'Foto. Use os botões de mais e menos para o zoom e as setas para andar.' }, img);
    let z = 1, base = 0;
    const medir = () => { base = Math.min(area.clientWidth / img.naturalWidth, area.clientHeight / img.naturalHeight) * img.naturalWidth || 0; };
    function zoom(novo, x, y) {
      const q = area.getBoundingClientRect();
      x ??= q.left + q.width / 2; y ??= q.top + q.height / 2;
      const r = img.getBoundingClientRect(), px = (x - r.left) / r.width, py = (y - r.top) / r.height;
      z = Math.min(8, Math.max(1, novo));
      img.style.width = base * z + 'px';
      const s = img.getBoundingClientRect();
      area.scrollLeft += s.left + px * s.width - x; area.scrollTop += s.top + py * s.height - y;
      menos.disabled = z <= 1; maisZ.disabled = z >= 8;
    }
    const menos = botao('Menos', () => zoom(z / 1.6)), maisZ = botao('Mais', () => zoom(z * 1.6)), ir = (n) => abrirVisor(id, fotos[(k + n + fotos.length) % fotos.length].id);
    visor.replaceChildren(area, el('div', { class: 'visor-pe' }, botao('Fechar', () => visor.close(), 'principal'), menos, maisZ, botao('Girar', () => girar(item.id, a.id)), fotos.length > 1 && [botao('Anterior', () => ir(-1)), el('span', null, `${k + 1} de ${fotos.length}`), botao('Próxima', () => ir(1))], botao('Baixar', () => baixarAnexo(item, a)),
      item.anexos.length > 1 && botao('Excluir esta foto', () => { if (confirm('Excluir esta foto do item? Não dá para desfazer.')) gravar(() => Banco.alterar(id, (i) => ({ ...i, anexos: i.anexos.filter((x) => x.id !== a.id), mudado: Date.now() }), { tirar: [a.id] })).then((r) => { if (r) { visor.close(); if (janela.open) verItem(id); } }); }, 'perigo')));
    if (!visor.open) visor.showModal();
    img.src = comUrl(d);
    try { await img.decode(); } catch { visor.close(); return avisar('Esta foto está estragada e não abre.'); }
    medir(); zoom(1);
    new ResizeObserver(() => { const antes = base; medir(); if (base !== antes) zoom(z); }).observe(area);
    // dois dedos: o navegador não faz zoom dentro da caixa, então a conta é aqui
    let dist = 0, z0 = 1;
    const vao = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    area.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { dist = vao(e.touches); z0 = z; } }, { passive: true });
    area.addEventListener('touchmove', (e) => { if (e.touches.length !== 2 || !dist) return; e.preventDefault(); const t = e.touches; zoom((z0 * vao(t)) / dist, (t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2); }, { passive: false });
    area.addEventListener('touchend', () => (dist = 0));
    area.addEventListener('dblclick', (e) => zoom(z > 1.2 ? 1 : 2.6, e.clientX, e.clientY));
    area.addEventListener('wheel', (e) => { if (!e.ctrlKey && z <= 1 && e.deltaY > 0) return; if (e.ctrlKey || z <= 1) { e.preventDefault(); zoom(z * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); } }, { passive: false });
    let puxa = null;
    area.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { puxa = { x: e.clientX + area.scrollLeft, y: e.clientY + area.scrollTop }; area.setPointerCapture(e.pointerId); } });
    area.addEventListener('pointermove', (e) => { if (puxa) { area.scrollLeft = puxa.x - e.clientX; area.scrollTop = puxa.y - e.clientY; } });
    area.addEventListener('pointerup', () => (puxa = null));
    area.addEventListener('keydown', (e) => { if (e.key === '+' || e.key === '=') zoom(z * 1.6); else if (e.key === '-') zoom(z / 1.6); });
    area.focus();
  }
  visor.addEventListener('close', () => { visor.replaceChildren(); if (!janela.open) soltarUrls(); });
  async function girar(id, anexo) {
    const d = await Banco.arquivo(anexo), a = d && await abrirImagem(new Blob([d.bytes], { type: d.tipo }));
    if (!a) return avisar('Não consegui girar esta foto.');
    try {
      const c = document.createElement('canvas');
      c.width = a.h; c.height = a.w;
      const x = c.getContext('2d');
      x.translate(a.h, 0); x.rotate(Math.PI / 2); x.drawImage(a.img, 0, 0);
      const b = await emJpeg(c, 0.9), v = await abrirImagem(b), mini = miniatura(v.img, v.w, v.h), bytes = await b.arrayBuffer();
      v.soltar();
      if (await gravar(() => Banco.alterar(id, (i) => { const k = i.anexos.find((y) => y.id === anexo); if (!k) return null; Object.assign(k, { tipo: 'image/jpeg', tamanho: bytes.byteLength, mini, leitura: 'fila', tentou: 0, texto: '' }); i.mudado = Date.now(); return Cade.arrumarItem(i); }, { por: [{ id: anexo, bytes, tipo: 'image/jpeg' }] }))) { if (janela.open) verItem(id); await abrirVisor(id, anexo); lerFila(); }
    } catch (e) { avisar(porque(e)); } finally { a.soltar(); }
  }

  // ---- cópia e segurança ----
  let protegido = null;
  async function pedirProtecao() { if (naMemoria || !navigator.storage?.persist || !ativos().some((i) => !i.exemplo)) return; try { protegido = await navigator.storage.persist(); } catch { protegido = null; } }
  async function abrirCopia() {
    const seus = ativos().filter((i) => !i.exemplo), copia = Base.ler('cade:copia'), usado = seus.reduce((s, i) => s + i.anexos.reduce((t, a) => t + a.tamanho, 0), 0);
    const estado = el('p', { class: 'fraco', role: 'status' }), espaco = el('p', null, `Suas fotos e arquivos: ${seus.some((i) => i.anexos.length) ? tamanho(usado) : 'nenhum'}.`), protecao = el('p', null, '');
    const s1 = el('input', { type: 'password', id: 'senha1', autocomplete: 'new-password', maxlength: 200 }), s2 = el('input', { type: 'password', id: 'senha2', autocomplete: 'new-password', maxlength: 200 }), erro = el('span', { class: 'erro-campo', id: 'senha-erro', role: 'alert' });
    const quer = el('input', { type: 'checkbox', id: 'com-senha', onchange: () => { caixa.hidden = !quer.checked; semS.hidden = quer.checked; if (quer.checked) s1.focus(); } });
    const caixa = el('div', { hidden: true, class: 'pilha' }, el('div', { class: 'campos' }, el('label', { for: 'senha1' }, 'Senha', s1), el('label', { for: 'senha2' }, 'A mesma senha de novo', s2)), erro, el('p', { class: 'nota alerta' }, 'Anote a senha em outro lugar. Se você esquecer, ninguém abre esta cópia: não existe recuperação.'));
    const semS = el('p', { class: 'fraco' }, 'Sem senha, quem pegar o arquivo abre suas fotos.');
    const baixar = botao('Baixar cópia', async () => {
      const senha = quer.checked ? s1.value : '';
      erro.textContent = ''; s1.removeAttribute('aria-invalid'); s2.removeAttribute('aria-invalid');
      const reclamar = (c, m) => { erro.textContent = m; c.setAttribute('aria-invalid', 'true'); c.setAttribute('aria-describedby', 'senha-erro'); c.focus(); };
      if (quer.checked && senha.length < Copia.SENHA_MIN) return reclamar(s1, `Use pelo menos ${Copia.SENHA_MIN} letras ou números. Uma frase é melhor.`);
      if (quer.checked && senha !== s2.value) return reclamar(s2, 'As duas senhas estão diferentes.');
      baixar.disabled = true;
      try {
        const agora = Date.now(), r = await Copia.montar({ itens: seus, senha, agora, lerArquivo: async (id) => (await Banco.arquivo(id))?.bytes || null, aoAndar: (p) => (estado.textContent = `Juntando: ${Math.round(p * 100)}%`) });
        Base.baixar(`cade-${hoje()}.cade`, r.blob);
        Base.guardar('cade:copia', { quando: agora, itens: r.itens });
        s1.value = s2.value = '';
        estado.textContent = `Cópia pronta com ${quantos(r.itens, 'item', 'itens')} e ${quantos(r.arquivos, 'arquivo', 'arquivos')}, ${tamanho(r.blob.size)}. Confira se ela está nos downloads e leve para outro lugar, como o computador ou a nuvem.${r.faltando ? ` ${quantos(r.faltando, 'arquivo já não estava', 'arquivos já não estavam')} neste navegador.` : ''}`;
        mostrarAvisos();
      } catch (e) { estado.textContent = e?.codigo ? e.message : 'Não deu para montar a cópia. Feche outras abas e tente de novo.'; } finally { baixar.disabled = false; }
    }, 'principal');
    baixar.disabled = !seus.length;
    abrirJanela('Cópia e segurança',
      el('section', null, el('h3', null, 'Baixar cópia'), el('p', null, copia?.quando ? `Última cópia: ${dataHora(copia.quando)}, com ${quantos(copia.itens, 'item', 'itens')}.` : 'Você ainda não baixou nenhuma cópia.', ' O arquivo leva tudo: anotações, fotos e PDF.'),
        Copia.temSenha() ? el('label', { class: 'marca', for: 'com-senha' }, quer, 'Proteger com senha') : el('p', { class: 'nota alerta' }, 'Neste endereço o navegador não deixa usar senha. Abra pelo endereço https.'), semS, caixa, el('div', { class: 'linha' }, baixar, !seus.length && el('span', { class: 'fraco' }, 'Guarde alguma coisa sua primeiro.')), estado),
      el('section', null, el('h3', null, 'Trazer cópia'), el('p', null, 'Junta a cópia com o que já está aqui. Nada do que você tem é apagado.'), botao('Escolher a cópia', () => $('f-copia').click())),
      el('section', null, el('h3', null, 'O que você precisa saber'), el('ul', { class: 'simples' },
        el('li', null, 'As fotos ficam neste navegador, sem senha. Quem usa este aparelho desbloqueado pode abrir.'),
        el('li', null, 'Limpar os dados do navegador ou desinstalar ele apaga tudo. Só a cópia traz de volta.'),
        el('li', { class: IPHONE ? 'forte' : null }, 'No iPhone e no iPad, o Safari pode apagar o que um site guardou se você ficar cerca de uma semana sem abrir ele. Ponha o Cadê? na Tela de Início antes de começar a usar e baixe cópia sempre.')), espaco, protecao),
      el('section', { class: 'linha' }, !ativos().some((i) => i.exemplo) && botao('Mostrar o exemplo', () => { fecharJanela(true); porExemplo(); }), botao('Apagar tudo', async () => {
        const n = seus.length;
        if (!confirm(n ? `Apagar ${quantos(n, 'item', 'itens')} e todas as fotos deste navegador? Não dá para desfazer.${copia?.quando ? '' : ' Você não tem cópia.'}` : 'Apagar tudo o que está guardado aqui?')) return;
        if (globalThis.Ocr) Ocr.soltar();
        if (await gravar(() => Banco.limpar())) { for (const c of ['copia', 'depois', 'antes']) Base.esquecer('cade:' + c); fecharJanela(true); mostrar(); avisar('Apaguei tudo.'); }
      }, 'perigo')));
    try {
      const e = await navigator.storage?.estimate?.();
      if (e?.usage != null && e.quota) espaco.append(` Este endereço, com as outras ferramentas, usa ${tamanho(e.usage)} de cerca de ${tamanho(e.quota)} liberados.`);
      const p = (await navigator.storage?.persisted?.()) ?? protegido, dizer = (v) => (v ? 'Proteção contra limpeza automática: ligada. O navegador só apaga se você mandar.' : 'Proteção contra limpeza automática: o navegador não ligou. Se faltar espaço no aparelho, ele pode apagar sozinho. Mais um motivo para a cópia.');
      protecao.textContent = dizer(p);
      if (!p && navigator.storage?.persist) protecao.append(' ', botao('Pedir proteção', async () => { const r = await navigator.storage.persist().catch(() => false); protecao.textContent = r ? dizer(true) : dizer(false) + ' Pedi agora e ele negou.'; }));
    } catch { protecao.textContent = 'Este navegador não diz quanto espaço resta.'; }
  }

  async function trazer(blob) {
    let cab;
    const estado = el('p', { role: 'status' }), pe = el('div', { class: 'pilha' });
    const erroAlto = (e) => abrirJanela('Trazer cópia', el('p', { class: 'nota erro', role: 'alert' }, e?.codigo ? e.message : 'Não consegui ler o arquivo. Baixe ele para o aparelho e tente de novo.'), botao('Escolher outro arquivo', () => $('f-copia').click()));
    try { cab = await Copia.cabecalho(blob); } catch (e) { return erroAlto(e); }
    const conferir = async (senha) => {
      const c = await Copia.abrir(blob, senha, (p) => (estado.textContent = `Conferindo: ${Math.round(p * 100)}%`)), d = Copia.comparar(c.itens, itens);
      // item igual com foto que sumiu daqui: vem de novo da cópia
      const ha = await Banco.tem(itens.flatMap((i) => i.anexos.map((a) => a.id))), faltaFoto = (i) => { const m = itens.find((x) => x.id === i.id); return m.anexos.length < i.anexos.length || m.anexos.some((a) => !ha.has(a.id)); };
      const refazer = d.iguais.filter(faltaFoto);
      d.iguais = d.iguais.filter((i) => !refazer.includes(i));
      estado.textContent = '';
      const entrar = async (modo) => {
        pe.replaceChildren();
        const l = [...d.novos, ...refazer, ...(modo === 'copia' ? d.diferentes : [])];
        let n = 0, faltou = 0;
        gravando++;
        try {
          for (const i of l) {
            // identificador novo para cada foto: um arquivo de fora nunca escreve por cima de uma foto daqui
            const por = [], anexos = [];
            for (const a of i.anexos) { const b = await c.ler(a.id), id = novoId(); if (b) por.push({ id, bytes: b, tipo: a.tipo }); else faltou++; anexos.push({ ...a, id, tamanho: b ? b.byteLength : 0 }); }
            const novo = Cade.arrumarItem({ ...i, anexos, exemplo: false, apagado: 0 }), velho = itens.find((x) => x.id === i.id);
            await Banco.criar(novo, por, velho?.anexos.map((a) => a.id));
            estado.textContent = `Trazendo ${++n} de ${l.length}`;
          }
          await carregar(); pedirProtecao();
          estado.textContent = `Pronto: ${quantos(n, 'item veio', 'itens vieram')} da cópia.${faltou ? ` ${quantos(faltou, 'arquivo não estava', 'arquivos não estavam')} nela.` : ''}`;
          pe.replaceChildren(botao('Ver meus itens', () => fecharJanela(true), 'principal'));
          lerFila();
        } catch (e) { await carregar().catch(() => {}); estado.textContent = `${n ? `${quantos(n, 'item entrou', 'itens entraram')} e parou. ` : ''}${porque(e)} Trazer de novo continua de onde parou.`; } finally { gravando--; }
      };
      const linhas = [`${quantos(d.novos.length, 'item novo', 'itens novos')} para trazer.`, refazer.length && `${quantos(refazer.length, 'item daqui perdeu foto ou arquivo e volta', 'itens daqui perderam foto ou arquivo e voltam')} da cópia.`, d.iguais.length && `${quantos(d.iguais.length, 'já está igual aqui', 'já estão iguais aqui')}.`, d.diferentes.length && `${quantos(d.diferentes.length, 'existe aqui com outra versão', 'existem aqui com outra versão')}: ${d.diferentes.slice(0, 4).map((i) => i.nome).join(', ')}${d.diferentes.length > 4 ? '...' : ''}.`, c.recusados && `${quantos(c.recusados, 'veio estragado e fica', 'vieram estragados e ficam')} de fora.`].filter(Boolean);
      pe.replaceChildren(el('p', null, `Cópia de ${dataHora(c.criado)}, conferida inteira.`), el('ul', { class: 'simples' }, linhas.map((t) => el('li', null, t))), el('div', { class: 'linha' },
        d.diferentes.length ? [botao('Trazer e manter as versões daqui', () => entrar('daqui'), 'principal'), botao('Trazer e trocar as daqui pelas da cópia', () => entrar('copia'))] : d.novos.length + refazer.length ? botao(`Trazer ${quantos(d.novos.length + refazer.length, 'item', 'itens')}`, () => entrar('daqui'), 'principal') : botao('Fechar', () => fecharJanela(true), 'principal')));
    };
    if (!cab.cifra) { abrirJanela('Trazer cópia', estado, pe); return conferir('').catch(erroAlto); }
    const s = el('input', { type: 'password', id: 'senha-abrir', autocomplete: 'current-password', maxlength: 200 }), erro = el('span', { class: 'erro-campo', id: 'senha-abrir-erro', role: 'alert' }), abre = el('button', { type: 'submit', class: 'principal' }, 'Abrir a cópia');
    abrirJanela('Trazer cópia', el('form', { class: 'pilha', novalidate: true, onsubmit: async (e) => {
      e.preventDefault(); erro.textContent = ''; s.removeAttribute('aria-invalid'); abre.disabled = true; estado.textContent = 'Conferindo a senha...';
      try { await conferir(s.value); e.target.remove(); } catch (x) { estado.textContent = ''; if (x?.codigo !== 'senha') return erroAlto(x); erro.textContent = x.message; s.setAttribute('aria-invalid', 'true'); s.setAttribute('aria-describedby', 'senha-abrir-erro'); s.select(); } finally { abre.disabled = false; }
    } }, el('label', { for: 'senha-abrir' }, 'Senha desta cópia', s, erro), el('div', { class: 'linha' }, abre)), estado, pe);
    s.focus();
  }

  // ---- exemplo ----
  async function porExemplo() {
    if (ativos().some((i) => i.exemplo)) return;
    $('exemplo').disabled = true;
    const l = await Exemplo(hoje(), preparar).catch(() => null);
    $('exemplo').disabled = false;
    if (!l) return avisar('Não deu para montar o exemplo neste navegador.');
    await gravar(async () => { for (const { item, arquivos } of l) await Banco.criar(item, arquivos); });
    $('q').value = '';
    mostrar();
    scrollTo(0, 0);
    lerFila();
  }
  const tirarExemplo = () => gravar(() => Banco.apagar(itens.filter((i) => i.exemplo))).then((r) => { if (r) { $('q').value = ''; mostrar(); avisar('Tirei o exemplo. O que é seu continua.'); } });

  // ---- ligações ----
  $('q').addEventListener('input', () => mostrar());
  $('procura').addEventListener('submit', (e) => { e.preventDefault(); const a = $('q').value.includes(':') && ofertaAnotar($('q').value); if (a && !a.semData && !mesmo(a.nome)) anotar(a); else $('q').blur(); });
  $('limpar-q').addEventListener('click', () => { $('q').value = ''; mostrar(); $('q').focus(); });
  $('b-foto').addEventListener('click', () => $('f-foto').click());
  $('b-arquivo').addEventListener('click', () => $('f-arquivo').click());
  $('b-anotar').addEventListener('click', () => editar(null));
  for (const id of ['f-foto', 'f-arquivo']) $(id).addEventListener('change', (e) => { const l = [...e.target.files]; e.target.value = ''; receber(l); });
  $('f-copia').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) trazer(f); });
  $('abrir-copia').addEventListener('click', abrirCopia);
  $('exemplo').addEventListener('click', porExemplo);
  document.addEventListener('paste', (e) => { const l = [...(e.clipboardData?.files || [])]; if (l.length && !janela.open && !visor.open) { e.preventDefault(); receber(l); } });
  document.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', (e) => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); if (!janela.open && !visor.open) receber(e.dataTransfer.files); });
  let espera;
  addEventListener('storage', (e) => { if (e.key === '30f:cade:pulso') { clearTimeout(espera); espera = setTimeout(() => carregar().then(lerFila).catch(() => {}), 200); } });
  addEventListener('online', () => { if (globalThis.Ocr) return; semLeitor = ''; lerFila(); });
  // de um dia para o outro com a aba aberta, os prazos mudam
  let dia = hoje();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dia !== hoje()) { dia = hoje(); mostrar(); } });

  (async () => {
    if (NA_REDE) {
      document.head.append(el('link', { rel: 'manifest', href: 'manifesto.webmanifest' }), el('link', { rel: 'apple-touch-icon', href: 'icone.png' }));
      navigator.serviceWorker?.register('sw.js').catch(() => { /* sem isso ela só não abre sem sinal */ });
    }
    naMemoria = (await Banco.abrir()).memoria;
    try { await carregar(); } catch { avisar('Não consegui ler o que está guardado. Recarregue a página.', [], 20000); return; }
    for (const i of itens) if (i.apagado && i.apagado < Date.now() - 60000) Banco.expurgar(i.id).catch(() => {});
    lerFila();
  })();
})();
