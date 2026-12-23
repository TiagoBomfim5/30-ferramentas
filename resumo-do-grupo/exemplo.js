/* Conversa inventada, montada em volta do dia de hoje para as datas ficarem sempre à frente. */
(function () {
  'use strict';
  function exemplo(agora) {
    const DIA = 864e5, hoje = Math.floor(agora / DIA) * DIA, p = (n) => String(n).padStart(2, '0');
    let sab = hoje + 2 * DIA;
    while (new Date(sab).getUTCDay() !== 6) sab += DIA;
    const num = (t) => new Date(t).getUTCDate(), d = (n, h) => { const x = new Date(hoje - n * DIA); return `${p(x.getUTCDate())}/${p(x.getUTCMonth() + 1)}/${x.getUTCFullYear()} ${h}`; };
    const N = 'Tia Neide', B = 'Primo Beto', V = 'Vó Dalva', O = 'Tio Osmar', R = 'Renata Prado', C = 'Carol';
    const falas = [
      [9, '18:00', null, 'As mensagens e ligações são protegidas com a criptografia de ponta a ponta. Toque para saber mais.'],
      [9, '18:00', null, `${N} criou o grupo "Churrasco da família"`],
      [9, '18:02', N, 'Povo, abri esse grupo porque no outro só tem figurinha'],
      [9, '18:03', O, '<Mídia oculta>'],
      [9, '18:05', N, 'Osmar...'],
      [3, '19:02', N, 'Boa noite, família!'],
      [3, '19:03', N, `Vamos fazer o churrasco no sábado, dia ${num(sab)}, às 13h aqui em casa?`],
      [3, '19:05', B, 'Eu topo!! Já tô com fome'],
      [3, '19:06', V, 'Que bom meus filhos. Vou rezar pra não chover'],
      [3, '19:10', B, 'fechado então'],
      [3, '19:12', N, 'Renata, você traz o gelo?'],
      [3, '19:13', B, 'Eu levo o carvão'],
      [3, '19:15', O, 'kkkkk da última vez o Beto esqueceu o carvão e a gente comeu vinagrete'],
      [3, '19:16', B, 'foi UMA vez'],
      [3, '19:20', N, 'Fica R$ 35 por pessoa. Criança e Vó não pagam'],
      [3, '19:21', N, 'Meu pix é neide.churrasco@exemplo.com.br'],
      [3, '19:22', V, 'Eu pago sim senhora'],
      [3, '19:40', O, 'alguém sabe se a piscina tá limpa?'],
      [2, '08:00', V, 'Bom dia!! Deus abençoe o dia de todos'],
      [2, '08:01', V, '<Mídia oculta>'],
      [2, '08:10', B, 'bom dia vó'],
      [2, '12:01', C, 'Cheguei no grupo agora, o que eu perdi?'],
      [2, '12:03', O, 'só o Beto prometendo carvão'],
      [2, '12:10', C, 'Eu faço a maionese'],
      [2, '12:11', C, 'receita aqui ó https://receitas.exemplo.com/maionese-da-familia'],
      [2, '12:15', V, 'Sem cebola minha filha'],
      [2, '12:31', N, `Gente, mudou para domingo, dia ${num(sab + DIA)}, às 12h. O Osmar trabalha sábado`],
      [2, '12:32', O, 'desculpa aí, é plantão'],
      [2, '12:40', B, 'tranquilo, domingo eu posso'],
      [2, '12:41', C, 'pra mim também dá'],
      [2, '18:20', C, 'Quem vai buscar a Vó?'],
      [2, '20:05', O, 'Mensagem apagada'],
      [2, '20:06', B, 'apagou por quê?? conta'],
      [1, '09:00', N, 'Atenção: a churrasqueira nova chegou, ninguém encosta antes de mim'],
      [1, '09:04', O, 'hahaha sim senhora'],
      [1, '13:30', B, 'comprei a carne, deu R$ 412,80. Mando a nota aqui'],
      [1, '13:31', B, 'IMG-0001-nota-da-carne.jpg (arquivo anexado)'],
      [1, '19:00', V, 'Renatinha, me ensina a mandar áudio?'],
      [1, '19:10', V, '<Mídia oculta>'],
      [1, '19:11', O, 'aprendeu, Vó'],
      [1, '21:00', N, 'Pessoal, confirmem até amanhã quantas pessoas vão, por favor'],
      [0, '00:01', C, 'vamos eu e o Pudim. O Pudim é o cachorro'],
      [0, '00:02', O, 'o Pudim paga meia?'],
      [0, '00:04', C, 'kkkk ele traz o osso dele'],
    ];
    const ate = agora - 6e4;
    return falas.map(([n, h, quem, t]) => `${d(n, h)} - ${quem ? quem + ': ' : ''}${t}`).filter((_, k) => { const [n, h] = falas[k]; const [a, b] = h.split(':'); return hoje - n * DIA + (+a * 60 + +b) * 6e4 <= ate; }).join('\n');
  }
  const Exemplo = { conversa: exemplo, nome: 'Churrasco da família', eu: { nome: 'Renata Prado', apelidos: ['Renatinha', 'Rê'] } };
  if (typeof module !== 'undefined' && module.exports) module.exports = Exemplo; else globalThis.Exemplo = Exemplo;
})();
