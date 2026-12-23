/* Quatro faturas inventadas, com datas perto de hoje, no formato que o banco entrega. Passam pelo mesmo leitor dos arquivos de verdade. */
(function () {
  'use strict';
  function exemplo(hoje) {
    const [a, m] = hoje.split('-').map(Number), dia = +hoje.slice(8), base = a * 12 + m - 1 - (dia < 21 ? 1 : 0), z = (n) => String(n).padStart(2, '0');
    const linha = (k, d, nome, valor) => { const t = base - 3 + k; return [`${Math.floor(t / 12)}-${z((t % 12) + 1)}-${z(d)}`, nome, valor.toFixed(2)]; };
    const faturas = [];
    for (let k = 0; k < 4; k++) {
      const l = [
        [3, 'NETFLIX.COM SAO PAULO BRA', k < 2 ? 44.9 : 59.9], [4, 'Dm *Spotify', 23.9], [5, 'PG *ACADEMIA CORPO ATIVO', 119.9], [6, 'SUPERMERCADO BOM PRECO', [312.45, 287.1, 344.02, 298.77][k]],
        [7, 'AMAZON PRIME CANAIS', 24.9], [8, 'CEMIG DISTRIBUICAO', [143.22, 158.9, 171.35, 162.08][k]], [9, 'LOJA CASA NOVA - Parcela ' + (k + 3) + '/10', 129.9], [10, 'POSTO AVENIDA', [180, 200, 150, 200][k]],
        [11, 'OPENAI *CHATGPT SUBSCR', [113.4, 110.75, 116.2, 112.9][k]], [12, 'SEGURO CARTAO PROTEGIDO', 12.9], [13, 'MP *CLUBE DO CAFE', 49.9], [14, 'APPLE.COM/BILL', 14.9],
        [15, 'UBER *TRIP HELP.UBER.COM', [18.4, 22.9, 15.35, 31.2][k]], [16, 'SUPERMERCADO BOM PRECO', [201.3, 154.88, 233.4, 187.65][k]], [18, 'DROGARIA DA PRACA', [42.8, 19.9, 67.3, 35][k]],
      ];
      if (k === 1) l.push([17, 'GLOBOPLAY', 27.9], [19, 'Estorno GLOBOPLAY', -27.9]);
      if (k === 3) l.push([13, 'MP *CLUBE DO CAFE', 49.9], [17, 'DUOLINGO', 34.9]);
      l.push([20, 'Pagamento recebido', -1500]);
      const t = base - 3 + k;
      faturas.push({ nome: `exemplo-fatura-${z((t % 12) + 1)}-${Math.floor(t / 12)}.csv`, texto: 'date,title,amount\n' + l.sort((x, y) => x[0] - y[0]).map((x) => linha(k, ...x).join(',')).join('\n') + '\n' });
    }
    return faturas;
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = exemplo; else globalThis.exemploDeFaturas = exemplo;
})();
