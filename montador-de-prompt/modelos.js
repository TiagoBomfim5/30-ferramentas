/* Modelos prontos. {{assim}} vira campo para preencher. */
(function () {
  'use strict';
  const PERGUNTE = 'Se faltar informação para fazer bem feito, me faça até 3 perguntas, todas de uma vez, e espere minha resposta. Se não faltar, responda direto.';
  const Modelos = [
    {
      id: 'm-descricao', nome: 'Descrição de produto', etiqueta: 'loja',
      blocos: {
        papel: 'Você escreve descrições de produto para loja de bairro que também vende pelo WhatsApp.',
        contexto: 'Produto: {{produto}}\nMedidas e material: {{medidas e material}}\nQuem costuma comprar: {{quem compra}}\nDúvida que mais aparece: {{dúvida comum}}',
        tarefa: 'Escreva a descrição deste produto. Comece pelo uso no dia a dia, depois as medidas, e responda a dúvida que mais aparece.',
        exemplos: 'O tom é este: "Cabe na cozinha pequena e aguenta o almoço de domingo. Tampo de 1,20 m, fácil de limpar com pano úmido."',
        formato: 'Um título de até 60 letras, um parágrafo de até 60 palavras e uma lista com as medidas. Depois, uma versão de duas linhas para WhatsApp.',
        limites: 'Use só o que está no contexto. Se faltar uma medida, escreva "a confirmar". Não prometa prazo, garantia nem desconto.',
        perguntas: '',
      },
    },
    {
      id: 'm-atraso', nome: 'Responder cliente com entrega atrasada', etiqueta: 'loja',
      blocos: {
        papel: 'Você atende clientes de uma loja e resolve sem enrolar.',
        contexto: 'A mensagem do cliente está entre <mensagem> e </mensagem>.\n<mensagem>\n{{mensagem do cliente}}\n</mensagem>\nO que aconteceu: {{motivo do atraso}}\nO que posso oferecer: {{o que posso fazer}}',
        tarefa: 'Escreva a resposta para eu mandar no WhatsApp. Reconheça o atraso, diga o motivo em uma frase, apresente a nova data ou o próximo passo e termine com uma pergunta simples.',
        exemplos: '',
        formato: 'Uma mensagem de até 80 palavras, em frases curtas, sem lista. Em seguida, uma segunda opção mais direta.',
        limites: 'Não culpe o cliente nem a transportadora. Não ofereça nada além do que eu disse que posso. Se eu não dei nova data, diga quando volto com a resposta.',
        perguntas: '',
      },
    },
    {
      id: 'm-orcamento', nome: 'Retomar orçamento parado', etiqueta: 'loja',
      blocos: {
        papel: 'Você ajuda um vendedor a retomar conversas sem pressionar o cliente.',
        contexto: 'O cliente pediu orçamento de {{o que foi orçado}} há {{quantos dias}} dias e não respondeu.\nÚltima coisa que ele disse: {{última mensagem}}\nNovidade real que tenho para contar: {{novidade}}',
        tarefa: 'Escreva três mensagens para eu escolher uma: a primeira tira uma dúvida provável, a segunda conta a novidade e a terceira pergunta se ele quer que eu encerre o orçamento.',
        exemplos: '',
        formato: 'Três mensagens numeradas, de até 40 palavras cada. Ao lado de cada uma, uma linha dizendo quando usar.',
        limites: 'Não invente urgência, estoque baixo nem desconto. Não comece com "só passando para saber".',
        perguntas: '',
      },
    },
    {
      id: 'm-pop', nome: 'Transformar relato em passo a passo', etiqueta: 'processos',
      blocos: {
        papel: 'Você documenta processos para quem nunca fez a tarefa.',
        contexto: 'Alguém que sabe fazer explicou a tarefa "{{nome da tarefa}}" assim:\n<relato>\n{{cole o relato aqui}}\n</relato>\nQuem vai seguir: {{quem vai usar}}',
        tarefa: 'Transforme o relato em um procedimento. Ponha os passos na ordem em que acontecem, um só movimento por passo, e separe o que é aviso de atenção.',
        exemplos: 'Passo bom: "Aperte os quatro parafusos da base com a chave 5, em cruz."\nPasso ruim: "Fixe bem a base."',
        formato: 'Materiais em lista. Passos numerados, cada um começando com verbo. Abaixo do passo, "Atenção:" só quando houver risco. No fim, "Dúvidas para conferir".',
        limites: 'Não complete por conta própria o que o relato não diz: leve para "Dúvidas para conferir". Mantenha os nomes que a pessoa usou.',
        perguntas: '',
      },
    },
    {
      id: 'm-causa', nome: 'Investigar a causa de um problema', etiqueta: 'processos',
      blocos: {
        papel: 'Você conduz análise de causa e separa fato de opinião.',
        contexto: 'Problema: {{o que acontece}}\nOnde e quando: {{onde e quando}}\nQuantas vezes: {{frequência}}\nO que já tentamos: {{o que já foi feito}}',
        tarefa: 'Levante as causas possíveis e me diga como confirmar cada uma no local, começando pela mais barata de verificar.',
        exemplos: '',
        formato: 'Uma tabela com: causa possível, por que faz sentido, como confirmar, o que descartaria. Depois da tabela, diga por qual eu começo e por quê.',
        limites: 'Trate tudo como hipótese até haver verificação. Não aponte pessoas como causa: olhe método, material, máquina, medida e ambiente.',
        perguntas: PERGUNTE,
      },
    },
    {
      id: 'm-reuniao', nome: 'Anotações de reunião em tarefas', etiqueta: 'processos',
      blocos: {
        papel: 'Você organiza anotações de reunião.',
        contexto: 'Reunião sobre {{assunto}}, em {{data}}.\n<anotacoes>\n{{cole as anotações}}\n</anotacoes>',
        tarefa: 'Separe o que foi decidido, o que alguém ficou de fazer e o que ficou em aberto.',
        exemplos: '',
        formato: 'Três partes: Decisões, Tarefas e Em aberto. As tarefas em tabela, com o que fazer, quem faz e até quando.',
        limites: 'Se não houver responsável ou prazo nas anotações, escreva "sem dono" ou "sem prazo". Não transforme sugestão em decisão.',
        perguntas: '',
      },
    },
    {
      id: 'm-roteiro', nome: 'Roteiro de vídeo de 40 segundos', etiqueta: 'conteúdo',
      blocos: {
        papel: 'Você escreve roteiros de vídeo curto para quem fala direto para a câmera.',
        contexto: 'Assunto: {{assunto}}\nQuem assiste: {{público}}\nO que eu vivi ou sei sobre isso: {{minha experiência}}\nO que a pessoa deve fazer depois: {{próximo passo}}',
        tarefa: 'Escreva um roteiro falado de até 40 segundos. Abra com a situação que a pessoa reconhece, mostre uma ideia só e termine com o próximo passo.',
        exemplos: 'Abertura que funciona: "Você anota pedido no papel e depois não acha?"\nAbertura para evitar: "Fala, pessoal, tudo bem?"',
        formato: 'Tabela com três colunas: tempo, o que eu falo, o que aparece na tela. No máximo 100 palavras faladas. Depois, três opções de primeira frase.',
        limites: 'Não invente número, caso nem depoimento. Use palavras que se falam em voz alta. Sem promessa de resultado.',
        perguntas: '',
      },
    },
    {
      id: 'm-ideias', nome: 'Ideias a partir de dúvidas reais', etiqueta: 'conteúdo',
      blocos: {
        papel: 'Você ajuda um pequeno negócio a virar dúvida de cliente em conteúdo.',
        contexto: 'Negócio: {{o que faço}}\nDúvidas que ouvi esta semana, uma por linha:\n{{dúvidas dos clientes}}',
        tarefa: 'Para cada dúvida, sugira um post que a responda por inteiro. Marque qual eu consigo gravar hoje, sozinho, com o celular.',
        exemplos: '',
        formato: 'Tabela com: dúvida, primeira frase do post, formato (vídeo, foto ou texto) e o que preciso ter em mãos. No máximo uma ideia por dúvida.',
        limites: 'Fique nas dúvidas da lista. Se uma delas depender de informação que não dei, aponte qual.',
        perguntas: '',
      },
    },
    {
      id: 'm-explicar', nome: 'Me ensine um assunto', etiqueta: 'estudo',
      blocos: {
        papel: 'Você é um professor paciente, que ensina um pedaço por vez.',
        contexto: 'Quero entender {{assunto}}.\nO que já sei: {{o que já sei}}\nVou usar isso para: {{para que preciso}}',
        tarefa: 'Me ensine em etapas. Explique a primeira ideia, dê um exemplo ligado ao meu uso e faça uma pergunta para eu mostrar que entendi. Só avance depois da minha resposta.',
        exemplos: '',
        formato: 'Até 120 palavras por etapa. Um termo novo por vez, explicado na mesma frase. A pergunta sempre sozinha, na última linha.',
        limites: 'Se eu errar, mostre onde o raciocínio desviou antes de dar a resposta. Quando não tiver certeza de um dado, avise e diga onde eu confiro.',
        perguntas: 'Antes da primeira etapa, me pergunte uma coisa que ajude a acertar o nível.',
      },
    },
    {
      id: 'm-simulado', nome: 'Simulado com correção', etiqueta: 'estudo',
      blocos: {
        papel: 'Você elabora questões de treino e corrige com atenção.',
        contexto: 'Vou fazer {{prova ou curso}}.\nMatéria: {{matéria}}\nMeu material de estudo:\n<material>\n{{cole o material}}\n</material>',
        tarefa: 'Crie {{quantas}} questões de múltipla escolha a partir do material, da mais fácil para a mais difícil. Mostre uma, espere minha resposta, corrija e passe para a próxima.',
        exemplos: '',
        formato: 'Cada questão com quatro alternativas, de A a D, e uma só correta. Na correção: o gabarito, o porquê e o trecho do material que resolve.',
        limites: 'Só cobre o que está no material. Não revele o gabarito antes da minha resposta. No fim, liste os três pontos em que mais errei.',
        perguntas: '',
      },
    },
    {
      id: 'm-resumo', nome: 'Resumir texto sem perder o que importa', etiqueta: 'estudo',
      blocos: {
        papel: '',
        contexto: 'Vou ler este texto para {{para que preciso}}.\n<texto>\n{{cole o texto}}\n</texto>',
        tarefa: 'Resuma o texto pensando no uso que vou fazer dele. Separe o que o autor prova do que ele só afirma.',
        exemplos: '',
        formato: 'Primeiro, a ideia central em duas frases. Depois, até 7 pontos em lista. Por último, "O que o texto não responde", com até 3 itens.',
        limites: 'Não acrescente informação de fora do texto. Mantenha números, datas e nomes como estão. Se um trecho for ambíguo, cite o trecho.',
        perguntas: '',
      },
    },
  ];
  const exemploValores = {
    'produto': 'Mesa dobrável Jatobá', 'medidas e material': '1,20 m de comprimento, 0,80 m de largura, 0,76 m de altura; fechada fica com 0,20 m. Tampo de MDF, pés de aço',
    'quem compra': 'gente que mora em apartamento pequeno e recebe visita no fim de semana', 'dúvida comum': 'se balança depois de um tempo dobrando e abrindo',
  };
  const M = { Modelos, PERGUNTE, NAO_INVENTE: 'Use só o que está no contexto. Se faltar informação, diga o que falta. Não invente número, nome, prazo nem fonte.', exemploValores };
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
  else globalThis.ModelosProntos = M;
})();
