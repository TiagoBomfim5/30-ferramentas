/* Fotos de exemplo, desenhadas na hora: móveis inventados, com orientação e localização fictícias gravadas no arquivo. */
(function (raiz) {
  'use strict';
  /** Bloco APP1 de JPEG com orientação e, se pedido, uma coordenada no meio do oceano (0, 0). */
  function app1(orientacao, gps) {
    const n = gps ? 140 : 26, t = new DataView(new ArrayBuffer(n));
    const campo = (p, marca, tipo, qtd, valor) => { t.setUint16(p, marca); t.setUint16(p + 2, tipo); t.setUint32(p + 4, qtd); if (tipo === 3) t.setUint16(p + 8, valor); else if (tipo === 2) t.setUint8(p + 8, valor); else t.setUint32(p + 8, valor); };
    t.setUint16(0, 0x4d4d);
    t.setUint16(2, 42);
    t.setUint32(4, 8);
    t.setUint16(8, gps ? 2 : 1);
    campo(10, 0x0112, 3, 1, orientacao);
    if (gps) {
      campo(22, 0x8825, 4, 1, 38);
      t.setUint16(38, 4);
      campo(40, 1, 2, 2, 78); // N
      campo(52, 2, 5, 3, 92);
      campo(64, 3, 2, 2, 87); // W
      campo(76, 4, 5, 3, 116);
      for (let p = 92; p < 140; p += 8) t.setUint32(p + 4, 1);
    }
    const corpo = new Uint8Array(t.buffer), s = new Uint8Array(10 + corpo.length);
    s.set([0xff, 0xe1, (corpo.length + 8) >> 8, (corpo.length + 8) & 255, 0x45, 0x78, 0x69, 0x66, 0, 0]);
    s.set(corpo, 10);
    return s;
  }
  /** Coloca o bloco logo depois do começo do JPEG. */
  function comExif(jpeg, orientacao, gps) {
    const e = app1(orientacao, gps), s = new Uint8Array(jpeg.length + e.length);
    s.set(jpeg.subarray(0, 2));
    s.set(e, 2);
    s.set(jpeg.subarray(2), 2 + e.length);
    return s;
  }

  // Cenas em unidades de 1000 no lado menor; x 0 é o centro, y 0 é o chão (para cima é negativo).
  const cx = (c, cor, x, y, w, h) => { c.fillStyle = cor; c.fillRect(x, y, w, h); };
  const pol = (c, cor, ...p) => { c.fillStyle = cor; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.fill(); };
  const disco = (c, cor, x, y, r) => { c.fillStyle = cor; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  const planta = (c, x, y, k) => {
    for (const [a, h] of [[-0.9, 150], [-0.5, 210], [0, 250], [0.45, 220], [0.85, 160]]) {
      c.save(); c.translate(x, y - 70 * k); c.rotate(a); c.fillStyle = a % 0.9 ? '#2f6b4a' : '#3f8159';
      c.beginPath(); c.ellipse(0, (-h * k) / 2, 34 * k, (h * k) / 2, 0, 0, 7); c.fill(); c.restore();
    }
    pol(c, '#b8573a', [x - 60 * k, y - 90 * k], [x + 60 * k, y - 90 * k], [x + 44 * k, y], [x - 44 * k, y]);
  };
  const CENAS = {
    mesa: { parede: '#d8825b', chao: '#8a5236', desenho(c) {
      cx(c, '#f3d9bd', -300, -770, 230, 300); cx(c, '#24414a', -282, -752, 194, 264); disco(c, '#f0b545', -185, -625, 56);
      cx(c, '#3b2217', -335, -330, 670, 40); cx(c, '#57341f', -335, -350, 670, 26);
      for (const x of [-305, 271]) pol(c, '#3b2217', [x, -290], [x + 34, -290], [x + 26, 40], [x + 8, 40]);
      cx(c, '#4a2b1a', -262, -290, 524, 62); disco(c, '#e2b25c', 0, -259, 9);
      planta(c, 190, -350, 0.72); cx(c, '#efe6d8', -200, -374, 190, 24); cx(c, '#24414a', -185, -396, 160, 22);
    } },
    cadeira: { parede: '#2f5d50', chao: '#c9b08a', desenho(c) {
      disco(c, '#3d7263', 0, -520, 330);
      pol(c, '#e9b23c', [-170, -700], [170, -700], [150, -330], [-150, -330]); pol(c, '#d69a24', [-150, -640], [150, -640], [142, -560], [-142, -560]);
      pol(c, '#f0c055', [-190, -330], [190, -330], [215, -262], [-215, -262]);
      for (const [a, b] of [[-190, -230], [190, 230], [-110, -128], [110, 128]]) pol(c, '#5a3a22', [a - 13, -262], [a + 13, -262], [b + 9, Math.abs(a) > 150 ? 60 : 0], [b - 9, Math.abs(a) > 150 ? 60 : 0]);
    } },
    estante: { parede: '#b9d3dc', chao: '#6e4a34', desenho(c) {
      cx(c, '#8b5a37', -330, -820, 660, 830); 
      for (let i = 0; i < 4; i++) cx(c, i % 2 ? '#e8d3b4' : '#f0dfc6', -300, -790 + i * 200, 600, 172);
      [['#c4452f', 120], ['#24414a', 150], ['#e9b23c', 105], ['#2f6b4a', 140], ['#8c3b57', 128]].forEach(([cor, h], i) => cx(c, cor, -280 + i * 46, -618 - h, 40, h));
      planta(c, 170, -618, 0.5); disco(c, '#24414a', -190, -470, 52); cx(c, '#c4452f', 40, -518, 190, 100);
      [['#e9b23c', 90], ['#c4452f', 130], ['#24414a', 115]].forEach(([cor, h], i) => cx(c, cor, 90 + i * 50, -218 - h, 44, h)); cx(c, '#8b5a37', -280, -330, 220, 112);
      cx(c, '#5d3a22', -240, -150, 480, 122);
    } },
    luminaria: { parede: '#283046', chao: '#171c2b', desenho(c) {
      pol(c, '#4c4a4e', [-150, -560], [150, -560], [330, 0], [-330, 0]);
      cx(c, '#d9dde6', -9, -600, 18, 600); cx(c, '#d9dde6', -110, -18, 220, 22);
      pol(c, '#ffd98a', [-95, -760], [95, -760], [160, -550], [-160, -550]);
    } },
    sofa: { parede: '#eab7ad', chao: '#a8675a', desenho(c) {
      cx(c, '#f6e3da', -120, -830, 460, 260); cx(c, '#a63f3a', -95, -805, 200, 210); cx(c, '#2b4a57', 125, -805, 190, 210); disco(c, '#eab7ad', 5, -690, 60);
      cx(c, '#2b4a57', -520, -470, 1040, 330); cx(c, '#3a6070', -470, -300, 465, 130); cx(c, '#3a6070', 5, -300, 465, 130);
      cx(c, '#223c47', -600, -360, 110, 330); cx(c, '#223c47', 490, -360, 110, 330); cx(c, '#223c47', -520, -170, 1040, 140);
      for (const x of [-560, 530]) cx(c, '#4a2b1a', x, -30, 30, 60);
      pol(c, '#e9b23c', [-420, -440], [-260, -460], [-240, -300], [-400, -280]); planta(c, 760, 20, 1.3);
    } },
  };
  function pintar(ctx, w, h, cena) {
    const k = Math.min(w, h) / 1000, chao = h * 0.8;
    cx(ctx, cena.parede, 0, 0, w, h);
    cx(ctx, cena.chao, 0, chao, w, h - chao);
    cx(ctx, '#ffffff', 0, chao - 34 * k, w, 34 * k);
    ctx.save();
    ctx.translate(w / 2, chao + 40 * k);
    ctx.scale(k, k);
    cena.desenho(ctx);
    ctx.restore();
  }
  /** Granulado: sem ele o desenho chapado pesaria quase nada e não pareceria foto. */
  function granular(ctx, w, h) {
    const t = document.createElement('canvas');
    t.width = t.height = 256;
    const x = t.getContext('2d'), d = x.createImageData(256, 256);
    let s = 12345;
    for (let i = 0; i < d.data.length; i += 4) { s = (s * 1103515245 + 12345) >>> 0; const v = (s >>> 16) & 255; d.data.set([v, v, v, 20], i); }
    x.putImageData(d, 0, 0);
    ctx.fillStyle = ctx.createPattern(t, 'repeat');
    ctx.fillRect(0, 0, w, h);
  }
  async function criar(nome, w, h, cena, { girada, gps, tipo = 'image/jpeg' } = {}) {
    const canvas = document.createElement('canvas');
    canvas.width = girada ? h : w;
    canvas.height = girada ? w : h;
    const ctx = canvas.getContext('2d');
    if (girada) ctx.setTransform(0, -1, 1, 0, 0, w); // gravada deitada, como a câmera faz
    pintar(ctx, w, h, CENAS[cena]);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    granular(ctx, canvas.width, canvas.height);
    const blob = await new Promise((ok) => canvas.toBlob(ok, tipo, 0.92));
    canvas.width = canvas.height = 0;
    if (tipo !== 'image/jpeg') return new File([blob], nome, { type: tipo });
    return new File([comExif(new Uint8Array(await blob.arrayBuffer()), girada ? 6 : 1, gps)], nome, { type: tipo });
  }
  /** Uma por vez, para não ocupar a memória com cinco telas grandes. */
  async function* fotos() {
    yield criar('IMG_0412.jpg', 4000, 3000, 'mesa', { gps: true });
    yield criar('IMG_0413.jpg', 3000, 4000, 'cadeira', { girada: true, gps: true });
    yield criar('IMG_0417.jpg', 3400, 3400, 'estante');
    yield criar('IMG_0420.jpg', 4000, 2250, 'sofa', { gps: true });
    yield criar('do-fornecedor.png', 600, 800, 'luminaria', { tipo: 'image/png' });
  }

  const X = { comExif, fotos };
  if (typeof module !== 'undefined' && module.exports) module.exports = X;
  else raiz.Exemplo = X;
})(typeof globalThis !== 'undefined' ? globalThis : this);
