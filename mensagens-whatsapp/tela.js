(function () {
  'use strict';
  const { $, el, recado } = Base, M = Mensagens, CHAVE = 'mensagens-whatsapp';
  const EXEMPLO = 'nome\ttelefone\tproduto\tvalor\tdata\tperíodo\n' + [
    ['Ana Exemplo', '(11) 90000-0001', 'sofá Aurora de 3 lugares', 'R$ 2.390,00', '15/01', 'manhã'],
    ['Bruno Teste', '+55 21 90000-0002', 'mesa Ipê com 6 cadeiras', 'R$ 3.150,00', '15/01', 'tarde'],
    ['Carla Modelo', '31900000003', 'guarda-roupa Serra', 'R$ 1.890,00', '16/01', 'manhã'],
    ['Davi Fictício', '90000-0004', 'poltrona Aurora', 'R$ 1.490,00', '16/01', 'tarde'],
    ['Elisa Amostra', '(48) 90000-0005', '', 'R$ 780,00', '17/01', 'manhã'],
    ['Fábio Ensaio', '(85) 90000-0006', 'cama Lume queen', 'R$ 2.150,00', '17/01', 'tarde'],
  ].map((l) => l.join('\t')).join('\n');
  let enviadas = new Set(), abertas = new Set(), itens = [], semColuna = [], atual = null, exemplo = false, autorizouExemplo = false, relogio;

  const igual = (t) => t.replace(/\r/g, '').trim();
  const modeloPronto = () => M.MODELOS.findIndex((m) => igual(m.texto) === igual($('modelo').value));

  let avisouEspaco = false;
  function guardar() {
    if (exemplo) return;
    const g = { modelo: $('modelo').value, loja: $('loja').value };
    if ($('guardarLista').checked) Object.assign(g, { lista: $('lista').value, enviadas: [...enviadas] });
    if (Base.guardar(CHAVE, g) || avisouEspaco) return;
    avisouEspaco = true;
    recado('Não coube no navegador. A lista vale só até fechar a página.');
  }

  function erroNoCampo(id, texto) {
    const campo = $(id), ident = 'erro-' + id;
    $(ident)?.remove();
    if (texto) { campo.setAttribute('aria-invalid', 'true'); campo.setAttribute('aria-describedby', ident); campo.after(el('span', { class: 'erro-campo', id: ident }, texto)); }
    else { campo.removeAttribute('aria-invalid'); campo.removeAttribute('aria-describedby'); }
  }

  /** Mostra *negrito*, _itálico_ e ~riscado~ como o WhatsApp mostra, e marca o campo que ficou sem valor. */
  function formatar(texto) {
    const saida = [], TAG = { '*': 'strong', _: 'em', '~': 's' };
    let fim = 0;
    for (const m of texto.matchAll(/(?<![\p{L}\p{N}])([*_~])(?=\S)([^\n]*?\S)\1(?![\p{L}\p{N}])|\{[^{}\n]{1,120}\}/gu)) {
      saida.push(texto.slice(fim, m.index), m[1] ? el(TAG[m[1]], {}, m[2]) : el('mark', {}, m[0]));
      fim = m.index + m[0].length;
    }
    return [...saida, texto.slice(fim)];
  }

  function calcular() {
    const modelo = $('modelo').value, lista = M.lerLista($('lista').value), loja = $('loja').value.trim();
    erroNoCampo('lista', lista.erro);
    const cols = lista.colunas.map((c) => c.toLowerCase()).filter(Boolean);
    const campos = cols.length ? [...(cols.includes('nome') || cols.includes('cliente') ? ['primeiro nome'] : []), ...cols] : ['primeiro nome', 'nome', 'produto', 'valor', 'data'];
    if (!campos.includes('loja')) campos.push('loja');
    $('campos').replaceChildren(...campos.filter((c) => !/telefone|celular|whats/.test(M.chave(c))).map((c) => el('button', { type: 'button', onclick: () => inserir(`{${c}}`) }, `{${c}}`)));
    const qual = modeloPronto();
    [...$('modelos').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === qual)));
    ({ itens, semColuna } = M.montar(modelo, lista, { loja }));
    erroNoCampo('modelo', lista.linhas.length && semColuna.length ? `A lista não tem a coluna ${semColuna.join(', ')}. Tire do texto ou inclua na planilha.` : '');
    erroNoCampo('loja', lista.linhas.length && !loja && !cols.includes('loja') && M.campos(modelo).some((c) => M.chave(c) === 'loja') ? 'O texto usa o nome da loja. Preencha aqui.' : '');
    if (!itens.some((i) => i.id === atual)) atual = proxima(-1);
    const ha = itens.length > 0 && modelo.trim() !== '';
    $('pronto').hidden = !ha; $('vazio').hidden = ha;
    if (!ha) $('vazio').replaceChildren(el('strong', {}, 'As mensagens aparecem aqui.'), lista.erro ? 'Primeiro, acerte a lista ao lado.' : !modelo.trim() ? 'Escolha um modelo e cole a lista.' : 'Agora cole a lista de clientes.');
    mostrar();
  }
  /** Próxima que dá para enviar e ainda não foi, dando a volta na lista. Sem nenhuma, a primeira linha. */
  function proxima(depois) {
    for (let k = 1; k <= itens.length; k++) { const i = itens[(depois + k + itens.length) % itens.length]; if (i.link && !enviadas.has(i.id)) return i.id; }
    return itens[Math.max(0, depois)]?.id ?? null;
  }

  function mostrar() {
    const i = itens.find((x) => x.id === atual);
    if (!i) return;
    const boas = itens.filter((x) => x.link || enviadas.has(x.id)), feitas = itens.filter((x) => enviadas.has(x.id)).length, comErro = itens.length - boas.length;
    $('nome').textContent = i.nome; $('fone').textContent = i.bonito || 'sem telefone';
    $('feitas').textContent = `${feitas} de ${boas.length}`; $('faltam').textContent = feitas === boas.length && feitas ? 'tudo enviado' : 'enviadas';
    $('barra').style.width = (boas.length ? (feitas / boas.length) * 100 : 0) + '%';
    $('balao').replaceChildren(...formatar(i.texto));
    $('balao').dataset.hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const enviada = enviadas.has(i.id);
    $('problema').replaceChildren(...(i.problemas.length ? [el('p', { class: 'nota erro' }, `Linha ${i.linha} da planilha. ${i.problemas.join(' ')}`)] : enviada ? [el('p', { class: 'nota certo' }, 'Você já marcou esta como enviada.')] : i.avisos.map((a) => el('p', { class: 'nota alerta' }, a + ' Confira para não mandar duas vezes.'))));
    const pode = !!i.link && $('autorizou').checked, aberta = abertas.has(i.id);
    if (pode && !M.ficticio(i.numero)) $('abrir').href = i.link; else $('abrir').removeAttribute('href');
    $('abrir').setAttribute('aria-disabled', String(!pode)); $('abrir').tabIndex = 0;
    $('abrir').setAttribute('role', 'link');
    $('abrir').classList.toggle('ja', aberta || enviada); $('enviei').classList.toggle('principal', aberta && !enviada);
    $('enviei').disabled = !i.link || enviada; $('copiar').disabled = !i.link;
    $('zerar').disabled = !enviadas.size;
    $('tituloLista').textContent = `${itens.length} ${itens.length === 1 ? 'cliente' : 'clientes'}` + (comErro ? `, ${comErro} para corrigir` : '');
    $('linhas').replaceChildren(...itens.map((x) => el('tr', { class: x.id === atual ? 'atual' : null },
      el('td', {}, el('label', {}, el('input', { type: 'checkbox', checked: enviadas.has(x.id), disabled: !x.link && !enviadas.has(x.id), 'aria-label': 'Enviada para ' + x.nome, onchange: (e) => { if (e.target.checked) enviadas.add(x.id); else enviadas.delete(x.id); const n = itens.indexOf(x); guardar(); mostrar(); $('linhas').rows[n].querySelector('input').focus(); } }))),
      el('td', {}, el('button', { type: 'button', 'aria-current': x.id === atual ? 'true' : null, onclick: () => { atual = x.id; mostrar(); $('linhas').rows[itens.indexOf(x)].querySelector('button').focus(); if (innerWidth <= 860) $('resultado').scrollIntoView(); } }, x.nome)),
      el('td', {}, x.bonito || '-'),
      el('td', {}, x.problemas.length ? el('span', { class: 'ruim' }, x.problemas.join(' ')) : enviadas.has(x.id) ? el('span', { class: 'feito' }, 'Enviada') : x.avisos.length ? el('span', { class: 'aviso' }, x.avisos.join(' ')) : abertas.has(x.id) ? 'Aberta, falta marcar' : 'Pronta'))));
  }

  function inserir(t) {
    const m = $('modelo'), a = m.selectionStart ?? m.value.length;
    m.setRangeText(t, a, m.selectionEnd ?? a, 'end');
    m.focus(); exemplo = false; calcular(); guardar();
  }
  M.MODELOS.forEach((m) => $('modelos').append(el('button', { type: 'button', onclick: () => {
    if ($('modelo').value.trim() && modeloPronto() < 0 && !confirm('Trocar o texto que você escreveu por este modelo?')) return;
    $('modelo').value = m.texto; calcular(); guardar();
  } }, m.nome)));

  const mudou = () => { exemplo = false; clearTimeout(relogio); relogio = setTimeout(() => { calcular(); guardar(); }, 150); };
  for (const id of ['modelo', 'lista', 'loja']) $(id).addEventListener('input', mudou);
  $('guardarLista').onchange = () => { exemplo = false; guardar(); recado($('guardarLista').checked ? 'Lista guardada neste navegador.' : 'Lista apagada do navegador. Ela continua na tela até você fechar.'); };
  $('autorizou').onchange = () => { autorizouExemplo = false; mostrar(); };
  // A caixa que o exemplo marcou vale para gente inventada. Lista nova: quem confirma é a pessoa.
  $('lista').addEventListener('input', () => { if (autorizouExemplo) $('autorizou').checked = autorizouExemplo = false; });
  $('abrir').addEventListener('click', (e) => {
    const i = itens.find((x) => x.id === atual);
    if (!i.link) { e.preventDefault(); return recado('Corrija o problema desta linha antes de abrir.'); }
    if (!$('autorizou').checked) { e.preventDefault(); $('autorizou').focus(); return recado('Antes, confirme que as pessoas autorizaram.'); }
    if (M.ficticio(i.numero)) recado('Número de exemplo. Com um número real, a conversa abre com o texto pronto.');
    abertas.add(i.id);
    setTimeout(mostrar); // o link ainda precisa do href durante este clique
  });
  $('abrir').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !$('abrir').hasAttribute('href')) $('abrir').click(); });
  $('enviei').onclick = () => {
    const n = itens.findIndex((x) => x.id === atual);
    enviadas.add(atual); atual = proxima(n); guardar(); mostrar();
    if (itens.every((x) => !x.link || enviadas.has(x.id))) recado('Pronto, você passou por todas.');
  };
  $('pular').onclick = () => { atual = proxima(itens.findIndex((x) => x.id === atual)); mostrar(); };
  $('copiar').onclick = () => Base.copiar(itens.find((x) => x.id === atual).texto, 'Texto copiado.');
  $('zerar').onclick = () => { if (!confirm('Desmarcar todas as enviadas?')) return; enviadas.clear(); abertas.clear(); atual = proxima(-1); guardar(); mostrar(); };
  $('planilha').onclick = () => Base.baixar('situacao-das-mensagens.csv', Base.escreverCsv([['linha', 'cliente', 'telefone', 'situação'], ...itens.map((x) => [x.linha, x.nome, x.bonito, x.problemas.length ? x.problemas.join(' ') : enviadas.has(x.id) ? 'Enviada' : 'Não enviada'])]), 'text/csv;charset=utf-8');

  const temTrabalho = () => !exemplo && ($('lista').value.trim() || ($('modelo').value.trim() && modeloPronto() < 0));
  $('exemplo').onclick = () => {
    if (temTrabalho() && !confirm('O exemplo ocupa o lugar do que está na tela. Continuar?')) return;
    clearTimeout(relogio);
    exemplo = true; enviadas.clear(); abertas.clear(); atual = null;
    $('modelo').value = M.MODELOS[1].texto; $('lista').value = EXEMPLO; $('loja').value = 'Loja Modelo'; $('autorizou').checked = autorizouExemplo = true;
    calcular();
    if (innerWidth <= 860) $('resultado').scrollIntoView();
  };
  $('limpar').onclick = () => {
    if ((temTrabalho() || Base.ler(CHAVE)) && !confirm('Apagar o texto, a lista e as marcas de enviada?')) return;
    clearTimeout(relogio);
    for (const id of ['modelo', 'lista', 'loja']) $(id).value = '';
    $('guardarLista').checked = $('autorizou').checked = autorizouExemplo = false; exemplo = false; enviadas.clear(); abertas.clear(); atual = null;
    Base.esquecer(CHAVE); calcular();
  };

  const g = Base.ler(CHAVE) || {};
  $('modelo').value = typeof g.modelo === 'string' ? g.modelo : M.MODELOS[0].texto;
  $('loja').value = g.loja || '';
  if (typeof g.lista === 'string') { $('lista').value = g.lista; $('guardarLista').checked = true; enviadas = new Set(Array.isArray(g.enviadas) ? g.enviadas : []); }
  calcular();
})();
