'use strict';
const $ = (id) => document.getElementById(id);
const GUARDADO = 'gerador-pix:recebedor';
const CAMPOS_FIXOS = ['tipo', 'chave', 'nome', 'cidade'];
let modo = 'uma';

function el(tag, props = {}, ...filhos) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...filhos);
  return n;
}

function desenharQr(codigo) {
  const qr = qrcode(0, 'M');
  qr.addData(codigo, 'Byte');
  qr.make();
  // Preto no branco, com a margem de 4 módulos que o leitor precisa.
  return qr.createDataURL(8, 32);
}

function cartao(pix, vencimento) {
  const copiar = el('button', { type: 'button', textContent: 'Copiar código' });
  copiar.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(pix.codigo);
      copiar.textContent = 'Copiado';
    } catch {
      getSelection().selectAllChildren(codigo);
      copiar.textContent = 'Use Ctrl+C';
    }
    setTimeout(() => (copiar.textContent = 'Copiar código'), 2000);
  });
  const codigo = el('code', { textContent: pix.codigo });
  const imagem = el('img', { src: desenharQr(pix.codigo), alt: 'QR Code PIX de ' + (pix.centavos ? PixLoja.reais(pix.centavos) : 'valor livre') });
  const baixar = el('a', { href: imagem.src, download: 'pix-' + (pix.pedido === '***' ? 'cobranca' : pix.pedido) + '.gif', textContent: 'Baixar imagem' });
  return el('article', { className: 'cartao' },
    imagem,
    el('div', { className: 'dados' },
      el('strong', { textContent: pix.centavos ? PixLoja.reais(pix.centavos) : 'Valor livre' }),
      pix.descricao ? el('span', { textContent: pix.descricao }) : '',
      el('span', { textContent: 'Para ' + pix.nome }),
      el('span', { textContent: 'Chave ' + pix.chave }),
      pix.pedido === '***' ? '' : el('span', { textContent: 'Identificador ' + pix.pedido }),
      codigo,
      el('div', { className: 'botoes' }, copiar, baixar)));
}

function mostrarErro(mensagens, campo) {
  $('erro').replaceChildren(...mensagens.map((m) => el('p', { textContent: m })));
  $('erro').hidden = mensagens.length === 0;
  document.querySelectorAll('[aria-invalid]').forEach((n) => n.removeAttribute('aria-invalid'));
  const alvo = campo && $(campo);
  if (alvo) { alvo.setAttribute('aria-invalid', 'true'); alvo.focus(); }
}

function mostrar(lista) {
  $('cartoes').replaceChildren(...lista.map((p) => cartao(p)));
  const tem = lista.length > 0;
  $('vazio').hidden = tem;
  $('acoes').hidden = !tem;
  $('lembrete').hidden = !tem;
  const soma = lista.reduce((s, p) => s + (p.centavos || 0), 0);
  $('total').textContent = lista.length + (lista.length === 1 ? ' cobrança' : ' cobranças') + (soma ? ', total ' + PixLoja.reais(soma) : '');
}

function recebedor() {
  return Object.fromEntries(CAMPOS_FIXOS.map((c) => [c, $(c).value]));
}

let deExemplo = false;
function guardar() {
  if (deExemplo) return; // o exemplo não apaga nem troca os dados lembrados
  try {
    if ($('lembrar').checked) localStorage.setItem(GUARDADO, JSON.stringify(recebedor()));
    else localStorage.removeItem(GUARDADO);
  } catch { /* navegador sem armazenamento: segue sem lembrar */ }
}

$('formulario').addEventListener('submit', (ev) => {
  ev.preventDefault();
  mostrar([]);
  try {
    if (modo === 'uma') {
      const aberto = $('aberto').checked;
      const pix = PixLoja.gerarPix({ ...recebedor(), centavos: aberto ? null : PixLoja.paraCentavos($('valor').value), valorAberto: aberto, pedido: $('pedido').value, descricao: $('descricao').value });
      mostrar([pix]);
    } else {
      const { itens, erros } = PixLoja.lerLote($('lote').value);
      const prontos = [];
      for (const item of itens) {
        try { prontos.push(PixLoja.gerarPix({ ...recebedor(), ...item })); }
        catch (e) {
          if (CAMPOS_FIXOS.includes(e.campo)) throw e;
          erros.push({ linha: item.linha, mensagem: e.message });
        }
      }
      if (!itens.length && !erros.length) throw new PixLoja.ErroPix('lote', 'Cole pelo menos uma cobrança.');
      // Com qualquer linha errada, não entrega lote pela metade.
      if (erros.length) {
        mostrarErro(['Nenhum QR Code foi gerado. Corrija:', ...erros.sort((a, b) => a.linha - b.linha).map((e) => 'Linha ' + e.linha + ': ' + e.mensagem)], 'lote');
        return;
      }
      mostrar(prontos);
    }
    mostrarErro([]);
    guardar();
  } catch (e) {
    if (!(e instanceof PixLoja.ErroPix)) throw e;
    mostrarErro([e.message], e.campo);
  }
});

function trocarModo(novo) {
  modo = novo;
  for (const m of ['uma', 'varias']) {
    const ativo = m === novo;
    $('aba-' + m).setAttribute('aria-selected', String(ativo));
    $('aba-' + m).tabIndex = ativo ? 0 : -1;
    $('painel-' + m).hidden = !ativo;
  }
  mostrarErro([]);
}
for (const m of ['uma', 'varias']) {
  $('aba-' + m).addEventListener('click', () => trocarModo(m));
  $('aba-' + m).addEventListener('keydown', (ev) => {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    const outro = m === 'uma' ? 'varias' : 'uma';
    trocarModo(outro);
    $('aba-' + outro).focus();
  });
}

$('aberto').addEventListener('change', () => ($('valor').disabled = $('aberto').checked));
$('imprimir').addEventListener('click', () => print());
$('lembrar').addEventListener('change', guardar);

function atualizarSobra() {
  let texto = '';
  try {
    const limite = PixLoja.limiteDescricao(PixLoja.normalizarChave($('tipo').value, $('chave').value));
    texto = PixLoja.limparTexto($('descricao').value).length + ' de ' + limite + ' letras';
  } catch { /* chave ainda incompleta */ }
  $('sobra').textContent = texto;
}
for (const c of ['tipo', 'chave', 'descricao']) $(c).addEventListener('input', atualizarSobra);

try {
  const salvo = JSON.parse(localStorage.getItem(GUARDADO) || 'null');
  if (salvo) {
    CAMPOS_FIXOS.forEach((c) => ($(c).value = salvo[c] || ''));
    $('lembrar').checked = true;
  }
} catch { /* dado antigo ilegível: começa vazio */ }
atualizarSobra();

// Endereço example.com é reservado para exemplos: não existe conta PIX nele.
$('exemplo').addEventListener('click', () => {
  if (($('chave').value || $('valor').value) && !confirm('O exemplo substitui o que você preencheu. Continuar?')) return;
  trocarModo('uma');
  for (const [id, v] of Object.entries({ tipo: 'email', chave: 'loja@example.com', nome: 'Loja Exemplo', cidade: 'Sao Paulo', valor: '150,00', pedido: 'VENDA10', descricao: 'Exemplo, nao pague' })) $(id).value = v;
  deExemplo = true;
  try { $('formulario').requestSubmit(); } finally { deExemplo = false; }
});
