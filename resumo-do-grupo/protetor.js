/* Cópia de ../protetor-de-dados/nucleo.js. Não edite aqui: corrija lá e copie de novo. */
/* Acha dados pessoais num texto, troca por marcas e devolve depois. Puro, sem tela. */
(function () {
  'use strict';

  const TIPOS = {
    NOME: 'Nome', CPF: 'CPF', CNPJ: 'CNPJ', RG: 'RG', DOC: 'Outro documento', TELEFONE: 'Telefone', EMAIL: 'E-mail',
    ENDERECO: 'Endereço', CEP: 'CEP', CARTAO: 'Cartão', PIX: 'Chave PIX aleatória', CONTA: 'Conta bancária',
    PLACA: 'Placa', NASCIMENTO: 'Data de nascimento', NUMERO: 'Número comprido', VALOR: 'Valor em dinheiro', EMPRESA: 'Empresa', DADO: 'Outro dado',
  };

  const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const digitos = (s) => s.replace(/\D/g, '');
  const conjunto = (s) => new Set(s.trim().split(/\s+/));

  // Listas sem acento e em minúscula.
  const NOMES = conjunto(`
    adailton adalberto adao adelaide adelia adelino ademar ademir adilson adriana adriane adriano adrielly afonso agatha agnaldo agnes agostinho aguinaldo ailton airton alan alana alberto alcides alda aldair aldo alessandra alessandro alex alexandra alexandre alexsandro alfredo alice alicia aline alisson allan almir aloisio altair aluisio alvaro alysson amanda amaro amauri amelia americo ana anabela analu anderson andre andrea andreia andressa andrey angela angelica angelina angelo anita anna anne antenor anthony antonia antonio aparecida aparecido apolo ariana ariane arlete arlindo armando arnaldo artur arthur ary augusto aurea aurelio aurora ayla ayrton
    barbara beatriz benedita benedito benicio benjamin bento berenice bernadete bernardo bethania betina bianca breno brenda bruna bruno
    caetano caio camila camile camilla camilly carina carla carlos carlota carmem carmen carolina caroline cassia cassiano cassio catarina catia cauan caua cecilia celia celina celso cesar charles christian christiane cicera cicero cintia cinthia claudemir claudete claudia claudio claudinei cleber cleide cleiton cleonice cleusa clarice clarissa clara clayton clodoaldo clovis conceicao cristiane cristiano cristina cristovao cynthia
    dagmar daiana daiane dalva damiao daniel daniela daniele danielle danilo dario davi david debora deise denise denis dennis denilson derick diana diego diogo dirce dirceu djalma domingos donizete dora doralice douglas dulce
    edgar edilene edilson edimar edinaldo edison edite edivaldo edmar edmilson edna ednaldo edson eduarda eduardo edvaldo elaine elen elena eliana eliane elias elisa elisabete elisangela eliseu eliza elizabete elizabeth elizangela ellen eloa eloisa elton elza emanuel emanuela emanuelle emerson emilia emilio emilly emily eneas enzo erica erick erico erika ernani ernesto esmeralda estela ester esther eugenia eugenio eunice eva evaldo evandro evelin evelyn everaldo everton ezequiel
    fabia fabiana fabiane fabiano fabio fabricia fabricio fatima felicia felipe fernanda fernando filipe flavia flavio flora francesca francine francisca francisco franciele frederico
    gabriel gabriela gabrielle gael genivaldo genilson george geovana geovanna geralda geraldo gerson gessica giane gilberto gilda gilmar gilson gilvan giovana giovanna giovanni gisela gisele gislaine giulia glaucia gleice gleison gloria graca graziela graziele gregorio guilherme gustavo
    heitor helen helena helio heloisa henrique henry herbert hercules heron hilda hortencia hugo humberto
    iago iara icaro igor ilda ilma ilza ines ingrid ione iracema iraci irene irineu iris isaac isabel isabela isabella isabelle isadora isaias isis ismael israel italo ivan ivana ivanildo ivete ivo ivone izabel izabela
    jacira jackson jaciara jacqueline jade jader jaime jair jairo jamile janaina jandira jane janete janice jaqueline jean jeferson jefferson jennifer jeremias jessica joana joao joaquim joaquina joel joelma jonas jonatas jonathan jordana jorge jose josefa josefina joselito josiane josias josue josy jovana joyce juarez jucelino jucara julia juliana juliane juliano julio junior juraci jurandir jussara juvenal
    kaique karen karina karine karla kassia katia kauan kaue keila kelly kellen kelvin kenia kevin kleber
    laercio laertes lais lara larissa laura lauro lavinia lazaro lea leandra leandro leda leila leonardo leonice leonor leonora leopoldo leticia levi lia liana lidia lidiane ligia lilian liliana liliane lina linda lineu livia lorena lorenzo louise lourdes lourenco lourival luan luana lucas lucelia lucia luciana luciane luciano lucilene lucimar lucio lucineia ludmila luis luisa luiz luiza luiza luzia lygia
    madalena magali magda magno maiara maicon maisa manoel manoela manuel manuela mara marcela marcele marcelino marcella marcello marcelo marcia marcio marco marcos marcus margareth margarete margarida maria mariana mariane marilda marilene marilia marilza marina marinalva marinete mario marisa maristela marlene marlon marli marluce marta martha mateus matheus matilde maura mauricio maurilio mauro max maximiliano mayara mayra meire melissa mercedes michel michele michelle miguel milena milton mirela mirella miriam mirian moacir moises monica morgana murilo mylena
    nadia nadir naiara nair nara natalia natalie natasha nathalia nathan neide neiva nelson neusa neuza newton nice nicolas nicole nicolau nilson nilton nilza nina nivaldo noah noel noemi noemia norma nubia
    odair odete olavo olga olivia olivio omar ondina orlando oscar osmar osvaldo oswaldo otavio otto ozeias
    pablo paloma pamela patricia patrick paula paulina paulo pedro penha pietra pietro plinio poliana priscila priscilla
    quezia quiteria rafael rafaela raimunda raimundo ramiro ramon raquel raul rayane rayssa rebeca regiane regina reginaldo regis reinaldo renan renata renato rian ricardo rildo rita roberta roberto robson rodolfo rodrigo rogerio romario romeu romildo romulo ronaldo ronan rosa rosalia rosana rosane rosangela roseli rosemary rosemeire rosilda rosilene rosimeire rosineide rubens rui ruth ryan
    sabrina salete salvador samanta samantha samara samuel sandra sandro sara sarah saulo sebastiana sebastiao selma sergio severina severino sheila shirley sidnei sidney silas silmara silvana silvia silvio simao simone socorro sofia solange sonia sophia stefany stella stephanie stephany sueli suely susana suzana suzane suzy sylvia
    tadeu taina tais talita tamara tamires tania tarcisio tatiana tatiane telma teodoro tereza teresa teresinha terezinha thais thalita thales theo thiago tiago tomas ubirajara ulisses umberto ursula
    vagner valdeci valdecir valdemar valdir valdirene valentina valeria valerio valmir valter vanda vanderlei vanderleia vanessa vania vera veronica vicente vilma vinicius violeta virginia vitor vitoria viviane vivian vladimir wagner waldemar waldir wallace walter wanda wanderley wanderson washington wellington wendel wesley wilian william willian wilma wilson yago yan yara yasmin yolanda yuri zelia zenaide zilda zilma zuleica zuleide zulmira`);
  const APELIDOS = conjunto('ze tiao cida chico bia duda juca nando rafa gabi leo guto beto dudu cacau kaka lala leninha lulu malu manu mari nanda neto tata teca tete tina toninho vava xande zeca zezinho zica luizinho paulinho carlinhos marquinhos ricardinho juninho dani fabi fefe gui lipe isa ju nati pati rafinha rebeca tati vivi');
  // Também são palavras comuns ou lugares: maiúscula vira dúvida, minúscula não conta.
  const AMBIGUOS = conjunto('rosa clara vitoria gloria linda flora aurora iris margarida jade socorro conceicao aparecida aparecido marco marcos lia caio sara valeria edite aurea rui violeta max bento nice israel penha salvador domingos mercedes graca esmeralda tais luzia dora vera norma laura diana noel lina magno angelica junior neto mari manu isa ju gui leo tina ana eva mara amaro helio otto jane franca lourdes prado adao americo leda elena bia cacau dani estela olivia washington newton charles natalia estella apolo ary cesar regis nadir');
  // Ambíguos que em minúscula ainda são quase sempre gente: "a ana pediu".
  const SO_NOME = conjunto('ana eva otto adao americo olivia washington newton charles natalia estella ary cesar regis nadir laura diana noel elena angelica lourdes');
  const SOBRENOMES = conjunto(`
    abreu aguiar albuquerque alencar almeida alves amaral amorim andrade antunes aragao araujo arruda assis assuncao avila azevedo bandeira barbosa barreto barros bastos batista bezerra bittencourt borges braga brandao brito bueno cabral caldas camargo campos cardoso carneiro carvalho castro cavalcante cavalcanti chagas chaves coelho cordeiro correa correia costa couto cruz cunha damasceno dantas dias diniz domingues dornelles duarte dutra espindola esteves evangelista farias faria fernandes ferraz ferreira figueira figueiredo fogaca fonseca fontes franca franco freire freitas furtado galvao garcia godoy gomes goncalves gouveia guedes guerra guimaraes gusmao henriques holanda jardim jesus lacerda leal leao leite leme lemos lima lins lisboa lobo lopes loureiro macedo machado maciel magalhaes maia malta marinho marques martins matos mattos medeiros meireles mello melo mendes mendonca menezes meneses mesquita miranda monteiro moraes morais moreira mota motta moura muniz nascimento negrao neves nobre nogueira novaes novais nunes oliveira ortiz pacheco padilha paiva parente passos peixoto pena pereira peres perez pessoa pimenta pimentel pinheiro pinto pires porto prado prates queiros queiroz quintana ramos rangel rego reis resende rezende ribeiro rios rocha rodrigues rosa sa saldanha sales salles sampaio santana santiago santos saraiva schmidt schneider seixas serra silva silveira simoes siqueira soares sobral sobrinho sousa souza tavares teixeira teles telles toledo torres trindade valadares valente vargas vasconcelos vaz veloso viana vianna vidal vieira vilela villela xavier neto filho junior bomfim bonfim`);
  // Sobrenome sozinho que também é palavra ou lugar: só conta junto de outro nome.
  const SOBRENOME_PALAVRA = conjunto('assis bandeira barros braga campos castro chagas chaves costa couto cruz dias duarte espindola faria figueira filho fontes franca franco freire guerra holanda jardim jesus junior leal leao leite leme lima lisboa lobo machado maia malta marinho matos miranda monteiro mota moura nascimento neto neves nobre parente passos pena pessoa pimenta pinheiro pinto pires porto prado ramos reis rego ribeiro rios rocha rosa sa sales santana santiago santos serra sobral sobrinho sousa toledo torres trindade valente vargas viana xavier evangelista santiago pimentel sampaio aguiar ferraz');
  const LIGACAO = conjunto('da de do das dos e di del von van');
  const NAO_NOME = conjunto(`
    a o as os um uma e ou de da do das dos em no na nos nas ao aos por para com sem sob que se ja nao sim eu voce ele ela nos eles elas meu minha seu sua este esta esse essa isso isto aqui ali quando como onde porque pois mas entao tambem ainda hoje ontem amanha agora depois antes
    segunda terca quarta quinta sexta sabado domingo feira janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro
    cpf cnpj rg cep cnh pis nis tel telefone celular whatsapp zap fone email mail site pix placa cartao conta agencia banco boleto fatura nota fiscal pedido compra venda entrega troca garantia protocolo contrato clausula valor total preco desconto frete prazo data endereco rua avenida av travessa alameda praca rodovia estrada bairro cidade estado numero apto apartamento bloco casa sala loja nome cliente contratante contratada contratado senhor senhora sr sra dr dra prof empresa ltda me epp mei eireli sa
    ola oi bom boa dia tarde noite prezado prezada caro cara obrigado obrigada atenciosamente att abraco abracos favor preciso quero gostaria segue seguem conforme assunto mensagem resposta texto resumo reuniao ata projeto equipe setor
    instagram facebook google chatgpt claude gemini excel word windows brasil brasileiro brasileira internet correios sedex uber ifood youtube tiktok linkedin iphone android
    sofa mesa cadeira cama colchao guarda roupa armario painel rack estante poltrona cozinha quarto sala mdf
    sao santo santa sul norte leste oeste nova novo rio belo porto`);
  const LUGARES = new Set('acre,alagoas,amapa,amazonas,bahia,ceara,distrito federal,espirito santo,goias,maranhao,mato grosso,mato grosso do sul,minas gerais,para,paraiba,parana,pernambuco,piaui,rio de janeiro,rio grande do norte,rio grande do sul,rondonia,roraima,santa catarina,sao paulo,sergipe,tocantins,brasilia'.split(','));
  const DDDS = conjunto('11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99');
  const UFS = 'AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO';

  function cpfValido(v) {
    const d = digitos(v);
    if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
    for (const n of [9, 10]) {
      let soma = 0;
      for (let i = 0; i < n; i++) soma += d[i] * (n + 1 - i);
      if (((soma * 10) % 11) % 10 !== Number(d[n])) return false;
    }
    return true;
  }
  /** Vale para o CNPJ só de números e para o que mistura letras (desde julho de 2026): cada letra conta como código ASCII menos 48. */
  function cnpjValido(v) {
    const c = v.toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (!/^[0-9A-Z]{12}\d{2}$/.test(c) || /^(.)\1{13}$/.test(c)) return false;
    for (const n of [12, 13]) {
      let soma = 0;
      for (let i = 0; i < n; i++) soma += (c.charCodeAt(i) - 48) * (((n - 1 - i) % 8) + 2);
      const r = soma % 11;
      if ((r < 2 ? 0 : 11 - r) !== Number(c[n])) return false;
    }
    return true;
  }
  function cartaoValido(v) {
    const d = digitos(v);
    if (d.length < 13 || d.length > 19 || /^(\d)\1+$/.test(d)) return false;
    let soma = 0;
    for (let i = 0; i < d.length; i++) {
      let n = Number(d[d.length - 1 - i]);
      if (i % 2) n = n > 4 ? n * 2 - 9 : n * 2;
      soma += n;
    }
    return soma % 10 === 0;
  }

  /** Deixa o texto fácil de ler por regra (espaço, traço e número exóticos viram comuns; invisível some) e lembra de onde veio cada letra. */
  function preparar(texto) {
    const s = [], ini = [], fim = [];
    for (let i = 0; i < texto.length; i++) {
      let c = texto[i];
      const k = c.charCodeAt(0);
      if (k > 126) {
        if (k >= 0x300 && k <= 0x36f && s.length) {
          const junto = (s[s.length - 1] + c).normalize('NFC');
          if (junto.length === 1) s[s.length - 1] = junto;
          fim[fim.length - 1] = i + 1;
          continue;
        }
        if (k === 0xad || (k >= 0x200b && k <= 0x200f) || (k >= 0x202a && k <= 0x202e) || (k >= 0x2060 && k <= 0x2069) || k === 0xfeff) continue;
        if (k === 0xa0 || (k >= 0x2000 && k <= 0x200a) || k === 0x202f || k === 0x205f || k === 0x3000) c = ' ';
        else if ((k >= 0x2010 && k <= 0x2015) || k === 0x2212 || k === 0xfe58 || k === 0xfe63) c = '-';
        else if (k >= 0xff01 && k <= 0xff5e) c = String.fromCharCode(k - 0xfee0);
        else if (k >= 0x660 && k <= 0x669) c = String(k - 0x660);
      } else if (c === '\t') c = ' ';
      s.push(c); ini.push(i); fim.push(i + 1);
    }
    return { s: s.join(''), ini, fim };
  }

  const CERTO = 'certo', PARECE = 'parece';
  const TAPA = '\u0001';

  function acharAutomatico(texto, opcoes = {}) {
    const p = preparar(texto);
    let s = p.s;
    const achados = [];
    const aceitar = (lista) => {
      if (!lista.length) return;
      const letras = s.split('');
      for (const a of lista) {
        for (let i = a.i; i < a.f; i++) letras[i] = TAPA;
        achados.push(a);
      }
      s = letras.join('');
    };
    /** fn devolve null ou [tipo, estado, porque, grupo]. O que já foi achado está tapado, então regra nenhuma atropela a outra. */
    const regra = (re, fn) => {
      const lista = [];
      for (const m of s.matchAll(re)) {
        const r = fn(m);
        if (!r) continue;
        const [i, f] = m.indices[r[3] || 0];
        lista.push({ i, f, tipo: r[0], estado: r[1], porque: r[2] || '' });
      }
      aceitar(lista);
    };
    const antes = (m, re) => re.test(s.slice(Math.max(0, m.index - 25), m.index));
    const DIGITO_CPF = 'parece CPF: o dígito verificador não bate';

    regra(/[\p{L}\d._%+'-]{1,64}@[\p{L}\d-]{1,63}(?:\.[\p{L}\d-]{1,63})+/dgu, () => ['EMAIL', CERTO]);
    regra(/(?<![\p{L}\d._%+'-])(?=[\d._-]*\p{L})[\p{L}\d._%+'-]{1,64}(?: {0,2}@ {0,2}| ?[([]\s?(?:arroba|at)\s?[)\]] ?| arroba )[\p{L}\d_-]{1,63}(?:(?:\.| ponto )[\p{L}\d_-]{2,63})+/dgiu, () => ['EMAIL', PARECE, 'parece e-mail']);
    regra(/(?<![\p{L}\d._%+'-])(?=[\d._-]*\p{L})[\p{L}\d._%+'-]{1,64}@[\p{L}\d_-]{2,63}(?:,(?:com|net|org|br)(?:[.,]br)?)?(?![\p{L}\d])/dgu, () => ['EMAIL', PARECE, 'parece e-mail']);
    regra(/(?<![0-9a-f])[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?![0-9a-f])/dgi, () => ['PIX', CERTO]);
    regra(/(?<![0-9a-z])[0-9a-f]{32}(?![0-9a-z])/dgi, (m) => (/\d/.test(m[0]) && /[a-f]/i.test(m[0]) ? ['PIX', PARECE, 'parece chave PIX sem os traços'] : null));
    regra(/(?:nascimento|nascid[oa]|nasc\.?|nasceu|(?<!\p{L})D\.?N\.?(?!\p{L}))[^\d\n\u0001]{0,12}(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{1,2}\u00ba? de \p{L}{4,9} de \d{4}|\d{4}-\d{2}-\d{2})(?!\d)/dgiu, () => ['NASCIMENTO', CERTO, '', 1]);
    // Antes de CPF e telefone, que levariam só um pedaço do número da conta.
    regra(/(?<!\p{L})(?:ag[eê]ncia|ag)(?!\p{L})[^\d\n\u0001]{0,18}(\d{3,5}(?: ?- ?[\dXx])? ?[\/|] ?\d{3,12}(?: ?[-\/] ?[\dXx])?)(?![\d\p{L}])/dgiu, () => ['CONTA', CERTO, '', 1]);
    regra(/(?<!\p{L})(?:conta|c\/[cp]|c\.c\.|cc)(?!\p{L})[^\d\n\u0001]{0,25}((?:\d{3}[ .\/])?\d[\d.]{2,13} ?[-\/\u2013] ?[\dXx])(?![\d\p{L}\/.-])/dgiu, () => ['CONTA', CERTO, '', 1]);
    // Data comum fica à vista, mas não pode emprestar o ano para o número que vem depois ("22/12/2026 4111 ...").
    s = s.replace(/(?<!\d)\d{1,2}\/\d{1,2}\/(?:19|20)\d{2}(?!\d)/g, (d) => '\u0002'.repeat(d.length));

    regra(/(?<!\d)\d{5}\.?\d{5} ?\d{5}\.?\d{6} ?\d{5}\.?\d{6} ?\d ?\d{14}(?!\d)|(?<!\d)\d{7}-?\d{2}\.\d{4}\.\d\.\d{2}\.\d{4}(?!\d)/dg, () => ['NUMERO', CERTO, 'boleto ou processo']);
    regra(/(?<!\d)(?:\d{4}(?:[ .-]{1,3}\d{4}){3,}(?:[ .-]\d{3})?|3[47]\d{2}[ .-]\d{6}[ .-]\d{5}|3[068]\d{2}[ .-]\d{6}[ .-]\d{4})(?!\d)/dg,
      (m) => (cartaoValido(m[0]) ? ['CARTAO', CERTO] : ['CARTAO', PARECE, 'parece cartão: o dígito verificador não bate']));

    regra(/(?<![0-9A-Za-z])[0-9A-Za-z]{2}[. ]{0,2}[0-9A-Za-z]{3}[. ]{0,2}[0-9A-Za-z]{3} ?\/ ?[0-9A-Za-z]{4}[ -]{0,3}\d{2}(?!\d)/dg, (m) => {
      if (cnpjValido(m[0])) return ['CNPJ', CERTO];
      return /^[\d. ]+\//.test(m[0]) || /^\w{2}\.\w{3}\.\w{3}\//.test(m[0]) ? ['CNPJ', PARECE, 'parece CNPJ: o dígito verificador não bate'] : null;
    });
    regra(/(?<!\d)\d{2}[. ]{0,2}\d{3}[. ]{0,2}\d{3}[ ./-]{0,3}\d{4}[ .-]{0,3}\d{2}(?!\d)/dg, (m) => {
      if (cnpjValido(m[0])) return ['CNPJ', CERTO];
      return /\D/.test(m[0]) ? ['CNPJ', PARECE, 'parece CNPJ: o dígito verificador não bate'] : null;
    });
    const SEP = '[ .,_*\\u00b7\\u2022|~\\/-]{0,3}';
    regra(new RegExp(`(?<!\\d)\\d{2}${SEP}\\d{3}${SEP}\\d{3}${SEP}\\d{4}${SEP}\\d{2}(?!\\d)`, 'dg'), (m) => {
      if (cnpjValido(m[0])) return ['CNPJ', CERTO];
      return /\/\d{4}-\d{2}$/.test(m[0]) ? ['CNPJ', PARECE, 'parece CNPJ: o dígito verificador não bate'] : null;
    });
    regra(/(?<!\p{L})CNPJ(?!\p{L})[^\p{L}\d\n\u0001]{0,6}([0-9A-Za-z](?:[. \/-]{0,2}[0-9A-Za-z]){11}[. \/-]{0,3}\d{2})(?![\p{L}\d])/dgiu, (m) => {
      if (cnpjValido(m[1])) return ['CNPJ', CERTO, '', 1];
      return digitos(m[1]).length >= 6 ? ['CNPJ', PARECE, 'parece CNPJ: o dígito verificador não bate', 1] : null;
    });
    regra(/(?<![0-9A-Za-z])[0-9A-Za-z]{12}\d{2}(?![0-9A-Za-z])/dg, (m) => (/[A-Za-z]/.test(m[0]) && /\d.*\d\d$/.test(m[0]) && cnpjValido(m[0]) ? ['CNPJ', CERTO] : null));

    const CPF_SOLTO = /(?<!\d)\d{3}[. ]{0,2}\d{3}[. ]{0,2}\d{3}[ .\/-]{0,3}\d{2}(?!\d)/dg;
    const rotuloFone = /(?:tel|fone|telefone|cel|celular|whats|whatsapp|zap|contato|ligar|ligue)[^\p{L}\d]{0,6}$/iu;
    const rotuloDoc = /(?:CNH|habilita[cç][aã]o|PIS|PASEP|NIS|NIT|CNS)[^\p{L}\d]{0,6}$/iu;
    regra(CPF_SOLTO, (m) => {
      if (antes(m, rotuloDoc)) return null;
      if (/^\d{11}$/.test(m[0]) && antes(m, rotuloFone)) return null;
      if (cpfValido(m[0])) return ['CPF', CERTO];
      return /^\d{3}\.\d{3}\.\d{3}\D+\d{2}$|-\d{2}$/.test(m[0]) ? ['CPF', PARECE, DIGITO_CPF] : null;
    });

    regra(new RegExp(`(?<!\\d)\\d{3}${SEP}\\d{3}${SEP}\\d{3}${SEP}\\d{2}(?!\\d)`, 'dg'), (m) => {
      if (antes(m, rotuloDoc) || /^\d+$/.test(m[0])) return null;
      if (cpfValido(m[0])) return ['CPF', CERTO];
      return antes(m, /CPF[^\p{L}\d]{0,6}$/iu) || /^\d{3}([-_*\u00b7])\d{3}\1\d{3}\1\d{2}$/.test(m[0]) ? ['CPF', PARECE, DIGITO_CPF] : null;
    });

    // Quebrado em duas linhas (texto que veio de PDF) ou com os números soltos, um a um.
    regra(/(?<!\d)(?:\d{3}\.\s?\d{3}\.\s?\d{3}\s?-\s?\d{2}(?!\d)|(?:\d[ .-]){10,}\d(?!\d))/dg, (m) => (cpfValido(m[0]) ? ['CPF', CERTO] : ['CPF', PARECE, DIGITO_CPF]));

    regra(/(?<!\d)[2-6]\d{3}(?:[ .,_\/-]{0,2}\d){11,12}(?!\d)/dg, (m) => (cartaoValido(m[0]) && /^(?:[2-6]\d{15}|3[47]\d{13})$/.test(digitos(m[0])) && /\D/.test(m[0]) ? ['CARTAO', PARECE, 'parece cartão'] : null));
    regra(/(?<!\d)0[3589]00[ .-]?\d{3}[ .-]?\d{3,4}(?!\d)/dg, () => ['TELEFONE', CERTO]);
    regra(/(?<!\d)(?:\+ ?|00)?(?:55[ .-]{0,2})?(?:\( ?0?(\d{2}) ?\)|0?(\d{2}))[ .-]{0,3}(9[ .-]?\d{4}|[2-9]\d{3})[ .-]{0,3}\d{4}(?!\d)/dg, (m) => {
      const bruto = m[0], ddd = m[1] || m[2], bom = DDDS.has(ddd), n = digitos(m[3]);
      const escrito = /[()+-]/.test(bruto);
      if (/^\d+$/.test(bruto) && (antes(m, /CPF[^\p{L}\d]{0,6}$/iu) || antes(m, rotuloDoc))) return null;
      if (!bom && !escrito) return null;
      const redondo = n.length === 5 || /^[2-5]/.test(n);
      return bom && redondo && (escrito || n.length === 5 || antes(m, rotuloFone)) ? ['TELEFONE', CERTO] : ['TELEFONE', PARECE, 'parece telefone'];
    });
    regra(/(?<!\d)(?:\( ?0?(\d{2}) ?\)|0?(\d{2}))[ .\/_-]{0,3}9(?:[ .\/_-]?\d){8}(?!\d)/dg, (m) => (DDDS.has(m[1] || m[2]) && !antes(m, rotuloDoc) && !(/^\d+$/.test(m[0]) && antes(m, /CPF[^\p{L}\d]{0,6}$/iu)) ? ['TELEFONE', PARECE, 'parece telefone'] : null));
    regra(/\+ ?\d[\d ().-]{7,18}\d(?!\d)/dg, (m) => (digitos(m[0]).length >= 9 ? ['TELEFONE', PARECE, 'parece telefone de outro país'] : null));
    regra(/(?<![\d.,\/-])(?:9 ?\d{4}[ .-]{0,3}\d{4}|[2-9]\d{3} ?- ?\d{4})(?![\d\/]|[.,]\d)/dg, (m) => {
      if (/^(19|20)\d{2} ?- ?(19|20)\d{2}$/.test(m[0])) return null;
      return /-/.test(m[0]) ? ['TELEFONE', CERTO] : ['TELEFONE', PARECE, 'parece telefone sem DDD'];
    });
    regra(/(?:tel|fone|telefone|cel|celular|whats|whatsapp|zap)\.?(?: ?[:\-n\u00ba\u00b0])? {0,3}(\d[\d .-]{6,14}\d)(?!\d)/dgi, () => ['TELEFONE', CERTO, '', 1]);

    regra(CPF_SOLTO, (m) => (antes(m, rotuloDoc) ? null : ['CPF', PARECE, DIGITO_CPF]));
    regra(/(?<!\p{L})CPF(?!\p{L})[^\d\n\u0001]{0,18}(\d[\d. \/-]{4,16}\d)(?!\d)/dgiu, (m) => {
      const n = digitos(m[1]).length;
      return n >= 6 ? ['CPF', PARECE, n === 11 ? DIGITO_CPF : `parece CPF, mas tem ${n} números`, 1] : null;
    });
    regra(/(?<!\p{L})CNPJ(?!\p{L})[^\d\n\u0001]{0,18}(\d[\d. \/-]{6,20}\d)(?!\d)/dgiu, (m) => ['CNPJ', PARECE, `parece CNPJ, mas tem ${digitos(m[1]).length} números`, 1]);
    regra(/(?<!\d)\d{13,19}(?!\d)/dg, (m) => {
      if (cartaoValido(m[0]) && /^(3[0-689]|4|5|6|2[2-7])/.test(m[0])) return ['CARTAO', CERTO];
      if (m[0].length === 14) return ['CNPJ', PARECE, 'parece CNPJ: o dígito verificador não bate'];
      return /^([3-6]|2[2-7])\d{15}$/.test(m[0]) ? ['CARTAO', PARECE, 'parece cartão: o dígito verificador não bate'] : null;
    });

    regra(/(?<!\d)\d{2}\.?\d{3} ?- ?\d{3}(?!\d)/dg, () => ['CEP', CERTO]);
    regra(/(?<!\p{L})CEP(?!\p{L})[^\d\n\u0001]{0,6}(\d{2}\.?\d{3}[ -]?\d{2,3})(?!\d)/dgiu, () => ['CEP', CERTO, '', 1]);

    const semRotulo = (tipo) => (m) => (digitos(m[1]).length >= 4 ? [tipo, CERTO, '', 1] : null);
    regra(/(?<!\p{L})(?:R\.? ?G\.?|(?:carteira de |c[eé]dula de )?identidade|registro geral)(?!\p{L})[^\d\n\u0001]{0,18}(\d[\d. -]{2,14}[\dXx])(?![\d\p{L}])/dgiu, semRotulo('RG'));
    regra(/(?<!\d)\d{1,2}\.\d{3}\.\d{3} ?- ?[\dXx](?![\d\p{L}])/dgu, () => ['RG', PARECE, 'parece RG']);
    regra(/(?<!\p{L})passaporte(?!\p{L})[^\n\u0001]{0,8}?(?<![\p{L}\d])([A-Z]{2} ?\d{6})(?!\d)/dgiu, () => ['DOC', CERTO, '', 1]);
    regra(/(?<!\p{L})(?:CNH|habilita[cç][aã]o|PIS|PASEP|NIS|NIT|CTPS|carteira de trabalho|t[ií]tulo de eleitor|passaporte|cart[aã]o (?:do )?SUS|CNS|inscri[cç][aã]o estadual|CRM|OAB|matr[ií]cula)(?!\p{L})[^\d\n\u0001]{0,18}(\d[\d. \/-]{2,20}\d)(?!\d)/dgiu, semRotulo('DOC'));
    regra(/(?<!\p{L})(?:ag[eê]ncia|ag\.?|conta(?:[ -](?:corrente|poupan[cç]a|sal[aá]rio|digital))?|c\/[cp]|c\.c\.|cc)(?!\p{L})(?:[ :.n\u00ba\u00b0]| n[uú]mero ){0,8}(\d[\d.]{2,14}(?: ?- ?[\dXx]| [\dXx])?)(?![\d\p{L}])/dgiu, semRotulo('CONTA'));
    regra(/(?<!\d)\d{12,60}(?!\d)/dg, () => ['NUMERO', PARECE, 'número comprido, sem tipo conhecido']);

    regra(/(?<![\p{L}\d])[A-Z]{3}(?: ?- ?| )?\d[A-Z0-9]\d{2}(?![\p{L}\d])/dgu, (m) => {
      const letras = m[0].slice(0, 3), resto = m[0].replace(/[ -]/g, '').slice(3);
      if (antes(m, /placa[^\p{L}\d]{0,6}$/iu)) return ['PLACA', CERTO];
      if (/^(ISO|NBR|IEC|ABN|LEI|ART)$/.test(letras)) return null;
      if (/^(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ|ANO|DIA)$/.test(letras) && /^(19|20)/.test(resto)) return null;
      if (!/^[A-Z]{3} /.test(m[0])) return ['PLACA', CERTO];
      return /^(RUA|SKU|PED|CEP|CPF|CNH|REF|COD|NUM|TEL|RES|SAC|BRL|USD|EUR|NFE|KIT|MDF|COM|POR|DAS|DOS|SEM|ATE|UMA|QUE|LOT|OAB|CRM)/.test(m[0]) ? null : ['PLACA', PARECE, 'parece placa'];
    });
    regra(/(?<![\p{L}\d])[a-z]{3}[ -]?\d[a-z0-9]\d{2}(?![\p{L}\d])/dgu, (m) => {
      if (antes(m, /placa[^\p{L}\d]{0,6}$/iu)) return ['PLACA', CERTO];
      return /^[a-z]{3}\d[a-z]\d{2}$/.test(m[0]) ? ['PLACA', PARECE, 'parece placa'] : null;
    });

    if (opcoes.valores) {
      regra(/(?:R\$|US\$|U\$|\u20ac) {0,2}-?\d(?:[\d.,]*\d)?(?: (?:mil|milh(?:[aã]o|[oõ]es)|bilh(?:[aã]o|[oõ]es)))?/dgi, () => ['VALOR', CERTO]);
      regra(/(?<![\d.,])\d(?:[\d.,]*\d)?(?: (?:mil|milh(?:[aã]o|[oõ]es)))?(?: de)? reais/dgi, () => ['VALOR', CERTO]);
    }

    const PAL = "(?:\\p{L}{1,4}\\.|[\\p{L}\\d][\\p{L}\\d'\\u2019\\u00aa\\u00ba]*)(?![\\p{L}\\d])";
    const ou = (l) => l.split(' ').map((x) => `[${x[0]}${x[0].toUpperCase()}]${x.slice(1)}|${x.toUpperCase()}`).join('|');
    const COMPL = `(?:[,;\\s-]{1,4}(?:${ou('apto apt ap apartamento bloco bl casa cs sala sl conjunto conj cj lote lt quadra qd andar fundos torre sobrado loja galpão km edifício ed condomínio cond')})(?!\\p{L})\\.?(?: ?[:#n\\u00ba]{1,2})? ?(?:[\\p{Lu}\\d][\\p{L}\\d-]{0,14}(?: \\p{Lu}[\\p{L}]+){0,3})?)`;
    const BAIRRO = "(?:[,;\\s-]{1,4}(?:(?:no |na )?[Bb]airro:? |[Jj]ardim |[Jj]d\\.? |[Vv]ila |[Vv]l\\.? |[Pp]arque |[Pp]q\\.? |[Rr]esidencial )(?:(?:d[aeo]s? )?\\p{Lu}[\\p{L}]+ ?){1,4}|[,;\\s-]{1,4}Centro\\b)";
    const CIDADE = `(?:[,;\\s-]{1,4}(?:\\p{Lu}[\\p{L}]+(?: d[aeo]s?)? ?){1,4} ?[\\/,-] ?(?:${UFS})(?![\\p{L}\\d]))`;
    const NUM = '(?:,? {0,2}(?:-? ?(?:n\\u00ba|n\\u00b0|n\\.|no\\.|n[uú]mero|num\\.?) ?)?(?:\\d{1,2}\\.\\d{3}|\\d{1,5})(?:[-\\/]?[A-Za-z](?!\\p{L}))?(?![\\d\\p{L}])|,? ?[Ss]\\/[Nn]\\u00ba?)';
    const CAUDA = `${COMPL}{0,5}${BAIRRO}?(?:(?:[,;\\s-]{1,4}\\p{Lu}[\\p{L}]+(?: (?:d[aeo]s? )?\\p{Lu}[\\p{L}]+){0,3}(?=[ ,-]))??${CIDADE})?`;
    const TIPO_RUA = '(?:[Rr]ua|RUA|R\\.|[Aa]venida|AVENIDA|[Aa]v\\.?|AV\\.?|[Tt]ravessa|TRAVESSA|[Tt]v\\.|[Aa]lameda|ALAMEDA|Al\\.|[Rr]odovia|RODOVIA|[Rr]od\\.|[Ee]strada|ESTRADA|[Ee]str\\.|r\\.(?= ?d[aeo]s? )|R(?= (?:d[aeo]s? )?\\p{Lu}\\p{L}{2})|[Pp]ra[cç]a|PRA[CÇ]A|P[cç]a\\.?|[Ll]adeira|[Vv]iela|[Ss]ervid[aã]o|[Ll]argo|[Bb]eco)';
    regra(new RegExp(`(?<![\\p{L}\\d])(?:[Rr]odovia |RODOVIA |[Rr]od\\. ?)?(?:BR|${UFS})[ -]?\\d{2,3},? ?(?:km|KM|Km) ?\\d{1,4}(?!\\d)`, 'dgu'), () => ['ENDERECO', CERTO]);
    regra(new RegExp(`(?<![\\p{L}\\d])${TIPO_RUA} ?(?:${PAL} ){0,7}?${PAL}${NUM}${CAUDA}`, 'dgu'), (m) => {
      const nome = m[0].replace(/^[\p{L}.]+ ?/u, '');
      return /^(?:d[aeo]s? |\d+ de )?[\p{Lu}\d]/u.test(nome) ? ['ENDERECO', CERTO] : ['ENDERECO', PARECE, 'parece endereço'];
    });
    regra(new RegExp(`(?<![\\p{L}\\d])${TIPO_RUA} (?:(?:d[aeo]s? |e )?(?:\\p{Lu}\\p{L}{0,3}\\. |(?:\\p{Lu}[\\p{L}'\\u2019]*|\\d{1,4})(?: |(?![\\p{L}\\d])))){1,7}${CAUDA}`, 'dgu'), () => ['ENDERECO', PARECE, 'endereço sem número']);
    regra(new RegExp(`(?<![\\p{L}\\d])(?:SQ[NS]|CL[NS]|SH[INS]|QN[A-Z]?|[Qq]uadra|[Qq]d\\.?) ?\\d{1,4}${COMPL}{1,5}${BAIRRO}?${CIDADE}?`, 'dgu'), () => ['ENDERECO', CERTO]);
    regra(/(?<!\p{L})endere[cç]o(?: de entrega| completo| residencial| do cliente| da cliente)?[*"']{0,2} ?: ?[*"']{0,2} ?((?=[^\n\u0001;]{0,80}\d)[^\n\u0001;"]{3,120})/dgiu, () => ['ENDERECO', PARECE, 'veio depois de "endereço:"', 1]);
    regra(/(?<![\p{L}\d])(?:apto|apartamento|bloco)\.? ?\d{1,5}[A-Za-z]?(?![\p{L}\d])/dgiu, () => ['ENDERECO', PARECE, 'parece parte de endereço']);

    regra(/(?<!\p{L})(?:[Ee]dif[ií]cio|[Cc]ondom[ií]nio|[Rr]esidencial)(?: d[aeo]s?)?(?: \p{Lu}[\p{L}]+){1,4}/dgu, () => ['ENDERECO', PARECE, 'parece parte de endereço']);

    aceitar(acharNomes(s));

    return achados.map((a) => {
      let { i, f } = a;
      while (f > i + 1 && /[\s,.;:-]/.test(p.s[f - 1])) f--;
      const ini = p.ini[i], fim = p.fim[f - 1];
      const limpo = p.s.slice(i, f);
      return { ini, fim, tipo: a.tipo, texto: texto.slice(ini, fim), chave: chaveDe(a.tipo, limpo), estado: a.estado, porque: a.porque };
    }).sort((a, b) => a.ini - b.ini);
  }

  /** Mesmo dado escrito de outro jeito dá a mesma chave. */
  function chaveDe(tipo, texto) {
    const t = preparar(texto).s;
    let c;
    if (tipo === 'TELEFONE') c = digitos(t).replace(/^0+/, '').replace(/^55(?=\d{10,11}$)/, '');
    else if (['CPF', 'CARTAO', 'CEP'].includes(tipo)) c = digitos(t);
    else if (['CNPJ', 'RG', 'PLACA', 'PIX', 'DOC'].includes(tipo)) c = t.toLowerCase().replace(/[^0-9a-z]/g, '');
    // O traço fica: conta 1234-5 e conta 12345 são duas contas.
    else if (['CONTA', 'NUMERO'].includes(tipo)) c = semAcento(t).replace(/[\s.]/g, '');
    else if (tipo === 'EMAIL') c = t.toLowerCase();
    else c = semAcento(t).replace(/\s+/g, ' ').trim();
    return tipo + '|' + c;
  }

  function acharNomes(s) {
    const pal = [];
    for (const m of s.matchAll(/\p{L}[\p{L}'\u2019]*/gu)) {
      const t = m[0];
      pal.push({ i: m.index, f: m.index + t.length, t, n: semAcento(t).replace(/['\u2019]s$/, ''), cap: /^\p{Lu}/u.test(t), tudo: t.length > 1 && t === t.toUpperCase(), usado: false });
    }
    const porInicio = new Map(pal.map((x, k) => [x.i, k]));
    const vao = (k) => s.slice(pal[k].f, pal[k + 1] ? pal[k + 1].i : pal[k].f + 9);
    const colado = (k) => pal[k + 1] && (/^(?: {1,3}|-)$/.test(vao(k)) || (pal[k].t.length === 1 && /^\. {0,2}$/.test(vao(k))) || (/^[._]$/.test(vao(k)) && SOBRENOMES.has(pal[k + 1].n)));
    const eNome = (x) => !/^mar\u00e7o$/i.test(x.t) && NOMES.has(x.n) || (x.cap && APELIDOS.has(x.n));
    const saida = [];

    /** Segue da palavra k enquanto vier nome ou sobrenome. Devolve a última palavra. */
    const seguir = (k, livre) => {
      let j = k;
      while (j - k < 8 && colado(j)) {
        const x = pal[j + 1];
        if (x.usado) break;
        if (LIGACAO.has(x.n) && !(x.cap && !x.tudo)) {
          const y = colado(j + 1) ? pal[j + 2] : null;
          if (!y || y.usado || NAO_NOME.has(y.n)) break;
          const serve = x.n === 'e' ? SOBRENOMES.has(y.n) && !eNome(y) : (y.cap && (!y.tudo || pal[k].tudo)) || SOBRENOMES.has(y.n) || livre;
          if (!serve) break;
          j += 2;
          continue;
        }
        if (NAO_NOME.has(x.n) && !(SOBRENOMES.has(x.n) && x.cap)) break;
        const conhecido = SOBRENOMES.has(x.n) || eNome(x);
        const serve = livre || (x.cap && !x.tudo) || (x.tudo && (conhecido || j === k)) || SOBRENOMES.has(x.n);
        if (!serve) break;
        j++;
      }
      return j;
    };
    const guardar = (k, j, estado, porque = '') => {
      for (let x = k; x <= j; x++) pal[x].usado = true;
      saida.push({ i: pal[k].i, f: pal[j].f, tipo: 'NOME', estado, porque, k, j });
    };
    const DUVIDA = 'parece nome';
    const aPartirDe = (re, livre, conhecidos) => {
      for (const m of s.matchAll(re)) {
        const k = porInicio.get(m.index + m[0].length);
        if (k == null || pal[k].usado || (!livre && !pal[k].cap && !(conhecidos && (NOMES.has(pal[k].n) || APELIDOS.has(pal[k].n) || SOBRENOMES.has(pal[k].n)))) || NAO_NOME.has(pal[k].n)) continue;
        const j = seguir(k, livre);
        const conhecido = eNome(pal[k]) && (j > k || !AMBIGUOS.has(pal[k].n));
        guardar(k, j, livre || conhecido ? CERTO : PARECE, livre || conhecido ? '' : DUVIDA);
      }
    };
    aPartirDe(/(?<!\p{L})(?:nome(?: completo| do cliente| da cliente| social)?|titular|favorecid[oa]|benefici[aá]ri[oa])[*_"']{0,2} ?[:=][*_"']{0,2} ?["']?/giu, true);
    aPartirDe(/(?<!\p{L})(?:paciente|cliente|contratante|contratad[oa]|locat[aá]ri[oa]|locadora?|compradora?|vendedora?|respons[aá]vel|s[oó]ci[oa]|fiadora?|alun[oa]|testemunha|assinado por|contato|respons[aá]vel legal|representante|m[aã]e|pai|filh[oa]|espos[oa]|marido|c[oô]njuge)[*_"']{0,2} ?(?:[:=]|-)[*_"']{0,2} ?["']?/giu, false);
    aPartirDe(/(?<!\p{L})(?:sr|sra|srta|dr|dra|dona)(?:\. ?| )/giu, false, true);
    aPartirDe(/(?<!\p{L})(?:sr|sra|srta|dr|dra|prof|profa|senhora?|doutora?|dona|seu)(?:\. ?| )/giu, false);
    aPartirDe(/(?<!\p{L})(?:att|atenciosamente|cordialmente|abra[cç]os?|abs|obrigad[oa])[.,! ]*\s*\n\s*/giu, false);
    aPartirDe(/(?<!\p{L})(?:me chamo|meu nome [eé]|minha cliente|meu cliente|assinad[oa] por|falar com|chamad[oa]) (?:[oa] )?/giu, false);

    for (let k = 0; k < pal.length; k++) {
      const x = pal[k];
      if (x.usado) continue;
      const anterior = k && /^[ -]$/.test(vao(k - 1)) ? pal[k - 1].n : '';
      if (['sao', 'santa', 'santo', 'san', 'magazine', 'banho'].includes(anterior)) continue;
      if (eNome(x)) {
        const duvidoso = AMBIGUOS.has(x.n) || APELIDOS.has(x.n);
        const j = seguir(k, false);
        if (!x.cap && duvidoso && !SO_NOME.has(x.n) && !(j > k && SOBRENOMES.has(pal[j].n) && !SOBRENOME_PALAVRA.has(pal[j].n))) continue;
        const certo = x.cap ? j > k || !duvidoso : j > k;
        guardar(k, j, certo ? CERTO : PARECE, certo ? '' : DUVIDA);
      } else if (x.cap && !NAO_NOME.has(x.n)) {
        const j = seguir(k, false);
        let temSobrenome = false;
        for (let y = k + 1; y <= j; y++) temSobrenome ||= SOBRENOMES.has(pal[y].n);
        if (temSobrenome || (SOBRENOMES.has(x.n) && !SOBRENOME_PALAVRA.has(x.n))) guardar(k, j, PARECE, DUVIDA);
      }
    }
    // Quem apareceu com nome inteiro também some quando é citado só por um pedaço.
    const pedacos = new Set();
    for (const a of saida) for (let x = a.k; x <= a.j; x++) if (pal[x].t.length >= 3 && !LIGACAO.has(pal[x].n) && !NAO_NOME.has(pal[x].n)) pedacos.add(pal[x].n);
    pal.forEach((x, k) => { if (!x.usado && x.cap && pedacos.has(x.n)) guardar(k, k, PARECE, 'pedaço de um nome já achado'); });
    return saida;
  }

  const letraOuNumero = /[\p{L}\d]/u;
  /** Todas as vezes em que o trecho marcado à mão aparece. Trecho que é palavra inteira não casa no meio de outra palavra. */
  function ocorrencias(texto, trecho, inteira) {
    const saida = [];
    if (!trecho) return saida;
    const T = texto.toLowerCase().length === texto.length ? texto.toLowerCase() : texto;
    const t = T === texto ? trecho : trecho.toLowerCase();
    for (let i = T.indexOf(t); i >= 0; i = T.indexOf(t, i + t.length)) {
      const f = i + t.length;
      if (inteira && ((letraOuNumero.test(t[0]) && i && letraOuNumero.test(T[i - 1])) || (letraOuNumero.test(t.at(-1)) && f < T.length && letraOuNumero.test(T[f])))) continue;
      saida.push([i, f]);
    }
    return saida;
  }

  /** opcoes: valores (bool), ignorados (Set de chaves), manuais [{texto, tipo, inteira}]. Devolve itens em ordem, sem sobreposição; ativo=false é o que a pessoa mandou deixar à vista. */
  function achar(texto, opcoes = {}) {
    const ignorados = opcoes.ignorados || new Set();
    let itens = acharAutomatico(texto, opcoes).map((a) => ({ ...a, ativo: !ignorados.has(a.chave) }));
    for (const m of opcoes.manuais || []) {
      for (let [ini, fim] of ocorrencias(texto, m.texto, m.inteira !== false)) {
        const toca = itens.filter((a) => a.ini < fim && a.fim > ini);
        const ativos = toca.filter((a) => a.ativo);
        if (ativos.some((a) => a.ini <= ini && a.fim >= fim)) continue;
        // Junta em vez de cortar: metade de um CPF marcada à mão não pode soltar a outra metade.
        for (const a of ativos) { ini = Math.min(ini, a.ini); fim = Math.max(fim, a.fim); }
        const t = texto.slice(ini, fim);
        itens = itens.filter((a) => !(a.ini < fim && a.fim > ini));
        itens.push({ ini, fim, tipo: m.tipo, texto: t, chave: chaveDe(m.tipo, t), estado: CERTO, porque: '', ativo: true, manual: m.texto });
      }
    }
    return itens.sort((a, b) => a.ini - b.ini);
  }

  /** O que ficou à vista e merece um olhar: número comprido e palavra com maiúscula no meio da frase. */
  function sobras(texto, itens) {
    const letras = texto.split('');
    for (const a of itens) for (let i = a.ini; i < a.fim; i++) letras[i] = TAPA;
    const s = letras.join('').replace(/(?<!\d)\d{1,2}\/\d{1,2}\/(?:19|20)\d{2}(?!\d)/g, (d) => TAPA.repeat(d.length)), vistos = new Map();
    const por = (t, tipo) => { const c = semAcento(t); if (!vistos.has(c)) vistos.set(c, { texto: t, tipo, vezes: 0 }); vistos.get(c).vezes++; };
    for (const m of s.matchAll(/(?<![\p{L}\d])(?:R\$ ?)?\d(?:[\d.,/_-]*\d)?(?:(?<!R\$ ?[\d.,]+) \d{3,}(?:[./_-]?\d)*)*/gu)) {
      if (/^R\$|^\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}$|^\d{4}-\d{2}-\d{2}$/.test(m[0]) || digitos(m[0]).length < 5 || /^\d{1,3}(\.\d{3})+$|^(19|20)\d{2}[-\/](19|20)\d{2}$/.test(m[0])) continue;
      por(m[0], 'numero');
    }
    for (const m of s.matchAll(/(?<![\p{L}\d'\u2019])\p{Lu}[\p{L}'\u2019]*(?: (?:d[aeo]s? )?\p{Lu}[\p{L}'\u2019]*)*/gu)) {
      const partes = m[0].split(' ');
      while (/^(?:[aeo]s?|uma?|d[aeo]s?|n[ao]s?|em|por|com|para|se|eu|que|j[aá])$/i.test(partes[0])) partes.shift();
      if (partes.every((x) => NAO_NOME.has(semAcento(x)) || LIGACAO.has(x))) continue;
      const t = partes.join(' ');
      const comecoDeFrase = /(?:^|[.!?\n:\u0001]["'(]?|[-*\u2022])\s*$/.test(s.slice(Math.max(0, m.index - 6), m.index));
      if (!t || (comecoDeFrase && partes.length === 1 && t === m[0]) || (t === t.toUpperCase() && (t.length <= 5 || partes.length > 3)) || LUGARES.has(semAcento(t))) continue;
      por(t, 'palavra');
    }
    return [...vistos.values()];
  }

  const novoCofre = () => ({ marcas: new Map(), chaves: new Map(), prox: {} });
  const MARCA_TXT = Object.keys(TIPOS).join('|').replace('ENDERECO', 'ENDERE[C\u00c7]O').replace('CARTAO', 'CART[A\u00c3]O').replace('NUMERO', 'N[U\u00da]MERO');
  // A IA às vezes escreve [cpf 1], \[CPF\_1\] ou CPF_1 sem colchete.
  const reMarca = () => new RegExp(`\\\\?\\[ ?(${MARCA_TXT})[ _\\\\-]{0,3}(\\d{1,5}) ?\\\\?\\]|(?<![\\p{L}\\d_\\[])(${MARCA_TXT})\\\\?_(\\d{1,5})(?![\\p{L}\\d_])`, 'giu');
  const marcaDe = (m) => `[${semAcento(m[1] || m[3]).toUpperCase()}_${Number(m[2] || m[4])}]`;

  /** Troca os itens ativos por marcas. O cofre que entra não muda: volta um novo, para a tela só confirmar quando a pessoa copiar. */
  function proteger(texto, itens, cofre = novoCofre()) {
    const c = { marcas: new Map(cofre.marcas), chaves: new Map(cofre.chaves), prox: { ...cofre.prox } };
    // Marca que já veio escrita no texto não pode ser reaproveitada para outro dado.
    // Vale também a colada em outra letra: o dado ao lado vira marca e descola as duas.
    const ocupadas = new Set([...texto.matchAll(reMarca()), ...texto.matchAll(new RegExp(`(${MARCA_TXT})\\\\?_(\\d{1,5})`, 'giu'))].map(marcaDe));
    const partes = [];
    let i = 0;
    for (const a of itens) {
      if (!a.ativo) continue;
      if (a.ini > i) partes.push({ texto: texto.slice(i, a.ini) });
      let marca = c.chaves.get(a.chave);
      if (!marca) {
        let n = c.prox[a.tipo] || 1;
        while (ocupadas.has(`[${a.tipo}_${n}]`)) n++;
        marca = `[${a.tipo}_${n}]`;
        c.prox[a.tipo] = n + 1;
        c.chaves.set(a.chave, marca);
        c.marcas.set(marca, a.texto);
      }
      partes.push({ texto: marca, marca, item: a });
      i = a.fim;
    }
    if (i < texto.length) partes.push({ texto: texto.slice(i) });
    return { texto: partes.map((p) => p.texto).join(''), partes, cofre: c };
  }

  /** Põe os dados de volta. Uma passada só: dado que parece marca não é trocado de novo. */
  function devolver(resposta, cofre) {
    const partes = [], usadas = new Set(), desconhecidas = new Set();
    let i = 0;
    for (const m of resposta.matchAll(reMarca())) {
      const marca = marcaDe(m);
      if (!cofre.marcas.has(marca)) { desconhecidas.add(m[0]); continue; }
      if (m.index > i) partes.push({ texto: resposta.slice(i, m.index) });
      partes.push({ texto: cofre.marcas.get(marca), marca });
      usadas.add(marca);
      i = m.index + m[0].length;
    }
    if (i < resposta.length) partes.push({ texto: resposta.slice(i) });
    return { texto: partes.map((p) => p.texto).join(''), partes, usadas: [...usadas], desconhecidas: [...desconhecidas] };
  }

  const Protetor = { TIPOS, ocorrencias, temMarca: (t) => reMarca().test(t), cpfValido, cnpjValido, cartaoValido, achar, sobras, novoCofre, proteger, devolver };
  if (typeof module !== 'undefined' && module.exports) module.exports = Protetor; else globalThis.Protetor = Protetor;
})();
