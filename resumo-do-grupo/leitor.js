/* Lê a conversa exportada do WhatsApp (.txt ou .zip). Puro, sem tela.
   Hora é "de relógio": guardada em milissegundos como se fosse UTC, para conta de dia não depender de fuso. */
(function () {
  'use strict';
  const LIMITE = 60 * 1024 * 1024;
  const INVISIVEL = /[\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/g;
  const limpar = (s) => (/[^\n\x20-\x7e\u00a1-\u00ff]/.test(s) || s.includes('\u00a0') ? s.replace(INVISIVEL, '').replace(/[\u00a0\u2000-\u200a\u202f\u205f\u3000\t]/g, ' ').normalize('NFC') : s);

  const D = '(\\d{1,4})[/.-](\\d{1,2})[/.-](\\d{4}|\\d{2})\\.?', H = '(\\d{1,2})[:.](\\d{2})(?:[:.](\\d{2}))?';
  const AP = '(?: ?(a\\.? ?m\\.?|p\\.? ?m\\.?|da manhã|da tarde|da noite|da madrugada))?';
  const ESTILOS = {
    traco: new RegExp(`^${D},? (?:às |as |at )?${H}${AP} [-\u2013] (.*)$`, 'i'), // Android
    colchete: new RegExp(`^\\[${D},? (?:às |as |at )?${H}${AP}\\] ?(.*)$`, 'i'), // iPhone
    web: new RegExp(`^\\[${H}${AP}, ${D}\\] ?(.*)$`, 'i'), // copiado no WhatsApp Web
    curto: new RegExp(`^\\[(\\d{1,2})/(\\d{1,2}),? ${H}${AP}\\] ?(.*)$`, 'i'), // copiado no celular, sem ano
  };
  /** Devolve [a, b, c, h, min, s, período, resto] ou null. Hora impossível não é começo de mensagem. */
  function cabecalho(linha, estilo) {
    const m = ESTILOS[estilo].exec(linha);
    if (!m) return null;
    const r = estilo === 'web' ? [m[5], m[6], m[7], m[1], m[2], m[3], m[4], m[8]] : estilo === 'curto' ? [m[1], m[2], '', ...m.slice(3)] : m.slice(1);
    if (r[0].length === 3 || r[3] > 23 || r[4] > 59 || r[5] > 59 || !+r[1] || !+r[0]) return null;
    if (r[0].length < 4 && ((+r[0] > 12 && +r[1] > 12) || r[0] > 31 || r[1] > 31)) return null;
    return r;
  }
  function acharEstilo(texto) {
    const conta = {};
    let vistos = 0, linhas = 0;
    for (let i = 0; i < texto.length && vistos < 30 && linhas < 20000; linhas++) {
      let f = texto.indexOf('\n', i);
      if (f < 0) f = texto.length;
      const l = limpar(texto.slice(i, Math.min(f, i + 200)).replace(/\r$/, ''));
      for (const e in ESTILOS) if (cabecalho(l, e)) { conta[e] = (conta[e] || 0) + 1; vistos++; break; }
      i = f + 1;
    }
    return Object.keys(conta).sort((a, b) => conta[b] - conta[a])[0] || null;
  }

  // ---- o que não é texto digitado ----
  const SISTEMA = /criptografia de ponta a ponta|end-to-end encrypted|\b(?:criou|criaram) (?:o|este|esse) grupo|\bcreated (?:this )?group|\b(?:adicionou|adicionaram|removeu|foi adicionad[oa]|foi removid[oa]|você foi)\b|\b(?:added|removed|was added|were added)\b|\bsaiu(?: do grupo)?\.?$|\bleft\.?$|\bentrou (?:usando|no grupo|pelo|a partir)|\bjoined (?:using|the group|from)|\b(?:mudou|alterou|apagou) (?:o nome|a imagem|a foto|a descrição|o assunto|o ícone|as configurações|as permissões|de número|para um novo número|o número|este grupo)|\bchanged (?:the|this|to|their|from)|código de segurança|security code|\b(?:fixou uma mensagem|pinned a message)|mensagens temporárias|disappearing messages|agora é (?:um )?admin|now an admin|\biniciou uma (?:chamada|ligação)|\bstarted a (?:call|video call)|^aguardando mensagem|^waiting for this message/i;
  const OCULTA = /^<?(mídia|imagem|foto|áudio|vídeo|mensagem de voz|mensagem de vídeo|recado de vídeo|figurinha|gif|documento|cartão do contato|sticker|image|photo|audio|video|video note|media|document|contact card|contact)s? (?:ocult[oa]|ocultad[oa]|omitid[oa]|omitted|não revelad[oa]|omessi)>?$/i;
  const APAGADA = /^(?:esta |essa )?mensagem (?:foi )?apagada(?: por .+)?\.?$|^você apagou (?:esta|essa) mensagem\.?$|^this message was deleted\.?$|^you deleted this message\.?$|^mensagem eliminada\.?$/i;
  const LIGACAO = /^(?:chamada|ligação|missed|voice call|video call|chamada de voz|chamada de vídeo)\b.{0,60}(?:perdida|voz|vídeo|call|respondida|atendida|min|seg|sec)\b.{0,30}$/i;
  const TIPO_NOME = { imagem: 'foto', foto: 'foto', image: 'foto', photo: 'foto', 'áudio': 'áudio', audio: 'áudio', 'mensagem de voz': 'áudio', 'vídeo': 'vídeo', video: 'vídeo', 'video note': 'vídeo', 'mensagem de vídeo': 'vídeo', 'recado de vídeo': 'vídeo', gif: 'vídeo', figurinha: 'figurinha', sticker: 'figurinha', documento: 'documento', document: 'documento', contact: 'contato', 'contact card': 'contato', 'cartão do contato': 'contato' };
  const EXT = { jpg: 'foto', jpeg: 'foto', png: 'foto', heic: 'foto', webp: 'figurinha', opus: 'áudio', m4a: 'áudio', mp3: 'áudio', ogg: 'áudio', aac: 'áudio', mp4: 'vídeo', mov: 'vídeo', '3gp': 'vídeo', vcf: 'contato' };
  const tipoDoArquivo = (n) => EXT[(/\.([a-z0-9]{2,5})$/i.exec(n) || [])[1]?.toLowerCase()] || 'documento';

  function classificar(m) {
    let x = m.texto, c;
    if (/<[^<>\n]{5,40}>\s*$/.test(x)) {
      const y = x.replace(/\s*<(?:mensagem editada|esta mensagem foi editada|this message was edited|editada)>\s*$/i, '');
      if (y !== x) { m.editada = true; x = m.texto = y; }
    }
    if (x.length < 90) {
      if (APAGADA.test(x)) { m.tipo = 'apagada'; m.texto = ''; return; }
      if (LIGACAO.test(x)) { m.tipo = 'ligacao'; return; }
      if (/^(?:null)?$/.test(x)) { m.tipo = 'vazia'; m.texto = ''; return; }
    }
    if (x.charCodeAt(0) === 60 || x.length < 400) {
      const q = x.indexOf('\n'), um = q < 0 ? x : x.slice(0, q);
      if ((c = OCULTA.exec(um))) { m.tipo = 'midia'; m.midia = TIPO_NOME[c[1].toLowerCase()] || 'mídia'; m.texto = q < 0 ? '' : x.slice(q + 1); return; }
      if ((c = /^(.{1,200}?) • .*(?:documento omitid[oa]|documento ocultad[oa]|document omitted)$/i.exec(um))) { m.tipo = 'midia'; m.midia = 'documento'; m.arquivo = c[1].trim(); m.texto = q < 0 ? '' : x.slice(q + 1); return; }
    }
    if (x.includes('anexado)') || x.includes('attached)')) {
      if ((c = /^(.{1,200}?) \((?:arquivo anexado|ficheiro anexado|file attached)\)(?:\n([\s\S]*))?$/i.exec(x))) { m.tipo = 'midia'; m.arquivo = c[1]; m.midia = tipoDoArquivo(c[1]); m.texto = c[2] || ''; return; }
    }
    if (x.includes('<a') && (c = /<(?:anexado|attached|anexo): ([^<>\n]{1,200})>/i.exec(x))) { m.tipo = 'midia'; m.arquivo = c[1]; m.midia = tipoDoArquivo(c[1]); m.texto = x.replace(c[0], '').trim(); return; }
    if ((c = /^(?:ENQUETE|POLL|SONDAGEM):\s*\n?([^\n]+)((?:\n(?:OPÇÃO|OPTION): ?[^\n]+)+)/.exec(x))) {
      m.tipo = 'enquete'; m.pergunta = c[1].trim();
      m.opcoes = c[2].trim().split('\n').map((l) => l.replace(/^(?:OPÇÃO|OPTION): ?/, ''));
      return;
    }
    if (/^(?:localização|location|localização em tempo real)[^\n:]{0,40}: https?:/i.test(x)) m.tipo = 'local';
  }

  const anoCheio = (y) => (y.length === 2 ? 2000 + +y : +y);
  const horaCheia = (h, p) => {
    h = +h;
    if (!p) return h;
    p = p.toLowerCase().replace(/[. ]/g, '');
    if (p === 'am' || p === 'damanhã' || p === 'damadrugada') return h === 12 ? 0 : h;
    if (p === 'danoite' && h === 12) return 0;
    return h < 12 ? h + 12 : h;
  };
  const dataValida = (a, m, d) => { const x = new Date(Date.UTC(a, m - 1, d)); return x.getUTCMonth() === m - 1 && x.getUTCDate() === d; };

  /** Gerador: rende o andamento (0 a 1) de tempo em tempo e devolve {mensagens, participantes, ordem, ordemIncerta, estilo, nomeGrupo}.
      opcoes: agora (ms de relógio), ordem ('dma' ou 'mda', quando a pessoa corrige). */
  function* ler(texto, opcoes = {}) {
    const agora = opcoes.agora ?? relogio(new Date());
    const estilo = acharEstilo(texto), mensagens = [], brutas = [];
    const saida = { mensagens, participantes: [], estilo, ordem: 'dma', ordemIncerta: false, nomeGrupo: '', grupo: false };
    if (!estilo) return saida;
    let atual = null, partes = null, invisivel = false, dma = 0, mda = 0, linhas = 0;
    const fechar = () => {
      if (!atual) return;
      if (partes) atual.texto += '\n' + partes.join('\n');
      atual.texto = atual.texto.trim();
      if (atual.tipo === 'sistema') return;
      if (invisivel && SISTEMA.test(atual.texto) && atual.texto.length < 400 && !OCULTA.test(atual.texto)) { atual.tipo = 'sistema'; atual.autor = null; } else classificar(atual);
    };
    for (let i = 0; i < texto.length;) {
      let f = texto.indexOf('\n', i);
      if (f < 0) f = texto.length;
      let crua = texto.slice(i, f);
      if (crua.endsWith('\r')) crua = crua.slice(0, -1);
      i = f + 1;
      const k = limpar(crua), c0 = k.charCodeAt(0);
      const c = c0 === 91 || (c0 >= 48 && c0 <= 57) ? cabecalho(k, estilo) : null;
      if (c) {
        fechar();
        partes = null;
        const resto = c[7];
        let autor = null, corpo = resto, q = resto.indexOf(': ');
        if (q < 0 && resto.endsWith(':')) q = resto.length - 1;
        if (q > 0 && q <= 100 && !SISTEMA.test(resto.slice(0, q))) { autor = resto.slice(0, q).replace(/^~ ?/, '').trim() || null; corpo = resto.slice(q + 1).replace(/^ /, ''); }
        invisivel = estilo === 'colchete' && autor != null && /: ?\u200e/.test(crua);
        atual = { i: mensagens.length, t: 0, autor, texto: corpo, tipo: autor == null ? 'sistema' : 'texto' };
        mensagens.push(atual);
        brutas.push(c);
        if (c[0].length < 4) { if (c[0] > 12) dma++; else if (c[1] > 12) mda++; }
      } else if (atual) (partes ||= []).push(k);
      if (++linhas % 1500 === 0) yield (i / texto.length) * 0.9;
    }
    fechar();

    // Dia ou mês primeiro? Decide pelo conjunto: número acima de 12; sem ele, a ordem em que o tempo anda para a frente e não cai no futuro.
    const instante = (c, ordem, ultimo) => {
      let a = +c[0], b = +c[1], ano;
      if (c[0].length === 4) return dataValida(a, b, +c[2]) ? Date.UTC(a, b - 1, +c[2], horaCheia(c[3], c[6]), +c[4], +(c[5] || 0)) : ultimo;
      const [d, m] = ordem === 'dma' ? [a, b] : [b, a];
      if (c[2]) ano = anoCheio(c[2]);
      else { ano = new Date(agora).getUTCFullYear(); if (Date.UTC(ano, m - 1, d) > agora + 864e5) ano--; }
      return dataValida(ano, m, d) ? Date.UTC(ano, m - 1, d, horaCheia(c[3], c[6]), +c[4], +(c[5] || 0)) : ultimo;
    };
    if (opcoes.ordem) saida.ordem = opcoes.ordem;
    else if (dma || mda) { saida.ordem = dma >= mda ? 'dma' : 'mda'; saida.ordemIncerta = Math.min(dma, mda) > Math.max(dma, mda) / 20; } else if (brutas.length && brutas[0][0].length < 4 && brutas.some((c) => c[0] !== c[1])) {
      const passo = Math.max(1, Math.floor(brutas.length / 5000));
      const voltas = (ordem) => {
        let n = 0, ant = -Infinity, primeiro = null;
        for (let k = 0; k < brutas.length; k += passo) {
          const t = instante(brutas[k], ordem, ant);
          primeiro ??= t;
          if (t < ant - 36e5) n += 10;
          if (t > agora + 864e5) n += 10;
          ant = t;
        }
        return n + Math.min(9, (ant - primeiro) / 864e5 / 400); // empate: o período mais curto
      };
      const a = voltas('dma'), b = voltas('mda');
      const ingles = brutas.filter((c) => /m/i.test(c[6] || '') && !/^da/i.test(c[6])).length > brutas.length / 2 && /omitted|deleted|encrypted|attached|added/i.test(texto.slice(0, 4000));
      saida.ordem = b + 9.5 < a || (Math.abs(a - b) < 9.5 && ingles) ? 'mda' : 'dma';
      saida.ordemIncerta = Math.abs(a - b) < 9.5;
    }
    const conta = new Map();
    let ultimo = 0;
    for (let k = 0; k < mensagens.length; k++) {
      const m = mensagens[k];
      ultimo = m.t = instante(brutas[k], saida.ordem, ultimo);
      if (m.autor != null) conta.set(m.autor, (conta.get(m.autor) || 0) + 1);
      else {
        const g = /(?:criou o grupo|created group) ["\u201c](.{1,120})["\u201d]/i.exec(m.texto) || /(?:nome do grupo|subject|group name).*(?:para|to) ["\u201c](.{1,120})["\u201d]/i.exec(m.texto);
        if (g) saida.nomeGrupo = g[1];
        if (g || /\bgrupo\b|\bgroup\b/i.test(m.texto)) saida.grupo = true;
      }
      if (k % 20000 === 19999) yield 0.9 + (k / mensagens.length) * 0.1;
    }
    saida.participantes = [...conta].map(([nome, vezes]) => ({ nome, vezes })).sort((a, b) => b.vezes - a.vezes);
    return saida;
  }
  /** Data do aparelho como hora de relógio. */
  const relogio = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
  /** Roda um gerador até o fim, de uma vez. */
  const deUmaVez = (g) => { let r; do r = g.next(); while (!r.done); return r.value; };

  /** "Conversa do WhatsApp com Família (2).zip" vira "Família". Nome que não diz nada devolve vazio. */
  function nomeDoArquivo(nome) {
    const s = limpar(String(nome || '')).replace(/^.*[\\/]/, '').replace(/\.(?:txt|zip)$/i, '').replace(/\.(?:txt|zip)$/i, '').replace(/ ?\(\d{1,3}\)$/, '').trim();
    const m = /^(?:conversa do whatsapp com|conversa do whatsapp -|whatsapp chat with|whatsapp chat -|chat do whatsapp com)\s*(.+)$/i.exec(s);
    return m ? m[1].trim().slice(0, 120) : '';
  }

  // ---- arquivo ----
  class Falha extends Error {}
  function decodificar(b) {
    if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
    if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { /* arquivo cortado no meio de uma letra, ou salvo em outro código */ }
    const s = new TextDecoder('utf-8').decode(b), ruins = (s.match(/\ufffd/g) || []).length;
    return ruins > 3 && ruins > s.length / 5000 ? new TextDecoder('windows-1252').decode(b) : s;
  }
  const bytes = async (blob, i, f) => new Uint8Array(await blob.slice(i, f).arrayBuffer());

  /** Descompacta contando o que sai de verdade: o tamanho escrito no ZIP pode ser mentira. ate: para depois desse tanto. */
  async function extrair(zip, e, ate, soComeco) {
    const c = await bytes(zip, e.onde, e.onde + 30);
    if (c.length < 30 || c[0] !== 0x50 || c[1] !== 0x4b || c[2] !== 3 || c[3] !== 4) throw new Falha('Este ZIP está estragado. Exporte a conversa de novo.');
    const v = new DataView(c.buffer), ini = e.onde + 30 + v.getUint16(26, true) + v.getUint16(28, true);
    const dados = zip.slice(ini, Math.min(zip.size, ini + e.tamanho));
    if (e.metodo === 0) {
      if (!soComeco && dados.size > ate) throw new Falha('A conversa dentro do ZIP passa de 60 MB. É grande demais para este leitor.');
      return bytes(dados, 0, ate);
    }
    if (e.metodo !== 8) throw new Falha('Este ZIP usa um formato que o navegador não abre. Extraia o arquivo .txt e abra ele aqui.');
    if (typeof DecompressionStream === 'undefined') throw new Falha('Este navegador não abre ZIP. Extraia o arquivo .txt e abra ele aqui, ou atualize o navegador.');
    const leitor = dados.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(), partes = [];
    let n = 0;
    try {
      for (;;) {
        const { done, value } = await leitor.read();
        if (done) break;
        n += value.length;
        partes.push(value);
        if (n > ate) {
          leitor.cancel().catch(() => {});
          if (soComeco) break;
          throw new Falha('A conversa dentro do ZIP passa de 60 MB. É grande demais para este leitor.');
        }
      }
    } catch (x) {
      if (x instanceof Falha) throw x;
      if (!soComeco || !n) throw new Falha('Este ZIP está estragado ou incompleto. Exporte a conversa de novo.');
    }
    const r = new Uint8Array(n);
    n = 0;
    for (const p of partes) { r.set(p, n); n += p.length; }
    return r;
  }
  async function listar(zip) {
    const base = Math.max(0, zip.size - 65557), fim = await bytes(zip, base, zip.size), v = new DataView(fim.buffer);
    let k = fim.length - 22;
    while (k >= 0 && v.getUint32(k, true) !== 0x06054b50) k--;
    if (k < 0) throw new Falha('Este ZIP está estragado ou incompleto. Exporte a conversa de novo.');
    const total = v.getUint16(k + 10, true), tam = v.getUint32(k + 12, true), onde = v.getUint32(k + 16, true);
    if (onde === 0xffffffff || total === 0xffff) throw new Falha('Este ZIP é grande demais. Exporte de novo escolhendo "Sem mídia".');
    if (tam > 20e6 || onde + tam > zip.size) throw new Falha('Este ZIP está estragado. Exporte a conversa de novo.');
    const dir = await bytes(zip, onde, onde + tam), d = new DataView(dir.buffer), lista = [];
    for (let i = 0, n = 0; i + 46 <= dir.length && n < total; n++) {
      if (d.getUint32(i, true) !== 0x02014b50) break;
      const nl = d.getUint16(i + 28, true), el = d.getUint16(i + 30, true), cl = d.getUint16(i + 32, true);
      lista.push({ nome: new TextDecoder().decode(dir.subarray(i + 46, i + 46 + nl)), cifrado: !!(d.getUint16(i + 8, true) & 1), metodo: d.getUint16(i + 10, true), tamanho: d.getUint32(i + 20, true), onde: d.getUint32(i + 42, true) });
      i += 46 + nl + el + cl;
    }
    return lista;
  }
  /** Abre .txt ou .zip. Olha o conteúdo, não o nome. Devolve {texto, nome}. */
  async function abrir(arquivo) {
    if (!arquivo.size) throw new Falha('Este arquivo está vazio. Exporte a conversa de novo.');
    const p = await bytes(arquivo, 0, 4);
    if (!(p[0] === 0x50 && p[1] === 0x4b)) {
      if (arquivo.size > LIMITE) throw new Falha('Este arquivo passa de 60 MB. É grande demais para este leitor.');
      const texto = decodificar(await bytes(arquivo, 0, arquivo.size));
      if (!acharEstilo(texto)) throw new Falha('Não achei mensagens do WhatsApp neste arquivo. Abra o .txt ou o .zip que o WhatsApp cria em "Exportar conversa".');
      return { texto, nome: nomeDoArquivo(arquivo.name) };
    }
    const lista = (await listar(arquivo)).filter((e) => /\.txt$/i.test(e.nome) && !/(?:^|\/)(?:__MACOSX\/|\._)/.test(e.nome));
    if (!lista.length) throw new Falha('Não há conversa em .txt dentro deste ZIP. Abra o ZIP que o WhatsApp cria em "Exportar conversa".');
    const provavel = (e) => (/_chat\.txt$|whatsapp/i.test(e.nome) ? 0 : 1);
    lista.sort((a, b) => provavel(a) - provavel(b) || b.tamanho - a.tamanho);
    let erro = null;
    for (const e of lista.slice(0, 12)) {
      if (e.cifrado) { erro ||= new Falha('Este ZIP tem senha. Extraia o arquivo .txt e abra ele aqui.'); continue; }
      try {
        if (!acharEstilo(new TextDecoder().decode(await extrair(arquivo, e, 60000, true)))) continue;
        return { texto: decodificar(await extrair(arquivo, e, LIMITE)), nome: nomeDoArquivo(arquivo.name) || nomeDoArquivo(e.nome) };
      } catch (x) { if (!(x instanceof Falha)) throw x; erro ||= x; }
    }
    throw erro || new Falha('O texto dentro deste ZIP não parece uma conversa do WhatsApp.');
  }

  const Leitor = { LIMITE, Falha, ler, deUmaVez, relogio, limpar, abrir, listar, nomeDoArquivo, acharEstilo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Leitor; else globalThis.Leitor = Leitor;
})();
