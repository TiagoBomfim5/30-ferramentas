/* Palavras que o entendedor conhece, sem acento e em minúscula. Só palavras: a regra fica em nucleo.js. */
(function () {
  'use strict';
  const lista = (s) => new Set(s.trim().split(/\s*,\s*|\s*\n\s*/).filter(Boolean));
  const Lexico = {
    // Terminam em ar, er ou ir e não são verbo.
    naoVerbo: lista(`acucar, celular, colher, mulher, jantar, lugar, bar, mar, par, lar, ar, particular, escolar, familiar, popular, militar, similar, solar, hospitalar, hamburguer, chester, freezer, lider,
      poster, ziper, elixir, altar, radar, titular, regular, exemplar, pomar, caviar, nectar, cesar, oscar, omar, edgar, valter, walter, wagner, ester, esther, jennifer, peter, kleber, cleber, eder, roger, heber, super, master,
      laser, banner, container, blazer, qualquer, sequer, tender, cooler, timer, prazer, dever, talher, bazar, molar, pilar, vestibular, preliminar, cooper, uber, sueter, scanner, toner`),
    // Verbos que separam itens mesmo sem vírgula, como acontece no ditado.
    fortes: lista(`comprar, pagar, ligar, marcar, buscar, levar, mandar, enviar, lavar, limpar, estudar, agendar, responder, entregar, consertar, trocar, pegar, arrumar, resolver, devolver, terminar, fazer, renovar, cancelar,
      transferir, tomar, passar, imprimir, assinar, preparar, organizar, avisar, cobrar, visitar, regar, tirar, colocar, desmarcar, remarcar, confirmar, pesquisar, abastecer, guardar, cortar`),
    // Pedido do jeito que chega no WhatsApp: "compra pão, pega o menino". Só vale no começo do item.
    pedidos: { compra: 'comprar', compre: 'comprar', paga: 'pagar', pague: 'pagar', pega: 'pegar', pegue: 'pegar', busca: 'buscar', busque: 'buscar', leva: 'levar', leve: 'levar', liga: 'ligar', ligue: 'ligar', manda: 'mandar', mande: 'mandar', traz: 'trazer', traga: 'trazer', passa: 'passar', passe: 'passar', marca: 'marcar', marque: 'marcar', lava: 'lavar', lave: 'lavar', limpa: 'limpar', limpe: 'limpar', faz: 'fazer', faca: 'fazer', avisa: 'avisar', avise: 'avisar', deixa: 'deixar', deixe: 'deixar', tira: 'tirar', tire: 'tirar', responde: 'responder', responda: 'responder', confirma: 'confirmar', confirme: 'confirmar', resolve: 'resolver', resolva: 'resolver', arruma: 'arrumar', arrume: 'arrumar', devolve: 'devolver', devolva: 'devolver', envia: 'enviar', envie: 'enviar', imprime: 'imprimir', imprima: 'imprimir', assina: 'assinar', assine: 'assinar', coloca: 'colocar', coloque: 'colocar', poe: 'por', ve: 'ver', veja: 'ver', agende: 'agendar', troque: 'trocar', cancela: 'cancelar', cancele: 'cancelar', fala: 'falar', fale: 'falar', pergunta: 'perguntar', pergunte: 'perguntar' },
    // Ação de sair de casa: com hora ou data, vira compromisso.
    saidas: lista('ir, buscar, levar, encontrar, viajar, visitar, jantar, almocar, sair, chegar, embarcar, assistir, participar, apresentar'),
    saidasComData: lista('viajar, encontrar, jantar, almocar, visitar, embarcar'),
    compromissos: lista(`dentista, consulta, consultas, reuniao, reunioes, medico, medica, exame, exames, aula, aulas, prova, provas, aniversario, aniver, niver, reveillon, celula, vigilia, ebd, retiro, congresso, seminario, bodas, festa, festinha, casamento, almoco, jantar, culto, missa, jogo, show, voo, viagem, entrevista,
      vacina, vacinacao, cabeleireiro, cabeleireira, salao, manicure, pedicure, unha, barbeiro, barbearia, fisioterapia, fisioterapeuta, fisio, terapia, psicologo, psicologa, psiquiatra, pediatra, ginecologista, cardiologista, dermatologista,
      dermato, oftalmologista, oftalmo, ortopedista, oculista, nutricionista, academia, treino, pilates, yoga, natacao, futebol, volei, bale, ensaio, formatura, batizado, churrasco, visita, audiencia, pericia, revisao, oficina, veterinario,
      veterinaria, live, call, encontro, apresentacao, evento, passeio, excursao, velorio, enterro, cinema, teatro, palestra, curso, workshop, simulado, vestibular, enem, vistoria, mudanca, plantao, ultrassom, ressonancia, raio-x, cirurgia, retorno,
      sessao, happy, cafe da manha, cha de bebe, cha de panela, banho e tosa, corrida, depilacao, massagem, tosa, rodizio, confraternizacao, amigo secreto, ceia`),
    noite: /\b(jantar|festa|cinema|show|balada|teatro|culto|pizza|rodizio|happy|jogo|futebol|churrasco|ceia|novela|live|bar)\b/,
    cedo: /\b(acordar|levantar|despertar|despertador|voo|correr|corrida|treino|academia|caminhada|caminhar|jejum|exame|cafe da manha|aeroporto)\b/,
    contas: lista('boleto, boletos, fatura, faturas, aluguel, condominio, iptu, ipva, mensalidade, parcela, prestacao, darf, inss, financiamento, licenciamento, consorcio, cartao, imposto, dizimo'),
    // Só viram conta com valor, vencimento ou lista de contas: sozinhas têm outro sentido.
    contasFracas: lista('luz, agua, energia, internet, gas, seguro, escola, colegio, faculdade, telefone, celular, netflix, academia, creche, convenio, plano, multa, tv, wifi, diarista, faxineira, spotify, curso, conta'),
    venceENaoPaga: /\b(cnh|carteira|passaporte|visto|garantia|prazo|inscricao|inscricoes|rg|receita|contrato|validade|extintor|matricula)\b/,
    produtos: lista(`arroz, feijao, macarrao, oleo, azeite, sal, acucar, cafe, leite, pao, paes, paozinho, manteiga, margarina, queijo, presunto, mortadela, iogurte, requeijao, ovo, ovos, carne, frango, peixe, linguica, salsicha, bacon, banana, bananas,
      maca, macas, laranja, laranjas, limao, limoes, uva, uvas, mamao, melancia, abacaxi, manga, morango, abacate, pera, tomate, tomates, cebola, cebolas, alho, batata, batatas, cenoura, cenouras, alface, couve, brocolis, repolho, pepino, pimentao,
      abobrinha, mandioca, milho, ervilha, cheiro-verde, coentro, salsinha, cebolinha, farinha, fuba, fermento, aveia, granola, biscoito, biscoitos, bolacha, bolachas, chocolate, sorvete, refrigerante, coca, suco, cerveja, cervejas, vinho, agua, gas, gelo,
      carvao, molho, maionese, ketchup, mostarda, vinagre, tempero, detergente, sabao, amaciante, desinfetante, alcool, esponja, esponjas, papel, guardanapo, sabonete, shampoo, xampu, condicionador, desodorante, absorvente, algodao, fralda, fraldas,
      lenco, racao, areia, pilha, pilhas, lampada, lampadas, remedio, remedios, dipirona, curativo, tapioca, goma, amido, atum, sardinha, lentilha, pipoca, bolo, torrada, geleia, mel, nescau, achocolatado, mussarela, muçarela, polpa, vassoura, fosforo, isqueiro, vela, velas, panetone, repelente, protetor, hidratante, carregador, capinha, bateria, castanha, castanhas, nozes, peru, chester, pernil, picanha, costela, bisteca, file, coxinha, hamburguer, pizza, lasanha, nhoque, ricota, nata, chantilly, gelatina, cereja, kiwi, ameixa, pessego, tangerina, mexerica, coco, caju, maracuja, acai, beterraba, berinjela, quiabo, chuchu, inhame, abobora, espinafre, rucula, agriao, palmito, azeitona, azeitonas, paprica, oregano, colorau, canela, louro, curcuma, chia, linhaca, amendoim, energetico, whisky, vodka, espumante, prosecco, champanhe, multiuso, limpador, lustra, inseticida, veneno, cotonete, prestobarba, gilete, bombril, saco, sacos, papel-toalha, caderno, cadernos, lapis, caneta, canetas, cola, tesoura, borracha, apontador, mochila, cartolina, refri, linguicinha, creme, esparadrapo, soro, gaze, band-aid`),
    // "suco de uva" dito "suco uva": a segunda palavra não é outro produto.
    levaSabor: lista('suco, bolo, sorvete, doce, geleia, iogurte, biscoito, bolacha, molho, creme, oleo, cha, torta, caldo, tempero, racao, leite, pao, polpa, papel, goma, farinha, agua, vela, alcool, barra'),
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Lexico; else globalThis.Lexico = Lexico;
})();
