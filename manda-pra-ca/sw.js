/* Faz a ferramenta abrir sem sinal na versão da internet. Tenta a rede primeiro, então nunca segura uma versão velha com internet boa. */
const CAIXA = 'manda-pra-ca-bd7145af33e8', AQUI = new URL('./', self.location).href;
const ARQUIVOS = ['index.html', 'estilo.css', 'lexico.js', 'nucleo.js', 'lista.js', 'tela.js', 'base/base.css', 'base/base.js', 'base/archivo.woff2', 'manifesto.webmanifest', 'icone.png'];
// O leitor de foto tem 2,8 MB: só entra na caixa depois da primeira foto.
const LEITOR = ['vendor/ocr/ocr.js', 'vendor/ocr/nucleo.js', 'vendor/ocr/idioma-por.js'];
let fracoAte = 0; // rede lenta: por 30 segundos nem espera, senão cada arquivo atrasaria 3 segundos
self.addEventListener('install', (e) => e.waitUntil(caches.open(CAIXA).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting())));
// O endereço é dividido com as outras ferramentas: só apaga as caixas desta.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('manda-pra-ca-') && k !== CAIXA).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = e.request.url.split(/[?#]/)[0], nome = url === AQUI ? 'index.html' : url.slice(AQUI.length);
  if (e.request.method !== 'GET' || !url.startsWith(AQUI) || !(ARQUIVOS.includes(nome) || LEITOR.includes(nome))) return;
  e.respondWith(caches.open(CAIXA).then(async (c) => {
    const guardado = await c.match(AQUI + nome);
    if (guardado && (LEITOR.includes(nome) || Date.now() < fracoAte)) return guardado;
    try {
      // Sinal fraco não deixa a tela em branco: depois de 3 segundos, usa o que está guardado.
      const r = await (guardado ? Promise.race([fetch(e.request), new Promise((_, n) => setTimeout(() => n(new Error('lento')), 3000))]) : fetch(e.request));
      if (r.ok) e.waitUntil(c.put(AQUI + nome, r.clone()));
      return r;
    } catch (erro) { if (!guardado) throw erro; fracoAte = Date.now() + 30000; return guardado; }
  }));
});
