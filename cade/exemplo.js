/* Itens inventados do botão "Ver exemplo". As fotos são desenhadas aqui, na hora. */
(function () {
  'use strict';
  const { somarDias, somarMeses, br, criarItem, novoId } = Cade;

  /** Desenha um papel de balcão. Linha com duas partes: uma de cada lado. */
  async function papel(linhas, { fonte = '"Courier New", monospace', largura = 1000 } = {}) {
    const c = document.createElement('canvas'), passo = 52;
    c.width = largura; c.height = linhas.length * passo + 130;
    const x = c.getContext('2d');
    x.fillStyle = '#f7f4ea'; x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#25282b';
    linhas.forEach((l, i) => {
      const y = 90 + i * passo, forte = typeof l === 'string' && l.startsWith('*');
      x.font = `${forte ? 700 : 500} ${forte ? 38 : 32}px ${fonte}`;
      if (typeof l === 'string') { x.textAlign = 'center'; x.fillText(l.replace('*', ''), c.width / 2, y); }
      else { x.textAlign = 'left'; x.fillText(l[0], 60, y); x.textAlign = 'right'; x.fillText(l[1], c.width - 60, y); }
    });
    return new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.88));
  }

  globalThis.Exemplo = async (hoje, preparar) => {
    const agora = Date.now(), tudo = [];
    let n = 0;
    const por = async (dados, foto) => {
      const anexos = [], arquivos = [];
      if (foto) {
        const f = await preparar(new File([foto.blob], foto.nome, { type: 'image/jpeg' })), id = novoId();
        anexos.push({ id, nome: foto.nome, tipo: f.tipo, tamanho: f.bytes.byteLength, mini: f.mini, leitura: foto.texto ? 'feita' : 'fila', confianca: 90, texto: foto.texto || '' });
        arquivos.push({ id, bytes: f.bytes, tipo: f.tipo });
      }
      const quando = agora - n++ * 60000;
      tudo.push({ item: criarItem({ ...dados, anexos, exemplo: true, criado: quando, mudado: quando }), arquivos });
    };
    const plano = (l) => l.map((x) => (typeof x === 'string' ? x.replace('*', '') : x.join(' '))).join('\n');
    const compraFrit = somarDias(hoje, -2), compraGel = somarDias(somarMeses(hoje, -12), 26);

    const cupom = ['*CASA EXEMPLO FICTICIA LTDA', 'CNPJ 00.000.000/0001-00', 'CUPOM FISCAL ELETRONICO', '', ['001 FRITADEIRA SEM OLEO 5L', '1 UN 399,90'], ['QTD TOTAL DE ITENS', '1'], ['VALOR TOTAL R$', '399,90'], '', 'Garantia do fabricante: 12 meses', `Data da compra: ${br(compraFrit)}`, '', 'DOCUMENTO INVENTADO, SEM VALOR'];
    await por({ nome: 'Foto do exemplo', nomeAuto: true }, { blob: await papel(cupom), nome: 'cupom-exemplo.jpg' });
    await por({ nome: 'Passaporte', tipo: 'documento', lugar: 'Gaveta de cima do quarto, no envelope azul' });
    const nota = ['*LOJA EXEMPLO FICTICIA LTDA', 'CNPJ 00.000.000/0001-00', 'DANFE NOTA FISCAL', '', ['001 REFRIGERADOR FROST FREE 375L', '1 UN 2.899,00'], ['VALOR TOTAL R$', '2.899,00'], '', 'Garantia do fabricante: 12 meses', `Emissao: ${br(compraGel)}`, '', 'DOCUMENTO INVENTADO, SEM VALOR'];
    await por({ nome: 'Geladeira da cozinha', tipo: 'nota', lugar: 'Pasta verde', compra: compraGel, garantia: 12, valor: 289900 }, { blob: await papel(nota), nome: 'nota-exemplo.jpg', texto: plano(nota) });
    await por({ nome: 'Seguro do carro', tipo: 'seguro', lugar: 'Pasta verde', vence: somarDias(hoje, 11) });
    await por({ nome: 'CNH', tipo: 'documento', lugar: 'Carteira', vence: somarDias(hoje, 63) });
    await por({ nome: 'Chave reserva do carro', tipo: 'lugar', lugar: 'Pote de vidro da cozinha' });
    const oculos = ['*OTICA EXEMPLO FICTICIA', 'Receita de oculos', '', ['Olho direito', '-1,25'], ['Olho esquerdo', '-1,00'], '', `Validade: ${br(somarDias(hoje, -9))}`, 'DOCUMENTO INVENTADO, SEM VALOR'];
    await por({ nome: 'Receita dos óculos', tipo: 'receita', lugar: 'Porta-luvas do carro', vence: somarDias(hoje, -9) }, { blob: await papel(oculos), nome: 'receita-exemplo.jpg', texto: plano(oculos) });
    await por({ nome: 'Manual da lavadora', tipo: 'manual', lugar: 'Armário da lavanderia', nota: 'Assistência: ligar para a loja com a nota em mãos.' });
    return tudo;
  };
})();
