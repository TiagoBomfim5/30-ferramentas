/* Guarda projetos e processos no próprio navegador (IndexedDB). Se o navegador bloquear, segue só na memória e avisa. */
(function () {
  'use strict';
  let db = null, memoria = { projetos: new Map(), processos: new Map() };
  const pedir = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const acabar = (t) => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error || new Error('gravação interrompida')); });
  globalThis.Banco = {
    preso: false,
    async abrir() {
      try {
        const r = indexedDB.open('estudio-de-processos', 1);
        r.onupgradeneeded = () => { for (const l of ['projetos', 'processos']) r.result.createObjectStore(l, { keyPath: 'id' }); };
        db = await pedir(r);
        db.onversionchange = () => db.close();
      } catch { db = null; this.preso = true; }
    },
    async todos(loja) { return db ? pedir(db.transaction(loja).objectStore(loja).getAll()) : [...memoria[loja].values()]; },
    /** Grava só se ninguém gravou depois de nós: `rev` conta as gravações. Se outra aba passou na frente, não grava e devolve o que ela deixou. */
    async por(loja, v) {
      if (!db) return void memoria[loja].set(v.id, structuredClone(v));
      const t = db.transaction(loja, 'readwrite'), s = t.objectStore(loja), q = s.get(v.id);
      let outro = null, rev;
      q.onsuccess = () => {
        const la = q.result;
        if (la && (la.rev || 0) !== (v.rev || 0)) { outro = la; return; }
        rev = (v.rev || 0) + 1;
        s.put({ ...v, rev });
      };
      const fim = acabar(t);
      t.addEventListener('complete', () => { if (!outro) v.rev = rev; });
      await fim;
      return outro;
    },
    /** Grava coisas novas de uma vez: ou entra tudo, ou nada. lista: [[loja, valor], ...] */
    async varios(lista) {
      if (!db) { for (const [loja, v] of lista) memoria[loja].set(v.id, structuredClone(v)); return; }
      const t = db.transaction(['projetos', 'processos'], 'readwrite'), fim = acabar(t);
      try { for (const [loja, v] of lista) t.objectStore(loja).put(v); } catch (e) { fim.catch(() => {}); try { t.abort(); } catch { /* já parou */ } throw e; }
      await fim;
    },
    async tirar(loja, id) { if (!db) return void memoria[loja].delete(id); const t = db.transaction(loja, 'readwrite'); t.objectStore(loja).delete(id); await acabar(t); },
  };
})();
