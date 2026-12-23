/* Motor de som: muda tom e velocidade separados, repete o trecho e conta os tempos.
   fabricaMotor não usa nada de fora dela: o texto da função vai inteiro para a AudioWorklet, num Blob. */
(function (raiz) {
  'use strict';
  const fabricaMotor = function () {
    'use strict';
    // Quadro de 4096 amostras (93 ms em 44,1 kHz) andando de 1024 em 1024.
    const N = 4096, PASSO = 1024, MEIO = N / 2, SEMITOM = Math.pow(2, 1 / 12);
    const EMENDA = 660; // 15 ms de passagem suave entre o fim e o começo do trecho
    const BORDA = 220; // 5 ms para entrar ou sair do silêncio
    const TAPS = 32, FASES = 256;
    const janela = new Float64Array(N);
    for (let i = 0; i < N; i++) janela[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N);
    const ESCALA = 1 / (1.5 * N); // soma de hann² a cada N/4 = 1,5; a inversa não divide por N

    // ---- FFT complexa no lugar ----
    const troca = new Uint16Array(N), co = new Float64Array(MEIO), se = new Float64Array(MEIO);
    for (let i = 0; i < N; i++) { let r = 0; for (let b = 1, x = i; b < N; b <<= 1, x >>= 1) r = (r << 1) | (x & 1); troca[i] = r; }
    for (let i = 0; i < MEIO; i++) { co[i] = Math.cos((2 * Math.PI * i) / N); se[i] = -Math.sin((2 * Math.PI * i) / N); }
    /** Trocar re por im dá a inversa (sem dividir por N). */
    function fft(re, im) {
      for (let i = 0; i < N; i++) { const j = troca[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
      for (let i = 0; i < N; i += 4) { // dois primeiros estágios juntos, sem multiplicar
        const a = re[i] + re[i + 1], b = im[i] + im[i + 1], c = re[i] - re[i + 1], d = im[i] - im[i + 1];
        const e = re[i + 2] + re[i + 3], f = im[i + 2] + im[i + 3], g = re[i + 2] - re[i + 3], h = im[i + 2] - im[i + 3];
        re[i] = a + e; im[i] = b + f; re[i + 2] = a - e; im[i + 2] = b - f;
        re[i + 1] = c + h; im[i + 1] = d - g; re[i + 3] = c - h; im[i + 3] = d + g;
      }
      for (let tam = 8; tam <= N; tam <<= 1) {
        const m = tam >> 1, salto = N / tam;
        for (let k = 0, w = 0; k < m; k++, w += salto) {
          const c = co[w], s = se[w];
          for (let i = k; i < N; i += tam) {
            const j = i + m, x = re[j] * c - im[j] * s, y = re[j] * s + im[j] * c;
            re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y;
          }
        }
      }
    }

    class Motor {
      constructor(taxaSaida) {
        this.taxaSaida = taxaSaida;
        this.cfg = { tom: 0, vel: 1, a: 0, b: 0, repetir: false, contar: false, bpm: 90, subir: false, cada: 3, passo: 0.05, volume: 1, centro: 0, volClique: 0.6, volVoz: 1, atrasoVoz: 0 };
        this.eventos = [];
        const f = () => new Float64Array(N), m = () => new Float64Array(MEIO + 1);
        this.zr = f(); this.zi = f(); this.pr = f(); this.pi = f(); // quadro de agora e o de um passo antes
        this.xlr = m(); this.xli = m(); this.xrr = m(); this.xri = m();
        this.plr = m(); this.pli = m(); this.prr = m(); this.pri = m();
        this.ylr = m(); this.yli = m(); this.yrr = m(); this.yri = m();
        this.en = m(); this.ep = m(); this.gr = m(); this.gi = m(); this.gc = m();
        this.picos = new Int32Array(MEIO + 1);
        this.somaE = new Float64Array(N); this.somaD = new Float64Array(N);
        this.filaE = new Float32Array(N * 8); this.filaD = new Float32Array(N * 8);
        this.tabela = new Float32Array((FASES + 1) * TAPS);
        this.corte = 0;
        this.fase = 'parado';
        this.voz = null;
        this.carregar({ canais: [new Int16Array(1)], taxa: 44100, ganho: 1 });
      }
      /** canais: um ou dois Int16Array. ganho desfaz a redução feita quando o arquivo passava do máximo. */
      carregar({ canais, taxa, ganho, ataques }) {
        this.canais = canais;
        this.duplo = canais.length > 1;
        this.taxa = taxa;
        this.ganho = (ganho || 1) / 32768;
        this.total = canais[0].length;
        this.ataques = ataques || Motor.acharAtaques(canais, taxa);
        this.fase = 'parado';
        this.voz = null;
        this.pos = this.ideal = 0;
      }
      mudar(novo) {
        const c = this.cfg, mexeu = ('a' in novo && novo.a !== c.a) || ('b' in novo && novo.b !== c.b) || (novo.repetir && !c.repetir);
        Object.assign(c, novo);
        // o trecho mudou e já passamos do fim dele: volta ao começo em vez de seguir até o fim da música
        if (mexeu && c.repetir && !this.umaVez && this.fase === 'tocando' && !this.pedido && !this.vaiParar && c.b > c.a && this.pos >= c.b) this.iniciar(c.a, { contagem: c.contar });
      }

      // ---- começo, fim e lugar ----
      /** Começa em `pos` (amostra da música). umaVez: toca até B e para. */
      iniciar(pos, { contagem = false, umaVez = false } = {}) {
        this.pedido = { pos: Math.max(0, Math.min(this.total - 1, Math.round(pos))), contagem, umaVez };
        if (this.fase === 'tocando') this.saindo = BORDA; else this.atender();
      }
      parar() {
        this.pedido = null;
        if (this.fase === 'tocando') { this.saindo = BORDA; this.vaiParar = true; } else this.fase = 'parado';
      }
      atender() {
        const p = this.pedido;
        this.pedido = null; this.saindo = 0; this.vaiParar = false;
        this.umaVez = p.umaVez; this.voltas = 0;
        this.comecar(p.pos, p.contagem);
      }
      comecar(pos, contagem) {
        this.inicio = pos;
        this.lugar = pos;
        this.voltou = false;
        this.somaE.fill(0); this.somaD.fill(0);
        this.cheio = 0; this.rp = 0; this.etapa = 0;
        this.novo = true; this.baseAntes = NaN;
        // dois quadros antes, para o começo já sair inteiro
        this.pos = pos - 2 * PASSO;
        this.ideal = pos - 2 * PASSO * this.razao();
        this.centro = -2 * PASSO; // lugar do centro do quadro na fila; 0 é o começo exato
        this.descartar = N; // o primeiro quadro começa em -2 passos - MEIO = -N
        this.desdeInicio = 0;
        this.acabando = false;
        this.fase = contagem ? 'contando' : 'tocando';
        this.clique = 0;
        if (!contagem) this.eventos.push({ tipo: 'comecou' });
      }
      altura() { return Math.pow(SEMITOM, this.cfg.tom); }
      razao() { return this.cfg.vel / this.altura(); } // quanto a música anda por amostra esticada
      emLaco() { const c = this.cfg; return c.repetir && !c.contar && !this.umaVez && c.b - c.a > N / 2 && this.pos < c.b; }
      /** Onde a música está agora, no som que sai. */
      posicao() {
        if (this.fase !== 'tocando') return this.fase === 'contando' ? this.inicio : this.lugar;
        let p = this.ideal - (this.centro - this.rp) * this.razao();
        if (this.voltou && p < this.cfg.a) p += this.cfg.b - this.cfg.a;
        return (this.lugar = Math.max(0, Math.min(this.total, Math.max(p, this.voltou ? 0 : this.inicio))));
      }

      // ---- leitura da música ----
      /** Quadro a partir de `base`, com janela. Canal esquerdo em re, direito em im. */
      lerQuadro(base, re, im) {
        const E = this.canais[0], D = this.canais[1], duplo = this.duplo, g = this.ganho, c = this.cfg;
        const laco = this.laco, fim = this.fimDaPassada();
        const de = this.voltou ? c.a : this.inicio + (this.inicio > 0 ? BORDA : 0);
        const ate = laco ? c.b - EMENDA : fim - BORDA;
        if (base >= de && base + N <= ate) {
          for (let i = 0, j = base; i < N; i++, j++) { const w = janela[i] * g; re[i] = E[j] * w; im[i] = duplo ? D[j] * w : 0; }
          return;
        }
        const tam = c.b - c.a;
        for (let i = 0; i < N; i++) {
          let j = base + i, v = 1, e = 0, d = 0;
          const primeira = !this.voltou && !(laco && j >= c.b); // ainda na entrada, antes de dar a volta
          if (laco) {
            while (j >= c.b) j -= tam;
            if (this.voltou) while (j < c.a) j += tam;
            const falta = c.b - j;
            if (falta <= EMENDA) { // perto de B entra, por baixo, o que vem antes de A
              const t = 1 - falta / EMENDA, k = j - tam;
              v = Math.cos((t * Math.PI) / 2);
              if (k >= 0) { const u = Math.sin((t * Math.PI) / 2); e = E[k] * u; if (duplo) d = D[k] * u; }
            }
          } else if (j >= fim) v = 0;
          else if (fim - j < BORDA) v = (fim - j) / BORDA;
          if (primeira) { if (j < this.inicio) v = e = d = 0; else if (this.inicio > 0 && j - this.inicio < BORDA) v *= (j - this.inicio) / BORDA; }
          if (v && j >= 0 && j < this.total) { e += E[j] * v; if (duplo) d += D[j] * v; }
          const w = janela[i] * g;
          re[i] = e * w; im[i] = d * w;
        }
      }
      /** Desfaz os dois canais reais que foram juntos numa FFT só. */
      separar(re, im, lr, li, rr, ri) {
        for (let k = 0; k <= MEIO; k++) {
          const m = (N - k) & (N - 1), a = re[k], b = im[k], c = re[m], d = im[m];
          lr[k] = 0.5 * (a + c); li[k] = 0.5 * (b - d); rr[k] = 0.5 * (b + d); ri[k] = 0.5 * (c - a);
        }
      }

      // ---- um quadro, em quatro etapas para dividir o peso entre os blocos do navegador ----
      andar() {
        switch (this.etapa) {
          case 0:
            this.laco = this.emLaco();
            this.base = Math.round(this.pos) - MEIO;
            this.lerQuadro(this.base, this.zr, this.zi);
            fft(this.zr, this.zi);
            this.etapa = 1;
            return;
          case 1:
            if (this.base - PASSO === this.baseAntes && !this.novo) { // velocidade e tom normais: já temos esse quadro
              let t = this.plr; this.plr = this.xlr; this.xlr = t; t = this.pli; this.pli = this.xli; this.xli = t;
              t = this.prr; this.prr = this.xrr; this.xrr = t; t = this.pri; this.pri = this.xri; this.xri = t;
            } else if (!this.novo) {
              this.lerQuadro(this.base - PASSO, this.pr, this.pi);
              fft(this.pr, this.pi);
              this.separar(this.pr, this.pi, this.plr, this.pli, this.prr, this.pri);
            }
            this.separar(this.zr, this.zi, this.xlr, this.xli, this.xrr, this.xri);
            this.baseAntes = this.base;
            this.etapa = 2;
            return;
          case 2: this.fasear(); this.etapa = 3; return;
          default: this.somar(); this.etapa = 0;
        }
      }
      /** Gira cada região do espectro em volta do seu pico, para o som continuar de onde o quadro anterior parou. */
      fasear() {
        const { xlr, xli, xrr, xri, plr, pli, prr, pri, ylr, yli, yrr, yri, en, ep, gr, gi, picos } = this;
        let q = 0;
        for (let k = 0; k <= MEIO; k++) en[k] = xlr[k] * xlr[k] + xli[k] * xli[k] + xrr[k] * xrr[k] + xri[k] * xri[k];
        if (this.novo) { gr.fill(1); gi.fill(0); this.novo = false; } else {
          for (let k = 0; k <= MEIO; k++) {
            ep[k] = plr[k] * plr[k] + pli[k] * pli[k] + prr[k] * prr[k] + pri[k] * pri[k];
            // giro cru: fase que saiu antes menos a fase da música um passo antes
            gr[k] = ylr[k] * plr[k] + yli[k] * pli[k] + yrr[k] * prr[k] + yri[k] * pri[k];
            gi[k] = yli[k] * plr[k] - ylr[k] * pli[k] + yri[k] * prr[k] - yrr[k] * pri[k];
          }
          for (let k = 1; k < MEIO; k++) if (en[k] > en[k - 1] && en[k] >= en[k + 1] && (k < 2 || en[k] >= en[k - 2]) && (k > MEIO - 2 || en[k] >= en[k + 2])) picos[q++] = k;
          if (!q) picos[q++] = 1;
          let de = 0;
          for (let i = 0; i < q; i++) {
            const k = picos[i];
            let ate = MEIO;
            if (i + 1 < q) { ate = k; let menor = en[k]; for (let j = k + 1; j < picos[i + 1]; j++) if (en[j] < menor) { menor = en[j]; ate = j; } }
            let r = gr[k - 1] + gr[k] + gr[k + 1], s = gi[k - 1] + gi[k] + gi[k + 1];
            const agora = en[k - 1] + en[k] + en[k + 1], antes = ep[k - 1] + ep[k] + ep[k + 1];
            const h = Math.sqrt(r * r + s * s);
            // som que acabou de nascer: guarda a fase do ataque, que é o que deixa a batida seca
            if (agora > ATAQUE * antes || h < 1e-30) { r = 1; s = 0; } else { r /= h; s /= h; }
            for (let j = de; j <= ate; j++) { gr[j] = r; gi[j] = s; }
            de = ate + 1;
          }
        }
        for (let k = 0; k <= MEIO; k++) {
          const r = gr[k], s = gi[k];
          ylr[k] = xlr[k] * r - xli[k] * s; yli[k] = xlr[k] * s + xli[k] * r;
          yrr[k] = xrr[k] * r - xri[k] * s; yri[k] = xrr[k] * s + xri[k] * r;
        }
      }
      /** Quanto sobra de cada frequência ao atenuar o que está igual nos dois lados. */
      calcularCentro() {
        const { xlr, xli, xrr, xri, en, gc } = this, forca = this.cfg.centro, hz = this.taxa / N;
        for (let k = 0; k <= MEIO; k++) {
          const f = k * hz;
          if (f < 130 || f > 9000) { gc[k] = 1; continue; } // baixo e brilho ficam
          const igual = Math.max(0, (2 * (xlr[k] * xrr[k] + xli[k] * xri[k])) / (en[k] + 1e-20));
          const p = igual * igual;
          gc[k] = 1 - forca * p * p;
        }
      }
      somar() {
        const { ylr, yli, yrr, yri, zr, zi, gc } = this, atenua = this.duplo && this.cfg.centro > 0;
        if (atenua) this.calcularCentro();
        for (let k = 0; k <= MEIO; k++) {
          let a = ylr[k], b = yli[k], c = yrr[k], d = yri[k];
          if (atenua) { const g = k && k < MEIO ? 0.25 * gc[k - 1] + 0.5 * gc[k] + 0.25 * gc[k + 1] : gc[k]; a *= g; b *= g; c *= g; d *= g; }
          zr[k] = a - d; zi[k] = b + c;
          if (k && k < MEIO) { zr[N - k] = a + d; zi[N - k] = c - b; }
        }
        fft(zi, zr);
        const E = this.somaE, D = this.somaD;
        for (let i = 0; i < N; i++) { const w = janela[i] * ESCALA; E[i] += zr[i] * w; D[i] += zi[i] * w; }
        // o primeiro PASSO já recebeu os quatro quadros: vai para a fila
        let de = 0;
        if (this.descartar) { de = Math.min(PASSO, this.descartar); this.descartar -= de; }
        for (let i = de; i < PASSO; i++) { this.filaE[this.cheio] = E[i]; this.filaD[this.cheio++] = D[i]; }
        E.copyWithin(0, PASSO); D.copyWithin(0, PASSO); E.fill(0, N - PASSO); D.fill(0, N - PASSO);
        this.avancar();
      }
      avancar() {
        const c = this.cfg;
        const r = this.razao();
        this.pos += this.andamento(r);
        this.ideal += PASSO * r;
        this.centro += PASSO;
        if (this.laco && this.pos >= c.b) {
          const tam = c.b - c.a;
          while (this.pos >= c.b) { this.pos -= tam; this.ideal -= tam; this.contarVolta(); }
          this.voltou = true; this.baseAntes = NaN;
        }
      }
      /** Próxima batida que ainda passa pelo quadro, contando a emenda do trecho e as pontas. */
      proximoAtaque() {
        const v = this.ataques, c = this.cfg, min = this.pos - DEPOIS + 1, busca = (x) => { let a = 0, b = v.length; while (a < b) { const m = (a + b) >> 1; if (v[m] < x) a = m + 1; else b = m; } return a; };
        const i = busca(min);
        let x = i < v.length ? v[i] : Infinity;
        if (this.laco) {
          if (x >= c.b - EMENDA) { const k = busca(c.a); x = (k < v.length && v[k] < c.b ? v[k] : c.b) + c.b - c.a; }
        } else x = Math.min(x, this.fimDaPassada());
        return !this.voltou && this.inicio >= min ? Math.min(x, this.inicio) : x;
      }
      /** Quanto andar na música até o próximo quadro. Em volta de cada batida anda igual ao original, para ela sair seca,
          e acerta a diferença no resto. */
      andamento(r) {
        if (Math.abs(r - 1) < 1e-9 && Math.abs(this.pos - this.ideal) < 1) { this.pos = Math.round(this.pos); return PASSO; }
        const x = this.proximoAtaque(), livre = x - ANTES - this.pos, meta = PASSO * r, desvio = this.ideal - this.pos;
        if (livre <= 0 && x - this.pos > -DEPOIS && Math.abs(desvio) < N) return PASSO;
        if (livre < 60 * PASSO) {
          const sai = (x - this.ideal) / r - ANTES;
          if (sai > 0 && livre > 0) return Math.min(livre, Math.max(meta * 0.35, Math.min(meta * 2.2, (PASSO * livre) / sai)));
        }
        return Math.max(meta * 0.35, Math.min(meta * 2.2, meta + desvio * 0.25));
      }
      contarVolta() {
        const c = this.cfg;
        this.voltas++;
        if (c.subir && c.vel < 1 && this.voltas % c.cada === 0) c.vel = Math.min(1, Math.round((c.vel + c.passo) * 100) / 100);
        this.eventos.push({ tipo: 'volta', voltas: this.voltas, vel: c.vel });
      }

      // ---- mudança de altura: relê a fila mais depressa ou mais devagar ----
      preparar(q) {
        const corte = Math.min(1, 1 / q) * (q > 1 ? 0.94 : 1);
        if (Math.abs(corte - this.corte) < 1e-9) return;
        this.corte = corte;
        const m = TAPS / 2;
        for (let f = 0; f <= FASES; f++) {
          let soma = 0;
          for (let t = 0; t < TAPS; t++) {
            const x = t - m + 1 - f / FASES, y = x * corte * Math.PI, u = x / m;
            const w = Math.abs(u) >= 1 ? 0 : 0.42 + 0.5 * Math.cos(Math.PI * u) + 0.08 * Math.cos(2 * Math.PI * u);
            soma += this.tabela[f * TAPS + t] = (Math.abs(y) < 1e-9 ? 1 : Math.sin(y) / y) * w;
          }
          for (let t = 0; t < TAPS; t++) this.tabela[f * TAPS + t] /= soma;
        }
      }
      /** Preenche E e D com n amostras. */
      processar(E, D, n) {
        E.fill(0, 0, n); D.fill(0, 0, n);
        let i = 0;
        while (i < n) {
          if (this.fase === 'parado') return;
          i = this.fase === 'contando' ? this.contar(E, D, i, n) : this.tocar(E, D, i, n);
        }
      }
      contar(E, D, i, n) {
        const c = this.cfg, tempo = Math.round((this.taxaSaida * 60) / (c.bpm * c.vel)), fim = tempo * 4;
        for (; i < n && this.clique < fim; i++, this.clique++) {
          const t = this.clique % tempo, qual = (this.clique - t) / tempo;
          if (!t) this.eventos.push({ tipo: 'tempo', qual: qual + 1 });
          if (t < this.taxaSaida * 0.06) {
            const s = t / this.taxaSaida, x = Math.sin(2 * Math.PI * (qual ? 1000 : 1500) * s) * Math.exp(-s * 70) * Math.min(1, s * 2000) * c.volClique;
            E[i] = D[i] = x;
          }
        }
        if (this.clique >= fim) { this.fase = 'tocando'; this.eventos.push({ tipo: 'comecou' }); }
        // o primeiro quadro fica pronto durante a contagem, um pedaço por vez
        else if (this.cheio < PASSO * 2 && this.descartar + this.cheio >= 0) this.andar();
        return i;
      }
      tocar(E, D, i, n) {
        const c = this.cfg, q = (this.altura() * this.taxa) / this.taxaSaida, m = TAPS / 2, fe = this.filaE, fd = this.filaD, tab = this.tabela;
        this.preparar(q);
        for (; i < n; i++) {
          const k = Math.floor(this.rp), fr = this.rp - k;
          while (k + m + 1 >= this.cheio) this.andar();
          let e = 0, d = 0;
          if (fr < 1e-7 && this.corte === 1) { e = fe[k]; d = fd[k]; } else {
            const f = fr * FASES, f0 = Math.floor(f), g = f - f0, l0 = f0 * TAPS, l1 = l0 + TAPS;
            for (let t = 0, j = k - m + 1; t < TAPS; t++, j++) {
              if (j < 0) continue;
              const w = tab[l0 + t] * (1 - g) + tab[l1 + t] * g;
              e += fe[j] * w; d += fd[j] * w;
            }
          }
          if (!this.duplo) d = e;
          let v = c.volume;
          if (this.saindo) {
            v *= this.saindo / BORDA;
            if (--this.saindo === 0) {
              this.posicao();
              if (this.pedido) this.atender(); else { this.fase = 'parado'; this.vaiParar = false; this.eventos.push({ tipo: 'parou' }); }
              return i + 1;
            }
          }
          e *= v; d *= v;
          if (this.voz) {
            const j = this.desdeInicio + Math.round(c.atrasoVoz * this.taxaSaida);
            if (j >= 0 && j < this.voz.length) { const x = (this.voz[j] / 32768) * c.volVoz; e += x; d += x; }
          }
          // passa do limite sem estourar: até 0,9 fica igual, daí para cima dobra devagar
          E[i] = e > 0.9 || e < -0.9 ? dobrar(e) : e;
          D[i] = d > 0.9 || d < -0.9 ? dobrar(d) : d;
          this.rp += q; this.desdeInicio++;
          if (this.rp > this.fimDaFila()) { i++; this.terminou(); return i; }
        }
        if (this.rp > PASSO * 2) { // joga fora o que já saiu
          const f = Math.floor(this.rp) - m;
          fe.copyWithin(0, f, this.cheio); fd.copyWithin(0, f, this.cheio);
          this.cheio -= f; this.rp -= f; this.centro -= f;
        }
        // adianta o próximo quadro aos poucos
        if (this.cheio - this.rp < PASSO * 2) this.andar();
        return i;
      }
      /** Lugar da fila em que a música (ou a passada única) acaba. */
      fimDaFila() {
        return this.laco ? Infinity : this.centro + (this.fimDaPassada() - this.ideal) / this.razao();
      }
      fimDaPassada() {
        const c = this.cfg, fecha = (this.umaVez || (c.repetir && c.contar)) && c.b > c.a && this.inicio < c.b;
        return fecha ? Math.min(c.b, this.total) : this.total;
      }
      terminou() {
        const c = this.cfg;
        if (c.repetir && !this.umaVez) {
          this.contarVolta();
          this.comecar(c.b > c.a ? c.a : 0, c.contar);
          return;
        }
        this.fase = 'parado';
        this.lugar = this.inicio;
        this.eventos.push({ tipo: 'fim' });
      }
    }
    const ATAQUE = 6, ANTES = 1024, DEPOIS = PASSO;
    /** Lugares onde o som sobe de repente (batida, palhetada), em amostras. */
    Motor.acharAtaques = (canais, taxa) => {
      const B = 256, n = canais[0].length, m = Math.floor(n / B), e = new Float32Array(m), v = [];
      for (const c of canais) for (let b = 0; b < m; b++) { let s = 0; for (let i = b * B || 1, f = (b + 1) * B; i < f; i++) { const d = c[i] - c[i - 1]; s += d * d; } e[b] += s; }
      let forte = 1, ultimo = -1e9, peso = 0;
      const espera = Math.round(taxa * 0.1);
      for (let b = 1; b < m; b++) {
        forte = Math.max(forte * 0.9985, e[b]); // memória de uns 4 segundos
        let antes = 0;
        for (let k = 1; k <= 6; k++) antes += b - k >= 0 ? e[b - k] : 0;
        const sobe = e[b] / (antes / 6 + forte * 1e-4);
        if (sobe < 3.5 || e[b] < forte * 0.004) continue;
        if (b * B - ultimo < espera) { if (e[b] > peso * 4) { v[v.length - 1] = ultimo = b * B; peso = e[b]; } continue; }
        v.push((ultimo = b * B)); peso = e[b];
      }
      return Int32Array.from(v);
    };
    const dobrar = (x) => { const s = x < 0 ? -1 : 1, y = Math.abs(x) - 0.9; return s * (0.9 + 0.1 * Math.tanh(y * 10)); };
    Motor.N = N; Motor.PASSO = PASSO;

    /** Conversa com a tela: recebe ordens, manda lugar e eventos, e guarda o microfone alinhado com a música. */
    class Cabine {
      constructor(taxa, enviar) { this.motor = new Motor(taxa); this.taxa = taxa; this.enviar = enviar; this.conta = 0; this.grav = null; this.lixo = new Float32Array(16384); }
      receber(m) {
        const t = this.motor;
        if (m.t === 'carregar') { this.grav = null; t.carregar(m); }
        else if (m.t === 'mudar') t.mudar(m.cfg);
        else if (m.t === 'iniciar') {
          t.voz = m.voz || null;
          this.grav = m.gravar ? { sobra: Math.round(this.taxa * 0.7), buf: new Int16Array(8192), n: 0, pico: 0, ligado: false } : null;
          this.ordem = m.ordem;
          t.eventos.length = 0;
          t.iniciar(m.pos, m);
          this.conta = 0;
        } else if (m.t === 'parar') { t.parar(); if (this.grav) this.fecharGravacao(); }
      }
      fecharGravacao() { const g = this.grav; this.grav = null; this.enviar({ t: 'gravado', som: g.buf.slice(0, g.n), fim: true }); }
      gravar(entrada, n) {
        const g = this.grav, t = this.motor;
        if (!g.ligado) { if (t.fase !== 'tocando' || t.pedido) return; g.ligado = true; g.de = Math.max(0, n - t.desdeInicio); } else g.de = 0;
        for (let i = g.de; i < n; i++) {
          const x = entrada ? Math.max(-1, Math.min(1, entrada[i])) : 0;
          if (x > g.pico || -x > g.pico) g.pico = Math.abs(x);
          g.buf[g.n++] = Math.round(x * 32767);
          if (g.n === g.buf.length) { this.enviar({ t: 'gravado', som: g.buf.slice(), pico: g.pico }); g.n = 0; g.pico = 0; }
        }
        if (t.fase === 'parado' && (g.sobra -= n) <= 0) this.fecharGravacao();
      }
      bloco(entrada, E, D, n) {
        const t = this.motor;
        t.processar(E, D || this.lixo, n);
        if (this.grav) this.gravar(entrada, n);
        for (const e of t.eventos) this.enviar({ t: 'evento', ordem: this.ordem, ...e });
        t.eventos.length = 0;
        if ((this.conta -= n) <= 0) { this.conta = this.taxa * 0.04; this.enviar({ t: 'pos', ordem: this.ordem, p: t.posicao(), fase: t.fase, vel: t.cfg.vel }); }
      }
    }
    Motor.Cabine = Cabine;
    return Motor;
  };
  const Motor = fabricaMotor();
  Motor.fabrica = fabricaMotor;
  if (typeof module !== 'undefined' && module.exports) module.exports = Motor;
  else raiz.Motor = Motor;
})(typeof globalThis !== 'undefined' ? globalThis : this);
