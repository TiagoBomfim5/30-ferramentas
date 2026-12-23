/* Onde os itens e as fotos ficam: IndexedDB '30f-cade'. Se o navegador bloquear, funciona na memória e avisa. */
(function () {
  'use strict';
  const NOME = '30f-cade';
  let db = null, memoria = null, motivo = '';

  const espera = (p) => new Promise((ok, nao) => { p.onsuccess = () => ok(p.result); p.onerror = () => nao(p.error); });
  function abrirDb() {
    return new Promise((ok, nao) => {
      const relogio = setTimeout(() => nao(new Error('demorou')), 6000);
      const p = indexedDB.open(NOME, 1);
      p.onupgradeneeded = () => { p.result.createObjectStore('itens', { keyPath: 'id' }); p.result.createObjectStore('arquivos', { keyPath: 'id' }); };
      p.onsuccess = () => { clearTimeout(relogio); ok(p.result); };
      p.onerror = () => { clearTimeout(relogio); nao(p.error); };
    });
  }
  async function abrir() {
    try {
      if (!globalThis.indexedDB) throw new Error('sem banco');
      db = await abrirDb();
      // outra aba com versão nova, ou o navegador fechando por conta dele: reabre no próximo uso
      db.onversionchange = () => { db.close(); db = null; };
      db.onclose = () => { db = null; };
    } catch (e) {
      motivo = String(e?.name || e);
      memoria = { itens: new Map(), arquivos: new Map() };
    }
    return { memoria: !!memoria, motivo };
  }
  /** Uma transação só: ou entra tudo, ou nada. */
  async function mexer(fazer) {
    if (memoria) return fazer({ pegar: async (q, id) => memoria[q].get(id), por: (q, v) => memoria[q].set(v.id, v), tirar: (q, id) => memoria[q].delete(id), limpar: (q) => memoria[q].clear() });
    db ||= await abrirDb();
    const t = db.transaction(['itens', 'arquivos'], 'readwrite', { durability: 'strict' });
    const fim = new Promise((ok, nao) => { t.oncomplete = () => ok(); t.onabort = () => nao(t.error || new Error('cancelado')); });
    fim.catch(() => {});
    let r;
    try {
      r = await fazer({ pegar: (q, id) => espera(t.objectStore(q).get(id)), por: (q, v) => { t.objectStore(q).put(v); }, tirar: (q, id) => { t.objectStore(q).delete(id); }, limpar: (q) => { t.objectStore(q).clear(); } });
    } catch (e) { try { t.abort(); } catch { /* já caiu */ } await fim.catch((x) => { throw x?.name === 'QuotaExceededError' ? x : e; }); }
    await fim;
    // o recado para outra aba; o valor só precisa mudar
    Base.guardar('cade:pulso', Date.now() + '-' + Math.random());
    return r;
  }
  const Banco = {
    abrir,
    async listar() {
      if (memoria) return [...memoria.itens.values()].map((i) => structuredClone(i));
      db ||= await abrirDb();
      return espera(db.transaction('itens').objectStore('itens').getAll());
    },
    /** { id, bytes: ArrayBuffer, tipo } ou null. */
    async arquivo(id) {
      if (memoria) return memoria.arquivos.get(id) || null;
      db ||= await abrirDb();
      return (await espera(db.transaction('arquivos').objectStore('arquivos').get(id))) || null;
    },
    /** tirar: fotos da versão antiga do mesmo item, que saem na mesma transação. */
    criar: (item, arquivos = [], tirar = []) => mexer((b) => { b.por('itens', item); for (const a of tirar) b.tirar('arquivos', a); for (const a of arquivos) b.por('arquivos', a); }),
    /** muda(item atual) devolve o item novo, ou null para não mexer. Lê e grava na mesma transação: duas abas não se atropelam. */
    alterar: (id, muda, { por = [], tirar = [] } = {}) => mexer(async (b) => {
      const atual = Cade.arrumarItem(await b.pegar('itens', id));
      const novo = atual && muda(atual);
      if (!novo) return null;
      b.por('itens', novo);
      for (const a of por) b.por('arquivos', a);
      for (const a of tirar) b.tirar('arquivos', a);
      return novo;
    }),
    /** Quais destes arquivos ainda estão aqui. */
    async tem(ids) { if (memoria) return new Set(ids.filter((id) => memoria.arquivos.has(id))); db ||= await abrirDb(); const ha = new Set(await espera(db.transaction('arquivos').objectStore('arquivos').getAllKeys())); return new Set(ids.filter((id) => ha.has(id))); },
    /** Passa as fotos dos outros itens para o primeiro e tira os outros. */
    juntar: (ids) => mexer(async (b) => {
      const l = [];
      for (const id of ids) { const i = Cade.arrumarItem(await b.pegar('itens', id)); if (i && !i.apagado) l.push(i); }
      if (l.length < 2) return null;
      const [um, ...resto] = l;
      for (const i of resto) {
        if (um.anexos.length + i.anexos.length > 100) continue; // passou do limite do item: fica separado, não some
        um.anexos.push(...i.anexos); if (i.sugestao) um.sugestao = Cade.juntarSugestao(um, { ...i.sugestao, ...um.sugestao }); b.tirar('itens', i.id); }
      um.mudado = Date.now();
      b.por('itens', um);
      return { ...um, sobraram: ids.length - um.anexos.length };
    }),
    apagar: (itens) => mexer((b) => { for (const i of itens) { b.tirar('itens', i.id); for (const a of i.anexos) b.tirar('arquivos', a.id); } }),
    /** Tira de vez um item já excluído. Se a pessoa desfez nesse meio tempo, não faz nada. */
    expurgar: (id) => mexer(async (b) => { const i = Cade.arrumarItem(await b.pegar('itens', id)); if (i?.apagado) { b.tirar('itens', id); for (const a of i.anexos) b.tirar('arquivos', a.id); } }),
    limpar: () => mexer((b) => { b.limpar('itens'); b.limpar('arquivos'); }),
  };
  globalThis.Banco = Banco;
})();
