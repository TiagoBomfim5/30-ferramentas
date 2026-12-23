/* Liga o motor à saída de som do navegador. Caminho normal: AudioWorklet num Blob (por https) ou num endereço data: (por file://, onde o Chrome recusa o Blob). Plano B: ScriptProcessor. */
(function () {
  'use strict';
  const ligarWorklet = (Motor) => {
    registerProcessor('ensaio', class extends AudioWorkletProcessor {
      constructor() { super(); this.c = new Motor.Cabine(sampleRate, (m) => this.port.postMessage(m, m.som ? [m.som.buffer] : [])); this.port.onmessage = (e) => this.c.receber(e.data); }
      process(ent, sai) { const s = sai[0]; this.c.bloco(ent[0] && ent[0][0], s[0], s[1], s[0].length); return true; }
    });
  };
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));

  class Som {
    constructor(aoReceber, aoCair) { this.aoReceber = aoReceber; this.aoCair = aoCair; this.ctx = null; this.musica = null; this.cfg = {}; this.ordem = 0; }
    /** Só chame a partir de um toque. Devolve quando o som está mesmo andando. */
    async ligar() {
      if (this.abrindo) return this.abrindo;
      if (this.ctx && this.mandar && this.ctx.state !== 'closed') {
        if (this.ctx.state === 'running') return;
        await Promise.race([this.ctx.resume().catch(() => {}), espera(1500)]);
        if (this.ctx.state === 'running') return;
        this.desligar(); // ficou preso depois de uma ligação: começa outro
      }
      this.abrindo = this.abrir();
      try { await this.abrindo; } finally { this.abrindo = null; }
    }
    async abrir() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) throw new Error('Este navegador não tem o recurso de som que o Ensaio usa. Atualize-o ou use o Chrome.');
      if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch { /* iPhone antigo */ }
      const ctx = (this.ctx = new AC({ latencyHint: 'playback' }));
      const retomar = ctx.resume().catch(() => {}); // ainda dentro do toque
      this.planoB = !ctx.audioWorklet || !!window.ENSAIO_PLANO_B;
      if (!this.planoB) {
        const codigo = `(${ligarWorklet})((${Motor.fabrica})());`, url = URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' }));
        try {
          await ctx.audioWorklet.addModule(url).catch(() => ctx.audioWorklet.addModule('data:text/javascript;charset=utf-8,' + encodeURIComponent(codigo)));
          const no = new AudioWorkletNode(ctx, 'ensaio', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
          no.port.onmessage = (e) => this.aoReceber(e.data);
          no.onprocessorerror = () => this.aoCair('erro');
          this.no = no; this.mandar = (m, t) => no.port.postMessage(m, t || []);
        } catch { this.planoB = true; }
        URL.revokeObjectURL(url);
      }
      if (this.planoB) {
        const no = ctx.createScriptProcessor(4096, 1, 2), c = new Motor.Cabine(ctx.sampleRate, (m) => this.aoReceber(m));
        no.onaudioprocess = (e) => { const s = e.outputBuffer; c.bloco(e.inputBuffer.getChannelData(0), s.getChannelData(0), s.getChannelData(1), s.length); };
        this.no = no; this.mandar = (m) => c.receber(m);
      }
      this.no.connect(ctx.destination);
      ctx.onstatechange = () => { if (ctx === this.ctx && ctx.state !== 'running') this.aoCair(ctx.state); };
      this.mandar({ t: 'mudar', cfg: this.cfg });
      if (this.musica) this.enviarMusica();
      await Promise.race([retomar, espera(1500)]);
      if (ctx.state !== 'running') throw new Error('O navegador ainda não liberou o som. Toque em Tocar de novo.');
    }
    desligar() { const c = this.ctx; this.ctx = this.mandar = null; if (c) { c.onstatechange = null; c.close().catch(() => {}); } }
    enviarMusica() {
      const m = this.musica, canais = m.canais.map((c) => c.slice());
      this.mandar({ t: 'carregar', canais, taxa: m.taxa, ganho: m.ganho, ataques: m.ataques }, canais.map((c) => c.buffer));
    }
    /** Troca de música: o que estava tocando para na hora. */
    carregar(musica) { this.musica = musica; this.ordem++; if (this.ctx && this.mandar) this.enviarMusica(); }
    mudar(cfg) { Object.assign(this.cfg, cfg); if (this.ctx && this.mandar) this.mandar({ t: 'mudar', cfg }); }
    async iniciar(pos, op = {}) {
      const ordem = ++this.ordem;
      await this.ligar();
      if (ordem !== this.ordem) return ordem; // já veio outra ordem
      this.mandar({ t: 'iniciar', ordem, pos: Math.round(pos * this.musica.taxa), ...op });
      return ordem;
    }
    parar() { this.ordem++; if (this.ctx && this.mandar) this.mandar({ t: 'parar' }); }
    /** Atraso estimado entre o que o aparelho toca e o que o microfone ouve, em segundos. */
    atraso(trilha) { const c = this.ctx, l = trilha && trilha.getSettings && trilha.getSettings().latency; return (c.baseLatency || 0) + (c.outputLatency || 0) + (l > 0 && l < 1 ? l : 0.01) + (this.planoB ? 4096 / c.sampleRate : 0); }
    async abrirMicrofone() {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      try { if (navigator.audioSession) try { navigator.audioSession.type = 'play-and-record'; } catch { /* iPhone antigo */ }
        await this.ligar(); this.fonte = this.ctx.createMediaStreamSource(s); this.fonte.connect(this.no); } catch (e) { s.getTracks().forEach((t) => t.stop()); throw e; }
      this.fluxo = s;
      return s.getAudioTracks()[0];
    }
    fecharMicrofone() {
      if (this.fonte) this.fonte.disconnect();
      if (this.fluxo) this.fluxo.getTracks().forEach((t) => t.stop());
      this.fonte = this.fluxo = null;
      if (navigator.audioSession) try { navigator.audioSession.type = 'playback'; } catch { /* iPhone antigo */ }
    }
    async nota(hz) {
      this.calarNota();
      await this.ligar();
      const o = this.ctx.createOscillator(), g = this.ctx.createGain(), t = this.ctx.currentTime;
      o.type = 'triangle'; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.35, t + 0.03);
      o.connect(g).connect(this.ctx.destination); o.start();
      this.osc = { o, g };
    }
    calarNota() { const x = this.osc; this.osc = null; if (x) { try { const t = x.g.context.currentTime; x.g.gain.setTargetAtTime(0, t, 0.02); x.o.stop(t + 0.15); } catch { /* contexto fechado */ } } }
  }

  /** Decodifica para 44,1 kHz sem precisar de toque. */
  function decodificar(bytes) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    return new Promise((ok, ruim) => { const c = new OAC(2, 1, 44100), p = c.decodeAudioData(bytes, ok, (e) => ruim(e || new Error('formato'))); if (p && p.catch) p.catch(ruim); });
  }
  /** Duração pelo cabeçalho, sem abrir tudo. null se o navegador não souber dizer. */
  function duracaoRapida(arquivo) {
    return new Promise((ok) => {
      const url = URL.createObjectURL(arquivo), a = new Audio();
      const fim = (d) => { clearTimeout(r); a.removeAttribute('src'); URL.revokeObjectURL(url); ok(d); };
      const r = setTimeout(() => fim(null), 4000);
      a.preload = 'metadata'; a.onloadedmetadata = () => fim(Number.isFinite(a.duration) ? a.duration : null); a.onerror = () => fim(null); a.src = url;
    });
  }

  /** Gera o WAV aos poucos, sem travar a tela. Devolve Blob, ou null se cancelar. */
  async function gerarWav({ musica, cfg, taxa = 44100, voz = null, sinal, aoAndar }) {
    const m = new Motor(taxa), a = cfg.a, b = cfg.b, n = Math.max(1, Math.round(((b - a) / musica.taxa / cfg.vel) * taxa)), bloco = 4096;
    m.carregar(musica); m.mudar({ ...cfg, repetir: false, contar: false }); m.voz = voz;
    m.iniciar(a, { umaVez: true });
    const E = new Float32Array(bloco), D = new Float32Array(bloco), partes = [Ensaio.cabecalhoWav(n, 2, taxa)];
    let t = performance.now();
    for (let i = 0; i < n; i += bloco) {
      if (sinal && sinal.cancelado) return null;
      m.processar(E, D, bloco);
      partes.push(Ensaio.intercalar(E, D, Math.min(bloco, n - i)).buffer);
      if (performance.now() - t > 30) { if (aoAndar) aoAndar(i / n); await espera(0); t = performance.now(); }
    }
    return new Blob(partes, { type: 'audio/wav' });
  }

  // ---- músicas guardadas no aparelho, só quando a pessoa pede ----
  const banco = () => new Promise((ok, ruim) => {
    if (!window.indexedDB) return ruim(new Error('sem banco'));
    const r = indexedDB.open('ensaio30f', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('audios'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ruim(r.error || new Error('sem banco'));
  });
  async function noBanco(modo, fn) {
    const b = await banco();
    try { return await new Promise((ok, ruim) => { const t = b.transaction('audios', modo), r = fn(t.objectStore('audios')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => ruim(t.error || new Error('não coube')); }); } finally { b.close(); }
  }
  const Audios = {
    guardar: (id, arquivo) => noBanco('readwrite', (s) => s.put({ som: arquivo, nome: arquivo.name || 'musica' }, id)),
    pegar: (id) => noBanco('readonly', (s) => s.get(id)),
    apagar: (id) => noBanco('readwrite', (s) => s.delete(id)),
    apagarTodos: () => noBanco('readwrite', (s) => s.clear()),
    lista: () => noBanco('readonly', (s) => s.getAllKeys()),
  };

  globalThis.Som = Som;
  Object.assign(Som, { decodificar, duracaoRapida, gerarWav, Audios });
})();
