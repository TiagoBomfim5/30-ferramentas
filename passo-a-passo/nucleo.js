(function () {
  'use strict';

  const LIMITE_PASSOS = 80;
  const TEXTOS = { titulo: 100, paraQuem: 120, quando: 200, materiais: 2000, versao: 20, data: 10, responsavel: 80 };
  let conta = 0;
  const idNovo = () => 'p' + Date.now().toString(36) + (conta++).toString(36);
  const novoPasso = (extra) => ({ id: idNovo(), texto: '', atencao: '', foto: null, ...extra });
  const novo = () => ({ titulo: '', paraQuem: '', quando: '', materiais: '', versao: '1', data: '', responsavel: '', passos: [novoPasso()] });

  /** Tamanho da foto depois de reduzir: o lado maior cai para `max`, sem nunca aumentar. */
  function medidaReduzida(l, a, max = 1000) {
    if (!(l > 0 && a > 0)) return null;
    const f = Math.min(1, max / Math.max(l, a));
    return { largura: Math.max(1, Math.round(l * f)), altura: Math.max(1, Math.round(a * f)) };
  }
  const fotoValida = (s) => typeof s === 'string' && s.length < 4e6 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(s);

  const itens = (texto) => String(texto ?? '').split('\n').map((l) => l.replace(/^\s*[-*•]\s*/, '').trim()).filter(Boolean);

  function mover(passos, i, d) {
    const j = i + d;
    if (i < 0 || j < 0 || i >= passos.length || j >= passos.length) return passos;
    const p = [...passos];
    [p[i], p[j]] = [p[j], p[i]];
    return p;
  }

  const temConteudo = (p) => !!(p.texto.trim() || p.atencao.trim() || p.foto);
  const temTrabalho = (e) => ['titulo', 'paraQuem', 'quando', 'materiais', 'responsavel'].some((k) => e[k].trim()) || e.passos.some(temConteudo);

  /** O que ainda falta para o procedimento servir para outra pessoa. */
  function faltas(e) {
    const f = [];
    if (!e.titulo.trim()) f.push('Falta o título.');
    const cheios = e.passos.filter(temConteudo);
    if (!cheios.length) f.push('Falta escrever o primeiro passo.');
    e.passos.forEach((p, i) => { if (temConteudo(p) && !p.texto.trim()) f.push(`O passo ${i + 1} está sem texto.`); });
    return f;
  }

  /** `feitos` guarda ids: reordenar o procedimento no meio da execução não troca o que já foi marcado. */
  function progresso(passos, feitos) {
    const feito = passos.map((p) => feitos.includes(p.id)), n = feito.filter(Boolean).length;
    return { feito, n, total: passos.length, acabou: passos.length > 0 && n === passos.length };
  }
  /** Próximo passo por fazer depois de `i`, dando a volta. -1 se acabou. */
  function proximo(passos, feitos, i) {
    for (let k = 1; k <= passos.length; k++) {
      const j = (i + k) % passos.length;
      if (!feitos.includes(passos[j].id)) return j;
    }
    return -1;
  }
  function duracao(ms) {
    const m = Math.round(ms / 60000);
    if (!(ms >= 0)) return '';
    if (m < 1) return 'menos de 1 minuto';
    if (m < 60) return m + (m === 1 ? ' minuto' : ' minutos');
    return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min';
  }
  /** 2026-12-22 vira 22/12/2026, sem passar por fuso horário. Data que não existe vira vazio. */
  function dataBr(s) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
    const d = new Date(s + 'T00:00:00Z');
    return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === s ? s.split('-').reverse().join('/') : '';
  }

  const escrever = (e) => JSON.stringify({ tipo: 'passo-a-passo', formato: 1, ...e });
  function lerArquivo(texto) {
    const estranho = 'Este arquivo não é um procedimento salvo por esta ferramenta.';
    let d;
    try { d = JSON.parse(texto); } catch { throw new Error(estranho); }
    if (d?.tipo !== 'passo-a-passo' || !Array.isArray(d.passos)) throw new Error(estranho);
    if (d.passos.length > LIMITE_PASSOS) throw new Error(`O arquivo tem ${d.passos.length} passos. O limite é ${LIMITE_PASSOS}.`);
    const t = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
    const e = novo();
    for (const [k, max] of Object.entries(TEXTOS)) e[k] = t(d[k], max);
    if (!dataBr(e.data)) e.data = '';
    let semFoto = 0;
    e.passos = d.passos.map((p) => {
      const boa = fotoValida(p?.foto);
      if (p?.foto && !boa) semFoto++;
      return novoPasso({ texto: t(p?.texto, 1000), atencao: t(p?.atencao, 400), foto: boa ? p.foto : null });
    });
    if (!e.passos.length) e.passos = [novoPasso()];
    return { procedimento: e, semFoto };
  }

  const Passo = { LIMITE_PASSOS, TEXTOS, novo, novoPasso, medidaReduzida, fotoValida, itens, mover, temConteudo, temTrabalho, faltas, progresso, proximo, duracao, dataBr, escrever, lerArquivo };
  if (typeof module !== 'undefined' && module.exports) module.exports = Passo;
  else globalThis.Passo = Passo;
})();
