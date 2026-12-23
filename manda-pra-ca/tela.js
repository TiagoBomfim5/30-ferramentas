(function () {
  'use strict';
  const { el, $ } = Base, E = Entende, L = Lista;
  const CHAVE = 'manda', RASCUNHO = 'manda:rascunho', ESTRAGADO = 'manda:estragado', MERCADO = 'mercado:entrada', NA_WEB = /^https?:$/.test(location.protocol);
  const FRASE = 'quinta tem dentista às 3, comprar gás, ligar pra escola amanhã de manhã e pagar a internet até dia 10 de 129,90';
  const agora = () => new Date(), p2 = (n) => String(n).padStart(2, '0');
  const isoDe = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, hoje = () => isoDe(agora());
  const plural = (n, um, mais) => `${n} ${n === 1 ? um : mais}`;
  const TIPO = { compromisso: 'Compromisso', tarefa: 'Tarefa', compra: 'Compra', conta: 'Conta' };

  // ---- guardar ----
  let estado, exemplo = false, soMemoria = false, travado = '', estragou = false, diaDesenhado = '';
  /** ultimo: a frase que acabou de ser separada. aberto: item em edição, com o formulário que está na tela. */
  let ultimo = null, aberto = null, limiteFeitos = 20, feitosAbertos = false;

  function lerGuardado() {
    let bruto = null;
    try { bruto = localStorage.getItem('30f:' + CHAVE); } catch { soMemoria = true; }
    if (!bruto) return L.vazio();
    let r;
    try { r = L.conferir(JSON.parse(bruto)); } catch { r = { ok: false }; }
    if (r.ok && !r.perdidos) return L.emDia(r.estado, hoje());
    if (r.novo) { travado = 'Sua lista ' + r.motivo + '. Atualize a página. Até lá, nada é gravado por cima.'; return L.vazio(); }
    // O texto original fica à parte antes de qualquer gravação por cima.
    const novo = r.ok ? r.estado : L.vazio(), partes = Base.ler(ESTRAGADO, []);
    if (Base.guardar(ESTRAGADO, [...(Array.isArray(partes) ? partes : []), bruto].slice(-5))) { estragou = true; Base.guardar(CHAVE, novo); } else travado = 'Uma parte da sua lista está ilegível e não há espaço para separar o original. Baixe o original antes de continuar.';
    return novo;
  }
  /** Lê o que está guardado agora (outra aba pode ter mexido), muda, grava e oferece desfazer. fn devolve null se o item sumiu. */
  function mudar(fn, recado, aoDesfazer) {
    if (travado && !exemplo) { avisar('A lista está travada. Veja o aviso no alto da página.'); return false; }
    const antes = exemplo || soMemoria ? estado : lerGuardado(), depois = fn(antes);
    if (!depois) { estado = antes; desenhar(); avisar('Este item mudou em outra aba. Atualizei a tela.'); return false; }
    if (depois.itens.length > L.MAX_ITENS) { avisar(`A lista chegou ao limite de ${L.MAX_ITENS} itens. Apague os feitos para abrir espaço.`); return false; }
    depois.mudancas = antes.mudancas + 1;
    const era = new Map(antes.itens.map((i) => [i.id, i])), ficou = new Map(depois.itens.map((i) => [i.id, i]));
    const volta = [...new Set([...era.keys(), ...ficou.keys()])].filter((id) => era.get(id) !== ficou.get(id)).map((id) => [id, era.get(id) || null]);
    estado = depois;
    if (!exemplo && !Base.guardar(CHAVE, depois)) soMemoria = true;
    desenhar();
    if (recado) avisar(recado, volta.length && (() => {
      const m = new Map(volta);
      if (mudar((e) => ({ ...e, itens: [...e.itens.filter((i) => !m.has(i.id)), ...volta.map(([, i]) => i).filter(Boolean)] }))) { avisar('Desfeito.'); aoDesfazer?.(); }
    }));
    return true;
  }
  const trocar = (id, muda) => (e) => (e.itens.some((i) => i.id === id) ? { ...e, itens: e.itens.map((i) => (i.id === id ? muda(i) : i)) } : null);

  let relogio;
  function avisar(texto, desfazer) {
    let r = $('aviso');
    if (!r) document.body.append((r = el('div', { class: 'recado acao', role: 'status', id: 'aviso' })));
    clearTimeout(relogio);
    const some = () => { if (r.contains(document.activeElement)) relogio = setTimeout(some, 3000); else r.hidden = true; };
    r.replaceChildren(el('span', null, texto), desfazer ? el('button', { type: 'button', id: 'desfazer', onclick: () => { r.hidden = true; desfazer(); } }, 'Desfazer') : '');
    r.hidden = false;
    relogio = setTimeout(some, desfazer ? 9000 : 5000);
  }

  // ---- separar ----
  const campo = $('fala');
  function erroFala(t) { $('fala-erro').textContent = t || ''; $('fala-erro').hidden = !t; if (t) campo.setAttribute('aria-invalid', 'true'); else campo.removeAttribute('aria-invalid'); }
  function separar(texto) {
    const d = agora();
    erroFala('');
    if (!texto.trim()) { erroFala('Escreva ou fale alguma coisa primeiro.'); campo.focus(); return; }
    const r = E.entender(texto, { hoje: isoDe(d), minutos: d.getHours() * 60 + d.getMinutes() });
    if (!r.itens.length) { erroFala('Não achei nada para guardar nessa frase. Diga o que precisa fazer, comprar ou pagar.'); campo.focus(); return; }
    const itens = r.itens.map((i, k) => L.criar(i, d.getTime() + k)), anterior = ultimo;
    ultimo = { texto: r.texto, fora: r.fora, ids: itens.map((i) => i.id), cortes: r.itens.map((i, k) => ({ de: i.de, ate: i.ate, id: itens[k].id })) };
    aberto = null;
    const foi = mudar((e) => ({ ...e, itens: [...e.itens, ...itens] }), `${plural(itens.length, 'item guardado', 'itens guardados')}.`, () => { ultimo = null; campo.value = campo.value ? texto + '\n' + campo.value : texto; rascunhar(); desenhar(); campo.focus(); });
    if (!foi) { ultimo = anterior; return; }
    campo.value = ''; rascunhar(); fecharFoto();
    $('novo').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    $('voz').textContent = `Separei ${plural(itens.length, 'item', 'itens')}: ` + itens.map((i) => `${TIPO[i.tipo]}, ${i.titulo}`).join('; ');
  }
  const rascunhar = () => { if (!exemplo) campo.value.trim() ? Base.guardar(RASCUNHO, campo.value) : Base.esquecer(RASCUNHO); };
  $('entrada').addEventListener('submit', (e) => { e.preventDefault(); pararVoz(); separar(campo.value); });
  campo.addEventListener('input', () => { erroFala(''); rascunhar(); });
  campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('entrada').requestSubmit(); } });

  // ---- falar ----
  const Voz = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
  let ouvindo = null;
  const DICA_VOZ = 'Ao falar, o navegador pode mandar sua voz ao serviço dele para virar texto.';
  /** Com a lista já em uso, a dica encolhe para o Hoje caber na primeira tela. */
  const dica = () => { const cheia = estado.itens.length > 0; campo.classList.toggle('baixo', cheia); campo.rows = cheia ? 2 : 3; if (!ouvindo) $('dica').textContent = !Voz ? 'Para ditar, use o microfone do teclado do celular.' : cheia ? 'Falar usa o serviço de voz do navegador.' : DICA_VOZ + ' Se preferir, use o microfone do teclado.'; };
  $('falar').hidden = !Voz;
  function pararVoz() { if (ouvindo) { ouvindo.calar = true; try { ouvindo.abort(); } catch { /* já parou */ } } }
  function falar() {
    if (ouvindo) { try { ouvindo.stop(); } catch { /* já parou */ } return; }
    const v = new Voz(), antes = campo.value.trim() ? campo.value.trimEnd() + '\n' : '';
    let dito = '', erro = '';
    v.lang = 'pt-BR'; v.interimResults = true;
    // No Chrome do Android, a escuta contínua repete trechos: lá, para na primeira pausa.
    v.continuous = !/Android/i.test(navigator.userAgent);
    v.onresult = (e) => {
      const l = [...e.results].map((x) => x[0].transcript.trim()).filter(Boolean);
      dito = l.filter((t, k) => !(l[k + 1] && l[k + 1].toLowerCase().startsWith(t.toLowerCase()))).reduce((s, t) => (!s ? t : s + (E.incompleto(s) ? ' ' : ', ') + t), ''); // cada pausa conta como vírgula
      campo.value = antes + dito;
    };
    v.onerror = (e) => { erro = { 'not-allowed': 'O microfone está bloqueado para esta página. Libere nas permissões do navegador ou use o microfone do teclado.', 'service-not-allowed': 'O navegador não deixou usar o serviço de voz. Use o microfone do teclado.', 'audio-capture': 'Não achei um microfone. Confira se ele está ligado.', network: 'O serviço de voz do navegador não respondeu. Confira a internet ou use o microfone do teclado.', 'no-speech': 'Não ouvi nada. Toque em Falar e tente de novo.', 'language-not-supported': 'O serviço de voz deste navegador não tem português. Use o microfone do teclado.' }[e.error] || (e.error === 'aborted' ? '' : 'A voz parou no meio. Tente de novo ou escreva.'); };
    v.onend = () => {
      ouvindo = null;
      $('falar').textContent = 'Falar'; $('falar').classList.remove('ouvindo'); $('falar').removeAttribute('aria-pressed');
      dica(); rascunhar();
      if (v.calar) return;
      if (erro) erroFala(erro); else if (dito) separar(campo.value);
    };
    try { v.start(); } catch { erroFala('Não consegui ligar o microfone. Escreva ou use o microfone do teclado.'); return; }
    ouvindo = v; erroFala('');
    $('falar').textContent = 'Parar e separar'; $('falar').classList.add('ouvindo'); $('falar').setAttribute('aria-pressed', 'true');
    $('dica').textContent = 'Pode falar. ' + DICA_VOZ;
  }
  $('falar').addEventListener('click', falar);

  // ---- foto ou print ----
  let leitura = null, enderecoFoto = '';
  function carregarLeitor() {
    if (globalThis.Ocr) return Promise.resolve();
    return new Promise((ok, ruim) => { const s = el('script', { src: 'vendor/ocr/ocr.js', onload: () => ok(), onerror: () => { s.remove(); ruim(new Error('Não consegui abrir o leitor de imagem. Confira se a pasta vendor veio junto, ou a internet, e tente de novo.')); } }); document.head.append(s); });
  }
  function fecharFoto() { leitura?.abort(); leitura = null; if (enderecoFoto) URL.revokeObjectURL(enderecoFoto); enderecoFoto = ''; $('foto').hidden = true; $('foto').replaceChildren(); }
  async function lerFoto(arquivo) {
    pararVoz(); fecharFoto(); erroFala('');
    if (!/^image\//.test(arquivo.type) && !/\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(arquivo.name || '')) return erroFala('Esse arquivo não é imagem. Escolha uma foto ou um print.');
    const minha = (leitura = new AbortController()), barra = el('progress', { max: 1, value: 0, 'aria-label': 'Leitura da imagem' }), etapa = el('p', { role: 'status' }, 'Abrindo o leitor de imagem');
    enderecoFoto = URL.createObjectURL(arquivo);
    const img = el('img', { src: enderecoFoto, alt: 'Imagem que você escolheu', onerror: () => img.remove() }), parar = el('button', { type: 'button', onclick: fecharFoto }, 'Cancelar leitura');
    $('foto').replaceChildren(img, etapa, barra, el('div', { class: 'linha' }, parar)); $('foto').hidden = false;
    try {
      await carregarLeitor();
      if (leitura !== minha) return;
      const r = await Ocr.ler(arquivo, { sinal: minha.signal, aoAndar: ({ parte, etapa: t }) => { barra.value = parte; if (etapa.textContent !== t) etapa.textContent = t; } });
      if (leitura !== minha) return;
      const t = E.limparPrint(r.texto);
      barra.remove(); parar.textContent = 'Tirar imagem';
      if (!t) { etapa.textContent = 'Não achei texto nesta imagem. Tente uma foto mais de perto e com mais luz.'; return; }
      campo.value = ((campo.value.trim() ? campo.value.trimEnd() + '\n' : '') + t).slice(0, E.LIMITE_TEXTO);
      rascunhar();
      etapa.className = 'nota alerta';
      etapa.textContent = (r.confianca < 70 ? 'Leitura incerta: confira tudo' : 'O leitor pode errar: confira data, hora e valor') + ' no campo acima. Depois toque em Separar.';
      campo.focus({ preventScroll: true }); campo.scrollTop = 0; $('entrada').scrollIntoView({ block: 'start' });
    } catch (e) {
      if (leitura !== minha) return;
      fecharFoto(); erroFala(e.message);
    }
  }
  $('usar-foto').addEventListener('click', () => $('arquivo-foto').click());
  $('arquivo-foto').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) lerFoto(f); });
  const imagemDe = (d) => d && [...d.files].find((f) => /^image\//.test(f.type));
  document.addEventListener('paste', (e) => { const f = imagemDe(e.clipboardData); if (f && !e.clipboardData.getData('text/plain')) { e.preventDefault(); lerFoto(f); } });
  document.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', (e) => { if (!e.dataTransfer.files.length) return; e.preventDefault(); const f = imagemDe(e.dataTransfer); if (f) lerFoto(f); else erroFala('Esse arquivo não é imagem. Escolha uma foto ou um print.'); });

  // ---- linhas ----
  const duvidas = (i) => Object.values(i.supostos || {}).filter(Boolean);
  function linha(i, comTipo, semDia) {
    if (aberto && aberto.id === i.id) return el('li', { class: `item aberto t-${i.tipo}` }, aberto.form);
    const h = hoje(), s = i.supostos || {}, marca = (c, t, classe) => el('span', { class: s[c] ? 'duvida' : classe }, t, s[c] && '?');
    const atrasado = !i.feito && i.data && i.data < h;
    const meta = [
      comTipo && el('span', { class: `etq t-${i.tipo}` }, TIPO[i.tipo]),
      i.feito ? el('span', { class: 'fraco' }, i.mercado ? 'foi para a Lista do mercado' : `feito ${E.dataCurta(i.feito, h)}`) : i.data && semDia && !s.data ? null : i.data ? marca('data', E.dataCurta(i.data, h), atrasado && 'atraso') : s.data && el('span', { class: 'duvida' }, 'sem data?'),
      !i.feito && i.hora && marca('hora', E.horaCurta(i.hora) + (i.fim ? ` às ${E.horaCurta(i.fim)}` : '')),
      i.valor && el('span', { class: s.valor ? 'duvida' : 'real' }, Base.moeda(i.valor / 100), s.valor && '?'), i.quantidade && el('span', null, i.quantidade), i.repete && el('span', { class: 'fraco' }, 'repete ' + L.fala(i.repete, i.data)), i.agenda && !i.feito && el('span', { class: 'fraco' }, 'na agenda'),
    ].filter(Boolean);
    const ds = i.feito ? [] : duvidas(i);
    return el('li', { class: `item${i.feito ? ' ok' : ''}`, 'data-id': i.id },
      el('button', { type: 'button', class: 'feito', 'aria-pressed': String(!!i.feito), 'aria-label': `${i.feito ? 'Voltar para a lista' : 'Marcar como feito'}: ${i.titulo}`, onclick: () => marcar(i.id) }, el('span', { class: 'quadro' })),
      el('button', { type: 'button', class: 'corpo', 'aria-label': `Mudar: ${i.titulo}. ${meta.map((m) => m.textContent).join(', ')}${ds.length ? '. Confira: ' + ds.join('; ') : ''}`, onclick: () => abrir(i.id) }, el('b', null, i.titulo), meta.length > 0 && el('span', { class: 'meta' }, meta), ds.length > 0 && el('span', { class: 'porque' }, ds.join('; '))));
  }
  function marcar(id) {
    const i = estado.itens.find((x) => x.id === id); if (!i) return;
    if (i.feito) return mudar(trocar(id, (x) => ({ ...x, feito: null, mercado: false, mod: Date.now() })), 'Voltou para a lista.');
    const depois = L.concluir(i, hoje());
    const dentro = document.activeElement?.closest?.('.item')?.nextElementSibling?.dataset.id;
    mudar(trocar(id, (x) => L.concluir(x, hoje())), depois.feito ? 'Feito.' : `Feito. A próxima é ${E.dataCurta(depois.data, hoje())}.`);
    (dentro && document.querySelector(`[data-id="${dentro}"] .feito`))?.focus({ preventScroll: true });
  }

  // ---- editor na própria linha ----
  const REPETE = [['', 'Não repete'], ['dia', 'Todo dia'], ['semana', 'Toda semana, neste dia'], ['uteis', 'De segunda a sexta'], ['mes', 'Todo mês, neste dia'], ['ano', 'Todo ano']];
  function abrir(id) {
    const i = estado.itens.find((x) => x.id === id); if (!i) return;
    const n = (c) => `ed-${c}`, rotulo = (c, t, ...f) => el('label', { for: n(c) }, t, ...f), conta = i.tipo;
    const data = el('input', { id: n('data'), type: 'date', value: i.data || '', min: '1900-01-01', max: '2199-12-31' }), hora = el('input', { id: n('hora'), type: 'time', value: i.hora || '' });
    const valor = el('input', { id: n('valor'), type: 'text', inputmode: 'decimal', autocomplete: 'off', maxlength: 16, value: i.valor ? Base.decimal(i.valor / 100) : '', 'aria-describedby': n('erro') }), titulo = el('input', { id: n('titulo'), type: 'text', autocomplete: 'off', maxlength: 160, value: i.titulo, 'aria-describedby': n('erro') });
    const qtd = el('input', { id: n('qtd'), type: 'text', autocomplete: 'off', maxlength: 40, value: i.quantidade || '' }), caixaQtd = el('div', { hidden: conta !== 'compra' }, rotulo('qtd', 'Quantidade', qtd));
    const r = i.repete, atual = !r ? '' : (r.cada || 1) > 1 || (r.freq === 'semana' && r.dias.length > 1 && r.dias.join() !== '1,2,3,4,5') ? 'igual' : r.freq === 'semana' && r.dias.length > 1 ? 'uteis' : r.freq;
    const repete = el('select', { id: n('repete') }, (atual === 'igual' ? [['igual', 'Continua: ' + L.fala(r, i.data)], ...REPETE] : REPETE).map(([v, t]) => el('option', { value: v }, t))); repete.value = atual;
    const erro = el('p', { class: 'erro-campo', id: n('erro'), role: 'alert', hidden: true });
    const tipos = el('fieldset', { class: 'tipos' }, el('legend', null, 'O que é'), E.TIPOS.map((t) => el('label', { class: 't-' + t }, el('input', { type: 'radio', name: n('tipo'), value: t, checked: t === i.tipo, onchange: () => (caixaQtd.hidden = t !== 'compra') }), TIPO[t])));
    const dia = (t, v) => el('button', { type: 'button', onclick: () => { data.value = v; if (!v) { hora.value = ''; repete.value = ''; } } }, t), h = hoje();
    const form = el('form', { class: 'editor', novalidate: true, 'aria-label': `Mudar ${i.titulo}`, onkeydown: (e) => { if (e.key === 'Escape') { e.preventDefault(); fechar(id); } }, onsubmit: (e) => {
      e.preventDefault();
      const falha = (c, t) => { [titulo, data, valor].forEach((x) => x.removeAttribute('aria-invalid')); c.setAttribute('aria-invalid', 'true'); erro.textContent = t; erro.hidden = false; c.focus(); };
      const nome = E.limpo(titulo.value, 160), tipo = form.querySelector('[type=radio]:checked').value;
      if (!nome) return falha(titulo, 'Escreva o que é.');
      if (data.validity.badInput || (data.value && !E.dataValida(data.value))) return falha(data, 'Esta data não existe. Confira o dia.');
      if (hora.validity.badInput) return falha(hora, 'Complete a hora, como 15:00, ou apague.');
      const v = valor.value.trim() ? Math.round(Base.numero(valor.value) * 100) : null;
      if (v !== null && !(v > 0 && v < 1e10)) return falha(valor, 'Escreva o valor como 129,90, ou deixe em branco.');
      const semDia = !data.value && (hora.value || repete.value);
      if (semDia) return falha(data, hora.value ? 'Escolha também o dia.' : 'Escolha o dia em que começa.');
      const d = data.value || null, quer = repete.value, dow = d && E.semana(d);
      const rep = !quer ? null : quer === 'igual' ? { ...r, ...(r.freq === 'mes' && d !== i.data ? { dia: E.partes(d)[2] } : {}) } : quer === 'uteis' ? { freq: 'semana', cada: 1, dias: [1, 2, 3, 4, 5] } : quer === 'semana' ? { freq: 'semana', cada: 1, dias: [dow] } : quer === 'mes' ? { freq: 'mes', cada: 1, dia: r && r.freq === 'mes' && d === i.data ? r.dia : E.partes(d)[2] } : { freq: quer, cada: 1 };
      aberto = null;
      mudar(trocar(id, (x) => ({ ...x, tipo, titulo: nome, data: d, hora: hora.value ? hora.value.slice(0, 5) : null, fim: hora.value === x.hora ? x.fim : null, valor: v, quantidade: tipo === 'compra' ? E.limpo(qtd.value, 40) || null : null, repete: rep, supostos: {}, agenda: false, mod: Date.now() })), 'Mudança guardada.');
      focar(id);
    } }, tipos, rotulo('titulo', 'O quê', titulo),
      el('div', null, el('div', { class: 'par' }, rotulo('data', 'Dia', data), rotulo('hora', 'Hora', hora)), el('div', { class: 'atalhos', style: 'margin-top:8px' }, dia('Hoje', h), dia('Amanhã', E.somar(h, 1)), dia('Sem data', ''))),
      el('div', { class: 'par' }, rotulo('valor', 'Valor em R$', valor), rotulo('repete', 'Repete', repete), caixaQtd), erro,
      i.dito && el('p', { class: 'dito' }, `Você disse: "${i.dito}"`),
      el('div', { class: 'linha' }, el('button', { class: 'principal' }, 'Guardar'), el('button', { type: 'button', onclick: () => fechar(id) }, 'Fechar'), el('button', { type: 'button', onclick: () => { const x = estado.itens.find((y) => y.id === id); if (x) Base.copiar(L.linhaPlanner(x), 'Copiado. Cole na captura rápida do Life Planner.'); } }, 'Copiar para o Life Planner'),
        el('button', { type: 'button', class: 'perigo', onclick: () => { aberto = null; mudar((e) => ({ ...e, itens: e.itens.filter((x) => x.id !== id) }), 'Excluído.'); } }, 'Excluir')));
    aberto = { id, form };
    if ($('aviso')) $('aviso').hidden = true; // o recado cobriria os botões do formulário
    desenhar();
    form.scrollIntoView({ block: 'nearest' });
    form.querySelector('[type=radio]:checked').focus({ preventScroll: true });
  }
  function fechar(id) { aberto = null; desenhar(); focar(id); }
  const focar = (id) => document.querySelector(`[data-id="${id}"] .corpo`)?.focus({ preventScroll: true });

  // ---- saídas ----
  const comData = (l) => l.filter((i) => i.data && !i.feito && i.tipo !== 'compra'), compras = (l) => l.filter((i) => i.tipo === 'compra' && !i.feito);
  function baixarAgenda(l) {
    if (!l.length) return avisar('Nenhum item com data para a agenda.');
    const nome = `agenda-${hoje()}.ics`;
    Base.baixar(nome, L.ics(l, new Date().toISOString().replace(/[-:]|\.\d+/g, '')), 'text/calendar;charset=utf-8');
    const ids = new Set(l.map((i) => i.id));
    mudar((e) => ({ ...e, itens: e.itens.map((i) => (ids.has(i.id) ? { ...i, agenda: true } : i)) }));
    avisar(`${nome} baixado com ${plural(l.length, 'item', 'itens')}. Abra o arquivo para pôr na sua agenda.`);
  }
  async function mandarCompras(l) {
    if (exemplo) return avisar('No exemplo, nada vai para a Lista do mercado.');
    if (!l.length) return;
    const naChave = async (f) => { if (navigator.locks) try { return await navigator.locks.request('30f-mercado-entrada', () => f()); } catch { /* sem trava, segue */ } return f(); };
    const foi = await naChave(() => Base.guardar(MERCADO, L.paraMercado(Base.ler(MERCADO, []), l)));
    if (!foi) return avisar('O navegador não deixou guardar. Nada foi para a Lista do mercado.');
    const ids = new Set(l.map((i) => i.id));
    mudar((e) => ({ ...e, itens: e.itens.map((i) => (ids.has(i.id) ? { ...i, feito: hoje(), mercado: true, mod: Date.now() } : i)) }), `${plural(l.length, 'compra foi', 'compras foram')} para a Lista do mercado.`, () => naChave(() => {
      const antes = Base.ler(MERCADO, []), depois = L.tirarDoMercado(antes, l);
      // A Lista do mercado aberta em outra aba consome na hora: daqui não dá para tirar de lá.
      if (!Array.isArray(antes) || antes.length - depois.length < l.length) avisar('Voltou para cá, mas a Lista do mercado já recebeu. Tire de lá também.');
      return Base.guardar(MERCADO, depois);
    }));
  }
  function desenharSaidas() {
    const abertos = estado.itens.filter((i) => !i.feito), datas = comData(abertos), novas = datas.filter((i) => !i.agenda), c = compras(abertos);
    if (!abertos.length) return $('saidas').replaceChildren(estado.itens.some((i) => i.mercado) ? linkMercado() : '');
    const b = (id, t, n, f, classe) => el('button', { type: 'button', id, class: classe, onclick: f }, t, n !== null && el('span', null, n));
    $('saidas').replaceChildren(el('section', { class: 'levar', 'aria-label': 'Levar daqui' }, el('h2', { style: 'margin:0' }, 'Levar daqui'),
      datas.length > 0 && b('agenda', novas.length ? 'Pôr na agenda' : 'Baixar a agenda de novo', String((novas.length ? novas : datas).length), () => baixarAgenda(novas.length ? novas : datas)),
      c.length > 0 && b('mercado', 'Compras para a Lista do mercado', String(c.length), () => mandarCompras(c)),
      b('zap', 'Copiar tudo para o WhatsApp', null, () => Base.copiar(L.texto(abertos, hoje()), 'Copiado. Agora cole na conversa.')),
      b('planner', 'Copiar para o Life Planner', null, () => Base.copiar(L.paraPlanner(abertos), abertos.length === 1 ? 'Copiado. Cole na captura rápida do Life Planner.' : `Copiado, uma linha por item. A captura do Life Planner recebe uma linha de cada vez.`)),
      estado.itens.some((i) => i.mercado) && linkMercado()));
  }
  const linkMercado = () => el('p', null, el('a', { href: '../mercado/index.html' }, 'Abrir a Lista do mercado'));

  // ---- desenhar ----
  function desenharNovo() {
    const alvo = $('novo'), vivos = ultimo && ultimo.ids.map((id) => estado.itens.find((i) => i.id === id)).filter(Boolean);
    alvo.hidden = !vivos || !vivos.length;
    if (alvo.hidden) { ultimo = null; return alvo.replaceChildren(); }
    // A frase, com cada pedaço na cor do grupo para onde foi.
    const pedacos = []; let p = 0;
    for (const c of ultimo.cortes) { const i = estado.itens.find((x) => x.id === c.id); if (c.de < p) continue; pedacos.push(ultimo.texto.slice(p, c.de)); const t = ultimo.texto.slice(c.de, c.ate), a = t.length - t.trimStart().length, z = t.trimEnd(); pedacos.push(t.slice(0, a), i ? el('mark', { class: 't-' + i.tipo }, z.slice(a)) : z.slice(a), t.slice(z.length)); p = c.ate; }
    pedacos.push(ultimo.texto.slice(p));
    const abertos = vivos.filter((i) => !i.feito), temDuvida = abertos.some((i) => duvidas(i).length), datas = comData(abertos), c = compras(abertos);
    alvo.replaceChildren(...[el('div', { class: 'titulo-linha' }, el('h2', null, `Separei ${plural(vivos.length, 'item', 'itens')}`), temDuvida && el('span', { class: 'duvida' }, 'O que tem "?" eu supus. Toque para mudar.')),
      el('p', { class: 'fala', tabindex: ultimo.texto.length > 400 ? 0 : null }, pedacos),
      el('div', { class: 'escaninho' }, ['compromisso', 'tarefa', 'compra', 'conta'].map((t) => { const l = vivos.filter((i) => i.tipo === t); return el('section', { class: `vao t-${t}${l.length ? '' : ' sem'}` }, el('h3', null, L.NOME[t], l.length > 0 && el('span', null, l.length)), l.length ? el('ul', { class: 'itens' }, l.map((i) => linha(i))) : el('p', { class: 'nada' }, 'Nada')); })),
      ultimo.fora.length > 0 && el('p', { class: 'fora' }, `Deixei de fora: ${ultimo.fora.map((f) => `"${f.texto}"`).join(', ')}.`),
      el('div', { class: 'botoes' }, el('button', { type: 'button', class: 'principal', id: 'certo', onclick: () => { const ids = new Set(ultimo.ids); ultimo = null; if (aberto && ids.has(aberto.id)) aberto = null; mudar((e) => ({ ...e, itens: e.itens.map((i) => (ids.has(i.id) && duvidas(i).length ? { ...i, supostos: {}, mod: Date.now() } : i)) }), 'Tudo na sua lista.'); campo.focus({ preventScroll: true }); } }, 'Está certo'),
        datas.length > 0 && el('button', { type: 'button', id: 'agenda-novo', onclick: () => baixarAgenda(datas) }, 'Pôr na agenda'), c.length > 0 && el('button', { type: 'button', id: 'mercado-novo', onclick: () => mandarCompras(c) }, 'Mandar compras ao mercado'))].filter(Boolean));
  }
  function desenharLista() {
    const h = hoje(), fresco = new Set(ultimo ? ultimo.ids : []), resto = estado.itens.filter((i) => !fresco.has(i.id)), g = L.agrupar(resto, h), abertos = resto.filter((i) => !i.feito), blocos = [];
    if (!estado.itens.length) return $('lista').replaceChildren(el('div', { class: 'vazio' }, 'Sua lista está vazia. Escreva tudo de uma vez no campo acima, do seu jeito, e toque em Separar.'));
    const titulo = (x) => (x.chave === 'hoje' ? el('h2', null, 'Hoje', el('small', { class: 'fraco' }, `${E.SEMANA[E.semana(h)]}, ${E.br(h)}`)) : el('h2', null, x.nome, el('small', { class: 'fraco' }, x.itens.length)));
    if (abertos.length && !g.some((x) => x.chave === 'hoje')) g.splice(g[0].chave === 'atrasados' ? 1 : 0, 0, { chave: 'hoje', nome: 'Hoje', itens: [] });
    const c = L.contasDoMes(estado.itens, h);
    for (const x of g) {
      if (x.chave === 'feitos') { blocos.push(el('section', { class: 'grupo' }, el('details', { open: feitosAbertos, ontoggle: (e) => (feitosAbertos = e.target.open) }, el('summary', null, 'Feitos', el('small', { class: 'fraco' }, x.itens.length)), el('ul', { class: 'itens' }, x.itens.slice(0, limiteFeitos).map((i) => linha(i, true))), x.itens.length > limiteFeitos && el('button', { type: 'button', style: 'margin-top:8px', onclick: () => { limiteFeitos += 50; desenhar(); } }, 'Mostrar mais')))); continue; }
      blocos.push(el('section', { class: 'grupo ' + x.chave }, titulo(x), x.itens.length ? el('ul', { class: 'itens' }, x.itens.map((i) => linha(i, x.chave !== 'compras', x.chave === 'hoje' || x.chave === 'amanha'))) : el('p', { class: 'nada-hoje' }, 'Nada marcado para hoje.')));
      if (x.chave === 'hoje' && c.quantas) blocos.push(el('p', { class: 'resumo' }, 'Contas até o fim do mês: ', el('b', null, Base.moeda(c.total / 100)), ` em ${plural(c.quantas, 'conta', 'contas')}${c.semValor ? `, ${c.semValor} sem valor` : ''}.`));
    }
    $('lista').replaceChildren(...blocos);
  }
  function desenharAjustes() {
    const aberta = $('ajustes').querySelector('details')?.open, feitos = estado.itens.filter((i) => i.feito).length, tem = estado.itens.length > 0;
    $('ajustes').replaceChildren(el('details', { open: aberta }, el('summary', null, 'Cópia e limpeza'),
      el('p', { class: 'dica' }, 'A lista fica só neste navegador. Para trocar de celular ou não perder, baixe uma cópia.'),
      el('div', { class: 'linha' }, tem && el('button', { type: 'button', id: 'baixar', onclick: baixarCopia }, 'Baixar cópia'), !exemplo && el('button', { type: 'button', id: 'trazer', onclick: () => $('arquivo-copia').click() }, 'Trazer cópia'),
        feitos > 0 && el('button', { type: 'button', id: 'apagar-feitos', onclick: () => mudar((e) => ({ ...e, itens: e.itens.filter((i) => !i.feito) }), `${plural(feitos, 'item feito apagado', 'itens feitos apagados')}.`) }, 'Apagar os feitos'),
        tem && !exemplo && el('button', { type: 'button', class: 'perigo', id: 'limpar', onclick: () => { if (confirm(`Apagar os ${estado.itens.length} itens deste aparelho?`)) { ultimo = aberto = null; mudar((e) => ({ ...e, itens: [] }), 'Lista apagada.'); } } }, 'Limpar tudo'))));
  }
  function desenharAvisos() {
    const l = [], nota = (classe, t, ...b) => l.push(el('div', { class: 'nota ' + classe }, el('span', null, t), ...b));
    if (exemplo) nota('alerta', 'Exemplo inventado. Mexa à vontade: nada daqui é guardado.', el('button', { type: 'button', id: 'sair-exemplo', onclick: sairExemplo }, 'Usar a minha lista'));
    if (!exemplo && travado) nota('erro', travado, el('button', { type: 'button', onclick: baixarOriginal }, 'Baixar o original'));
    if (!exemplo && estragou) nota('alerta', 'Uma parte da sua lista estava ilegível. Mantive o que deu para ler e separei o original.', el('button', { type: 'button', onclick: baixarOriginal }, 'Baixar o original'), el('button', { type: 'button', onclick: () => { estragou = false; desenharAvisos(); } }, 'Entendi'));
    if (!exemplo && soMemoria) nota('erro', 'O navegador não está guardando: o armazenamento está cheio ou bloqueado. Ao fechar a página, o que mudou agora se perde.', estado.itens.length > 0 && el('button', { type: 'button', onclick: baixarCopia }, 'Baixar cópia'));
    if (!exemplo && !soMemoria && !travado && L.pedeCopia(estado, hoje())) nota('', estado.copia ? 'Faz mais de um mês que você não baixa uma cópia da lista.' : 'Sua lista já tem história. Baixe uma cópia para não perder.', el('button', { type: 'button', onclick: baixarCopia }, 'Baixar cópia'));
    $('avisos').replaceChildren(...l);
  }
  function desenhar() {
    if (aberto && !estado.itens.some((i) => i.id === aberto.id)) aberto = null;
    // O formulário aberto é reaproveitado: o que está digitado e o cursor não se perdem quando outra aba grava.
    const foco = aberto && aberto.form.contains(document.activeElement) ? document.activeElement : null;
    diaDesenhado = hoje();
    desenharAvisos(); desenharNovo(); desenharLista(); desenharSaidas(); desenharAjustes(); dica();
    if (foco && document.activeElement !== foco) foco.focus({ preventScroll: true });
  }

  // ---- cópia ----
  function baixarOriginal() {
    let t = null; try { t = localStorage.getItem('30f:' + (travado ? CHAVE : ESTRAGADO)); } catch { /* bloqueado */ }
    if (t) Base.baixar(`manda-pra-ca-original-${hoje()}.txt`, t); else avisar('Não achei o original neste navegador.');
  }
  function baixarCopia() {
    Base.baixar(`manda-pra-ca${exemplo ? '-exemplo' : ''}-${hoje()}.json`, L.paraArquivo(estado, hoje()), 'application/json');
    if (exemplo || travado) return;
    const e = soMemoria ? estado : lerGuardado();
    estado = { ...e, copia: hoje(), mudancas: 0 };
    if (!soMemoria && !Base.guardar(CHAVE, estado)) soMemoria = true;
    desenhar(); avisar('Cópia baixada. Guarde o arquivo fora deste aparelho.');
  }
  $('arquivo-copia').addEventListener('change', async (ev) => {
    const f = ev.target.files[0]; ev.target.value = '';
    if (!f) return;
    if (f.size > 2e7) return avisar('Arquivo grande demais para ser uma cópia desta ferramenta.');
    let r; try { r = L.deArquivo(await f.text()); } catch { r = { ok: false, motivo: 'Não consegui abrir o arquivo.' }; }
    if (!r.ok) return avisar(r.motivo);
    let q; const base = soMemoria ? estado : lerGuardado(); q = L.juntarCopia(base, r.estado);
    if (!q.novos) return avisar(q.fora ? 'A lista está cheia. Apague os feitos e traga a cópia de novo.' : 'Tudo o que está na cópia já está aqui.');
    mudar((e) => L.juntarCopia(e, r.estado).estado, `${plural(q.novos, 'item veio', 'itens vieram')} da cópia. O que já estava aqui ficou como estava.${r.perdidos ? ` ${plural(r.perdidos, 'item ilegível ficou', 'itens ilegíveis ficaram')} de fora.` : ''}${q.fora ? ` ${q.fora} não couberam.` : ''}`);
  });

  // ---- exemplo: só na memória, nunca por cima do que a pessoa tem ----
  function entrarExemplo() {
    if (soMemoria && !exemplo && estado.itens.length && !confirm('O que você anotou não está guardado e se perde ao abrir o exemplo. Continuar?')) return;
    pararVoz(); fecharFoto(); erroFala('');
    rascunhar();
    exemplo = true; aberto = null; ultimo = null;
    const h = hoje(), t = Date.now() - 9e8, c = (tipo, titulo, x) => L.criar({ tipo, titulo, data: null, hora: null, fim: null, valor: null, quantidade: null, repete: null, supostos: {}, dito: '', ...x }, t);
    estado = { ...L.vazio(), itens: [c('conta', 'Mensalidade da natação', { data: E.somar(h, -1), valor: 15000 }), c('compromisso', 'Reunião na escola do Téo', { data: h, hora: '19:00' }), c('tarefa', 'Devolver o livro da biblioteca', { data: h }), c('compromisso', 'Vacina do gato', { data: E.somar(h, 4), hora: '10:30' }), c('compra', 'Ração do gato', { quantidade: '3 kg' })] };
    separar(FRASE);
    $('aviso').hidden = true;
  }
  function sairExemplo() { exemplo = false; soMemoria = false; aberto = ultimo = null; estado = lerGuardado(); campo.value = Base.ler(RASCUNHO, '') || ''; erroFala(''); fecharFoto(); desenhar(); campo.focus({ preventScroll: true }); }
  $('exemplo').addEventListener('click', entrarExemplo);

  // ---- outras abas, virada do dia e abertura ----
  addEventListener('storage', (e) => { if (exemplo || soMemoria || (e.key !== null && e.key !== '30f:' + CHAVE)) return; travado = ''; estado = lerGuardado(); desenhar(); });
  const virouODia = () => { if (document.visibilityState === 'visible' && diaDesenhado !== hoje()) { if (!exemplo && !soMemoria) estado = lerGuardado(); desenhar(); } };
  document.addEventListener('visibilitychange', virouODia); addEventListener('focus', virouODia); setInterval(virouODia, 60000);

  estado = lerGuardado();
  if (!soMemoria) try { localStorage.setItem('30f:manda:teste', '1'); localStorage.removeItem('30f:manda:teste'); } catch { soMemoria = true; }
  const r0 = Base.ler(RASCUNHO, ''); if (typeof r0 === 'string') campo.value = r0;
  desenhar();
  if (NA_WEB && window.isSecureContext) {
    document.head.append(el('link', { rel: 'manifest', href: 'manifesto.webmanifest' }), el('link', { rel: 'apple-touch-icon', href: 'icone.png' }));
    navigator.serviceWorker?.register('sw.js').catch(() => { /* sem isso ela só não abre sem sinal */ });
  }
})();
