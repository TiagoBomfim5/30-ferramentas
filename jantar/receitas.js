/* Receitas escritas para esta ferramenta. Quantidade é por pessoa, na unidade do dicionário (despensa.js).
   ing: "id quanto"; "?" pode faltar; "!" não aceita troca automática; "a~b" também aceita b no lugar de a.
   Passo: {id} ou {id:texto} liga o passo ao ingrediente; <5> vira "5 minutos" e um cronômetro. */
(function () {
  'use strict';
  const L = [];
  const r = (nome, min, tipo, eq, ing, passos, mais) => L.push({ nome, min, tipo, eq, ing, passos, ...mais });

  // ---------- Ovos ----------
  r('Omelete de queijo e tomate', 12, 'prato', 'frigideira', 'ovo 2, queijo 30, tomate .5, oleo .5, sal 1, oregano? 1', [
    'Pique {tomate:o tomate} sem as sementes. Bata {ovo:os ovos} com {sal} até misturar.',
    'Aqueça {oleo:o óleo} na frigideira em fogo médio e despeje os ovos. Deixe firmar embaixo por <2>.',
    'Espalhe {queijo:o queijo}, o tomate e {oregano:o orégano}. Tampe e deixe em fogo baixo por <3>, até o ovo não estar mais líquido.',
    'Dobre ao meio e sirva.'], { com: 'arroz ou pão' });
  r('Ovos mexidos com tomate e cebola', 12, 'prato', 'frigideira', 'ovo 2, tomate .5, cebola .25, oleo .5, sal 1, cheiroverde? 1', [
    'Pique {cebola:a cebola} e {tomate:o tomate} em cubos pequenos.',
    'Aqueça {oleo:o óleo} em fogo médio e refogue a cebola por <2>. Junte o tomate e deixe mais <2>, até amolecer.',
    'Bata {ovo:os ovos} com {sal}, despeje na frigideira e mexa devagar por <3>, até ficarem firmes.',
    'Desligue, salpique {cheiroverde:o cheiro-verde} e sirva.'], { com: 'pão, cuscuz ou arroz' });
  r('Ovos cozidos no molho de tomate', 20, 'prato', 'frigideira', 'ovo 2, molhotomate 120, cebola .25, alho 1, oleo .5, sal 1, cominho? 1', [
    'Pique {cebola:a cebola} e {alho:o alho}. Refogue {oleo:no óleo}, em fogo médio, por <3>.',
    'Junte {molhotomate:o molho de tomate}, {sal} e {cominho:o cominho}. Deixe ferver em fogo baixo por <4>.',
    'Abra covinhas no molho e quebre {ovo:os ovos} dentro. Tampe e cozinhe por <7>, até a clara e a gema ficarem firmes.',
    'Leve à mesa na própria frigideira.'], { com: 'pão para passar no molho' });
  r('Arroz com couve e ovo frito', 15, 'prato', 'frigideira', 'arrozpronto 180, couve 2, ovo 1, alho 1, oleo 1, sal 1', [
    'Lave {couve:a couve}, tire o talo grosso, enrole e fatie bem fino. Pique {alho:o alho}.',
    'Com metade {oleo:do óleo}, doure o alho em fogo médio, junte a couve com {sal} e mexa por <2>.',
    'Junte {arrozpronto:o arroz pronto} e mexa por <4>, até soltar vapor. Passe para os pratos.',
    'Na mesma frigideira, com o resto do óleo, frite {ovo:os ovos} por <4>, até a clara e a gema firmarem. Ponha por cima do arroz.']);
  r('Omelete de abobrinha e cenoura', 18, 'prato', 'frigideira', 'ovo 2, abobrinha 80, cenoura 40, cebola .25, oleo .5, sal 1, parmesao? 8', [
    'Rale {abobrinha:a abobrinha} e {cenoura:a cenoura} no ralo grosso. Pique {cebola:a cebola}.',
    'Refogue os três {oleo:no óleo}, em fogo médio, por <5>, até secar a água.',
    'Bata {ovo:os ovos} com {sal} e {parmesao:o queijo ralado} e despeje por cima.',
    'Tampe e deixe em fogo baixo por <6>, até firmar no meio. Dobre e sirva.'], { com: 'arroz ou salada' });
  r('Omelete de sardinha', 15, 'prato', 'frigideira', 'ovo 2, sardinha .5, tomate .5, cebola .25, oleo .5, sal? 1, cheiroverde? 1', [
    'Escorra {sardinha:a sardinha} e amasse com o garfo. Pique {tomate:o tomate} e {cebola:a cebola}.',
    'Refogue a cebola {oleo:no óleo}, em fogo médio, por <2>.',
    'Bata {ovo:os ovos} e misture a sardinha, o tomate e {cheiroverde:o cheiro-verde}. Prove antes de pôr {sal}: a sardinha já é salgada.',
    'Despeje na frigideira, tampe e deixe em fogo baixo por <6>, até firmar no meio.'], { com: 'arroz ou pão' });
  r('Fritada de batata e cebola', 35, 'prato', 'frigideira', 'batata~batatadoce 150, ovo 2, cebola .5, oleo 1.5, sal 1', [
    'Descasque {batata:a batata} e corte em rodelas finas, de meio dedo. Fatie {cebola:a cebola}.',
    'Aqueça {oleo:o óleo} em fogo médio-baixo, ponha a batata, a cebola e {sal}. Tampe e cozinhe por <15>, mexendo de vez em quando, até a batata ficar macia.',
    'Bata {ovo:os ovos} e despeje por cima, espalhando. Tampe e deixe em fogo baixo por <7>, até firmar.',
    'Vire com a ajuda de um prato e doure o outro lado por <2>.'], { com: 'salada' });
  r('Farofa de ovo com feijão', 15, 'prato', 'frigideira,panela', 'ovo 2, farinhamandioca 35, feijao 150, cebola .25, alho 1, oleo 1, sal 1, cheiroverde? 1', [
    'Esquente {feijao:o feijão} em outra panela até ferver. Pique {cebola:a cebola} e {alho:o alho}.',
    'Refogue a cebola e o alho {oleo:no óleo}, em fogo médio, por <3>.',
    'Quebre {ovo:os ovos} na frigideira, ponha {sal} e mexa por <3>, até ficarem firmes.',
    'Junte {farinhamandioca:a farinha} e {cheiroverde:o cheiro-verde} e mexa por <2>, em fogo baixo, até dourar de leve. Sirva com o feijão.'], {});
  r('Crepioca de queijo', 12, 'lanche', 'frigideira', 'ovo 2, tapioca 36, queijo 40, sal 1, oleo .25, oregano? 1', [
    'Bata {ovo:os ovos} com {tapioca:a goma de tapioca} e {sal} até sumirem os grumos.',
    'Unte a frigideira com {oleo:o óleo}, aqueça em fogo médio e despeje a massa. Deixe por <3>, até soltar do fundo.',
    'Vire, ponha {queijo:o queijo} e {oregano:o orégano} em metade e dobre.',
    'Deixe mais <2>, até o queijo derreter e a massa não ter parte líquida.']);
  r('Salada morna de batata, vagem e ovo', 30, 'prato', 'panela', 'batata~batatadoce 180, vagem 80, ovo 2, cebola .25, azeite 1, vinagre .5, sal 1', [
    'Descasque {batata:a batata} e corte em cubos de 2 cm. Tire as pontas {vagem:da vagem} e corte ao meio.',
    'Ponha a batata em água fria com {sal}. Quando ferver, conte <8>.',
    'Junte a vagem e {ovo:os ovos}, com casca, na mesma água e cozinhe por mais <10>. Escorra.',
    'Descasque os ovos em água fria e corte. Fatie {cebola:a cebola} bem fina.',
    'Misture tudo com {azeite:o azeite} e {vinagre:o vinagre} e sirva morno.']);
  r('Bolinho de arroz de frigideira', 25, 'prato', 'frigideira', 'arrozpronto 150, ovo .5, farinhatrigo 20, queijo? 20, cheiroverde? 1, oleo 1.5, sal 1', [
    'Amasse {arrozpronto:o arroz pronto} com {ovo:o ovo}, {farinhatrigo:a farinha de trigo}, {queijo:o queijo} picado, {cheiroverde:o cheiro-verde} e {sal}.',
    'Com as mãos úmidas, faça bolinhos do tamanho de um limão pequeno e achate. Se desmanchar, ponha mais uma colher de farinha.',
    'Aqueça {oleo:o óleo} em fogo médio e doure por <4> de um lado.',
    'Vire e doure por mais <4>, até ficar quente e firme no meio.'], { com: 'salada ou feijão' });
  r('Torta de sardinha de liquidificador', 55, 'prato', 'forno,liquidificador', 'ovo .75, leite 60, oleo 1, farinhatrigo 35, fermento .75, sardinha .5, tomate .5, cebola .25, ervilha? 20, sal 1', [
    'Ligue o forno a 200 °C. Unte uma forma com um pouco {oleo:do óleo}.',
    'Amasse {sardinha:a sardinha} escorrida com {tomate:o tomate} e {cebola:a cebola} picados e {ervilha:a ervilha}.',
    'Bata no liquidificador {ovo:os ovos}, {leite:o leite}, o resto do óleo e {sal}. Junte {farinhatrigo:a farinha de trigo} e bata até ficar liso. Misture {fermento:o fermento} com uma colher.',
    'Ponha metade da massa na forma, espalhe o recheio e cubra com o resto.',
    'Asse por <35>, até dourar e o palito sair seco do meio. Espere amornar para cortar.'], { com: 'salada', dica: 'Para 1 ou 2 pessoas, use uma forma pequena e comece a olhar com 25 minutos.' });

  // ---------- Arroz ----------
  r('Arroz frito com legumes e ovo', 20, 'prato', 'frigideira', 'arrozpronto 180, ovo 1, cenoura 50, ervilha? 20, shoyu 1, oleo 1, alho 1', [
    'Rale {cenoura:a cenoura}. Pique {alho:o alho}. Bata {ovo:os ovos}.',
    'Com um fio {oleo:do óleo}, mexa os ovos em fogo médio por <2>, até firmarem. Reserve.',
    'Ponha o resto do óleo, o alho e a cenoura e mexa em fogo alto por <3>.',
    'Junte {arrozpronto:o arroz pronto} e {shoyu:o shoyu} e mexa por <4>, até soltar vapor.',
    'Volte o ovo, junte {ervilha:a ervilha}, misture e sirva.'], { dica: 'Arroz gelado, de um dia para o outro, fica mais soltinho.' });
  r('Arroz de forno com presunto e queijo', 30, 'prato', 'forno', 'arrozpronto 180, presunto 30, queijo 50, cremeleite 40, tomate .25, milho? 20, sal? 1, oregano? 1', [
    'Ligue o forno a 200 °C. Pique {presunto:o presunto}, {tomate:o tomate} e metade {queijo:do queijo}.',
    'Misture com {arrozpronto:o arroz pronto}, {cremeleite:o creme de leite} e {milho:o milho}. Prove e acerte {sal:o sal}.',
    'Passe para uma forma, cubra com o resto do queijo e {oregano:o orégano}.',
    'Asse por <15>, até o queijo derreter e o arroz do meio estar bem quente.']);
  r('Arroz carreteiro', 40, 'prato', 'panela', 'arroz 75, carneseca 80, cebola .5, alho 1, tomate? .5, oleo .5, agua 200, sal? 1, cheiroverde? 1', [
    'Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}.',
    'Doure {carneseca:a carne-seca} {oleo:no óleo}, em fogo médio-alto, por <5>. Junte a cebola e o alho e mexa por <3>.',
    'Junte o tomate e {arroz:o arroz} e mexa por <2>.',
    'Ponha {agua:a água} quente. Quando ferver, prove o caldo e só então decida se precisa de {sal}. Tampe e cozinhe em fogo baixo por <15>.',
    'Desligue, deixe tampado por <5> e solte com um garfo. Finalize com {cheiroverde:o cheiro-verde}.']);
  r('Galinhada de panela', 45, 'prato', 'panela', 'arroz 75, frango~sobrecoxa 130, cebola .25, alho 1, tomate? .5, milho? 25, colorau? 1, oleo .5, agua 200, sal 1, cheiroverde? 1', [
    'Corte {frango:o frango} em cubos de 2 cm e tempere com {sal} e {colorau:o colorau}. Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}.',
    'Doure o frango {oleo:no óleo}, em fogo alto, por <7>. Junte a cebola, o alho e o tomate e mexa por <3>.',
    'Junte {arroz:o arroz}, {milho:o milho} e {agua:a água} quente. Quando ferver, tampe e cozinhe em fogo baixo por <15>.',
    'Desligue e deixe tampado por <5>. Corte um pedaço de frango: não pode ter parte rosada no meio.',
    'Solte com um garfo e ponha {cheiroverde:o cheiro-verde}.'], { dica: 'Se usar coxa e sobrecoxa, tire o osso e a pele antes de cortar.' });
  r('Arroz com lentilha e cebola dourada', 45, 'prato', 'panela,frigideira', 'lentilha 40, arroz 50, cebola 1, alho 1, oleo 1.5, agua 300, sal 1, cominho? 1', [
    'Lave {lentilha:a lentilha}. Pique {alho:o alho} e fatie {cebola:a cebola} em tiras.',
    'Cozinhe a lentilha {agua:na água} fervente, com a panela meio tampada, por <12>.',
    'Junte {arroz:o arroz}, o alho, {sal} e {cominho:o cominho}. Tampe e cozinhe em fogo baixo por <16>. Se secar antes, ponha mais água quente.',
    'Enquanto isso, doure a cebola {oleo:no óleo}, em fogo médio-baixo, por <15>, mexendo.',
    'Misture metade da cebola no arroz e ponha o resto por cima.'], { paralelo: 1, com: 'salada ou iogurte' });
  r('Baião de dois', 40, 'prato', 'panela', 'arroz 60, feijao 120, coalho 50, bacon 25, cebola .25, alho 1, agua 130, sal 1, cheiroverde? 1', [
    'Corte {bacon:o bacon} e {coalho:o queijo coalho} em cubinhos. Pique {cebola:a cebola} e {alho:o alho}.',
    'Frite o bacon na própria gordura, em fogo médio, por <5>. Junte a cebola e o alho e mexa por <2>.',
    'Junte {arroz:o arroz}, {feijao:o feijão} com pouco caldo, {agua:a água} quente e {sal}. Quando ferver, tampe e cozinhe em fogo baixo por <16>.',
    'Doure o queijo numa beirada da panela ou numa frigideira por <3> e misture no arroz.',
    'Finalize com {cheiroverde:o cheiro-verde}.']);
  r('Arroz de brócolis com ovo', 20, 'prato', 'frigideira', 'arrozpronto 180, brocolis 100, alho 2, ovo 1, azeite 1.5, sal 1', [
    'Corte {brocolis:o brócolis} em buquês pequenos e lave. Fatie {alho:o alho}.',
    'Ponha o brócolis na frigideira com dois dedos de água, tampe e cozinhe por <4>. Escorra.',
    'Na mesma frigideira, doure o alho em metade {azeite:do azeite}, em fogo baixo, por <1>. Volte o brócolis, junte {arrozpronto:o arroz pronto} e {sal} e mexa por <4>, até soltar vapor.',
    'Passe para os pratos. Com o resto do azeite, frite {ovo:os ovos} por <4>, até a clara e a gema firmarem, e ponha por cima.']);
  r('Arroz com camarão', 40, 'prato', 'panela', 'arroz 75, camarao 130, leitecoco 60, tomate? .5, pimentao .25, cebola .25, alho 1, oleo 1, agua 160, sal 1, cheiroverde? 1', [
    'Tempere {camarao:o camarão} com {sal}. Pique {cebola:a cebola}, {alho:o alho}, {tomate:o tomate} e {pimentao:o pimentão}.',
    'Aqueça {oleo:o óleo} em fogo alto e doure o camarão por <2>. Tire da panela.',
    'Na mesma panela, refogue os legumes picados por <4>. Junte {arroz:o arroz} e mexa por <1>.',
    'Ponha {agua:a água} quente e {leitecoco:o leite de coco}. Quando ferver, tampe e cozinhe em fogo baixo por <16>.',
    'Volte o camarão, tampe e deixe por <3>, até ele ficar rosado e opaco por inteiro. Ponha {cheiroverde:o cheiro-verde}.']);
  r('Arroz cremoso de frango e milho', 40, 'prato', 'panela', 'arroz 75, frango 120, requeijao 30, milho 30, cebola .25, alho 1, oleo .5, agua 230, sal 1, parmesao? 8', [
    'Corte {frango:o frango} em cubinhos e tempere com {sal}. Pique {cebola:a cebola} e {alho:o alho}.',
    'Doure o frango {oleo:no óleo}, em fogo alto, por <6>. Junte a cebola e o alho e mexa por <2>.',
    'Junte {arroz:o arroz} e {agua:a água} quente. Quando ferver, tampe e cozinhe em fogo baixo por <15>. Tem de sobrar um pouco de caldo.',
    'Confira um pedaço de frango: não pode ter parte rosada. Misture {requeijao:o requeijão}, {milho:o milho} e {parmesao:o queijo ralado} e mexa por <1>.']);
  r('Arroz com calabresa e repolho', 35, 'prato', 'panela', 'arroz 70, calabresa~bacon 70, repolho 80, cebola .25, alho 1, agua 180, sal 1', [
    'Corte {calabresa:a calabresa} em meias-luas. Fatie {repolho:o repolho} bem fino. Pique {cebola:a cebola} e {alho:o alho}.',
    'Frite a calabresa na própria gordura, em fogo médio, por <5>. Junte a cebola e o alho e mexa por <2>.',
    'Junte o repolho e {arroz:o arroz} e mexa por <2>.',
    'Ponha {agua:a água} quente e {sal}, com mão leve. Quando ferver, tampe e cozinhe em fogo baixo por <15>.',
    'Desligue, deixe tampado por <5> e solte com um garfo.']);
  r('Arroz com atum e ervilha', 15, 'prato', 'frigideira', 'arrozpronto 180, atum .5, ervilha 40, tomate? .5, cebola .25, azeite .5, sal? 1, limao? .25', [
    'Pique {cebola:a cebola} e {tomate:o tomate}. Escorra {atum:o atum}.',
    'Refogue a cebola {azeite:no azeite}, em fogo médio, por <3>. Junte o tomate e deixe por <2>.',
    'Junte {arrozpronto:o arroz pronto}, o atum e {ervilha:a ervilha} e mexa por <4>, até soltar vapor.',
    'Prove, acerte {sal:o sal} e pingue {limao:o limão}.']);
  r('Arroz com abóbora e carne-seca', 40, 'prato', 'panela', 'arroz 65, abobora 120, carneseca 70, cebola .25, alho 1, oleo .5, agua 180, sal? 1, cheiroverde? 1', [
    'Descasque {abobora:a abóbora} e corte em cubos de 2 cm. Pique {cebola:a cebola} e {alho:o alho}.',
    'Doure {carneseca:a carne-seca} {oleo:no óleo}, em fogo médio, por <4>. Junte a cebola e o alho e mexa por <2>.',
    'Junte {arroz:o arroz}, a abóbora e {agua:a água} quente. Prove o caldo antes de pôr {sal}.',
    'Quando ferver, tampe e cozinhe em fogo baixo por <16>, até o arroz e a abóbora ficarem macios.',
    'Desligue, deixe tampado por <5> e finalize com {cheiroverde:o cheiro-verde}.']);
  r('Mexidão de arroz e feijão', 20, 'prato', 'frigideira', 'arrozpronto 150, feijao 80, calabresa~bacon 50, ovo 1, couve? 1, farinhamandioca? 10, cebola .25, alho 1, sal 1', [
    'Pique {calabresa:a calabresa}, {cebola:a cebola} e {alho:o alho}. Fatie {couve:a couve} bem fino.',
    'Frite a calabresa em fogo médio por <4>. Junte a cebola e o alho e mexa por <2>.',
    'Empurre para um lado, quebre {ovo:os ovos} no espaço livre, ponha {sal} e mexa por <3>, até firmarem.',
    'Junte {arrozpronto:o arroz pronto}, {feijao:o feijão} com pouco caldo e a couve. Mexa por <4>, até ficar bem quente.',
    'Se quiser mais seco, misture {farinhamandioca:a farinha de mandioca} no fim.']);

  // ---------- Feijão ----------
  r('Feijão tropeiro rápido', 25, 'prato', 'frigideira', 'feijao 130, calabresa~bacon 60, ovo 1, couve 2, farinhamandioca 35, cebola .25, alho 1, oleo .5, sal 1', [
    'Escorra {feijao:o feijão}, guardando o caldo para outro dia. Pique {calabresa:a calabresa}, {cebola:a cebola} e {alho:o alho}. Fatie {couve:a couve} bem fino.',
    'Frite a calabresa {oleo:no óleo}, em fogo médio, por <5>. Junte a cebola e o alho e mexa por <2>.',
    'Quebre {ovo:os ovos} na frigideira e mexa por <3>, até firmarem.',
    'Junte a couve e o feijão e mexa por <3>, até ficar bem quente.',
    'Desligue, misture {farinhamandioca:a farinha de mandioca} aos poucos e acerte {sal:o sal}.'], { com: 'arroz' });
  r('Sopa de feijão com macarrão', 30, 'sopa', 'panela,liquidificador', 'feijao 200, macarrao 35, cenoura 40, cebola .25, alho 1, oleo .5, agua 200, sal 1, cheiroverde? 1', [
    'Bata {feijao:o feijão} com {agua:a água} no liquidificador. Rale {cenoura:a cenoura} e pique {cebola:a cebola} e {alho:o alho}.',
    'Refogue a cebola e o alho {oleo:no óleo}, em fogo médio, por <3>.',
    'Junte o feijão batido, a cenoura e {sal}. Espere ferver.',
    'Junte {macarrao:o macarrão}, em pedaços pequenos, e cozinhe por <10>, mexendo para não grudar no fundo. Se engrossar demais, ponha água quente.',
    'Sirva com {cheiroverde:o cheiro-verde}.']);
  r('Caldo de feijão com couve e bacon', 25, 'sopa', 'panela,liquidificador', 'feijao 250, bacon 30, couve 1, cebola .25, alho 1, agua 120, sal? 1', [
    'Bata {feijao:o feijão} com {agua:a água} no liquidificador. Pique {bacon:o bacon}, {cebola:a cebola} e {alho:o alho}. Fatie {couve:a couve} bem fino.',
    'Frite o bacon na própria gordura, em fogo médio, por <6>. Tire um pouco para enfeitar.',
    'Na mesma panela, refogue a cebola e o alho por <2>. Junte o feijão e deixe ferver em fogo baixo por <6>, mexendo.',
    'Junte a couve, espere <2>, prove e acerte {sal:o sal}. Ponha o bacon reservado por cima.'], { com: 'pão' });
  r('Tutu de feijão com ovo', 25, 'prato', 'panela,liquidificador,frigideira', 'feijao 200, farinhamandioca 20, ovo 1, couve? 2, cebola .25, alho 1, oleo 1, sal 1', [
    'Bata {feijao:o feijão} no liquidificador, com o caldo. Pique {cebola:a cebola} e {alho:o alho}. Fatie {couve:a couve} bem fino.',
    'Refogue a cebola e o alho em metade {oleo:do óleo}, em fogo médio, por <3>. Junte o feijão e espere ferver.',
    'Polvilhe {farinhamandioca:a farinha de mandioca} aos poucos, mexendo por <4>, até virar um creme grosso. Acerte {sal:o sal}.',
    'Na frigideira, com o resto do óleo, refogue a couve por <2>. Depois frite {ovo:os ovos} por <4>, até a clara e a gema firmarem.'], { com: 'arroz' });
  r('Feijão com calabresa e abóbora', 35, 'prato', 'panela', 'feijao 250, calabresa~bacon 60, abobora 120, cebola .25, alho 1, louro? 1, agua 80, sal? 1', [
    'Descasque {abobora:a abóbora} e corte em cubos de 2 cm. Corte {calabresa:a calabresa} em rodelas. Pique {cebola:a cebola} e {alho:o alho}.',
    'Frite a calabresa em fogo médio por <5>. Junte a cebola e o alho e mexa por <2>.',
    'Junte {feijao:o feijão} com o caldo, a abóbora, {agua:a água} e {louro:o louro}.',
    'Cozinhe em fogo médio-baixo, meio tampado, por <15>, até a abóbora ficar macia. Prove, acerte {sal:o sal} e tire o louro.'], { com: 'arroz' });
  r('Feijoada rápida com couve e laranja', 40, 'prato', 'panela,frigideira', 'feijao 280, calabresa 70, bacon 30, cebola .25, alho 2, louro? 1, couve 2, laranja 1, oleo .5, sal? 1', [
    'Corte {calabresa:a calabresa} em rodelas e {bacon:o bacon} em cubinhos. Pique {cebola:a cebola} e {alho:o alho}.',
    'Frite o bacon e a calabresa em fogo médio por <7>. Junte a cebola e metade do alho e mexa por <2>.',
    'Junte {feijao:o feijão} com o caldo e {louro:o louro}. Cozinhe em fogo baixo por <15>, até o caldo engrossar. Prove antes de pôr {sal}.',
    'Fatie {couve:a couve} bem fino e refogue com o resto do alho {oleo:no óleo} por <2>.',
    'Descasque {laranja:a laranja}, corte em rodelas e sirva ao lado.'], { com: 'arroz e farofa', dica: 'Fica melhor com feijão preto.' });
  r('Hambúrguer de feijão no pão', 30, 'lanche', 'frigideira', 'feijao 120, farinharosca 25, cebola .25, alho 1, pao 1, tomate .25, alface? 1, oleo 1, sal 1, cominho? 1', [
    'Escorra bem {feijao:o feijão} e amasse com o garfo. Pique {cebola:a cebola} e {alho:o alho} bem miúdo.',
    'Misture o feijão, a cebola, o alho, {farinharosca:a farinha de rosca}, {sal} e {cominho:o cominho}. A massa tem de soltar da mão.',
    'Molde discos de um dedo de altura e doure {oleo:no óleo}, em fogo médio, por <5>.',
    'Vire com cuidado e doure por mais <5>.',
    'Monte {pao:no pão} com {tomate:o tomate} em rodelas e {alface:a alface} lavada.']);
  r('Salada de feijão com atum', 12, 'prato', 'nenhuma', 'feijao 150, atum .5, tomate .5, cebola .25, limao .5, azeite 1, sal 1, cheiroverde? 1', [
    'Escorra {feijao:o feijão}, passe por água e deixe pingar. Escorra {atum:o atum}.',
    'Pique {tomate:o tomate} e fatie {cebola:a cebola} bem fina. Se achar a cebola forte, deixe <5> em água gelada.',
    'Misture tudo com {limao:o suco do limão}, {azeite:o azeite}, {sal} e {cheiroverde:o cheiro-verde}.'], { com: 'pão ou alface' });

  // ---------- Frango ----------
  r('Estrogonofe de frango', 30, 'prato', 'panela', 'frango 150, cremeleite 60, molhotomate 40, cebola .25, alho 1, oleo .5, ketchup? .5, mostarda? .25, batatapalha? 15, sal 1', [
    'Corte {frango:o frango} em cubos de 2 cm e tempere com {sal}. Pique {cebola:a cebola} e {alho:o alho}.',
    'Doure o frango {oleo:no óleo}, em fogo alto, por <8>. Junte a cebola e o alho e mexa por <2>.',
    'Junte {molhotomate:o molho de tomate}, {ketchup:o ketchup} e {mostarda:a mostarda}. Cozinhe em fogo baixo por <5>, até o frango não ter nenhuma parte rosada no meio.',
    'Desligue o fogo e misture {cremeleite:o creme de leite}. Sirva com {batatapalha:a batata palha}.'], { com: 'arroz' });
  r('Frango grelhado com abobrinha', 25, 'prato', 'frigideira', 'frango 150, abobrinha! 150, limao .25, alho 1, azeite 1, sal 1, pimenta? 1', [
    'Corte {frango:o frango} em bifes de um dedo e tempere com {sal}, {pimenta:a pimenta}, {alho:o alho} amassado e {limao:o suco do limão}. Corte {abobrinha:a abobrinha} em rodelas.',
    'Aqueça metade {azeite:do azeite} em fogo médio-alto e doure o frango por <5>, sem mexer.',
    'Vire e deixe mais <5>. Corte no ponto mais grosso: não pode ter parte rosada. Reserve.',
    'Na mesma frigideira, com o resto do azeite, doure a abobrinha por <5>, virando na metade.'], { com: 'arroz' });
  r('Frango acebolado', 25, 'prato', 'frigideira', 'frango 150, cebola 1, alho 1, oleo 1, vinagre .5, sal 1, colorau? 1, cheiroverde? 1', [
    'Corte {frango:o frango} em tiras e tempere com {sal}, {alho:o alho} amassado e {colorau:o colorau}. Fatie {cebola:a cebola}.',
    'Doure o frango {oleo:no óleo}, em fogo alto, por <8>, até não ter parte rosada no meio. Reserve.',
    'Na mesma frigideira, em fogo médio, doure a cebola por <6>. Pingue {vinagre:o vinagre} e raspe o fundo.',
    'Volte o frango, misture por <1> e ponha {cheiroverde:o cheiro-verde}.'], { com: 'arroz e feijão' });
  r('Frango com quiabo', 50, 'prato', 'panela,frigideira', 'sobrecoxa 260, quiabo 100, tomate? .5, cebola .25, alho 1, oleo 1, colorau? 1, agua 120, sal 1, cheiroverde? 1', [
    'Tempere {sobrecoxa:a coxa e sobrecoxa} com {sal} e {colorau:o colorau}. Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}. Lave {quiabo:o quiabo}, seque bem e corte em rodelas.',
    'Doure o frango em metade {oleo:do óleo}, em fogo médio-alto, por <8>, virando.',
    'Junte a cebola, o alho, o tomate e {agua:a água}. Tampe e cozinhe em fogo baixo por <25>, até não ter parte rosada junto do osso.',
    'Enquanto isso, frite o quiabo no resto do óleo, em fogo alto, por <8>, para perder a baba.',
    'Misture o quiabo no frango, deixe por <3> e ponha {cheiroverde:o cheiro-verde}.'], { paralelo: 1, com: 'arroz ou polenta' });
  r('Frango xadrez simples', 25, 'prato', 'frigideira', 'frango 140, pimentao .5, cebola .5, shoyu 1.5, amido .5, agua 50, alho 1, oleo 1, amendoim? 12', [
    'Corte {frango:o frango}, {pimentao:o pimentão} e {cebola:a cebola} em quadrados. Pique {alho:o alho}. Dissolva {amido:o amido} {agua:na água} fria com {shoyu:o shoyu}.',
    'Doure o frango {oleo:no óleo}, em fogo alto, por <8>.',
    'Junte o pimentão, a cebola e o alho e mexa por <3>. Os legumes ficam firmes.',
    'Ponha a mistura de shoyu e mexa por <2>, até engrossar. Confira um pedaço de frango: não pode ter parte rosada.',
    'Salpique {amendoim:o amendoim} e sirva.'], { com: 'arroz' });
  r('Iscas de frango com brócolis', 25, 'prato', 'frigideira', 'frango 140, brocolis 120, shoyu 1, alho 2, oleo 1, sal? 1', [
    'Corte {frango:o frango} em tiras finas. Separe {brocolis:o brócolis} em buquês pequenos e lave. Fatie {alho:o alho}.',
    'Doure o frango {oleo:no óleo}, em fogo alto, por <7>. Junte o alho e mexa por <1>.',
    'Junte o brócolis e três colheres de água. Tampe por <4>.',
    'Destampe, ponha {shoyu:o shoyu} e mexa por <2>, até secar. O frango não pode ter parte rosada. Prove antes de pôr {sal}.'], { com: 'arroz' });
  r('Coxa e sobrecoxa assadas com batata', 70, 'prato', 'forno', 'sobrecoxa 280, batata~batatadoce 200, limao .5, alho 2, azeite 1, colorau? 1, sal 1', [
    'Ligue o forno a 200 °C. Tempere {sobrecoxa:a coxa e sobrecoxa} com {sal}, {alho:o alho} amassado, {colorau:o colorau} e {limao:o suco do limão}.',
    'Descasque {batata:a batata}, corte em pedaços de 3 cm e misture com {azeite:o azeite} na assadeira. Ponha o frango por cima, com a pele para cima.',
    'Asse por <30>. Mexa as batatas e regue com o caldo.',
    'Asse por mais <20>, até dourar. Fure perto do osso: o caldo tem de sair claro e a carne sem parte rosada.'], { com: 'arroz ou salada' });
  r('Frango de panela com batata e cenoura', 50, 'prato', 'panela', 'sobrecoxa~frango 250, batata~mandioquinha 150, cenoura 50, tomate? .5, cebola .25, alho 1, oleo .5, colorau? 1, agua 150, sal 1', [
    'Tempere {sobrecoxa:a coxa e sobrecoxa} com {sal} e {colorau:o colorau}. Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}. Corte {batata:a batata} e {cenoura:a cenoura} em pedaços de 3 cm.',
    'Doure o frango {oleo:no óleo}, em fogo médio-alto, por <8>, virando.',
    'Junte a cebola, o alho e o tomate e mexa por <3>.',
    'Junte a batata, a cenoura e {agua:a água}. Tampe e cozinhe em fogo baixo por <28>, até a batata ficar macia e o frango não ter parte rosada junto do osso.'], { com: 'arroz' });
  r('Frango ao molho com queijo derretido', 30, 'prato', 'frigideira', 'frango 150, molhotomate 100, queijo 40, alho 1, oleo .5, sal 1, oregano? 1', [
    'Corte {frango:o frango} em bifes de um dedo e tempere com {sal} e {alho:o alho} amassado.',
    'Doure {oleo:no óleo}, em fogo médio-alto, por <4> de cada lado.',
    'Ponha {molhotomate:o molho de tomate}, tampe e cozinhe em fogo baixo por <6>, até não ter parte rosada no meio.',
    'Cubra com {queijo:o queijo} e {oregano:o orégano}, tampe e espere <2>, até derreter.'], { com: 'arroz ou macarrão' });
  r('Pão com frango cremoso', 40, 'lanche', 'panela', 'frango 120, requeijao 35, molhotomate 30, cebola .25, alho 1, milho? 20, pao 1, oleo .5, sal 1', [
    'Corte {frango:o frango} em pedaços de 4 cm, cubra com água, ponha {sal} e, quando ferver, cozinhe por <18>. Abra um pedaço: não pode ter parte rosada.',
    'Escorra e desfie com dois garfos. Pique {cebola:a cebola} e {alho:o alho}.',
    'Refogue a cebola e o alho {oleo:no óleo}, em fogo médio, por <3>. Junte o frango, {molhotomate:o molho de tomate} e {milho:o milho} e mexa por <3>.',
    'Misture {requeijao:o requeijão}, desligue e recheie {pao:o pão}.']);
  r('Frango ao curry com leite de coco', 30, 'prato', 'panela', 'frango 150, leitecoco 80, curry 1, cebola .5, cenoura? 40, alho 1, oleo .5, sal 1', [
    'Corte {frango:o frango} em cubos de 2 cm e tempere com {sal}. Pique {cebola:a cebola} e {alho:o alho}. Corte {cenoura:a cenoura} em rodelas finas.',
    'Doure o frango {oleo:no óleo}, em fogo alto, por <6>. Junte a cebola, o alho e a cenoura e mexa por <3>.',
    'Junte {curry:o curry} e mexa por <1>.',
    'Ponha {leitecoco:o leite de coco} e cozinhe em fogo baixo por <10>, até o molho engrossar e o frango não ter parte rosada.'], { com: 'arroz' });
  r('Frango empanado de forno', 40, 'prato', 'forno', 'frango 150, ovo .5, farinharosca 35, alho 1, oleo .5, sal 1, limao? .25', [
    'Ligue o forno a 200 °C. Unte uma assadeira com metade {oleo:do óleo}.',
    'Corte {frango:o frango} em tiras de dois dedos e tempere com {sal} e {alho:o alho} amassado.',
    'Passe {ovo:no ovo} batido e depois {farinharosca:na farinha de rosca}, apertando. Arrume na assadeira sem encostar e pingue o resto do óleo.',
    'Asse por <12>. Vire e asse por mais <10>, até dourar e não ter parte rosada no meio. Sirva com {limao:o limão}.'], { com: 'arroz e salada' });
  r('Fricassê de frango', 50, 'prato', 'panela,forno', 'frango 130, milho 40, requeijao 35, cremeleite 50, queijo 40, batatapalha 15, cebola .25, alho 1, oleo .5, sal 1', [
    'Ligue o forno a 200 °C. Corte {frango:o frango} em cubinhos e tempere com {sal}. Pique {cebola:a cebola} e {alho:o alho}.',
    'Doure o frango {oleo:no óleo}, em fogo alto, por <8>. Junte a cebola e o alho e mexa por <2>. O frango não pode ter parte rosada.',
    'Desligue e misture {requeijao:o requeijão}, {cremeleite:o creme de leite} e {milho:o milho}.',
    'Passe para uma forma, cubra com {queijo:o queijo} e asse por <15>, até borbulhar.',
    'Ponha {batatapalha:a batata palha} na hora de servir.'], { com: 'arroz' });
  r('Escondidinho de frango com mandioca', 75, 'prato', 'pressao,panela,forno', 'mandioca 220, frango 120, molhotomate 50, requeijao 30, queijo 30, manteiga? .5, cebola .25, alho 1, oleo .5, sal 1', [
    'Descasque {mandioca:a mandioca}, corte em pedaços e cubra com água e {sal} na panela de pressão. Cozinhe por <20> depois que pegar pressão. Desligue e espere a pressão sair sozinha antes de abrir.',
    'Enquanto isso, corte {frango:o frango} em cubinhos, tempere com uma pitada de sal e doure {oleo:no óleo} por <8>. Junte {cebola:a cebola} e {alho:o alho} picados e {molhotomate:o molho de tomate} e cozinhe por <5>, até não ter parte rosada.',
    'Escorra a mandioca, tire o fio do meio e amasse quente com {manteiga:a manteiga} e {requeijao:o requeijão}. Se ficar duro, use um pouco da água do cozimento.',
    'Ponha metade do purê numa forma, o frango, o resto do purê e {queijo:o queijo}. Asse a 200 °C por <15>.'], { paralelo: 1 });
  r('Frango ao molho de mostarda', 25, 'prato', 'frigideira', 'frango 150, mostarda 1, cremeleite 60, cebola .25, oleo .5, sal 1, pimenta? 1', [
    'Corte {frango:o frango} em bifes de um dedo e tempere com {sal} e {pimenta:a pimenta}. Pique {cebola:a cebola}.',
    'Doure {oleo:no óleo}, em fogo médio-alto, por <5> de cada lado, até não ter parte rosada no meio. Reserve.',
    'Na mesma frigideira, refogue a cebola por <2>. Junte {mostarda:a mostarda} e {cremeleite:o creme de leite} e mexa em fogo baixo por <2>, sem ferver.',
    'Volte o frango e envolva no molho.'], { com: 'arroz ou batata' });
  r('Wrap de frango com pepino e iogurte', 25, 'lanche', 'frigideira', 'wrap 2, frango 110, iogurte 40, pepino .25, tomate .5, alface? 2, limao .25, oleo .5, sal 1', [
    'Corte {frango:o frango} em tiras e tempere com {sal}. Corte {pepino:o pepino} e {tomate:o tomate} em cubinhos. Lave {alface:a alface}.',
    'Doure o frango {oleo:no óleo}, em fogo alto, por <8>, até não ter parte rosada no meio.',
    'Misture {iogurte:o iogurte} com o pepino e {limao:o suco do limão}.',
    'Aqueça {wrap:o pão} na frigideira por <1>, recheie com tudo e enrole.']);

  // ---------- Carne moída ----------
  r('Carne moída com batata', 35, 'prato', 'panela', 'carnemoida 120, batata~mandioquinha 150, cebola .25, alho 1, tomate? .5, oleo .5, agua 120, sal 1, cheiroverde? 1', [
    'Descasque {batata:a batata} e corte em cubos de 1,5 cm. Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}.',
    'Doure {carnemoida:a carne moída} {oleo:no óleo}, em fogo alto, por <6>, soltando com a colher.',
    'Junte a cebola, o alho, o tomate e {sal} e mexa por <3>.',
    'Junte a batata e {agua:a água}, tampe e cozinhe em fogo baixo por <15>, até a batata ficar macia e a carne sem parte rosada. Ponha {cheiroverde:o cheiro-verde}.'], { com: 'arroz' });
  r('Carne moída com chuchu e cenoura', 35, 'prato', 'panela', 'carnemoida 120, chuchu 120, cenoura 50, cebola .25, alho 1, oleo .5, agua 80, sal 1, colorau? 1', [
    'Descasque {chuchu:o chuchu} e {cenoura:a cenoura} e corte em cubinhos. Pique {cebola:a cebola} e {alho:o alho}.',
    'Doure {carnemoida:a carne moída} {oleo:no óleo}, em fogo alto, por <6>, até não ter parte rosada.',
    'Junte a cebola, o alho, {sal} e {colorau:o colorau} e mexa por <2>.',
    'Junte os legumes e {agua:a água}, tampe e cozinhe em fogo médio-baixo por <14>, até a cenoura ficar macia.'], { com: 'arroz e feijão' });
  r('Macarrão à bolonhesa', 35, 'massa', 'panela', 'macarrao 90, carnemoida 100, molhotomate 120, cebola .25, alho 1, oleo .5, sal 1, parmesao? 8', [
    'Ponha uma panela grande de água com {sal} para ferver. Pique {cebola:a cebola} e {alho:o alho}.',
    'Em outra panela, doure {carnemoida:a carne moída} {oleo:no óleo}, em fogo alto, por <6>. Junte a cebola, o alho e uma pitada de sal e mexa por <2>.',
    'Junte {molhotomate:o molho de tomate} e cozinhe em fogo baixo por <10>, até a carne ficar sem parte rosada e o molho encorpar.',
    'Cozinhe {macarrao:o macarrão} pelo tempo do pacote, em geral <9>. Escorra e misture no molho. Sirva com {parmesao:o queijo ralado}.'], { paralelo: 1 });
  r('Almôndegas ao molho de tomate', 45, 'prato', 'panela', 'carnemoida 140, farinharosca 15, ovo .25, cebola .25, alho 1, molhotomate 130, oleo 1, sal 1, cheiroverde? 1', [
    'Pique {cebola:a cebola} e {alho:o alho} bem miúdo. Misture metade com {carnemoida:a carne moída}, {farinharosca:a farinha de rosca}, {ovo:o ovo}, {sal} e {cheiroverde:o cheiro-verde}.',
    'Molde bolinhas do tamanho de uma noz, todas iguais.',
    'Doure {oleo:no óleo}, em fogo médio-alto, por <6>, virando.',
    'Junte o resto da cebola e do alho e {molhotomate:o molho de tomate}. Tampe e cozinhe em fogo baixo por <15>. Abra uma almôndega: não pode ter parte rosada.'], { com: 'arroz ou macarrão', dica: 'Para 1 pessoa, use só a metade do ovo batido, para a massa não ficar mole.' });
  r('Escondidinho de carne moída com batata', 60, 'prato', 'panela,forno', 'batata~mandioquinha 220, carnemoida 120, leite 30, manteiga .5, queijo 35, cebola .25, alho 1, tomate? .5, oleo .5, sal 1', [
    'Descasque {batata:a batata}, corte em cubos e cozinhe em água com {sal} por <18> depois de ferver, até desmanchar no garfo.',
    'Enquanto isso, doure {carnemoida:a carne moída} {oleo:no óleo} por <6>. Junte {cebola:a cebola}, {alho:o alho} e {tomate:o tomate} picados e uma pitada de sal e cozinhe por <6>, até secar e não ter parte rosada.',
    'Escorra e amasse a batata quente com {leite:o leite} e {manteiga:a manteiga}.',
    'Ponha a carne numa forma, cubra com o purê e {queijo:o queijo}. Asse a 200 °C por <15>, até dourar.'], { paralelo: 1, com: 'arroz ou salada' });
  r('Panqueca de carne moída', 50, 'prato', 'liquidificador,frigideira,panela', 'ovo .5, leite 120, farinhatrigo 60, carnemoida 100, molhotomate 100, cebola .25, alho 1, oleo 1, sal 1, parmesao? 8', [
    'Bata no liquidificador {ovo:o ovo}, {leite:o leite}, {farinhatrigo:a farinha de trigo}, um fio {oleo:de óleo} e {sal}. Deixe descansar.',
    'Doure {carnemoida:a carne moída} em um pouco do óleo, em fogo alto, por <6>. Junte {cebola:a cebola} e {alho:o alho} picados, uma pitada de sal e metade {molhotomate:do molho de tomate} e cozinhe por <6>, até não ter parte rosada.',
    'Unte a frigideira, aqueça em fogo médio, espalhe uma concha pequena de massa e deixe <1> de cada lado. Repita até acabar.',
    'Recheie, enrole e cubra com o resto do molho bem quente e {parmesao:o queijo ralado}.'], { com: 'salada' });
  r('Abobrinha recheada com carne', 50, 'prato', 'frigideira,forno', 'abobrinha! 250, carnemoida 100, molhotomate 60, queijo 30, cebola .25, alho 1, oleo .5, sal 1', [
    'Ligue o forno a 200 °C. Corte {abobrinha:a abobrinha} ao meio, no comprido, e tire o miolo com uma colher. Pique o miolo, {cebola:a cebola} e {alho:o alho}.',
    'Doure {carnemoida:a carne moída} {oleo:no óleo}, em fogo alto, por <6>. Junte o miolo, a cebola, o alho, {sal} e {molhotomate:o molho de tomate} e cozinhe por <5>, até não ter parte rosada.',
    'Arrume a abobrinha numa assadeira, recheie e cubra com {queijo:o queijo}.',
    'Asse por <25>, até a abobrinha ficar macia no garfo.'], { com: 'arroz' });
  r('Hambúrguer caseiro no pão', 25, 'lanche', 'frigideira', 'carnemoida 140, pao 1, queijo 20, tomate .25, cebola .25, alface? 1, maionese? .5, oleo .25, sal 1, pimenta? 1', [
    'Molde {carnemoida:a carne moída} em discos de um dedo de altura, um pouco maiores que o pão. Tempere os dois lados com {sal} e {pimenta:a pimenta} só na hora de fritar.',
    'Unte a frigideira com {oleo:o óleo}, aqueça em fogo médio-alto e frite por <5>, sem apertar.',
    'Vire, ponha {queijo:o queijo} e {cebola:a cebola} em rodelas do lado e deixe por mais <5>. O meio não pode ter parte rosada.',
    'Monte {pao:no pão} com {tomate:o tomate}, {alface:a alface} lavada e {maionese:a maionese}.']);
  r('Carne moída com repolho', 25, 'prato', 'panela', 'carnemoida 120, repolho 150, cebola .25, alho 1, tomate? .5, oleo .5, sal 1, colorau? 1', [
    'Fatie {repolho:o repolho} bem fino. Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}.',
    'Doure {carnemoida:a carne moída} {oleo:no óleo}, em fogo alto, por <6>, até não ter parte rosada.',
    'Junte a cebola, o alho, o tomate, {sal} e {colorau:o colorau} e mexa por <3>.',
    'Junte o repolho, tampe e cozinhe em fogo médio por <8>, mexendo de vez em quando.'], { com: 'arroz' });
  r('Berinjela com carne moída', 35, 'prato', 'panela', 'berinjela 150, carnemoida 110, molhotomate 80, cebola .25, alho 1, oleo 1, sal 1, oregano? 1', [
    'Corte {berinjela:a berinjela} em cubos de 2 cm, com casca. Pique {cebola:a cebola} e {alho:o alho}.',
    'Doure {carnemoida:a carne moída} {oleo:no óleo}, em fogo alto, por <6>. Junte a cebola e o alho e mexa por <2>.',
    'Junte a berinjela, {sal} e {molhotomate:o molho de tomate}. Tampe e cozinhe em fogo médio-baixo por <15>, até ela ficar macia e a carne sem parte rosada.',
    'Finalize com {oregano:o orégano}.'], { com: 'arroz ou macarrão' });
  r('Polenta mole com molho de carne', 40, 'prato', 'panela', 'fuba 45, agua 250, carnemoida 100, molhotomate 100, cebola .25, alho 1, oleo .5, sal 1, parmesao? 8', [
    'Pique {cebola:a cebola} e {alho:o alho}. Doure {carnemoida:a carne moída} {oleo:no óleo}, em fogo alto, por <6>. Junte a cebola e o alho e mexa por <2>.',
    'Junte {molhotomate:o molho de tomate} e uma pitada de sal e deixe em fogo baixo por <10>, até não ter parte rosada na carne.',
    'Em outra panela, dissolva {fuba:o fubá} {agua:na água} fria com {sal}. Leve ao fogo médio, mexendo sempre, até engrossar.',
    'Baixe o fogo e cozinhe por <15>, mexendo, até perder o gosto de cru. Sirva com o molho e {parmesao:o queijo ralado}.'], { paralelo: 1 });

  // ---------- Carne de boi ----------
  r('Bife acebolado', 20, 'prato', 'frigideira', 'carne 150, cebola 1, alho 1, oleo 1, vinagre .25, sal 1, pimenta? 1', [
    'Tempere {carne:os bifes} com {alho:o alho} amassado e {pimenta:a pimenta}. Fatie {cebola:a cebola} em rodelas.',
    'Aqueça bem a frigideira com metade {oleo:do óleo}. Ponha {sal} na carne e frite por <2> de cada lado, sem amontoar. Reserve.',
    'Com o resto do óleo, doure a cebola em fogo médio por <6>. Pingue {vinagre:o vinagre} e raspe o fundo.',
    'Ponha a cebola por cima dos bifes.'], { com: 'arroz e feijão' });
  r('Estrogonofe de carne', 30, 'prato', 'panela', 'carne 150, cremeleite 60, molhotomate 40, cebola .25, alho 1, oleo .5, mostarda? .25, batatapalha? 15, sal 1', [
    'Corte {carne:a carne} em tiras finas. Pique {cebola:a cebola} e {alho:o alho}.',
    'Aqueça bem {oleo:o óleo} e doure a carne em duas levas, em fogo alto, por <3> cada uma. Tempere com {sal}.',
    'Junte a cebola e o alho e mexa por <2>. Junte {molhotomate:o molho de tomate} e {mostarda:a mostarda} e cozinhe em fogo baixo por <8>.',
    'Desligue o fogo e misture {cremeleite:o creme de leite}. Sirva com {batatapalha:a batata palha}.'], { com: 'arroz' });
  r('Picadinho de carne com cenoura', 45, 'prato', 'panela', 'carne 150, cenoura 70, molhotomate 60, cebola .25, alho 1, oleo .5, agua 120, sal 1, cheiroverde? 1', [
    'Corte {carne:a carne} em cubinhos de 1,5 cm. Corte {cenoura:a cenoura} em rodelas. Pique {cebola:a cebola} e {alho:o alho}.',
    'Doure a carne {oleo:no óleo}, em fogo alto, por <6>. Junte a cebola, o alho e {sal} e mexa por <2>.',
    'Junte a cenoura, {molhotomate:o molho de tomate} e {agua:a água}. Tampe e cozinhe em fogo baixo por <25>, até a carne ficar macia.',
    'Finalize com {cheiroverde:o cheiro-verde}.'], { com: 'arroz e feijão' });
  r('Iscas de carne com pimentão', 20, 'prato', 'frigideira', 'carne 150, pimentao .5, cebola .5, shoyu 1, alho 1, oleo 1', [
    'Corte {carne:a carne} em tiras finas. Fatie {pimentao:o pimentão} e {cebola:a cebola}. Pique {alho:o alho}.',
    'Aqueça bem {oleo:o óleo} e doure a carne em fogo alto por <4>, sem amontoar. Reserve.',
    'Na mesma frigideira, mexa a cebola, o pimentão e o alho por <4>.',
    'Volte a carne, ponha {shoyu:o shoyu} e mexa por <1>.'], { com: 'arroz' });
  r('Carne de panela com batata', 80, 'prato', 'pressao', 'acem 180, batata~mandioquinha 180, cenoura? 50, cebola .5, alho 2, tomate? .5, louro? 1, oleo .5, agua 150, sal 1', [
    'Corte {acem:a carne} em cubos de 3 cm e tempere com {sal}. Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}.',
    'Na panela de pressão aberta, doure a carne {oleo:no óleo}, em fogo alto, por <8>. Junte a cebola, o alho e o tomate e mexa por <3>.',
    'Junte {agua:a água} e {louro:o louro}, feche e cozinhe por <30> depois que pegar pressão. Desligue e espere a pressão sair sozinha antes de abrir.',
    'Junte {batata:a batata} e {cenoura:a cenoura} em pedaços de 3 cm. Cozinhe com a panela destampada por <15>, até ficarem macias.'], { com: 'arroz', dica: 'Confira se há pelo menos um dedo de líquido antes de fechar a pressão.' });
  r('Músculo com mandioca', 90, 'prato', 'pressao', 'acem 180, mandioca 200, tomate? .5, cebola .25, alho 2, colorau? 1, oleo .5, agua 250, sal 1, cheiroverde? 1', [
    'Corte {acem:a carne} em cubos de 3 cm e tempere com {sal} e {colorau:o colorau}. Descasque {mandioca:a mandioca} e corte em pedaços.',
    'Na panela de pressão aberta, doure a carne {oleo:no óleo} por <8>. Junte {cebola:a cebola}, {alho:o alho} e {tomate:o tomate} picados e mexa por <2>.',
    'Junte {agua:a água}, feche e cozinhe por <20> depois que pegar pressão. Desligue e espere a pressão sair sozinha antes de abrir.',
    'Junte a mandioca, feche e cozinhe por mais <15> de pressão. Espere a pressão sair, abra e ponha {cheiroverde:o cheiro-verde}.'], { com: 'arroz', dica: 'Confira se o líquido cobre pelo menos metade da carne antes de fechar.' });
  r('Fígado acebolado', 20, 'prato', 'frigideira', 'figado 130, cebola 1, alho 1, vinagre .5, oleo 1, sal 1, cheiroverde? 1', [
    'Corte {figado:o fígado} em tiras e tempere com {alho:o alho} amassado e {vinagre:o vinagre}. Fatie {cebola:a cebola}.',
    'Doure a cebola em metade {oleo:do óleo}, em fogo médio, por <6>. Reserve.',
    'Com o resto do óleo bem quente, frite o fígado em fogo alto por <5>, virando, até não ter parte rosada no meio.',
    'Ponha {sal}, volte a cebola, misture e finalize com {cheiroverde:o cheiro-verde}.'], { com: 'arroz e feijão' });

  // ---------- Porco ----------
  r('Bisteca com repolho refogado', 30, 'prato', 'frigideira', 'porco 180, repolho 130, alho 2, limao .25, oleo 1, sal 1, pimenta? 1', [
    'Tempere {porco:a carne de porco}, em bifes de um dedo, com {sal}, {pimenta:a pimenta}, metade {alho:do alho} amassado e {limao:o suco do limão}. Fatie {repolho:o repolho} bem fino.',
    'Aqueça metade {oleo:do óleo} em fogo médio e frite a carne por <6>, sem mexer.',
    'Vire e frite por mais <6>. Corte junto do osso: não pode ter parte rosada. Reserve.',
    'Com o resto do óleo, doure o resto do alho, junte o repolho e mexa em fogo alto por <5>.'], { com: 'arroz e feijão' });
  r('Bisteca com salada de repolho e mexerica', 30, 'prato', 'frigideira', 'porco 180, repolho 80, mexerica 1, vinagre .5, azeite 1, alho 1, sal 1', [
    'Tempere {porco:a carne de porco}, em bifes de um dedo, com {sal} e {alho:o alho} amassado.',
    'Frite em metade {azeite:do azeite}, em fogo médio, por <6> de cada lado. Corte junto do osso: não pode ter parte rosada.',
    'Fatie {repolho:o repolho} bem fino. Descasque {mexerica:a mexerica}, solte os gomos e tire as sementes.',
    'Misture o repolho e os gomos com {vinagre:o vinagre} e o resto do azeite. Sirva ao lado da carne.'], { com: 'arroz' });
  r('Linguiça assada com batata-doce', 50, 'prato', 'forno', 'linguica 150, batatadoce~batata 200, cebola .5, oleo .5, sal 1', [
    'Ligue o forno a 200 °C. Lave {batatadoce:a batata-doce} e corte em rodelas de um dedo. Corte {cebola:a cebola} em quatro.',
    'Misture a batata-doce e a cebola com {oleo:o óleo} e {sal} na assadeira. Ponha {linguica:a linguiça} por cima, sem furar.',
    'Asse por <20>. Vire a linguiça e as rodelas.',
    'Asse por mais <18>, até dourar. Corte a linguiça ao meio: não pode ter parte rosada.'], { com: 'arroz ou salada' });
  r('Calabresa acebolada com mandioca', 50, 'prato', 'pressao,frigideira', 'mandioca 200, calabresa 90, cebola .75, oleo? .25, sal 1, cheiroverde? 1', [
    'Descasque {mandioca:a mandioca}, corte em pedaços e cubra com água e {sal} na panela de pressão. Cozinhe por <20> depois que pegar pressão. Desligue e espere a pressão sair sozinha antes de abrir.',
    'Corte {calabresa:a calabresa} em rodelas e fatie {cebola:a cebola}.',
    'Frite a calabresa em fogo médio por <5>. Se grudar, ponha {oleo:um fio de óleo}. Junte a cebola e mexa por <5>.',
    'Escorra a mandioca, tire o fio do meio, sirva com a calabresa por cima e ponha {cheiroverde:o cheiro-verde}.'], { com: 'salada de tomate' });
  r('Cachorro-quente de panela', 25, 'lanche', 'panela', 'salsicha 2, pao 2, molhotomate 100, cebola .25, tomate .5, oleo .5, milho? 20, batatapalha? 15', [
    'Pique {cebola:a cebola} e {tomate:o tomate}. Refogue {oleo:no óleo}, em fogo médio, por <4>.',
    'Junte {molhotomate:o molho de tomate} e {milho:o milho} e espere ferver.',
    'Junte {salsicha:a salsicha} e cozinhe em fogo baixo por <8>, até ficar bem quente por dentro.',
    'Abra {pao:os pães}, recheie e ponha {batatapalha:a batata palha}.']);

  // ---------- O básico de sempre ----------
  r('Arroz, feijão e ovo frito', 35, 'prato', 'panela,frigideira', 'arroz 75, feijao 130, ovo 2, alho 1, oleo 1, agua 190, sal 1', [
    'Pique {alho:o alho} e doure em um pouco {oleo:do óleo}, em fogo médio, por <1>. Junte {arroz:o arroz} e mexa por <1>.',
    'Ponha {agua:a água} quente e {sal}. Quando ferver, tampe e cozinhe em fogo baixo por <15>. Desligue e deixe tampado por <5>.',
    'Enquanto isso, esquente {feijao:o feijão} até ferver.',
    'Com o resto do óleo, frite {ovo:os ovos} em fogo médio por <4>, até a clara e a gema firmarem.'], { com: 'salada ou couve' });
  r('Omelete simples de cebola', 12, 'prato', 'frigideira', 'ovo 2, cebola .5, oleo .5, sal 1, cheiroverde? 1', [
    'Fatie {cebola:a cebola} bem fina e doure {oleo:no óleo}, em fogo médio, por <4>.',
    'Bata {ovo:os ovos} com {sal} e {cheiroverde:o cheiro-verde} e despeje por cima.',
    'Tampe e deixe em fogo baixo por <4>, até firmar no meio. Dobre e sirva.'], { com: 'arroz, pão ou salada' });
  r('Arroz com ovo mexido e cebola', 15, 'prato', 'frigideira', 'arrozpronto 180, ovo 2, cebola .5, oleo 1, sal 1, cheiroverde? 1', [
    'Pique {cebola:a cebola} e doure {oleo:no óleo}, em fogo médio, por <4>.',
    'Quebre {ovo:os ovos} na frigideira, ponha {sal} e mexa por <3>, até firmarem.',
    'Junte {arrozpronto:o arroz pronto} e mexa por <4>, até soltar vapor. Ponha {cheiroverde:o cheiro-verde}.'], { com: 'feijão ou salada' });
  r('Frango no alho com arroz e feijão', 40, 'prato', 'panela,frigideira', 'frango 150, arroz 75, feijao 120, alho 2, oleo 1, vinagre .5, agua 190, sal 1', [
    'Corte {frango:o frango} em bifes de um dedo e tempere com {sal}, {vinagre:o vinagre} e metade {alho:do alho} amassado.',
    'Doure o resto do alho em um pouco {oleo:do óleo} por <1>. Junte {arroz:o arroz}, {agua:a água} quente e sal. Quando ferver, tampe e cozinhe em fogo baixo por <15>. Desligue e deixe tampado por <5>.',
    'Enquanto isso, esquente {feijao:o feijão} até ferver.',
    'Com o resto do óleo, frite o frango em fogo médio-alto por <5> de cada lado. Corte no ponto mais grosso: não pode ter parte rosada.'], { com: 'salada' });
  r('Carne moída simples com arroz e feijão', 35, 'prato', 'panela', 'carnemoida 120, arroz 75, feijao 120, cebola .25, alho 2, oleo 1, agua 190, sal 1, cheiroverde? 1', [
    'Pique {cebola:a cebola} e {alho:o alho}. Refogue metade em um pouco {oleo:do óleo} por <2>, junte {arroz:o arroz}, {agua:a água} quente e {sal}.',
    'Quando ferver, tampe e cozinhe em fogo baixo por <15>. Desligue e deixe tampado por <5>. Esquente {feijao:o feijão} até ferver.',
    'Em outra panela, com o resto do óleo, doure {carnemoida:a carne moída} em fogo alto por <7>, soltando com a colher.',
    'Junte o resto da cebola e do alho, ponha sal e mexa por <4>, até a carne não ter parte rosada. Finalize com {cheiroverde:o cheiro-verde}.'], { com: 'salada' });
  r('Macarrão alho e óleo', 25, 'massa', 'panela,frigideira', 'macarrao 100, alho 3, azeite 2, sal 1, parmesao? 8, cheiroverde? 1', [
    'Cozinhe {macarrao:o macarrão} em bastante água fervente com {sal}, pelo tempo do pacote, em geral <9>. Guarde meia xícara da água e escorra.',
    'Fatie {alho:o alho} e doure {azeite:no azeite}, em fogo baixo, por <3>. Alho escuro amarga: tire antes.',
    'Junte o macarrão e um pouco da água guardada e misture por <1>. Ponha {parmesao:o queijo ralado} e {cheiroverde:o cheiro-verde}.'], { com: 'ovo ou frango' });
  r('Macarrão ao molho de tomate', 25, 'massa', 'panela', 'macarrao 100, molhotomate 130, alho 1, cebola .25, oleo .5, sal 1, parmesao? 8, queijo? 20', [
    'Cozinhe {macarrao:o macarrão} em bastante água fervente com {sal}, pelo tempo do pacote, em geral <9>. Escorra.',
    'Pique {cebola:a cebola} e {alho:o alho} e refogue {oleo:no óleo}, em fogo médio, por <3>.',
    'Junte {molhotomate:o molho de tomate} e deixe em fogo baixo por <6>.',
    'Misture o macarrão no molho e sirva com {queijo:o queijo} ou {parmesao:o queijo ralado}.']);
  r('Batata assada com ovo frito', 50, 'prato', 'forno,frigideira', 'batata~batatadoce 250, ovo 2, oleo 1.5, alho 1, sal 1, oregano? 1', [
    'Ligue o forno a 220 °C. Lave {batata:a batata}, corte em gomos e misture na assadeira com metade {oleo:do óleo}, {alho:o alho} amassado, {sal} e {oregano:o orégano}.',
    'Asse por <20>, com os gomos separados. Vire.',
    'Asse por mais <15>, até dourar e ficar macia no garfo.',
    'Com o resto do óleo, frite {ovo:os ovos} em fogo médio por <4>, até a clara e a gema firmarem.'], { com: 'salada ou arroz' });
  r('Arroz com sardinha', 15, 'prato', 'frigideira', 'arrozpronto 180, sardinha .5, cebola .25, alho 1, oleo .5, sal? 1, tomate? .5, limao? .25', [
    'Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}. Refogue {oleo:no óleo}, em fogo médio, por <4>.',
    'Junte {arrozpronto:o arroz pronto} e mexa por <4>, até soltar vapor.',
    'Junte {sardinha:a sardinha} escorrida em pedaços e misture por <1>. Prove, acerte {sal:o sal} e pingue {limao:o limão}.'], { com: 'feijão ou salada' });

  // ---------- Peixe e camarão ----------
  r('Peixe assado com batata e tomate', 45, 'prato', 'forno', 'peixe 160, batata~batatadoce 160, tomate .5, cebola .25, limao .25, azeite 1, sal 1, cheiroverde? 1', [
    'Ligue o forno a 200 °C. Descasque {batata:a batata} e corte em rodelas bem finas, de 3 mm. Fatie {tomate:o tomate} e {cebola:a cebola}.',
    'Forre a assadeira com a batata, metade {azeite:do azeite} e {sal}. Asse sozinha por <18>.',
    'Tempere {peixe:o peixe} com sal e {limao:o suco do limão}. Ponha sobre a batata, cubra com a cebola, o tomate e o resto do azeite.',
    'Asse por mais <14>, até o peixe ficar branco por inteiro e soltar em lascas. Ponha {cheiroverde:o cheiro-verde}.'], { com: 'arroz' });
  r('Peixe na frigideira com purê', 35, 'prato', 'panela,frigideira', 'peixe 160, batata~mandioquinha 200, leite 40, manteiga .5, farinhatrigo? 10, limao .25, oleo 1, sal 1', [
    'Descasque {batata:a batata}, corte em cubos e cozinhe em água com {sal} por <16> depois de ferver. Escorra e amasse com {leite:o leite} quente e {manteiga:a manteiga}.',
    'Seque {peixe:o peixe} com papel, tempere com sal e {limao:o suco do limão} e passe de leve {farinhatrigo:na farinha de trigo}.',
    'Aqueça {oleo:o óleo} em fogo médio-alto e doure o peixe por <4>, sem mexer.',
    'Vire e deixe por mais <3>, até ficar branco por inteiro e soltar em lascas. Sirva com o purê.']);
  r('Moqueca simples de peixe', 35, 'prato', 'panela', 'peixe 170, leitecoco 80, tomate 1, pimentao .5, cebola .5, alho 1, limao .25, azeite 1, colorau? 1, sal 1, cheiroverde 1', [
    'Corte {peixe:o peixe} em pedaços grandes e tempere com {sal}, {alho:o alho} amassado e {limao:o suco do limão}.',
    'Corte {tomate:o tomate}, {pimentao:o pimentão} e {cebola:a cebola} em rodelas. Forre a panela com metade delas e {azeite:o azeite}.',
    'Ponha o peixe, cubra com o resto das rodelas e regue com {leitecoco:o leite de coco} misturado com {colorau:o colorau}.',
    'Tampe e cozinhe em fogo médio, sem mexer, por <16>, até o peixe soltar em lascas. Ponha {cheiroverde:o cheiro-verde}.'], { com: 'arroz e farofa' });
  r('Peixe empanado na frigideira', 25, 'prato', 'frigideira', 'peixe 150, ovo .5, farinharosca 30, oleo 2, limao .25, sal 1', [
    'Seque {peixe:o peixe} com papel e tempere com {sal}.',
    'Passe {ovo:no ovo} batido e depois {farinharosca:na farinha de rosca}, apertando de leve.',
    'Aqueça {oleo:o óleo} em fogo médio e frite por <4>, até dourar embaixo.',
    'Vire e frite por mais <3>, até o peixe soltar em lascas. Escorra em papel e sirva com {limao:o limão}.'], { com: 'arroz e salada' });
  r('Camarão cremoso com abóbora', 35, 'prato', 'panela', 'camarao 130, abobora 200, requeijao 40, tomate .5, cebola .25, alho 1, azeite 1, agua 80, sal 1, cheiroverde? 1', [
    'Descasque {abobora:a abóbora} e corte em cubos de 2 cm. Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}. Tempere {camarao:o camarão} com {sal}.',
    'Refogue a cebola e o alho {azeite:no azeite}, em fogo médio, por <2>. Junte a abóbora, o tomate e {agua:a água}, tampe e cozinhe por <14>, até a abóbora ficar macia.',
    'Junte o camarão e cozinhe por <4>, mexendo, até ficar rosado e opaco por inteiro.',
    'Desligue, misture {requeijao:o requeijão} e ponha {cheiroverde:o cheiro-verde}.'], { com: 'arroz' });
  r('Sardinha de panela com batata', 35, 'prato', 'panela', 'sardinha .75, batata~batatadoce 180, tomate .5, pimentao .25, cebola .5, azeite 1, vinagre .5, agua 100, sal 1', [
    'Descasque {batata:a batata} e corte em rodelas finas, de meio dedo. Fatie {cebola:a cebola}, {tomate:o tomate} e {pimentao:o pimentão}.',
    'Faça camadas de batata, cebola, tomate e pimentão na panela, com um pouco de {sal} e {azeite:azeite} em cada uma. Junte {agua:a água}.',
    'Tampe e cozinhe em fogo médio-baixo por <20>, até a batata ficar macia.',
    'Ponha {sardinha:a sardinha} escorrida e {vinagre:o vinagre} por cima, tampe e deixe por <4>.'], { com: 'arroz' });
  r('Salada de grão-de-bico com atum', 12, 'prato', 'nenhuma', 'graodebico 130, atum .5, tomate .5, pepino? .25, cebola .25, limao .5, azeite 1, sal 1, cheiroverde? 1', [
    'Escorra e passe {graodebico:o grão-de-bico} por água. Escorra {atum:o atum}.',
    'Pique {tomate:o tomate} e {pepino:o pepino} em cubinhos e {cebola:a cebola} bem miúda.',
    'Misture tudo com {limao:o suco do limão}, {azeite:o azeite}, {sal} e {cheiroverde:o cheiro-verde}.'], { com: 'pão' });
  r('Sanduíche de atum', 10, 'lanche', 'nenhuma', 'paoforma 4, atum .5, maionese~requeijao 1.5, tomate .5, alface? 2, limao? .25', [
    'Escorra bem {atum:o atum} e amasse com {maionese:a maionese} e {limao:umas gotas de limão}.',
    'Corte {tomate:o tomate} em rodelas. Lave e seque {alface:a alface}.',
    'Espalhe o atum em metade {paoforma:das fatias de pão}, ponha o tomate e a alface e feche.']);

  // ---------- Macarrão ----------
  r('Macarrão alho e óleo com brócolis', 25, 'massa', 'panela,frigideira', 'macarrao 100, brocolis 100, alho 3, azeite 2, sal 1, parmesao? 8', [
    'Ponha uma panela grande de água com {sal} para ferver. Fatie {alho:o alho} e separe {brocolis:o brócolis} em buquês pequenos, já lavados.',
    'Cozinhe {macarrao:o macarrão} pelo tempo do pacote, em geral <9>. Ponha o brócolis na mesma água nos últimos 4 minutos.',
    'Enquanto isso, doure o alho {azeite:no azeite}, em fogo baixo, por <3>. Alho escuro amarga: tire antes.',
    'Guarde meia xícara da água, escorra e misture tudo na frigideira. Use a água para soltar e ponha {parmesao:o queijo ralado}.']);
  r('Macarrão com abobrinha e tomate', 30, 'massa', 'panela,frigideira', 'macarrao 100, abobrinha! 120, tomate 1, alho 2, azeite 1.5, sal 1, minas? 30', [
    'Ponha uma panela grande de água com {sal} para ferver. Corte {abobrinha:a abobrinha} em meias-luas finas, pique {tomate:o tomate} e fatie {alho:o alho}.',
    'Doure a abobrinha {azeite:no azeite}, em fogo alto, por <5>. Junte o alho, o tomate e uma pitada de sal e deixe por <5>, até virar molho.',
    'Cozinhe {macarrao:o macarrão} pelo tempo do pacote, em geral <9>. Guarde meia xícara da água e escorra.',
    'Misture na frigideira, solte com a água guardada e ponha {minas:o queijo minas} em cubinhos.'], { paralelo: 1 });
  r('Macarrão cremoso com presunto', 25, 'massa', 'panela', 'macarrao 100, presunto 40, cremeleite 70, queijo 30, cebola .25, manteiga .5, ervilha? 20, sal 1', [
    'Cozinhe {macarrao:o macarrão} em bastante água fervente com {sal}, pelo tempo do pacote, em geral <9>. Guarde meia xícara da água e escorra.',
    'Pique {cebola:a cebola} e {presunto:o presunto}. Refogue a cebola {manteiga:na manteiga}, em fogo médio, por <3>. Junte o presunto por <2>.',
    'Baixe o fogo, junte {cremeleite:o creme de leite} e {queijo:o queijo} e mexa até derreter, sem ferver.',
    'Misture o macarrão e {ervilha:a ervilha}. Se ficar grosso, use a água guardada.']);
  r('Macarrão com calabresa', 25, 'massa', 'panela,frigideira', 'macarrao 100, calabresa~bacon 60, molhotomate 120, cebola .5, alho 1, sal 1, oregano? 1', [
    'Ponha uma panela grande de água com {sal} para ferver. Corte {calabresa:a calabresa} em meias-luas, fatie {cebola:a cebola} e pique {alho:o alho}.',
    'Cozinhe {macarrao:o macarrão} pelo tempo do pacote, em geral <9>. Escorra.',
    'Enquanto isso, frite a calabresa em fogo médio por <5>. Junte a cebola e o alho e mexa por <3>.',
    'Junte {molhotomate:o molho de tomate} e {oregano:o orégano}, deixe ferver por <3> e misture o macarrão.'], { paralelo: 1 });
  r('Macarrão com sardinha', 25, 'massa', 'panela', 'macarrao 100, sardinha .75, tomate 1, cebola .25, alho 2, azeite 1, azeitona? 15, sal 1, cheiroverde? 1', [
    'Cozinhe {macarrao:o macarrão} em bastante água fervente com {sal}, pelo tempo do pacote, em geral <9>. Escorra.',
    'Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}. Refogue a cebola e o alho {azeite:no azeite}, em fogo médio, por <2>.',
    'Junte o tomate e cozinhe por <5>, até desmanchar. Junte {sardinha:a sardinha} em pedaços e {azeitona:a azeitona} e espere <2>.',
    'Misture o macarrão e ponha {cheiroverde:o cheiro-verde}.']);
  r('Macarrão com atum e molho de tomate', 25, 'massa', 'panela', 'macarrao 100, atum .5, molhotomate 120, cebola .25, alho 1, oleo .5, sal 1, azeitona? 15', [
    'Cozinhe {macarrao:o macarrão} em bastante água fervente com {sal}, pelo tempo do pacote, em geral <9>. Escorra.',
    'Pique {cebola:a cebola} e {alho:o alho} e refogue {oleo:no óleo}, em fogo médio, por <3>.',
    'Junte {molhotomate:o molho de tomate}, {atum:o atum} escorrido e {azeitona:a azeitona} e deixe ferver em fogo baixo por <4>.',
    'Misture o macarrão no molho e sirva.']);
  r('Macarrão de uma panela só com frango', 35, 'massa', 'panela', 'macarrao 90, frango 110, molhotomate 80, cebola .25, alho 1, requeijao? 20, oleo .5, agua 300, sal 1', [
    'Corte {frango:o frango} em cubinhos e tempere com {sal}. Pique {cebola:a cebola} e {alho:o alho}.',
    'Doure o frango {oleo:no óleo}, em fogo alto, por <7>. Junte a cebola e o alho e mexa por <2>.',
    'Junte {molhotomate:o molho de tomate} e {agua:a água} quente. Quando ferver, ponha {macarrao:o macarrão} e empurre para cobrir.',
    'Cozinhe em fogo médio por <11>, mexendo para não grudar. Se secar antes, ponha água quente. O frango não pode ter parte rosada.',
    'Desligue e misture {requeijao:o requeijão}.'], { dica: 'Funciona melhor com macarrão curto, como parafuso ou penne.' });
  r('Macarrão com couve e bacon', 25, 'massa', 'panela,frigideira', 'macarrao 100, couve 2, bacon 40, alho 2, azeite .5, sal 1, parmesao? 8', [
    'Cozinhe {macarrao:o macarrão} em bastante água fervente com {sal}, pelo tempo do pacote, em geral <9>. Guarde meia xícara da água e escorra.',
    'Pique {bacon:o bacon} e {alho:o alho}. Fatie {couve:a couve} bem fino.',
    'Frite o bacon {azeite:no azeite}, em fogo médio, por <6>. Junte o alho e mexa por <1>. Junte a couve e mexa por <2>.',
    'Misture o macarrão, solte com a água guardada e ponha {parmesao:o queijo ralado}.']);
  r('Macarrão com legumes e shoyu', 30, 'massa', 'panela,frigideira', 'macarrao 90, cenoura 50, repolho 60, brocolis? 50, cebola .25, shoyu 2, amido .5, agua 60, oleo 1, alho 1', [
    'Cozinhe {macarrao:o macarrão} em água fervente por <8>, um pouco antes do ponto. Escorra.',
    'Corte {cenoura:a cenoura} em tiras finas, {repolho:o repolho} em tiras, {brocolis:o brócolis} em buquês pequenos e {cebola:a cebola} em fatias. Pique {alho:o alho}.',
    'Em fogo alto, mexa tudo {oleo:no óleo} por <5>. Os legumes ficam firmes.',
    'Dissolva {amido:o amido} {agua:na água} fria com {shoyu:o shoyu}, junte e mexa por <2>, até engrossar.',
    'Misture o macarrão e sirva.']);
  r('Nhoque ao molho com queijo', 20, 'massa', 'panela', 'nhoque 200, molhotomate 130, queijo 40, alho 1, azeite .5, sal 1, parmesao? 8', [
    'Pique {alho:o alho}, doure {azeite:no azeite} por <1> e junte {molhotomate:o molho de tomate}. Deixe em fogo baixo por <6>.',
    'Ferva bastante água com {sal} e ponha {nhoque:o nhoque} aos poucos. Quando subir, conte <1> e tire com a escumadeira.',
    'Misture no molho com {queijo:o queijo} em pedaços e tampe por <2>, até derreter.',
    'Sirva com {parmesao:o queijo ralado}.']);

  // ---------- Legumes e sem carne ----------
  r('Berinjela gratinada com tomate e queijo', 50, 'prato', 'forno', 'berinjela 220, molhotomate 120, queijo 60, alho 1, azeite 1.5, sal 1, oregano? 1', [
    'Ligue o forno a 200 °C. Corte {berinjela:a berinjela} em rodelas de 1 cm, pincele com {azeite:o azeite} e ponha {sal}.',
    'Espalhe numa assadeira e asse por <18>, até amolecer.',
    'Misture {molhotomate:o molho de tomate} com {alho:o alho} picado. Faça camadas de berinjela, molho e {queijo:queijo}, com queijo por cima. Ponha {oregano:o orégano}.',
    'Asse por mais <15>, até borbulhar e dourar.'], { com: 'arroz' });
  r('Abobrinha refogada com ovo e milho', 20, 'prato', 'frigideira', 'abobrinha 180, ovo 2, milho 40, cebola .25, alho 1, oleo .5, sal 1, cheiroverde? 1', [
    'Corte {abobrinha:a abobrinha} em cubinhos. Pique {cebola:a cebola} e {alho:o alho}.',
    'Refogue a cebola e o alho {oleo:no óleo}, em fogo médio, por <2>. Junte a abobrinha e {sal} e mexa por <6>.',
    'Junte {milho:o milho}. Quebre {ovo:os ovos} por cima e mexa por <4>, até firmarem.',
    'Finalize com {cheiroverde:o cheiro-verde}.'], { com: 'arroz' });
  r('Chuchu gratinado', 45, 'prato', 'panela,forno', 'chuchu! 220, leite 100, farinhatrigo 10, manteiga .5, queijo 50, ovo 1, sal 1, pimenta? 1', [
    'Ligue o forno a 200 °C. Descasque {chuchu:o chuchu}, corte em cubos e cozinhe em água com {sal}, junto com {ovo:os ovos} na casca, por <10> depois de ferver. Escorra e descasque os ovos.',
    'Derreta {manteiga:a manteiga} em fogo baixo, junte {farinhatrigo:a farinha de trigo} e mexa por <1>. Ponha {leite:o leite} aos poucos e mexa por <4>, até engrossar. Tempere com {pimenta:a pimenta}.',
    'Ponha o chuchu e os ovos em rodelas numa forma, cubra com o molho e {queijo:o queijo}.',
    'Asse por <15>, até dourar.'], { com: 'arroz' });
  r('Batata-doce recheada com queijo e couve', 50, 'prato', 'forno,frigideira', 'batatadoce~batata 280, minas 50, couve 2, alho 1, azeite 1, sal 1', [
    'Ligue o forno a 220 °C. Lave {batatadoce:a batata-doce}, corte ao meio no comprido, unte com metade {azeite:do azeite} e asse com o corte para baixo por <35>, até a faca entrar fácil.',
    'Fatie {couve:a couve} bem fino e pique {alho:o alho}. Refogue no resto do azeite com {sal} por <3>.',
    'Misture {minas:o queijo minas} em cubinhos na couve e desligue.',
    'Abra a polpa da batata-doce com o garfo e ponha o recheio por cima.']);
  r('Quibebe com queijo coalho', 30, 'prato', 'panela,frigideira', 'abobora 280, coalho 70, cebola .25, alho 1, oleo 1, agua 80, sal 1, cheiroverde? 1', [
    'Descasque {abobora:a abóbora} e corte em cubos. Pique {cebola:a cebola} e {alho:o alho}.',
    'Refogue a cebola e o alho em metade {oleo:do óleo}, em fogo médio, por <2>. Junte a abóbora, {sal} e {agua:a água}, tampe e cozinhe por <15>, até desmanchar.',
    'Amasse com o garfo e deixe secar por <2>.',
    'Corte {coalho:o queijo coalho} em cubos e doure no resto do óleo por <4>, virando. Ponha sobre o quibebe com {cheiroverde:o cheiro-verde}.'], { com: 'arroz' });
  r('Couve-flor gratinada', 40, 'prato', 'panela,forno', 'couveflor 200, cremeleite 60, queijo 50, alho 1, manteiga .5, sal 1, farinharosca? 10', [
    'Ligue o forno a 200 °C. Separe {couveflor:a couve-flor} em buquês, lave e cozinhe em água com {sal} por <6> depois de ferver. Escorra bem.',
    'Doure {alho:o alho} picado {manteiga:na manteiga} por <1>, desligue e misture {cremeleite:o creme de leite}.',
    'Ponha a couve-flor numa forma, cubra com o creme, {queijo:o queijo} e {farinharosca:a farinha de rosca}.',
    'Asse por <18>, até dourar.'], { com: 'arroz' });
  r('Picadinho de soja com batata', 40, 'prato', 'panela', 'pts 40, batata~batatadoce 150, molhotomate 100, cebola .5, alho 2, shoyu? 1, oleo 1, agua 120, sal 1, cheiroverde? 1', [
    'Cubra {pts:a proteína de soja} com água quente e espere <10>. Escorra e esprema bem.',
    'Corte {batata:a batata} em cubos de 1,5 cm. Pique {cebola:a cebola} e {alho:o alho}.',
    'Refogue a cebola e o alho {oleo:no óleo}, em fogo médio, por <3>. Junte a soja e {shoyu:o shoyu} e mexa por <4>, até dourar de leve.',
    'Junte a batata, {molhotomate:o molho de tomate}, {agua:a água} e {sal}. Tampe e cozinhe em fogo baixo por <15>. Ponha {cheiroverde:o cheiro-verde}.'], { com: 'arroz' });
  r('Grão-de-bico com espinafre e curry', 25, 'prato', 'panela', 'graodebico 160, espinafre 80, leitecoco 70, tomate .5, cebola .5, alho 1, curry 1, oleo .5, sal 1', [
    'Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}. Lave bem {espinafre:o espinafre} e tire os talos grossos.',
    'Refogue a cebola e o alho {oleo:no óleo}, em fogo médio, por <3>. Junte {curry:o curry} e o tomate e mexa por <3>.',
    'Junte {graodebico:o grão-de-bico} escorrido, {leitecoco:o leite de coco} e {sal}. Cozinhe em fogo baixo por <8>.',
    'Junte o espinafre e mexa por <2>, até murchar.'], { com: 'arroz' });
  r('Salada de beterraba, batata e ovo', 40, 'prato', 'panela', 'beterraba 130, batata~batatadoce 150, ovo 2, cebola .25, maionese~iogurte 1.5, vinagre .25, sal 1, cheiroverde? 1', [
    'Descasque {beterraba:a beterraba} e {batata:a batata} e corte em cubos de 1,5 cm. Cozinhe a beterraba em água com {sal} por <12> depois de ferver.',
    'Junte a batata e {ovo:os ovos}, com casca, na mesma panela e cozinhe por mais <12>. Escorra.',
    'Descasque os ovos em água fria e corte em pedaços. Pique {cebola:a cebola}.',
    'Quando amornar, misture tudo com {maionese:a maionese}, {vinagre:o vinagre} e {cheiroverde:o cheiro-verde}.'], { com: 'arroz' });
  r('Farofa de banana com ovo e feijão', 20, 'prato', 'frigideira,panela', 'banana 1, ovo 1, farinhamandioca 40, feijao 150, cebola .25, manteiga 1, sal 1', [
    'Esquente {feijao:o feijão} até ferver. Corte {banana:a banana} em rodelas grossas e pique {cebola:a cebola}.',
    'Doure a banana em metade {manteiga:da manteiga}, em fogo médio, por <2> de cada lado. Reserve.',
    'Com o resto da manteiga, refogue a cebola por <2>. Quebre {ovo:os ovos}, ponha {sal} e mexa por <3>, até firmarem.',
    'Junte {farinhamandioca:a farinha de mandioca} e mexa por <2>. Volte a banana e sirva com o feijão.'], { com: 'arroz' });
  r('Mandioca na manteiga com ovo frito', 55, 'prato', 'pressao,frigideira', 'mandioca 220, ovo 2, manteiga 1, cebola .5, oleo .5, sal 1, cheiroverde? 1', [
    'Descasque {mandioca:a mandioca}, corte em pedaços e cubra com água e {sal} na panela de pressão. Cozinhe por <20> depois que pegar pressão. Desligue e espere a pressão sair sozinha antes de abrir.',
    'Escorra e tire o fio do meio. Doure {cebola:a cebola} fatiada {manteiga:na manteiga}, em fogo médio, por <5>. Junte a mandioca e deixe pegar cor.',
    'Em outro canto, com {oleo:o óleo}, frite {ovo:os ovos} por <4>, até a clara e a gema firmarem.',
    'Sirva com {cheiroverde:o cheiro-verde}.'], { com: 'salada' });
  r('Lentilha com legumes', 45, 'prato', 'panela', 'lentilha 65, cenoura 50, tomate .5, cebola .25, alho 1, louro? 1, azeite 1, agua 330, sal 1, cheiroverde? 1', [
    'Lave {lentilha:a lentilha}. Pique {cebola:a cebola}, {alho:o alho}, {tomate:o tomate} e {cenoura:a cenoura}.',
    'Refogue a cebola e o alho {azeite:no azeite}, em fogo médio, por <3>. Junte o tomate e a cenoura e mexa por <3>.',
    'Junte a lentilha, {agua:a água} quente e {louro:o louro}. Cozinhe em fogo baixo, meio tampado, por <28>, até ficar macia. Ponha água quente se secar.',
    'Acerte {sal:o sal} no fim e ponha {cheiroverde:o cheiro-verde}.'], { com: 'arroz' });

  // ---------- Sopas ----------
  r('Canja de galinha', 45, 'sopa', 'panela', 'frango~sobrecoxa 110, arroz 35, cenoura? 50, cebola .25, alho 1, oleo .5, agua 450, sal 1, cheiroverde? 1', [
    'Corte {frango:o frango} em pedaços de 4 cm. Pique {cebola:a cebola}, {alho:o alho} e {cenoura:a cenoura}.',
    'Refogue a cebola e o alho {oleo:no óleo}, em fogo médio, por <2>. Junte o frango e mexa por <3>.',
    'Junte {agua:a água} e {sal}. Quando ferver, cozinhe em fogo médio-baixo por <15>. Tire o frango, confira se não tem parte rosada e desfie.',
    'Ponha {arroz:o arroz} e a cenoura no caldo e cozinhe por <16>, até ficarem macios.',
    'Volte o frango, espere ferver de novo e ponha {cheiroverde:o cheiro-verde}.'], { dica: 'Com coxa e sobrecoxa no osso, conte 25 minutos no terceiro passo.' });
  r('Sopa cremosa de abóbora', 35, 'sopa', 'panela,liquidificador', 'abobora 300, cebola .25, alho 1, azeite .5, agua 200, cremeleite? 25, sal 1, queijo? 20', [
    'Descasque {abobora:a abóbora} e corte em cubos. Pique {cebola:a cebola} e {alho:o alho}.',
    'Refogue a cebola e o alho {azeite:no azeite}, em fogo médio, por <3>. Junte a abóbora, {agua:a água} e {sal}.',
    'Quando ferver, tampe e cozinhe por <16>, até a abóbora desmanchar.',
    'Espere <5> e bata no liquidificador com a tampa entreaberta, coberta por um pano, para o vapor sair.',
    'Volte à panela, aqueça, misture {cremeleite:o creme de leite} e sirva com {queijo:o queijo} em cubinhos.'], { com: 'pão' });
  r('Sopa de mandioquinha com frango', 45, 'sopa', 'panela,liquidificador', 'mandioquinha 220, frango 100, cebola .25, alho 1, oleo .5, agua 350, sal 1, cheiroverde? 1', [
    'Descasque {mandioquinha:a mandioquinha} e corte em cubos. Corte {frango:o frango} em pedaços de 4 cm. Pique {cebola:a cebola} e {alho:o alho}.',
    'Refogue a cebola e o alho {oleo:no óleo}, em fogo médio, por <2>. Junte o frango, a mandioquinha, {agua:a água} e {sal}.',
    'Quando ferver, tampe e cozinhe em fogo médio-baixo por <20>. Tire o frango, confira se não tem parte rosada e desfie.',
    'Espere <5> e bata o caldo no liquidificador com a tampa entreaberta, coberta por um pano.',
    'Volte tudo à panela, espere ferver e ponha {cheiroverde:o cheiro-verde}.'], { com: 'pão' });
  r('Sopa de legumes com macarrão', 40, 'sopa', 'panela', 'batata~mandioquinha 100, cenoura 50, chuchu 60, macarrao 25, tomate? .5, cebola .25, alho 1, oleo .5, agua 400, sal 1, cheiroverde? 1', [
    'Descasque e corte {batata:a batata}, {cenoura:a cenoura} e {chuchu:o chuchu} em cubinhos. Pique {tomate:o tomate}, {cebola:a cebola} e {alho:o alho}.',
    'Refogue a cebola, o alho e o tomate {oleo:no óleo}, em fogo médio, por <4>.',
    'Junte os legumes, {agua:a água} e {sal}. Quando ferver, cozinhe por <12>.',
    'Junte {macarrao:o macarrão} e cozinhe por mais <9>, até tudo ficar macio. Ponha {cheiroverde:o cheiro-verde}.'], { com: 'pão' });
  r('Caldo verde', 40, 'sopa', 'panela,liquidificador', 'batata~mandioquinha 220, calabresa~bacon 50, couve 2, cebola .25, alho 1, azeite .5, agua 350, sal 1', [
    'Descasque {batata:a batata} e corte em cubos. Corte {calabresa:a calabresa} em rodelas finas. Fatie {couve:a couve} bem fino. Pique {cebola:a cebola} e {alho:o alho}.',
    'Doure a calabresa {azeite:no azeite}, em fogo médio, por <4>. Tire da panela. Refogue ali a cebola e o alho por <2>.',
    'Junte a batata, {agua:a água} e {sal}. Quando ferver, tampe e cozinhe por <16>, até a batata desmanchar.',
    'Espere <5> e bata no liquidificador com a tampa entreaberta, coberta por um pano. Volte à panela.',
    'Quando ferver, junte a couve e a calabresa e cozinhe por <3>.'], { com: 'pão' });
  r('Sopa de lentilha com calabresa', 45, 'sopa', 'panela', 'lentilha 60, calabresa~bacon 50, batata~batatadoce 80, cenoura 40, cebola .25, alho 1, agua 420, sal 1, cheiroverde? 1', [
    'Lave {lentilha:a lentilha}. Corte {calabresa:a calabresa}, {batata:a batata} e {cenoura:a cenoura} em cubinhos. Pique {cebola:a cebola} e {alho:o alho}.',
    'Frite a calabresa em fogo médio por <4>. Junte a cebola e o alho e mexa por <2>.',
    'Junte a lentilha, os legumes e {agua:a água} quente. Quando ferver, cozinhe em fogo baixo, meio tampado, por <28>, até a lentilha ficar macia.',
    'Prove, acerte {sal:o sal} e ponha {cheiroverde:o cheiro-verde}.'], { com: 'pão' });
  r('Caldo de mandioca com carne moída', 65, 'sopa', 'pressao,liquidificador,panela', 'mandioca 220, carnemoida 90, tomate? .5, cebola .25, alho 1, oleo .5, agua 400, sal 1, cheiroverde? 1', [
    'Descasque {mandioca:a mandioca}, corte em pedaços e ponha na panela de pressão com {agua:a água} e {sal}. Cozinhe por <25> depois que pegar pressão. Desligue e espere a pressão sair sozinha antes de abrir.',
    'Enquanto isso, doure {carnemoida:a carne moída} {oleo:no óleo}, em fogo alto, por <6>. Junte {cebola:a cebola}, {alho:o alho} e {tomate:o tomate} picados e cozinhe por <5>, até não ter parte rosada.',
    'Tire o fio da mandioca, espere <5> e bata com a água do cozimento no liquidificador, com a tampa entreaberta, coberta por um pano.',
    'Junte o caldo à carne, espere ferver, prove o sal e ponha {cheiroverde:o cheiro-verde}.'], { paralelo: 1 });
  r('Sopa de fubá com couve e ovo', 25, 'sopa', 'panela', 'fuba 30, agua 400, couve 2, ovo 1, alho 2, oleo .5, sal 1, calabresa? 30', [
    'Pique {alho:o alho} e {calabresa:a calabresa}. Fatie {couve:a couve} bem fino. Dissolva {fuba:o fubá} num copo {agua:da água}, fria.',
    'Refogue a calabresa e o alho {oleo:no óleo}, em fogo médio, por <3>. Junte o resto da água e {sal} e espere ferver.',
    'Junte o fubá dissolvido, mexendo sempre, e cozinhe em fogo baixo por <10>.',
    'Junte a couve e quebre {ovo:os ovos} dentro da sopa. Tampe e cozinhe por <5>, até a clara e a gema firmarem.']);
  r('Sopa de carne com legumes', 75, 'sopa', 'pressao', 'acem 110, batata~mandioquinha 100, cenoura 50, repolho 50, cebola .25, alho 1, tomate? .5, oleo .5, agua 450, sal 1, cheiroverde? 1', [
    'Corte {acem:a carne} em cubos de 2 cm e tempere com {sal}. Pique {cebola:a cebola}, {alho:o alho} e {tomate:o tomate}.',
    'Na panela de pressão aberta, doure a carne {oleo:no óleo} por <6>. Junte a cebola, o alho e o tomate e mexa por <2>.',
    'Junte {agua:a água}, feche e cozinhe por <25> depois que pegar pressão. Desligue e espere a pressão sair sozinha antes de abrir.',
    'Junte {batata:a batata} e {cenoura:a cenoura} em cubos e {repolho:o repolho} fatiado. Cozinhe com a panela destampada por <16>. Ponha {cheiroverde:o cheiro-verde}.'], { dica: 'A panela de pressão não pode passar de dois terços cheia. Para 5 ou 6 pessoas, confira o tamanho da sua.' });

  // ---------- Tapioca e cuscuz ----------
  r('Tapioca de queijo coalho e tomate', 12, 'lanche', 'frigideira', 'tapioca 90, coalho 50, tomate .5, sal 1, oregano? 1', [
    'Rale {coalho:o queijo coalho}. Corte {tomate:o tomate} em rodelas finas. Misture {sal} {tapioca:na goma de tapioca} e passe pela peneira.',
    'Aqueça a frigideira seca em fogo médio e espalhe uma camada fina de goma. Deixe por <2>, até as bordas soltarem.',
    'Ponha o queijo, o tomate e {oregano:o orégano} em metade e dobre.',
    'Deixe por <1> de cada lado, até o queijo amolecer.']);
  r('Tapioca com ovo', 12, 'lanche', 'frigideira', 'tapioca 80, ovo 1, queijo? 30, manteiga? .5, sal 1', [
    'Unte a frigideira com {manteiga:a manteiga}. Mexa {ovo:o ovo} com {sal}, em fogo médio, por <2>, até firmar. Reserve e limpe a frigideira.',
    'Espalhe {tapioca:a goma de tapioca} na frigideira seca, em fogo médio, e deixe por <2>, até as bordas soltarem.',
    'Ponha o ovo e {queijo:o queijo} em metade, dobre e deixe por <1> de cada lado.']);
  r('Tapioca de carne-seca com requeijão', 15, 'lanche', 'frigideira', 'tapioca 90, carneseca 60, requeijao! 30, cebola .25, oleo .5, cheiroverde? 1', [
    'Fatie {cebola:a cebola}. Doure {oleo:no óleo}, em fogo médio, por <3>. Junte {carneseca:a carne-seca} e mexa por <3>. Ponha {cheiroverde:o cheiro-verde} e reserve.',
    'Limpe a frigideira, espalhe {tapioca:a goma de tapioca} e deixe em fogo médio por <2>, até as bordas soltarem.',
    'Ponha a carne-seca e {requeijao:o requeijão} em metade, dobre e deixe por <1> de cada lado.']);
  r('Cuscuz com ovo', 30, 'prato', 'cuscuzeira,frigideira', 'cuscuz 70, agua 70, ovo 2, queijo~coalho? 40, manteiga 1, sal 1', [
    'Misture {cuscuz:o flocão} com {sal} e {agua:a água} até ficar úmido, como areia molhada. Deixe descansar por <5>.',
    'Ponha na cuscuzeira com água no fundo, sem apertar. Cozinhe em fogo médio por <10> depois que começar a sair vapor.',
    'Enquanto isso, mexa {ovo:os ovos} em metade {manteiga:da manteiga}, em fogo médio, por <3>, até firmarem.',
    'Passe o resto da manteiga no cuscuz quente e sirva com o ovo e {queijo:o queijo}.'], { dica: 'Sem cuscuzeira, use uma peneira de metal sobre uma panela com água, coberta por um pano.' });
  r('Cuscuz com calabresa e legumes', 35, 'prato', 'cuscuzeira,frigideira', 'cuscuz 70, agua 70, calabresa~bacon 60, tomate .5, pimentao? .25, milho? 20, cebola .25, sal 1, cheiroverde? 1', [
    'Misture {cuscuz:o flocão} com {sal} e {agua:a água} até ficar úmido, como areia molhada. Deixe descansar por <5>.',
    'Ponha na cuscuzeira com água no fundo, sem apertar. Cozinhe em fogo médio por <10> depois que começar a sair vapor.',
    'Corte {calabresa:a calabresa} em cubinhos e frite em fogo médio por <5>. Junte {cebola:a cebola}, {pimentao:o pimentão} e {tomate:o tomate} picados e {milho:o milho} e mexa por <4>.',
    'Solte o cuscuz com um garfo, misture na frigideira e ponha {cheiroverde:o cheiro-verde}.']);
  r('Cuscuz de panela com sardinha', 30, 'prato', 'panela', 'cuscuz 60, sardinha .75, molhotomate 80, agua 120, ovo 1, ervilha? 25, cebola .25, alho 1, oleo .5, sal 1, cheiroverde? 1', [
    'Cozinhe {ovo:os ovos}, com casca, por <10> depois que a água ferver. Descasque em água fria e corte em rodelas.',
    'Pique {cebola:a cebola} e {alho:o alho} e refogue {oleo:no óleo}, em fogo médio, por <3>. Junte {molhotomate:o molho de tomate}, {agua:a água} e {sal} e espere ferver.',
    'Baixe o fogo e junte {cuscuz:o flocão} aos poucos, mexendo por <4>, até soltar do fundo.',
    'Misture {sardinha:a sardinha} escorrida, {ervilha:a ervilha} e {cheiroverde:o cheiro-verde}. Aperte numa tigela, vire no prato e enfeite com o ovo.']);

  // ---------- Lanches ----------
  r('Misto-quente com tomate', 10, 'lanche', 'frigideira', 'paoforma 4, presunto 40, queijo 60, tomate .5, manteiga .5, oregano? 1', [
    'Corte {tomate:o tomate} em rodelas finas. Passe {manteiga:a manteiga} por fora {paoforma:das fatias de pão}.',
    'Monte com {queijo:queijo}, {presunto:presunto}, tomate, {oregano:orégano} e mais queijo.',
    'Doure na frigideira em fogo médio-baixo por <3> de cada lado, até o queijo derreter.']);
  r('Pão com ovo na chapa', 12, 'lanche', 'frigideira', 'pao 1, ovo 2, queijo? 40, tomate? .25, manteiga .5, sal 1', [
    'Abra {pao:o pão}, passe {manteiga:a manteiga} e doure o lado de dentro na frigideira, em fogo médio, por <2>. Reserve.',
    'Na mesma frigideira, frite {ovo:os ovos} com {sal} por <3>.',
    'Vire os ovos, cubra com {queijo:o queijo} e deixe por <2>, até a gema firmar e o queijo derreter.',
    'Monte no pão com {tomate:o tomate} em rodelas.']);
  r('Pizza de pão francês', 20, 'lanche', 'forno', 'pao 1.5, molhotomate 60, queijo 70, calabresa? 30, tomate? .25, cebola? .25, oregano? 1', [
    'Ligue o forno a 220 °C. Abra {pao:os pães} ao meio e ponha na assadeira com o miolo para cima.',
    'Espalhe {molhotomate:o molho de tomate}, {queijo:o queijo}, {calabresa:a calabresa} em rodelas finas, {tomate:o tomate} e {cebola:a cebola} fatiados e {oregano:o orégano}.',
    'Asse por <10>, até o queijo derreter e as bordas ficarem crocantes.']);
  r('Quesadilla de queijo e milho', 15, 'lanche', 'frigideira', 'wrap 2, queijo 80, milho 40, tomate .5, cebola? .25, cheiroverde? 1', [
    'Pique {tomate:o tomate} sem as sementes e {cebola:a cebola} bem miúda. Misture com {milho:o milho} escorrido e {cheiroverde:o cheiro-verde}.',
    'Ponha {queijo:o queijo} em metade de cada {wrap:pão de folha}, espalhe a mistura e dobre.',
    'Doure na frigideira seca, em fogo médio-baixo, por <3> de cada lado, até o queijo derreter.']);
  r('Pão com mortadela e queijo quente', 10, 'lanche', 'frigideira', 'pao 1, mortadela~presunto 60, queijo 40, tomate? .25, mostarda? .25', [
    'Dobre {mortadela:a mortadela} e doure na frigideira, em fogo médio, por <2> de cada lado.',
    'Cubra com {queijo:o queijo}, tampe e deixe por <1>, até derreter.',
    'Abra {pao:o pão}, passe {mostarda:a mostarda}, ponha o recheio e {tomate:o tomate} em rodelas.'], { com: 'salada' });

  const TIPOS = { prato: 'Prato', massa: 'Massa', sopa: 'Sopa', lanche: 'Lanche' };
  const EQUIP = { frigideira: 'Frigideira', panela: 'Panela', pressao: 'Panela de pressão', forno: 'Forno', liquidificador: 'Liquidificador', cuscuzeira: 'Cuscuzeira', nenhuma: 'Sem fogo' };
  const X = { LISTA: L, TIPOS, EQUIP };
  if (typeof module !== 'undefined' && module.exports) module.exports = X; else globalThis.Receitas = X;
})();
