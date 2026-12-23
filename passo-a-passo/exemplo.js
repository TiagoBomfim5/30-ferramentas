/* Procedimento de exemplo, com os desenhos feitos no canvas (não há foto de ninguém). */
(function () {
  'use strict';
  const TINTA = '#16202a', MADEIRA = '#d39a5b', ESCURA = '#b87c3f', PAPELAO = '#d9b27c', PAPELAO2 = '#c4995f', VERDE = '#0a5c63', AMARELO = '#ffc21a';

  function desenhar(fundo, cena) {
    const c = document.createElement('canvas');
    c.width = 800; c.height = 600;
    const x = c.getContext('2d');
    x.fillStyle = fundo; x.fillRect(0, 0, 800, 600);
    x.fillStyle = 'rgba(22,32,42,.1)'; x.fillRect(0, 512, 800, 88);
    x.lineWidth = 7; x.lineJoin = x.lineCap = 'round'; x.strokeStyle = TINTA;
    cena(x);
    return c.toDataURL('image/png');
  }
  const caixa = (x, cor, a, b, l, h, r = 6) => { x.fillStyle = cor; x.beginPath(); x.roundRect(a, b, l, h, r); x.fill(); x.stroke(); };
  const forma = (x, cor, ...p) => { x.fillStyle = cor; x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.fill(); x.stroke(); };
  const traco = (x, ...p) => { x.beginPath(); p.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
  const certo = (x, a, b, t = 1) => { x.save(); x.strokeStyle = VERDE; x.lineWidth = 13 * t; traco(x, [a, b], [a + 16 * t, b + 17 * t], [a + 46 * t, b - 20 * t]); x.restore(); };

  function cadeira(x) {
    caixa(x, ESCURA, 318, 330, 22, 150); caixa(x, ESCURA, 460, 330, 22, 150);
    caixa(x, MADEIRA, 282, 70, 30, 270); caixa(x, MADEIRA, 488, 70, 30, 270);
    for (const y of [92, 158, 224]) caixa(x, MADEIRA, 312, y, 176, 34, 3);
    caixa(x, ESCURA, 290, 430, 220, 18, 3);
    caixa(x, MADEIRA, 270, 345, 32, 185); caixa(x, MADEIRA, 498, 345, 32, 185);
    caixa(x, MADEIRA, 250, 316, 300, 42, 10);
  }
  function cubo(x) {
    forma(x, PAPELAO, [220, 220], [500, 260], [500, 545], [220, 495]);
    forma(x, PAPELAO2, [500, 260], [625, 205], [625, 470], [500, 545]);
    forma(x, '#e6c594', [220, 220], [350, 170], [625, 205], [500, 260]);
  }
  const fitaCubo = (x) => { forma(x, '#f4ead6', [336, 237], [386, 244], [512, 191], [466, 185]); forma(x, '#f4ead6', [336, 237], [386, 244], [386, 318], [336, 311]); };

  const cenas = [
    ['#dbe8ea', (x) => {
      caixa(x, ESCURA, 250, 70, 300, 450, 14); caixa(x, '#fff', 276, 118, 248, 376, 4); caixa(x, '#aeb9c1', 340, 48, 120, 52, 10);
      [170, 250, 330, 410].forEach((y, i) => { if (i < 3) certo(x, 298, y + 4, .8); else { x.save(); x.lineWidth = 5; x.strokeRect(300, y - 16, 34, 34); x.restore(); } x.save(); x.strokeStyle = '#8c99a4'; x.lineWidth = 10; traco(x, [366, y - 6], [492, y - 6]); traco(x, [366, y + 18], [440, y + 18]); x.restore(); });
      x.save(); x.translate(585, 395); x.rotate(.5); caixa(x, AMARELO, -16, -150, 32, 190, 4); forma(x, '#f4ead6', [-16, 40], [16, 40], [0, 82]); x.restore();
    }],
    ['#e9e6dc', (x) => {
      cadeira(x);
      x.save(); x.lineWidth = 26; traco(x, [612, 400], [690, 490]); x.lineWidth = 12; x.strokeStyle = AMARELO; traco(x, [616, 405], [688, 488]); x.restore();
      x.save(); x.beginPath(); x.arc(548, 326, 96, 0, 7); x.fillStyle = 'rgba(255,255,255,.55)'; x.fill(); x.lineWidth = 15; x.stroke(); x.restore();
      x.save(); x.lineWidth = 6; x.strokeStyle = '#a5211b'; traco(x, [505, 318], [530, 335], [548, 315], [575, 338]); x.restore();
    }],
    ['#dbe8ea', (x) => {
      cadeira(x);
      for (const a of [252, 480]) { caixa(x, PAPELAO, a, 440, 68, 94, 5); x.save(); x.fillStyle = AMARELO; x.fillRect(a + 3, 472, 62, 20); x.restore(); }
      for (const [a, s] of [[170, 1], [630, -1]]) { x.save(); x.strokeStyle = VERDE; x.lineWidth = 14; traco(x, [a - 60 * s, 486], [a + 44 * s, 486]); traco(x, [a + 14 * s, 456], [a + 46 * s, 486], [a + 14 * s, 516]); x.restore(); }
    }],
    ['#e9e6dc', (x) => {
      cadeira(x);
      x.save(); x.beginPath(); x.roundRect(214, 42, 372, 498, 34); x.fillStyle = 'rgba(150,205,220,.62)'; x.fill(); x.stroke(); x.clip();
      x.lineWidth = 3; x.strokeStyle = 'rgba(255,255,255,.95)'; x.fillStyle = 'rgba(255,255,255,.3)';
      for (let l = 0; l < 12; l++) for (let c = 0; c < 9; c++) { x.beginPath(); x.arc(226 + c * 44 + (l % 2) * 22, 62 + l * 42, 15, 0, 7); x.fill(); x.stroke(); }
      x.restore();
      caixa(x, AMARELO, 214, 270, 372, 30, 0);
    }],
    ['#dbe8ea', (x) => {
      cubo(x); fitaCubo(x);
      x.save(); x.lineWidth = 7; x.beginPath(); x.arc(560, 120, 56, 0, 7); x.fillStyle = AMARELO; x.fill(); x.stroke(); x.beginPath(); x.arc(560, 120, 24, 0, 7); x.fillStyle = '#dbe8ea'; x.fill(); x.stroke(); x.restore();
      forma(x, '#f4ead6', [504, 126], [518, 162], [452, 192], [430, 186]);
    }],
    ['#e9e6dc', (x) => {
      cubo(x); fitaCubo(x);
      x.save(); x.transform(1, .143, 0, 1, 0, 0);
      caixa(x, '#fff', 250, 330, 180, 122, 3); x.lineWidth = 8; x.strokeStyle = '#8c99a4'; traco(x, [270, 358], [370, 358]); traco(x, [270, 382], [340, 382]);
      x.fillStyle = TINTA; [270, 282, 290, 304, 314, 322, 338, 348, 362, 370, 384, 396, 404].forEach((a, i) => x.fillRect(a, 402, i % 3 ? 5 : 8, 34)); x.restore();
      x.save(); x.lineWidth = 11; for (const a of [540, 582]) { const y = 440 - (a - 540) * .45; traco(x, [a, y], [a, y - 88]); traco(x, [a - 14, y - 62], [a, y - 90], [a + 14, y - 74]); } x.restore();
      certo(x, 640, 150, 1.7);
    }],
  ];

  globalThis.exemploPasso = () => ({
    ...Passo.novo(), titulo: 'Embalar uma cadeira para entrega', paraQuem: 'Equipe do depósito', quando: 'Antes de a cadeira ir para o caminhão, com o pedido já separado.',
    materiais: 'Caixa de papelão\nPlástico-bolha\nFita adesiva\nQuatro protetores de papelão\nEtiqueta do pedido\nPano seco', versao: '2', data: '2026-12-22', responsavel: 'Pessoa Exemplo',
    passos: [
      ['Confira o pedido: modelo, cor e quantidade.', 'Se algo não bater, pare e chame quem separou.'],
      ['Olhe a cadeira de todos os lados e passe o pano seco.', 'Risco ou trinca: não embale. Separe a peça e avise.'],
      ['Encaixe um protetor de papelão em cada pé.', ''],
      ['Enrole a cadeira no plástico-bolha, com duas voltas no encosto, e prenda com fita.', 'Não cole fita direto na madeira: ela arranca o verniz.'],
      ['Ponha a cadeira na caixa, feche as abas e passe a fita no meio.', ''],
      ['Cole a etiqueta na lateral, com as setas para cima, e leve para a área de saída.', ''],
    ].map(([texto, atencao], i) => Passo.novoPasso({ texto, atencao, foto: desenhar(...cenas[i]) })),
  });
})();
