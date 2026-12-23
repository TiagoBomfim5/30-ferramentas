/* Funções comuns das ferramentas. Edite em _base/comum e rode: node _base/sincronizar.cjs */
(function (raiz) {
  'use strict';

  /** Número escrito em português: "1.299,90", "R$ 12", "12,5%". Ponto sozinho com 3 casas é milhar. Devolve NaN se não for número. */
  function numero(texto) {
    if (typeof texto === 'number') return texto;
    let s = String(texto ?? '').replace(/R\$|%|\s/g, '');
    if (!/^-?[\d.,]*\d[\d.,]*$/.test(s)) return NaN;
    if (s.includes(',')) {
      if (!/^-?(\d+|\d{1,3}(\.\d{3})+)?,\d+$/.test(s)) return NaN;
      s = s.replace(/\./g, '').replace(',', '.');
    } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    else if (!/^-?\d*\.?\d+$/.test(s)) return NaN;
    return Number(s);
  }
  const decimal = (n, casas = 2) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  const moeda = (n) => (n < 0 ? '-' : '') + 'R$ ' + decimal(Math.abs(n));

  /** Lê CSV com ; , ou tab, com aspas e quebra de linha dentro do campo. Devolve lista de listas de texto. */
  function lerCsv(texto, separador) {
    const t = String(texto).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
    if (!separador) {
      let fora = true;
      const conta = { ';': 0, '\t': 0, ',': 0 };
      for (const c of t) {
        if (c === '"') fora = !fora;
        else if (fora && c === '\n' && (conta[';'] || conta['\t'] || conta[','])) break;
        else if (fora && c in conta) conta[c]++;
      }
      separador = conta['\t'] ? '\t' : conta[';'] ? ';' : ',';
    }
    const linhas = [];
    let linha = [], campo = '', aspas = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (aspas) {
        if (c !== '"') campo += c;
        else if (t[i + 1] === '"') { campo += '"'; i++; } else aspas = false;
      } else if (c === '"' && campo === '') aspas = true;
      else if (c === separador) { linha.push(campo); campo = ''; }
      else if (c === '\n') { linha.push(campo); linhas.push(linha); linha = []; campo = ''; }
      else campo += c;
    }
    if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha); }
    // numero: em que linha da planilha ela está, contando as vazias.
    linhas.forEach((l, i) => Object.defineProperty(l, 'numero', { value: i + 1 }));
    return linhas.filter((l) => l.some((x) => x.trim() !== ''));
  }
  /** Escreve CSV para o Excel em português. Texto que o Excel leria como fórmula ganha um apóstrofo. */
  function escreverCsv(linhas, separador = ';') {
    const campo = (v) => {
      let s = v == null ? '' : String(v);
      if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s) && !/^[+-]?[\d.,]+%?$/.test(s)) s = "'" + s;
      return s.includes(separador) || /["\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return '\ufeff' + linhas.map((l) => l.map(campo).join(separador)).join('\r\n') + '\r\n';
  }
  /** Nome de arquivo seguro no Windows. */
  function nomeArquivo(texto, reserva = 'arquivo') {
    const s = String(texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    return !s || /^(con|prn|aux|nul|com\d|lpt\d)$/.test(s) ? reserva : s;
  }

  const Base = { numero, decimal, moeda, lerCsv, escreverCsv, nomeArquivo };

  if (typeof document !== 'undefined') {
    /** Cria elemento sem innerHTML. el('p', {class:'x', onclick:f}, 'texto', outroElemento) */
    Base.el = (tag, attrs, ...filhos) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs || {})) {
        if (v == null || v === false) continue;
        if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
        else if (k === 'value' || k === 'checked' || k === 'disabled') e[k] = v;
        else e.setAttribute(k, v === true ? '' : v);
      }
      e.append(...filhos.flat().filter((f) => f != null && f !== false).map((f) => (f instanceof Node ? f : String(f))));
      return e;
    };
    Base.$ = (id) => document.getElementById(id);
    let relogio;
    /** Recado curto no pé da tela, lido por leitor de tela. */
    Base.recado = (texto) => {
      let r = document.querySelector('.recado');
      if (!r) document.body.append((r = Base.el('div', { class: 'recado', role: 'status' })));
      r.hidden = false;
      r.textContent = texto;
      clearTimeout(relogio);
      relogio = setTimeout(() => (r.hidden = true), 4000);
    };
    Base.baixar = (nome, conteudo, tipo = 'text/plain;charset=utf-8') => {
      const url = URL.createObjectURL(conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo }));
      const a = Base.el('a', { href: url, download: nome });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    };
    Base.copiar = async (texto, recado = 'Copiado.') => {
      try {
        await navigator.clipboard.writeText(texto);
      } catch {
        const t = Base.el('textarea', { value: texto, style: 'position:fixed;opacity:0' });
        document.body.append(t);
        t.select();
        const ok = document.execCommand('copy');
        t.remove();
        if (!ok) return Base.recado('O navegador não deixou copiar. Selecione o texto e use Ctrl+C.');
      }
      Base.recado(recado);
    };
    /** Guarda no navegador. Devolve false se não couber ou estiver bloqueado: avise a pessoa. */
    Base.guardar = (chave, valor) => {
      try {
        localStorage.setItem('30f:' + chave, JSON.stringify(valor));
        return true;
      } catch {
        return false;
      }
    };
    Base.ler = (chave, reserva = null) => {
      try {
        return JSON.parse(localStorage.getItem('30f:' + chave)) ?? reserva;
      } catch {
        return reserva;
      }
    };
    Base.esquecer = (chave) => {
      try {
        localStorage.removeItem('30f:' + chave);
      } catch { /* navegador sem armazenamento */ }
    };
    /** Abas com teclado: botões role=tab com aria-controls. Chama aoTrocar(id do painel). */
    Base.abas = (lista, aoTrocar) => {
      const tabs = [...lista.querySelectorAll('[role=tab]')];
      const abrir = (t) => {
        for (const x of tabs) {
          x.setAttribute('aria-selected', String(x === t));
          x.tabIndex = x === t ? 0 : -1;
          Base.$(x.getAttribute('aria-controls')).hidden = x !== t;
        }
        aoTrocar?.(t.getAttribute('aria-controls'));
      };
      for (const t of tabs) t.addEventListener('click', () => abrir(t));
      lista.addEventListener('keydown', (e) => {
        const passo = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!passo) return;
        const novo = tabs[(tabs.indexOf(document.activeElement) + passo + tabs.length) % tabs.length];
        novo.focus();
        abrir(novo);
      });
      return (id) => abrir(tabs.find((t) => t.getAttribute('aria-controls') === id));
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = Base;
  else raiz.Base = Base;
})(typeof globalThis !== 'undefined' ? globalThis : this);
