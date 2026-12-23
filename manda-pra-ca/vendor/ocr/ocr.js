/* Leitor de texto em imagem, em português, sem rede. Uso, CSP e limites: LEIA.md em _base/dev/ocr.
   Motor: Tesseract (Apache-2.0, ver LICENCAS.txt). Este arquivo é pequeno; nucleo.js e idioma-por.js só entram na primeira leitura. */
(function () {
  'use strict';
  const PASTA = new URL('.', document.currentScript.src).href;
  const PIXELS = 5e6;          // teto da foto comum: mais que isso só gasta memória
  const PIXELS_COMPRIDA = 12e6; // print de conversa comprida, para a letra não sumir
  const CHUTE = 40;            // linha com confiança abaixo disto é sujeira da foto, não texto
  const PARADO = 90000;        // solta a memória depois deste tempo sem ler

  /* ---------- roda dentro do Worker ---------- */
  function trabalhador() {
    let M, api, ultima = 0;
    const avisar = (parte) => postMessage({ parte });

    function cinza(rgba, n) {
      const c = new Uint8Array(n);
      for (let i = 0, j = 0; i < n; i++, j += 4) c[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8;
      return c;
    }

    /** Diferença comum entre vizinhos: zero em print, 1 ou mais em foto, alta em foto no escuro. */
    function medirRuido(c, w, h) {
      const hist = new Uint32Array(256);
      let n = 0;
      for (let y = 1; y < h - 1; y += 3) for (let x = 1; x < w - 1; x += 3) { hist[Math.abs(c[y * w + x] - c[y * w + x + 1])]++; n++; }
      let meio = 0;
      for (let q = 0; q < n / 2; meio++) q += hist[meio];
      return meio - 1;
    }
    function tirarRuido(c, w, h, ruido) {
      for (let vez = ruido > 23 ? 3 : ruido > 11 ? 2 : ruido > 4 ? 1 : 0; vez; vez--) {
        const s = new Uint8Array(c);
        for (let y = 1; y < h - 1; y++) for (let k = y * w + 1, fim = y * w + w - 1; k < fim; k++)
          s[k] = (c[k - w - 1] + c[k - w + 1] + c[k + w - 1] + c[k + w + 1] + 2 * (c[k - w] + c[k - 1] + c[k + 1] + c[k + w]) + 4 * c[k] + 8) >> 4;
        c = s;
      }
      return c;
    }

    /** Letra ocupa menos área que o fundo dela: se a média de cada pedaço puxa para o claro, o texto é claro em fundo escuro. */
    function textoClaro(c, w, h) {
      const L = 48, hist = new Uint32Array(256);
      let voto = 0;
      for (let y = 0; y + L <= h; y += L) for (let x = 0; x + L <= w; x += L) {
        hist.fill(0);
        let soma = 0, n = 0;
        for (let j = y; j < y + L; j += 2) for (let i = x; i < x + L; i += 2) { const v = c[j * w + i]; hist[v]++; soma += v; n++; }
        const corte = (parte) => { let v = 0; for (let q = 0; q < n * parte; v++) q += hist[v]; return v - 1; };
        if (corte(0.98) - corte(0.02) < 50) continue; // pedaço liso, sem letra
        voto += Math.max(-25, Math.min(25, corte(0.5) - soma / n));
      }
      return voto < 0;
    }

    /** Na foto, o papel é a maior mancha clara e a mesa escura encosta na borda. Pinta a mesa de branco e recorta. Sem certeza, devolve null. */
    function acharPapel(c, w, h) {
      const L = Math.max(12, Math.round(Math.min(w, h) / 60)), W = Math.floor(w / L), H = Math.floor(h / L), claro = new Uint8Array(W * H), hist = new Uint32Array(256);
      for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) {
        const v = [];
        for (let y = b * L; y < b * L + L; y += 3) for (let x = a * L; x < a * L + L; x += 3) v.push(c[y * w + x]);
        hist[(claro[b * W + a] = v.sort((p, q) => p - q)[Math.floor(v.length * 0.6)])]++;
      }
      // Otsu: o corte que melhor separa claro de escuro
      let total = 0, soma = 0, n = 0, topo = 0, corte = 0, baixo = 0, alto = 0;
      for (let v = 0; v < 256; v++) total += v * hist[v];
      for (let v = 0; v < 255; v++) {
        n += hist[v]; soma += v * hist[v];
        if (!n || n === W * H) continue;
        const m1 = soma / n, m2 = (total - soma) / (W * H - n), nota = n * (W * H - n) * (m2 - m1) ** 2;
        if (nota > topo) { topo = nota; corte = v; baixo = m1; alto = m2; }
      }
      if (alto < baixo * 1.5) return null;
      const espalhar = (inicio, vale, marca) => { // preenchimento a partir de um pedaço
        const pilha = [inicio];
        let n = 0;
        marca[inicio] = 1;
        while (pilha.length) {
          const k = pilha.pop(), x = k % W;
          n++;
          for (const v of [x ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (v >= 0 && v < W * H && !marca[v] && vale(v)) { marca[v] = 1; pilha.push(v); }
        }
        return n;
      };
      const visto = new Uint8Array(W * H);
      let maior = 0, semente = -1;
      for (let k = 0; k < W * H; k++) if (!visto[k] && claro[k] > corte) { const n = espalhar(k, (v) => claro[v] > corte, visto); if (n > maior) { maior = n; semente = k; } }
      if (maior < 0.12 * W * H) return null;
      const papel = new Uint8Array(W * H), fora = new Uint8Array(W * H);
      espalhar(semente, (v) => claro[v] > corte, papel);
      let borda = 0, escura = 0;
      for (let k = 0; k < W * H; k++) {
        const x = k % W;
        if (x && x < W - 1 && k >= W && k < W * H - W) continue;
        borda++;
        if (papel[k]) continue;
        escura++;
        if (!fora[k]) espalhar(k, (v) => !papel[v], fora);
      }
      if (escura < 0.35 * borda) return null;
      let x1 = W, y1 = H, x2 = 0, y2 = 0;
      for (let k = 0; k < W * H; k++) if (!fora[k]) { const x = k % W, y = (k - x) / W; x1 = Math.min(x1, x); x2 = Math.max(x2, x); y1 = Math.min(y1, y); y2 = Math.max(y2, y); }
      const X = x1 * L, Y = y1 * L, w2 = (x2 + 1) * L - X, h2 = (y2 + 1) * L - Y, s = new Uint8Array(w2 * h2), limpo = Math.round(alto);
      const naMesa = (x, y) => fora[Math.floor((y + Y) / L) * W + Math.floor((x + X) / L)];
      for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) s[y * w2 + x] = naMesa(x, y) ? limpo : c[(y + Y) * w + x + X];
      // o pedaço da beirada ainda traz um fio de mesa: apaga de fora para dentro até firmar no papel
      const aparar = (comprimento, onde, mesa) => {
        for (let i = 0, firme = 0, gasto = 0; i < comprimento && gasto < 3 * L; i++) {
          if (mesa(i)) continue;
          gasto++;
          const k = onde(i);
          if (s[k] > corte) { if (++firme === 6) return; } else firme = 0;
          if (!firme || firme < 6) s[k] = Math.max(s[k], limpo);
        }
      };
      for (let y = 0; y < h2; y++) { aparar(w2, (i) => y * w2 + i, (i) => naMesa(i, y)); aparar(w2, (i) => y * w2 + w2 - 1 - i, (i) => naMesa(w2 - 1 - i, y)); }
      for (let x = 0; x < w2; x++) { aparar(h2, (i) => i * w2 + x, (i) => naMesa(x, i)); aparar(h2, (i) => (h2 - 1 - i) * w2 + x, (i) => naMesa(x, h2 - 1 - i)); }
      return { c: s, w: w2, h: h2 };
    }

    /** Iguala a luz: divide cada ponto pelo claro do papel em volta. Tira sombra e mancha, e apaga a cor dos balões de conversa. */
    function igualarLuz(c, w, h) {
      const L = Math.max(24, Math.round(Math.min(w, h) / 30)), W = Math.ceil(w / L), H = Math.ceil(h / L), claro = new Float32Array(W * H), hist = new Uint32Array(256);
      for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) {
        hist.fill(0);
        let n = 0, v = 255;
        for (let y = b * L; y < Math.min(h, b * L + L); y += 2) for (let x = a * L; x < Math.min(w, a * L + L); x += 2) { hist[c[y * w + x]]++; n++; }
        for (let q = 0; v > 0 && (q += hist[v]) < n * 0.3;) v--;
        claro[b * W + a] = v;
      }
      const piso = 0.4 * [...claro].sort((x, y) => x - y)[Math.floor(claro.length * 0.9)];
      const viz = new Float32Array(W * H);
      for (let b = 0; b < H; b++) for (let a = 0; a < W; a++) {
        let s = 0, n = 0;
        for (let j = Math.max(0, b - 1); j <= Math.min(H - 1, b + 1); j++) for (let i = Math.max(0, a - 1); i <= Math.min(W - 1, a + 1); i++) { s += claro[j * W + i]; n++; }
        viz[b * W + a] = Math.max(piso, claro[b * W + a], s / n, 1);
      }
      const s = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) {
        const v = Math.max(0, Math.min(H - 1, y / L - 0.5)), b = Math.floor(v), fv = v - b, b2 = Math.min(H - 1, b + 1);
        for (let x = 0; x < w; x++) {
          const u = Math.max(0, Math.min(W - 1, x / L - 0.5)), a = Math.floor(u), fu = u - a, a2 = Math.min(W - 1, a + 1);
          const luz = (viz[b * W + a] * (1 - fu) + viz[b * W + a2] * fu) * (1 - fv) + (viz[b2 * W + a] * (1 - fu) + viz[b2 * W + a2] * fu) * fv;
          s[y * w + x] = Math.min(255, c[y * w + x] * 290 / luz);
        }
      }
      return s;
    }

    /** Ângulo em graus que deixa as linhas deitadas: procura o giro em que os topos das letras se juntam em menos fileiras. */
    function inclinacao(c, w, h) {
      const p = Math.max(1, Math.round(Math.max(w, h) / 900)), xs = [], ys = [];
      const W = Math.floor(w / p), H = Math.floor(h / p), m = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let s = 0;
        for (let j = 0; j < p; j++) for (let i = 0; i < p; i++) s += c[(y * p + j) * w + x * p + i];
        m[y * W + x] = s / (p * p);
      }
      for (let y = 1; y < H - 1; y++) for (let x = 0; x < W; x++) if (m[(y - 1) * W + x] - m[(y + 1) * W + x] > 40) { xs.push(x - W / 2); ys.push(y); }
      if (xs.length < 200) return 0;
      const passo = Math.ceil(xs.length / 60000);
      const nota = (graus) => {
        const t = Math.tan(graus * Math.PI / 180), fila = new Float64Array(H + W);
        for (let i = 0; i < xs.length; i += passo) fila[Math.round(ys[i] - xs[i] * t + W / 2)]++;
        let s = 0;
        for (let i = 1; i < fila.length; i++) s += (fila[i] - fila[i - 1]) ** 2;
        return s;
      };
      const zero = nota(0);
      let melhor = 0, topo = zero;
      const tentar = (g) => { const n = nota(g); if (n > topo) { topo = n; melhor = g; } };
      for (let g = -10; g <= 10; g += 0.5) tentar(g);
      const centro = melhor;
      for (let g = centro - 0.4; g <= centro + 0.41; g += 0.1) tentar(g);
      return Math.abs(melhor) >= 0.3 && topo > zero * 1.1 ? melhor : 0;
    }

    function girar(c, w, h, graus) {
      const a = graus * Math.PI / 180, cos = Math.cos(a), sen = Math.sin(a);
      const W = Math.ceil(w * Math.abs(cos) + h * Math.abs(sen)), H = Math.ceil(h * Math.abs(cos) + w * Math.abs(sen));
      const s = new Uint8Array(W * H).fill(255);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const dx = x - W / 2, dy = y - H / 2, u = dx * cos - dy * sen + w / 2, v = dx * sen + dy * cos + h / 2;
        const i = Math.floor(u), j = Math.floor(v);
        if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) continue;
        const fu = u - i, fv = v - j, k = j * w + i;
        s[y * W + x] = (c[k] * (1 - fu) + c[k + 1] * fu) * (1 - fv) + (c[k + w] * (1 - fu) + c[k + w + 1] * fu) * fv;
      }
      return { c: s, w: W, h: H };
    }

    onmessage = async ({ data: d }) => {
      try {
        if (d.wasm) {
          M = await TesseractCore({ wasmBinary: d.wasm, print() {}, printErr() {}, TesseractProgress(p) { if (p > ultima) avisar(Math.max(0, ((ultima = p) - 30) / 70)); } });
          M.FS.writeFile('/por.traineddata', new Uint8Array(d.por));
          api = new M.TessBaseAPI();
          if (api.Init('/', 'por', 1)) throw new Error('idioma');
          M.FS.unlink('/por.traineddata');
          return postMessage({ pronto: true });
        }
        ultima = 0;
        let w = d.w, h = d.h, c = cinza(new Uint8Array(d.rgba), w * h);
        const ruido = medirRuido(c, w, h);
        c = tirarRuido(c, w, h, ruido);
        const papel = ruido > 0 && acharPapel(c, w, h);
        if (papel) ({ c, w, h } = papel);
        const inverteu = textoClaro(c, w, h);
        if (inverteu) for (let i = 0; i < c.length; i++) c[i] = 255 - c[i];
        c = igualarLuz(c, w, h);
        const graus = inclinacao(c, w, h);
        if (graus) ({ c, w, h } = girar(c, w, h, graus));
        // Este núcleo não deixa escrever direto na memória dele: a imagem entra como arquivo PGM (cinza, sem compressão).
        const cab = new TextEncoder().encode(`P5\n${w} ${h}\n255\n`), pgm = new Uint8Array(cab.length + c.length);
        pgm.set(cab);
        pgm.set(c, cab.length);
        M.FS.writeFile('/input', pgm);
        api.SetVariable('user_defined_dpi', '300');
        api.SetVariable('tessedit_pageseg_mode', '4'); // uma coluna com linhas de tamanhos variados: o que mais acertou em cupom e conversa
        const recusou = api.SetImageFile(1, 0);
        M.FS.unlink('/input');
        if (recusou) throw new Error('imagem recusada pelo motor');
        api.Recognize(null);
        const tsv = api.GetTSVText(0);
        api.Clear();
        postMessage({ tsv });
      } catch (e) {
        postMessage({ erro: String(e && e.message || e), memoria: e instanceof RangeError || /memory|alloc|OOM|out of bounds/i.test(String(e)) });
      }
    };
  }

  /* ---------- página ---------- */
  const falha = (codigo, texto, detalhe) => Object.assign(new Error(texto), { codigo, detalhe }); // detalhe: só para quem conserta
  const cancelado = () => Object.assign(new DOMException('Leitura cancelada.', 'AbortError'), { codigo: 'cancelado' });
  let partes, obreiro, fila = Promise.resolve(), geral = new AbortController(), relogio, naFila = 0;

  function script(nome) {
    return new Promise((ok, nao) => {
      const s = document.createElement('script');
      s.src = PASTA + nome;
      s.onload = () => { s.remove(); ok(); };
      s.onerror = () => { s.remove(); nao(falha('leitor', 'Não achei uma parte do leitor de imagem (' + nome + '). Confira se a pasta da ferramenta está completa e abra de novo.')); };
      document.head.append(s);
    });
  }
  async function abrirPacote(b64) {
    const s = atob(b64), b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  }
  async function carregar() {
    if (typeof WebAssembly === 'undefined' || typeof DecompressionStream === 'undefined') throw falha('navegador', 'Este navegador é antigo demais para ler texto em imagem. Atualize e tente de novo.');
    await Promise.all([script('nucleo.js'), script('idioma-por.js')]);
    const p = globalThis.OcrPartes;
    delete globalThis.OcrPartes;
    const [cola, wasm, por] = await Promise.all([p.cola, p.wasm, p.por].map(abrirPacote));
    return { cola: new Blob([cola, '\n(' + trabalhador + ')()'], { type: 'text/javascript' }), wasm, por };
  }

  function derrubar() {
    obreiro?.terminate();
    obreiro = null;
  }
  /** Manda um recado ao Worker e espera a resposta final. Cancelar derruba o Worker: o motor não sabe parar no meio. */
  function pedir(recado, levar, sinal, aoParte) {
    return new Promise((ok, nao) => {
      const w = obreiro;
      const fim = (f, v) => { sinal.removeEventListener('abort', parar); w.onmessage = w.onerror = null; f(v); };
      const parar = () => { derrubar(); fim(nao, cancelado()); };
      if (sinal.aborted) return parar();
      sinal.addEventListener('abort', parar);
      w.onerror = (e) => { e.preventDefault(); derrubar(); fim(nao, falha('leitor', 'O leitor de imagem não abriu neste navegador. Atualize o navegador ou digite o texto.')); };
      w.onmessage = ({ data: d }) => {
        if ('parte' in d) return aoParte?.(d.parte);
        if (!d.erro) return fim(ok, d);
        derrubar();
        if (recado.wasm && !d.memoria) return fim(nao, falha('navegador', 'O leitor de imagem não abriu neste navegador. Atualize o navegador ou digite o texto.', d.erro));
        fim(nao, d.memoria ? falha('memoria', 'Faltou memória para ler esta imagem. Feche outras abas, ou recorte só a parte com texto e tente de novo.', d.erro) : falha('leitor', 'O leitor de imagem falhou. Tente de novo ou digite o texto.', d.erro));
      };
      w.postMessage(recado, levar);
    });
  }
  async function ligar(sinal) {
    if (obreiro) return;
    partes ||= carregar();
    let p;
    try { p = await partes; } catch (e) { partes = null; throw e; }
    if (sinal.aborted) throw cancelado();
    const url = URL.createObjectURL(p.cola);
    try { obreiro = new Worker(url); } catch { throw falha('leitor', 'O navegador bloqueou o leitor de imagem.'); } finally { setTimeout(() => URL.revokeObjectURL(url), 20000); }
    await pedir({ wasm: p.wasm, por: p.por }, [], sinal);
  }

  /** Abre pelo <img>, que já respeita a orientação EXIF, e reduz na hora de desenhar. */
  async function pixels(arquivo, aperto) {
    const url = URL.createObjectURL(arquivo), img = new Image(), tela = document.createElement('canvas');
    try {
      img.src = url;
      try { await img.decode(); } catch { throw falha('imagem', 'Não consegui abrir esta imagem. Use uma foto ou print em JPG, PNG ou WebP.'); }
      const w = img.naturalWidth, h = img.naturalHeight, comprida = Math.max(w, h) > 2.6 * Math.min(w, h);
      if (!w || !h) throw falha('imagem', 'Esta imagem não tem tamanho definido. Tire um print dela e use o print.');
      let e = Math.min(1, Math.sqrt((comprida ? PIXELS_COMPRIDA : PIXELS) / (w * h)));
      if (Math.min(w, h) < 1000) e = Math.min(2, Math.sqrt(PIXELS / (w * h))); // print pequeno: letra miúda lê melhor ampliada
      e = Math.min(e * aperto, 16000 / Math.max(w, h));
      tela.width = Math.max(1, Math.round(w * e));
      tela.height = Math.max(1, Math.round(h * e));
      const t = tela.getContext('2d', { willReadFrequently: true });
      if (!t) throw new RangeError('memory');
      t.fillStyle = '#fff';
      t.fillRect(0, 0, tela.width, tela.height);
      t.imageSmoothingQuality = 'high';
      t.drawImage(img, 0, 0, tela.width, tela.height);
      return { w: tela.width, h: tela.height, rgba: t.getImageData(0, 0, tela.width, tela.height).data.buffer };
    } catch (e) {
      throw e.codigo ? e : falha('memoria', 'Faltou memória para abrir esta imagem. Feche outras abas ou recorte só a parte com texto.');
    } finally {
      URL.revokeObjectURL(url);
      img.src = '';
      tela.width = tela.height = 0; // o Safari demora a devolver a memória do canvas
    }
  }

  /** O motor separa em colunas. Aqui os pedaços da mesma altura voltam a ser uma linha: no cupom, o nome fica à esquerda e o preço longe, à direita. */
  function montarLinhas(tsv) {
    const pedacos = [];
    let chave;
    for (const l of tsv.split('\n')) {
      const c = l.split('\t'), t = c.slice(11).join(' ').trim();
      if (c[0] !== '5' || !t) continue;
      const k = c.slice(1, 5).join(), x = +c[6], y = +c[7], w = +c[8], h = +c[9];
      if (k !== chave) pedacos.push({ ps: [], x, y, x2: x, y2: y });
      chave = k;
      const p = pedacos.at(-1);
      p.ps.push({ t, x, conf: +c[10] });
      p.x = Math.min(p.x, x); p.y = Math.min(p.y, y); p.x2 = Math.max(p.x2, x + w); p.y2 = Math.max(p.y2, y + h);
    }
    const media = (ps) => ps.reduce((s, p) => s + p.conf * p.t.length, 0) / ps.reduce((s, p) => s + p.t.length, 0);
    let linhas = [];
    for (const p of pedacos) {
      const igual = linhas.find((l) => {
        const junto = Math.min(l.y2, p.y2) - Math.max(l.y, p.y), a = l.y2 - l.y, b = p.y2 - p.y;
        return junto > 0.6 * Math.min(a, b) && Math.max(a, b) < 2.2 * Math.min(a, b) && (l.x2 <= p.x || p.x2 <= l.x);
      });
      if (!igual) { linhas.push(p); continue; }
      igual.ps.push(...p.ps);
      igual.x = Math.min(igual.x, p.x); igual.y = Math.min(igual.y, p.y); igual.x2 = Math.max(igual.x2, p.x2); igual.y2 = Math.max(igual.y2, p.y2);
    }
    linhas = linhas.filter((l) => media(l.ps) >= CHUTE);
    // o motor confunde R$ com RS; antes de um valor com centavos só pode ser R$
    const prontas = linhas.sort((a, b) => a.y + a.y2 - b.y - b.y2).map(({ ps }) => ({ texto: ps.sort((a, b) => a.x - b.x).map((p) => p.t).join(' ').replace(/\bRS(?= ?\d[\d.]*,\d\d(?!\d))/g, 'R$$'), confianca: Math.round(media(ps)) }));
    return { texto: prontas.map((l) => l.texto).join('\n'), linhas: prontas, confianca: linhas.length ? Math.round(media(linhas.flatMap((l) => l.ps))) : 0 };
  }

  async function executar(arquivo, sinal, andar) {
    clearTimeout(relogio);
    try {
      for (let aperto = 1; ; aperto = 0.6) {
        try {
          if (sinal.aborted) throw cancelado();
          andar(0, 'Abrindo a imagem');
          const px = await pixels(arquivo, aperto);
          if (sinal.aborted) throw cancelado();
          andar(0.05, 'Preparando o leitor');
          await ligar(sinal);
          andar(0.15, 'Lendo o texto');
          const r = await pedir(px, [px.rgba], sinal, (p) => andar(0.15 + 0.85 * p, 'Lendo o texto'));
          andar(1, 'Pronto');
          return montarLinhas(r.tsv);
        } catch (e) {
          if (e.codigo !== 'memoria' || aperto < 1) throw e;
        }
      }
    } finally {
      relogio = setTimeout(soltar, PARADO);
    }
  }

  function ler(arquivo, { aoAndar, sinal } = {}) {
    if (!(arquivo instanceof Blob)) return Promise.reject(falha('imagem', 'Escolha uma imagem para ler.'));
    const c = new AbortController(), g = geral.signal, parar = () => c.abort();
    const andar = (parte, etapa) => { if (!c.signal.aborted) aoAndar?.({ parte, etapa }); };
    if (sinal?.aborted) return Promise.reject(cancelado());
    sinal?.addEventListener('abort', parar);
    g.addEventListener('abort', parar);
    const saiu = new Promise((_, nao) => c.signal.addEventListener('abort', () => nao(cancelado())));
    if (naFila++) andar(0, 'Esperando a leitura anterior');
    const vez = fila.then(() => executar(arquivo, c.signal, andar)).finally(() => naFila--);
    fila = vez.catch(() => {});
    return Promise.race([vez, saiu]).finally(() => { sinal?.removeEventListener('abort', parar); g.removeEventListener('abort', parar); });
  }
  /** Devolve a memória. Leitura em andamento ou na fila é cancelada. */
  function soltar() {
    clearTimeout(relogio);
    geral.abort();
    geral = new AbortController();
    derrubar();
    partes = null;
  }
  globalThis.Ocr = { ler, soltar };
})();
