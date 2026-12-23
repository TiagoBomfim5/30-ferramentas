(function () {
  'use strict';
  const Base = typeof require === 'function' ? require('./base/base.js') : globalThis.Base;

  /** "12,5" (segundos) ou "1:05,2" (minutos e segundos) em milissegundos. NaN se não for tempo. */
  function lerTempo(texto) {
    const s = String(texto ?? '').trim().replace(/\s*s$/i, '');
    const m = /^(\d{1,3}):([0-5]\d(?:[.,]\d+)?)$/.exec(s);
    const seg = m ? Number(m[1]) * 60 + Number(m[2].replace(',', '.')) : /^\d+([.,]\d+)?$/.test(s) ? Number(s.replace(',', '.')) : NaN;
    return seg > 0 && seg < 36000 ? Math.round(seg * 1000) : NaN;
  }
  /** Curto, para a folha e o relógio: 12,5 ou 1:05,2 */
  function curto(ms) {
    const d = Math.round(ms / 100), min = Math.floor(d / 600), resto = d - min * 600;
    return min ? min + ':' + String(Math.floor(resto / 10)).padStart(2, '0') + ',' + (resto % 10) : Math.floor(resto / 10) + ',' + (resto % 10);
  }
  /** Por extenso, para o resultado: 42,5 s | 3 min 05 s | 1 h 05 min */
  function extenso(ms) {
    if (Math.round(ms / 100) < 600) return curto(ms) + ' s';
    const s = Math.round(ms / 1000);
    if (s < 3600) return Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s';
    const m = Math.round(ms / 60000);
    return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min';
  }

  const FAIXAS = {
    ritmo: [30, 200, 'O ritmo vai de 30 a 200. O normal é 100.'],
    tolerancia: [0, 100, 'A tolerância vai de 0 a 100%.'],
    disponivel: [1, 1440, 'Informe os minutos de trabalho por dia, de 1 a 1.440.'],
    demanda: [0.01, 1e7, 'Informe quantas unidades precisam sair por dia, acima de zero.'],
  };
  /** Mensagem de erro do campo, ou '' se estiver bom. Vazio só é erro onde o cálculo depende dele. */
  function erroDe(campo, texto) {
    const [min, max, msg] = FAIXAS[campo], n = Base.numero(texto);
    if (String(texto ?? '').trim() === '' && (campo === 'disponivel' || campo === 'demanda')) return '';
    return n >= min && n <= max ? '' : msg;
  }

  // 12,000000001 pessoas não são 13: tira o ruído da conta antes de arredondar.
  const limpo = (n) => Math.round(n * 1e6) / 1e6;

  function calcular(e) {
    const tol = erroDe('tolerancia', e.tolerancia) ? NaN : Base.numero(e.tolerancia);
    const etapas = e.etapas.map((x) => {
      const t = e.ciclos.map((c) => c[x.id]).filter((v) => v > 0);
      const r = { id: x.id, nome: x.nome.trim() || 'Etapa sem nome', n: t.length, observado: null, normal: null, padrao: null };
      if (!t.length) return r;
      r.observado = t.reduce((a, b) => a + b, 0) / t.length;
      r.menor = Math.min(...t);
      r.maior = Math.max(...t);
      if (!erroDe('ritmo', x.ritmo)) r.normal = (r.observado * Base.numero(x.ritmo)) / 100;
      if (r.normal != null && !Number.isNaN(tol)) r.padrao = limpo(r.normal * (1 + tol / 100));
      return r;
    });
    const res = { etapas, faltam: etapas.filter((x) => !x.n).map((x) => x.nome), total: null, takt: null, gargalo: null, pessoas: null, pessoasExatas: null, porDia: null, passa: false };
    const disp = Base.numero(e.disponivel), dem = Base.numero(e.demanda);
    const temTakt = String(e.disponivel).trim() && String(e.demanda).trim() && !erroDe('disponivel', e.disponivel) && !erroDe('demanda', e.demanda);
    if (temTakt) res.takt = limpo((disp * 60000) / dem);
    // Total de tarefa meio medida enganaria: só sai com todas as etapas.
    if (!etapas.length || etapas.some((x) => x.padrao == null)) return res;
    const soma = (k) => etapas.reduce((a, x) => a + x[k], 0);
    res.total = { observado: soma('observado'), normal: soma('normal'), padrao: soma('padrao') };
    res.gargalo = etapas.reduce((a, x) => (x.padrao > a.padrao ? x : a));
    if (res.takt) {
      res.passa = res.gargalo.padrao > res.takt;
      res.pessoasExatas = res.total.padrao / res.takt;
      res.pessoas = Math.ceil(limpo(res.pessoasExatas));
      res.porDia = Math.floor(limpo((disp * 60000) / res.gargalo.padrao));
    }
    return res;
  }

  /** Cronômetro com relógio de fora: `agora` não anda para trás (performance.now), `parede` é a hora do aparelho.
   *  Se os dois discordam, o aparelho dormiu no meio e a medida merece conferência. */
  function criarCronometro(agora, parede) {
    let estado = 'parado', inicio = 0, inicioParede = 0, guardado = 0, suspeita = false;
    const abrir = (t, p) => { inicio = t; inicioParede = p; };
    const fechar = (t, p) => { guardado += t - inicio; if (Math.abs(p - inicioParede - (t - inicio)) > 2000) suspeita = true; };
    return {
      get estado() { return estado; },
      decorrido: () => guardado + (estado === 'rodando' ? agora() - inicio : 0),
      comecar() { guardado = 0; suspeita = false; abrir(agora(), parede()); estado = 'rodando'; },
      /** Fecha a etapa e já abre a próxima no mesmo instante, sem perder tempo entre as duas. */
      marcar() {
        if (estado !== 'rodando') return null;
        const t = agora(), p = parede();
        fechar(t, p);
        const m = { ms: guardado, suspeita };
        guardado = 0; suspeita = false;
        abrir(t, p);
        return m;
      },
      devolver(ms) { guardado += ms; },
      pausar() { if (estado !== 'rodando') return; fechar(agora(), parede()); estado = 'pausado'; },
      continuar() { if (estado !== 'pausado') return; abrir(agora(), parede()); estado = 'rodando'; },
      parar() { estado = 'parado'; guardado = 0; },
    };
  }

  /** Anota a medida na etapa da vez e avança. A sessão é { etapa, marcas }. */
  function registrar(e, sessao, ms) {
    if (sessao.etapa === 0) e.ciclos.push({});
    const id = e.etapas[sessao.etapa].id;
    e.ciclos[e.ciclos.length - 1][id] = ms;
    sessao.marcas.push(ms);
    sessao.etapa = (sessao.etapa + 1) % e.etapas.length;
  }
  /** Desfaz o último toque e devolve o tempo dele, que volta para a etapa em andamento. */
  function desfazer(e, sessao) {
    if (!sessao.marcas.length) return null;
    sessao.etapa = (sessao.etapa - 1 + e.etapas.length) % e.etapas.length;
    delete e.ciclos[e.ciclos.length - 1][e.etapas[sessao.etapa].id];
    if (sessao.etapa === 0) e.ciclos.pop();
    return sessao.marcas.pop();
  }

  const novoEstado = () => ({ tarefa: '', unidade: '', etapas: [], ciclos: [], tolerancia: '15', disponivel: '', demanda: '' });

  /** Confere um arquivo importado e devolve só o que é conhecido. Lança erro com texto para a pessoa. */
  function lerArquivo(texto) {
    let d;
    try { d = JSON.parse(texto); } catch { throw new Error('Este arquivo não é uma medição salva por esta ferramenta.'); }
    if (d?.tipo !== 'tempo-e-ritmo' || !Array.isArray(d.etapas) || !Array.isArray(d.ciclos)) throw new Error('Este arquivo não é uma medição salva por esta ferramenta.');
    if (!d.etapas.length) throw new Error('O arquivo não tem nenhuma etapa. Nada foi trocado.');
    if (d.etapas.length > 60 || d.ciclos.length > 500) throw new Error('O arquivo tem etapas ou ciclos demais: o limite é 60 etapas e 500 ciclos.');
    const t = (v, max = 80) => (typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '');
    const e = novoEstado();
    for (const k of ['tarefa', 'unidade', 'tolerancia', 'disponivel', 'demanda']) e[k] = t(d[k]);
    e.etapas = d.etapas.map((x, i) => ({ id: 'e' + (i + 1), nome: t(x?.nome), ritmo: t(x?.ritmo) || '100' }));
    e.ciclos = d.ciclos.map((c) => {
      const novo = {};
      d.etapas.forEach((x, i) => { const v = c?.[x?.id]; if (typeof v === 'number' && v > 0 && v < 36e6) novo['e' + (i + 1)] = v; });
      return novo;
    }).filter((c) => Object.keys(c).length);
    return e;
  }

  function planilha(e) {
    const r = calcular(e), s = (ms) => (ms == null ? '' : Base.decimal(ms / 1000, 1));
    const linhas = [['Tarefa', e.tarefa], ['Tempos em segundos'], [], ['Etapa', ...e.ciclos.map((_, i) => 'Ciclo ' + (i + 1)), 'Medidas', 'Observado', 'Ritmo %', 'Normal', 'Padrão']];
    r.etapas.forEach((x, i) => linhas.push([x.nome, ...e.ciclos.map((c) => s(c[x.id])), x.n, s(x.observado), e.etapas[i].ritmo, s(x.normal), s(x.padrao)]));
    linhas.push([], ['Tolerância %', e.tolerancia], ['Minutos por dia', e.disponivel], ['Demanda por dia', e.demanda]);
    if (r.total) linhas.push(['Tempo padrão da tarefa', s(r.total.padrao)], ['Etapa gargalo', r.gargalo.nome]);
    if (r.takt) linhas.push(['Takt time', s(r.takt)]);
    if (r.pessoas) linhas.push(['Pessoas necessárias', r.pessoas]);
    return Base.escreverCsv(linhas);
  }

  function exemplo() {
    const e = { ...novoEstado(), tarefa: 'Montar uma cadeira', unidade: 'cadeira', disponivel: '440', demanda: '200' };
    const dados = [
      ['Separar as peças', '100', [38.2, 36.9, 40.1, 37.5, 39.4, 38]],
      ['Montar a base', '105', [94.6, 97.2, 93.1, 99.8, 95.4, 92.7]],
      ['Fixar o encosto', '95', [139.5, 146.2, 137.8, 143.1, 151.6, 140.4]],
      ['Conferir e apertar', '100', [51.3, 53.8, 49.9, 52.6, 50.7, 54.1]],
      ['Embalar', '110', [73.4, 76.8, 71.9, 75.2, 74.5, 72.6]],
    ];
    e.etapas = dados.map(([nome, ritmo], i) => ({ id: 'e' + (i + 1), nome, ritmo }));
    e.ciclos = dados[0][2].map((_, c) => Object.fromEntries(dados.map((d, i) => ['e' + (i + 1), Math.round(d[2][c] * 1000)])));
    return e;
  }

  const Ritmo = { lerTempo, curto, extenso, erroDe, calcular, criarCronometro, registrar, desfazer, novoEstado, lerArquivo, planilha, exemplo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Ritmo;
  else globalThis.Ritmo = Ritmo;
})();
