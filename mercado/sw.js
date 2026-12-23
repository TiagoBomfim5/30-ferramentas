/* Guarda a ferramenta no aparelho para ela abrir sem sinal. Só existe na versão da internet.
   VERSAO é a impressão digital dos arquivos: mudou algum, rode node testes/versao.cjs. */
const VERSAO = '57cf64ded0e1';
const ARQUIVOS = ['index.html', 'estilo.css', 'produtos.js', 'nucleo.js', 'tela.js', 'base/base.css', 'base/base.js', 'base/archivo.woff2', 'manifesto.webmanifest', 'icone.png'];
const CAIXA = 'mercado-' + VERSAO, AQUI = new URL('./', self.location).href;
self.addEventListener('install', (e) => e.waitUntil(caches.open(CAIXA).then((c) => c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
// O endereço é dividido com as outras ferramentas: só apaga as caixas desta.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((k) => k.startsWith('mercado-') && k !== CAIXA).map((k) => caches.delete(k))))));
self.addEventListener('fetch', (e) => {
  const url = e.request.url.split(/[?#]/)[0], nome = url === AQUI ? 'index.html' : url.slice(AQUI.length);
  if (e.request.method !== 'GET' || !url.startsWith(AQUI) || !ARQUIVOS.includes(nome)) return;
  e.respondWith(caches.open(CAIXA).then((c) => c.match(AQUI + nome)).then((r) => r || fetch(e.request)));
});
