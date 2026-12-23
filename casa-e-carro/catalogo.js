(function () {
  'use strict';
  // Intervalos comuns de partida. O que tem regra oficial conferida está no README, com a fonte.
  // t(nome, n, u, km) repete por tempo ou km; v(nome) vence em data que a pessoa preenche; d(nome, dias) mede quanto dura.
  const t = (chave, nome, n, u, km, extra) => ({ chave, nome, modo: 'intervalo', n, u, km: km || null, ...extra });
  const v = (chave, nome, n, extra) => ({ chave, nome, modo: 'data', n, u: 'm', km: null, ...extra });
  const d = (chave, nome, dias, extra) => ({ chave, nome, modo: 'duracao', n: dias, u: 'd', km: null, ...extra });
  const MANUAL = 'Confira o intervalo no manual: ele muda de modelo para modelo.';
  const ESTADO = 'A data muda por estado e final de placa. Veja no site do Detran ou da Fazenda do seu estado.';
  // so: 'mais' não entra sozinho; aparece como sugestão ao acrescentar.
  const COISAS = [
    { id: 'carro', nome: 'Carro', tipo: 'carro', cuidados: [
      t('oleo', 'Trocar óleo e filtro do motor', 12, 'm', 10000, { dica: MANUAL }),
      t('pneus', 'Calibrar os pneus', 1, 'm', null, { dica: 'A pressão certa está na etiqueta da porta ou no manual. Antes de viajar, calibre de novo.' }),
      t('rodizio', 'Alinhar, balancear e fazer rodízio', 12, 'm', 10000, { dica: MANUAL }),
      t('freios', 'Conferir pastilhas e discos de freio', 12, 'm', 10000, { dica: 'Barulho, vibração ou luz acesa: não espere a data.' }),
      t('filtro-ar', 'Trocar filtro de ar do motor', 12, 'm', 20000, { dica: MANUAL }),
      v('ipva', 'Pagar o IPVA', 12, { dica: ESTADO }),
      v('licenciamento', 'Fazer o licenciamento', 12, { dica: 'O licenciamento é anual. ' + ESTADO }),
      v('seguro', 'Renovar o seguro', 12, { so: 'mais', dica: 'A data do fim está na apólice.' }),
      t('fluido-freio', 'Trocar fluido de freio', 24, 'm', null, { so: 'mais', dica: MANUAL }),
      t('cabine', 'Trocar filtro do ar-condicionado', 12, 'm', 15000, { so: 'mais', dica: MANUAL }),
      t('palhetas', 'Trocar palhetas do limpador', 12, 'm', null, { so: 'mais', dica: 'Se riscar ou deixar falha na água, troque antes.' }),
      t('bateria', 'Testar a bateria', 12, 'm', null, { so: 'mais', dica: 'Muita oficina testa na hora. Partida fraca é sinal para testar já.' }),
      t('arrefecimento', 'Conferir o líquido de arrefecimento', 3, 'm', null, { so: 'mais', dica: 'Só com o motor frio.' }),
      t('correia', 'Trocar a correia dentada', 60, 'm', 60000, { so: 'mais', dica: 'O intervalo muda muito e nem todo motor tem correia. Só o manual diz o certo.' }),
      v('cnh', 'Renovar a CNH', null, { so: 'mais', dica: 'Use a validade escrita no documento.' }),
    ] },
    { id: 'moto', nome: 'Moto', tipo: 'moto', cuidados: [
      t('oleo', 'Trocar óleo do motor', 6, 'm', 3000, { dica: MANUAL }),
      t('corrente', 'Limpar e lubrificar a corrente', 1, 'm', 500, { dica: MANUAL }),
      t('pneus', 'Calibrar os pneus', 15, 'd', null, { dica: 'A pressão certa está no manual ou na etiqueta da moto.' }),
      t('freios', 'Conferir os freios', 6, 'm', 5000, { dica: 'Barulho ou manete mole: não espere a data.' }),
      v('ipva', 'Pagar o IPVA', 12, { dica: ESTADO }),
      v('licenciamento', 'Fazer o licenciamento', 12, { dica: 'O licenciamento é anual. ' + ESTADO }),
      t('filtro-ar', 'Trocar filtro de ar', 12, 'm', 12000, { so: 'mais', dica: MANUAL }),
      t('relacao', 'Conferir corrente, coroa e pinhão', 12, 'm', 10000, { so: 'mais', dica: MANUAL }),
      v('seguro', 'Renovar o seguro', 12, { so: 'mais', dica: 'A data do fim está na apólice.' }),
      v('cnh', 'Renovar a CNH', null, { so: 'mais', dica: 'Use a validade escrita no documento.' }),
    ] },
    { id: 'ar', nome: 'Ar-condicionado', tipo: 'casa', cuidados: [
      t('ar-filtro', 'Lavar o filtro do ar-condicionado', 1, 'm', null, { dica: 'Com muito uso ou poeira, antes. ' + MANUAL }),
      t('ar-limpeza', 'Limpeza completa do ar-condicionado', 12, 'm', null, { dica: MANUAL }),
    ] },
    { id: 'filtro', nome: 'Filtro de água', tipo: 'casa', cuidados: [t('refil', 'Trocar o refil do filtro de água', 6, 'm', null, { compra: 'Refil do filtro de água', dica: 'O refil traz a validade em meses e em litros. Vale o que vier primeiro.' })] },
    { id: 'gas', nome: 'Gás de botijão', tipo: 'casa', cuidados: [
      d('gas', 'Trocar o botijão de gás', 45, { compra: 'Botijão de gás', unidade: 'botijão', dica: 'A partir da segunda troca, a conta usa o ritmo da sua casa.' }),
      v('mangueira', 'Trocar a mangueira do gás', 60, { dica: 'O ano do fim da validade vem gravado na mangueira, depois de VAL. Se só tem o ano, use janeiro. Rachou ou ressecou, troque já.' }),
    ] },
    { id: 'galao', nome: 'Galão de água', tipo: 'casa', cuidados: [d('galao', 'Trocar o galão de água', 10, { compra: 'Galão de água', unidade: 'galão', dica: 'A partir da segunda troca, a conta usa o ritmo da sua casa.' })] },
    { id: 'caixa', nome: "Caixa d'água", tipo: 'casa', cuidados: [t('caixa', "Limpar a caixa d'água", 6, 'm', null, { dica: 'Companhias de água costumam recomendar a cada 6 meses. Veja a da sua cidade.' })] },
    { id: 'extintor', nome: 'Extintor', tipo: 'casa', cuidados: [v('extintor', 'Levar o extintor para revisão', 12, { dica: 'Use a data da etiqueta do extintor. Confira também se o ponteiro está no verde.' })] },
    { id: 'lavar', nome: 'Máquina de lavar', tipo: 'casa', cuidados: [t('lavar-filtro', 'Limpar o filtro da máquina de lavar', 1, 'm', null, { dica: MANUAL }), t('lavar-tambor', 'Lavar a máquina por dentro', 3, 'm', null, { dica: MANUAL })] },
    { id: 'geladeira', nome: 'Geladeira', tipo: 'casa', cuidados: [t('geladeira', 'Limpar a geladeira e a borracha da porta', 3, 'm', null, { dica: MANUAL })] },
    { id: 'pet', nome: 'Pet', tipo: 'casa', cuidados: [
      d('racao', 'Comprar ração', 30, { compra: 'Ração', unidade: 'pacote', dica: 'A partir da segunda compra, a conta usa o ritmo da sua casa.' }),
      t('raiva', 'Vacina contra a raiva', 12, 'm', null, { dica: 'Confira a carteira de vacinação e a campanha da sua cidade.' }),
      t('pulgas', 'Remédio contra pulgas e carrapatos', 1, 'm', null, { dica: 'O prazo muda por produto: veja a bula ou pergunte ao veterinário.' }),
      t('vermifugo', 'Vermífugo', 6, 'm', null, { dica: 'Quem define o prazo é o veterinário.' }),
    ] },
    { id: 'plantas', nome: 'Plantas', tipo: 'casa', cuidados: [t('regar', 'Regar as plantas', 3, 'd', null, { dica: 'Depende da planta e do calor. Ponha o dedo na terra: se estiver úmida, adie.' }), t('adubar', 'Adubar as plantas', 2, 'm', null, { dica: 'Siga a embalagem do adubo.' })] },
    { id: 'pragas', nome: 'Dedetização', tipo: 'casa', cuidados: [t('pragas', 'Dedetizar a casa', 6, 'm', null, { dica: 'Use o prazo de garantia que a empresa deu.' })] },
    { id: 'papeis', nome: 'IPTU e seguro', tipo: 'casa', cuidados: [v('iptu', 'Pagar o IPTU', 12, { dica: 'A data está no carnê ou no site da prefeitura.' }), v('seguro-casa', 'Renovar o seguro da casa', 12, { dica: 'A data do fim está na apólice.' })] },
  ];
  const achar = (chave, tipo) => { for (const c of COISAS) if (c.tipo === tipo) { const x = c.cuidados.find((y) => y.chave === chave); if (x) return x; } return null; };
  /** Cria os cuidados de uma coisa num lugar. Já nascem perguntando quando foi a última vez. */
  function montar(coisa, lugar, grupo, novoId, mod, quais) {
    return coisa.cuidados.filter((x) => (quais ? quais.includes(x.chave) : x.so !== 'mais')).map((x) => ({ id: novoId(), mod, lugar, grupo: grupo || '', nome: x.nome, chave: x.chave, modo: x.modo, n: x.n, u: x.u, km: x.km, base: null, adiado: null, pergunta: true, agenda: null }));
  }
  const Catalogo = { COISAS, achar, montar };
  if (typeof module !== 'undefined' && module.exports) module.exports = Catalogo; else globalThis.Catalogo = Catalogo;
})();
