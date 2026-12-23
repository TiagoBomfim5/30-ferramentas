/* Arquivo de cópia do Cadê?: junta itens e fotos num arquivo só, com ou sem senha. Sem tela.
   Forma: "CADE1\n", tamanho do cabeçalho (4 bytes), cabeçalho em JSON e blocos, cada um com 4 bytes de tamanho na frente.
   Um bloco por foto e, no fim, o índice. Sem senha: índice tem o CRC-32 de cada foto e o arquivo termina no CRC-32 do cabeçalho com o índice.
   Com senha: PBKDF2-SHA-256 e AES-GCM bloco a bloco. O cabeçalho e a posição entram na conferência, então trocar, tirar ou reordenar pedaço é percebido. */
(function () {
  'use strict';
  const Cade = typeof require === 'function' ? require('./nucleo.js') : globalThis.Cade;
  const MARCA = 'CADE1\n', VOLTAS = 600000, PROVA = 'cade', SENHA_MIN = 8;
  const bytesDe = (s) => new TextEncoder().encode(s), textoDe = (b) => new TextDecoder().decode(b);
  const b64 = (b) => btoa(String.fromCharCode(...b)), deB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const u32 = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; };
  const lerU32 = (b, i = 0) => new DataView(b.buffer, b.byteOffset).getUint32(i, true);
  const falha = (codigo, msg) => Object.assign(new Error(msg), { codigo });
  const MEXIDO = 'Esta cópia foi alterada ou está incompleta. Nada foi trazido. Use outra cópia ou baixe esta de novo.';

  let tabela;
  function crc32(b, antes = 0) {
    tabela ||= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
    let c = ~antes;
    for (let i = 0; i < b.length; i++) c = tabela[(c ^ b[i]) & 255] ^ (c >>> 8);
    return ~c >>> 0;
  }
  const temSenha = () => !!globalThis.crypto?.subtle;
  async function chaveDe(senha, sal, voltas) {
    const base = await crypto.subtle.importKey('raw', bytesDe(senha.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: voltas }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function fechar(chave, dados, junto) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: junto }, chave, dados)), r = new Uint8Array(12 + c.length);
    r.set(iv); r.set(c, 12);
    return r;
  }
  const abrirBloco = (chave, b, junto) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: junto }, chave, b.subarray(12)).then((r) => new Uint8Array(r));
  const colar = (...l) => { const r = new Uint8Array(l.reduce((s, b) => s + b.length, 0)); let i = 0; for (const b of l) { r.set(b, i); i += b.length; } return r; };

  /** lerArquivo(id) devolve ArrayBuffer ou null. Devolve { blob, itens, arquivos, faltando }. */
  async function montar({ itens, lerArquivo, senha = '', agora = Date.now(), aoAndar }) {
    if (senha && senha.length < SENHA_MIN) throw falha('senha-curta', `Use uma senha de pelo menos ${SENHA_MIN} letras ou números.`);
    if (senha && !temSenha()) throw falha('sem-senha', 'Este navegador não deixa proteger com senha neste endereço. Abra pelo endereço https ou pelo arquivo.');
    const ids = itens.flatMap((i) => i.anexos.map((a) => a.id)), arquivos = [], partes = [];
    const cab = { app: 'cade', versao: 1, criado: agora, blocos: ids.length + 1, cifra: null };
    let chave = null;
    if (senha) {
      const sal = crypto.getRandomValues(new Uint8Array(16));
      chave = await chaveDe(senha, sal, VOLTAS);
      cab.cifra = { nome: 'AES-256-GCM', chave: 'PBKDF2-SHA-256', voltas: VOLTAS, sal: b64(sal), prova: b64(await fechar(chave, bytesDe(PROVA), bytesDe(''))) };
    }
    const cabB = bytesDe(JSON.stringify(cab)), junto = (n) => colar(bytesDe(n + '|'), cabB);
    partes.push(bytesDe(MARCA), u32(cabB.length), cabB);
    let n = 0, faltando = 0;
    for (const id of ids) {
      const buf = await lerArquivo(id), dados = new Uint8Array(buf || 0);
      if (!buf) faltando++;
      arquivos.push(buf ? { id, tamanho: dados.length, crc: crc32(dados) } : { id, falta: true });
      const b = chave ? await fechar(chave, dados, junto(n)) : dados;
      partes.push(u32(b.length), new Blob([b])); // em Blob, o navegador pode tirar da memória
      n++;
      aoAndar?.(n / (ids.length + 1));
    }
    const indice = bytesDe(JSON.stringify({ itens, arquivos })), b = chave ? await fechar(chave, indice, junto(n)) : indice;
    partes.push(u32(b.length), b);
    if (!chave) partes.push(u32(crc32(indice, crc32(cabB))));
    aoAndar?.(1);
    return { blob: new Blob(partes, { type: 'application/octet-stream' }), itens: itens.length, arquivos: ids.length - faltando, faltando };
  }

  const fatia = async (blob, de, ate) => new Uint8Array(await blob.slice(de, ate).arrayBuffer());
  /** Lê só o começo: diz se é uma cópia e se tem senha. */
  async function cabecalho(blob) {
    const ini = await fatia(blob, 0, 10), nao = () => falha('formato', 'Este arquivo não é uma cópia do Cadê?. Escolha o arquivo que termina em .cade.');
    if (ini.length < 10 || textoDe(ini.subarray(0, 6)) !== MARCA) throw nao();
    const t = lerU32(ini, 6);
    if (t < 2 || t > 4096) throw falha('mexido', MEXIDO);
    const bytes = await fatia(blob, 10, 10 + t);
    let c;
    try { c = JSON.parse(textoDe(bytes)); } catch { throw falha('mexido', MEXIDO); }
    if (c?.app !== 'cade') throw nao();
    if (c.versao !== 1) throw falha('versao', 'Esta cópia foi feita por uma versão mais nova do Cadê?. Atualize a página e tente de novo.');
    const f = c.cifra;
    if (!Number.isInteger(c.blocos) || c.blocos < 1 || c.blocos > 100000 || (f && (!Number.isInteger(f.voltas) || f.voltas < 1000 || f.voltas > 5e6 || typeof f.sal !== 'string' || typeof f.prova !== 'string'))) throw falha('mexido', MEXIDO);
    return { ...c, bytes, inicio: 10 + t };
  }
  /** Confere o arquivo inteiro antes de devolver qualquer coisa. Devolve { itens, criado, ler(id) }. */
  async function abrir(blob, senha = '', aoAndar) {
    const c = await cabecalho(blob), junto = (n) => colar(bytesDe(n + '|'), c.bytes);
    let chave = null;
    if (c.cifra) {
      if (!temSenha()) throw falha('sem-senha', 'Este navegador não abre cópia com senha neste endereço. Abra pelo endereço https ou pelo arquivo.');
      if (!senha) throw falha('senha', 'Esta cópia tem senha. Escreva a senha.');
      try {
        chave = await chaveDe(senha, deB64(c.cifra.sal), c.cifra.voltas);
        if (textoDe(await abrirBloco(chave, deB64(c.cifra.prova), bytesDe(''))) !== PROVA) throw 0;
      } catch { throw falha('senha', 'A senha não abre esta cópia. Confira maiúsculas e minúsculas. Se a senha estiver certa, o arquivo foi alterado.'); }
    }
    const blocos = [];
    let p = c.inicio;
    for (let n = 0; n < c.blocos; n++) {
      const t = await fatia(blob, p, p + 4);
      if (t.length < 4 || p + 4 + lerU32(t) > blob.size) throw falha('mexido', MEXIDO);
      blocos.push({ de: p + 4, ate: p + 4 + lerU32(t) });
      p += 4 + lerU32(t);
    }
    if (p + (chave ? 0 : 4) !== blob.size) throw falha('mexido', MEXIDO);
    const pegar = async (n) => { const b = await fatia(blob, blocos[n].de, blocos[n].ate); if (!chave) return b; try { return await abrirBloco(chave, b, junto(n)); } catch { throw falha('mexido', MEXIDO); } };
    const indice = await pegar(c.blocos - 1);
    if (!chave && lerU32(await fatia(blob, p, p + 4)) !== crc32(indice, crc32(c.bytes))) throw falha('mexido', MEXIDO);
    let j;
    try { j = JSON.parse(textoDe(indice)); } catch { throw falha('mexido', MEXIDO); }
    if (!Array.isArray(j?.itens) || !Array.isArray(j.arquivos) || j.arquivos.length !== c.blocos - 1) throw falha('mexido', MEXIDO);
    const onde = new Map();
    for (let n = 0; n < j.arquivos.length; n++) {
      const a = j.arquivos[n], b = await pegar(n);
      if (!a.falta && (b.length !== a.tamanho || crc32(b) !== a.crc)) throw falha('mexido', MEXIDO);
      if (!a.falta) onde.set(a.id, n);
      aoAndar?.((n + 1) / j.arquivos.length);
    }
    const vistos = new Set(), itens = j.itens.map(Cade.arrumarItem).filter((i) => i && !vistos.has(i.id) && vistos.add(i.id));
    return { criado: c.criado, comSenha: !!chave, itens, recusados: j.itens.length - itens.length, ler: async (id) => (onde.has(id) ? (await pegar(onde.get(id))).buffer : null) };
  }
  /** Compara a cópia com o que já está guardado. A mesma versão do item não entra de novo. */
  function comparar(daCopia, daqui) {
    const tem = new Map(daqui.filter((i) => !i.apagado).map((i) => [i.id, i])), novos = [], iguais = [], diferentes = [];
    for (const i of daCopia) { const m = tem.get(i.id); (!m ? novos : m.mudado === i.mudado ? iguais : diferentes).push(i); }
    return { novos, iguais, diferentes };
  }

  const Copia = { SENHA_MIN, VOLTAS, montar, cabecalho, abrir, comparar, crc32, temSenha };
  if (typeof module !== 'undefined' && module.exports) module.exports = Copia; else globalThis.Copia = Copia;
})();
