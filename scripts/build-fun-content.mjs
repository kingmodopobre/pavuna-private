// Conteúdo original do projeto. As combinações representam perguntas distintas,
// não cópias numeradas. Os JSON resultantes são revisáveis e usados sem rede.
import fs from "node:fs/promises";
import { advice, compliments, pickup } from "./fun-texts.mjs";
const directory = new URL("../src/fun/content/", import.meta.url);
await fs.mkdir(directory, { recursive: true });
const lines = (text) => text.trim().split("\n").map((line) => line.trim()).filter(Boolean);
async function save(name, data, minimum) {
  const keys = data.map((item) => typeof item === "string" ? item : item.question || item.word || item.prompt);
  if (new Set(keys).size !== data.length || data.length < minimum) throw new Error(`Conteúdo inválido: ${name}, ${data.length} itens`);
  await fs.writeFile(new URL(`${name}.json`, directory), `${JSON.stringify(data, null, 2)}\n`);
  console.log(`${name}: ${data.length}`);
}

const situations = lines(`cozinhar para os amigos
organizar uma viagem
aprender a andar de bicicleta
montar um móvel
fazer uma apresentação
pedir comida por aplicativo
cuidar de uma planta
escolher um presente
fazer uma compra pela internet
aprender uma receita
chegar a um lugar novo
começar um hobby
participar de uma competição
decorar o quarto
organizar uma festa
aprender um jogo de tabuleiro
gravar uma mensagem de voz
trocar de celular
conhecer um vizinho
fazer um trabalho em grupo
arrumar a mochila
visitar um museu
fazer um passeio ao ar livre
estudar para uma prova
criar um apelido
fazer uma chamada de vídeo
preparar uma surpresa
montar uma lista de músicas
praticar um esporte
escolher um filme para a turma`);
await save("truth", situations.flatMap((topic) => [
  `Qual foi sua maior vergonha ao ${topic}? Se nunca aconteceu, conte o que você teme errar.`,
  `Que conselho você daria a alguém que vai ${topic} pela primeira vez?`,
  `Quem deste grupo você chamaria para ${topic} e por quê?`,
  `O que você faz de um jeito diferente da maioria quando precisa ${topic}?`,
  `Qual seria sua regra de ouro para ${topic} dar certo?`,
]), 150);

const objects = lines(`um chinelo perdido
uma coxinha gigante
um guarda-chuva furado
uma geladeira falante
um pão de queijo
um celular sem bateria
uma mochila pesada
um ventilador barulhento
uma meia sem par
um elevador tímido
uma pizza quadrada
um gato astronauta
uma bicicleta voadora
um café gelado
uma caneta sem tinta
um travesseiro fofo
uma pipoca teimosa
um relógio atrasado
uma planta dramática
um sofá ciumento
uma capivara de férias
um ônibus lotado
uma nuvem de algodão
um controle remoto sumido
um pacote de biscoitos
uma cadeira de praia
um robô cozinheiro
uma bola murcha
um abacaxi de óculos
uma panela musical`);
await save("dare", objects.flatMap((object) => [
  `Escreva uma propaganda de duas linhas para vender ${object}.`,
  `Conte em uma frase como ${object} salvaria o mundo.`,
  `Descreva ${object} usando apenas três emojis, sem escrever o nome.`,
  `Invente um nome de super-herói para ${object} e explique o poder.`,
  `Escreva uma manchete de jornal sobre ${object}, sem usar a palavra "incrível".`,
]), 150);

const never = lines(`mandei mensagem no grupo errado
ri de uma piada antes de entender
procurei o celular enquanto segurava o celular
esqueci o que ia falar no meio da frase
cumprimentei alguém que estava acenando para outra pessoa
empurrei uma porta que era de puxar
troquei o nome de duas pessoas
esqueci uma panela no fogão desligado
coloquei a roupa do avesso sem perceber
respondi "para você também" quando não fazia sentido
abri a geladeira sem saber o que queria
voltei para conferir se tranquei a porta
tropecei no próprio pé
me atrapalhei tentando tirar uma foto
fingi entender uma regra de jogo
esqueci a senha logo depois de criar
falei sozinho enquanto resolvia um problema
assisti ao mesmo episódio duas vezes sem perceber
dei risada em um momento silencioso
errei a letra de uma música sem notar
esqueci um guarda-chuva em algum lugar
saí de casa sem a chave
fui buscar uma coisa e trouxe outra
deixei um café esfriar por distração
confundi sal com açúcar
derrubei pipoca antes do filme começar
perdi a página de um livro por falta de marcador
dormi antes do final de um filme
combinei um horário e anotei outro
mande um emoji por engano
escrevi um texto enorme e apaguei tudo
conversei com o microfone desligado
entrei numa chamada com a câmera apontada para o teto
abri a câmera frontal por acidente
saí para comprar uma coisa e esqueci essa coisa
comprei um presente e quis ficar com ele
comi a sobremesa antes da refeição
coloquei o despertador para o horário errado
apertei soneca mais de três vezes
esqueci onde deixei os óculos
tentei destrancar a porta com a chave errada
me perdi dentro de um shopping
me emocionei com uma animação
montei um quebra-cabeça e faltou uma peça
errei o caminho mesmo seguindo o mapa
fui o último a entender um trocadilho
guardei uma embalagem vazia na geladeira
derrubei água na mesa tentando não derramar
tentei tirar o fone enquanto ele ainda estava preso
peguei o ônibus na direção errada`);
never[29] = "mandei um emoji por engano";
const neverMore = lines(`tentei abrir um aplicativo já aberto
esqueci o nome de um personagem principal
confundi gêmeos
usei uma palavra errada com muita confiança
copiei um número e colei no lugar errado
enviei uma mensagem sem o anexo
esqueci de salvar um documento
ri da minha própria mensagem antes de enviar
troquei um áudio de um minuto por um "ok"
fiz uma lista de tarefas e perdi a lista
contei uma história sem lembrar o final
esqueci a data do próprio compromisso
arrumei a casa e não achei mais nada
guardei um objeto num lugar "seguro" e esqueci onde
procrastinei escolhendo como organizar a tarefa
terminei um livro e fiquei olhando para a parede
inventei uma receita que realmente ficou boa
li um comentário imaginando a voz de alguém
escolhi um filme por tempo demais
fiquei esperando o carregador que não estava na tomada
saí para caminhar e voltei com comida
acertei uma pergunta totalmente no chute
decorei uma informação que nunca usei
montei algo sem ler o manual e precisei refazer
achei dinheiro numa roupa antiga
comemorei antes da partida acabar
fiz um desenho e ninguém reconheceu
tentei assobiar e saiu só vento
organizei os aplicativos por cor
troquei a capa do celular e senti que era novo
me assustei com a própria sombra
esqueci um alimento no micro-ondas
li a mesma linha de um livro várias vezes
assisti a uma receita sem intenção de cozinhar
pesquisei o significado de uma gíria
respondi mentalmente uma mensagem e esqueci de enviar
perdi um jogo por apertar o botão errado
desenhei um mapa para explicar um caminho
guardei adesivo sem querer usar para não gastar
escolhi um produto só pela embalagem
chamei um professor por um nome de familiar
entrei em um cômodo e esqueci o motivo
tentei dar zoom numa foto impressa
confundi o dia da semana
abri uma embalagem pelo lado errado
comprei um ingrediente e esqueci de usar
cozinhei demais para uma pessoa só
acompanhei uma competição sem entender as regras
fiquei com vergonha de pedir para repetirem uma terceira vez
errei meu próprio número ao ditar`);
const neverLast = lines(`tentei carregar um aparelho com o cabo desconectado
fiquei procurando uma aba do navegador que eu tinha fechado
abri o armário errado na própria casa
corri para atender uma ligação que já tinha parado
achei que estava atrasado e era cedo demais
esqueci um aniversário apesar do lembrete
levei um casaco e passei calor
ignorei a previsão e tomei chuva
peguei duas meias de cores diferentes
guardei um bilhete por valor sentimental
acertei um desenho no jogo antes de ele ficar pronto
dei um nome a uma planta
conversei com um animal como se ele fosse responder
treinei uma conversa antes de falar com alguém
escrevi o ano anterior por costume
coloquei o nome no campo da data
fiquei sem saber o que fazer com as mãos numa foto
abri uma chamada só para descobrir que era amanhã
escolhi o avatar antes de aprender o jogo
arrumei a cama e voltei a deitar
dei um apelido a um eletrodoméstico
perdi a coragem de experimentar um prato novo
me arrependi de não pedir a sobremesa
fiquei acordado só para terminar um capítulo
peguei um elevador para descer apenas um andar
parei de andar para responder uma mensagem
me despedi e segui pelo mesmo caminho da outra pessoa
cheguei com comida e virei o favorito da turma
fiz um plano detalhado e improvisei tudo
levei lanche demais para um passeio
levei lanche de menos para um passeio
li instruções depois de dar errado
salvei um contato com um apelido que depois esqueci
esqueci uma sacola reutilizável em casa
confundi um número com uma letra numa senha
vi uma imagem numa nuvem e tentei mostrar a todos
fiz um som para explicar um defeito no carro
balancei um objeto para ver se ele voltava a funcionar
torci por um personagem secundário mais que pelo principal
demorei para reconhecer alguém de visual novo
fiquei com vontade de viajar vendo uma foto
organizei os livros e parei para reler um deles
limpei o histórico por estar bagunçado
abri um mapa para olhar uma cidade aleatória
reparei num detalhe só depois de rever um filme
ganhei um jogo sem perceber que tinha vencido
misturei dois provérbios numa frase
levei uma caneta reserva e esqueci o papel
ficou procurando o controle que estava no sofá
abri um pacote "para dividir" e comi sozinho`);
neverLast[48] = "fiquei procurando o controle que estava no sofá";
await save("nhie", [...never, ...neverMore, ...neverLast].map((text) => `Eu nunca ${text}.`), 150);

const choices = lines(`viajar de trem|viajar de barco
praia vazia|cachoeira tranquila
frio com cobertor|calor com piscina
pizza de massa fina|pizza de massa grossa
café da manhã caprichado|jantar especial
filme no cinema|filme em casa
livro de papel|livro digital
mensagem de texto|mensagem de voz
uma casa na montanha|uma casa perto do mar
aprender culinária|aprender fotografia
andar de bicicleta|caminhar no parque
uma noite de jogos|uma tarde de piquenique
bolo de chocolate|bolo de cenoura
suco de laranja|suco de maracujá
uma viagem planejada|uma viagem improvisada
um jardim florido|uma horta de temperos
cozinhar em casa|conhecer um restaurante
acordar cedo|dormir tarde
visitar um museu|visitar um aquário
montar um quebra-cabeça|jogar cartas
ter muita organização|ter muita criatividade
aprender astronomia|aprender oceanografia
explorar uma cidade histórica|explorar uma trilha sinalizada
desenhar no papel|desenhar no tablet
ter uma biblioteca|ter uma sala de cinema
comida bem apimentada|comida bem suave
um show ao ar livre|uma peça de teatro
um dia sem trânsito|um dia sem filas
férias longas em um lugar|férias curtas em vários lugares
visitar o passado|conhecer o futuro
um robô faxineiro|um robô cozinheiro
uma mochila que não pesa|um celular que nunca descarrega
decorar nomes facilmente|decorar caminhos facilmente
falar com animais|entender todas as línguas
viajar ao espaço|explorar o fundo do mar
ser ótimo em esportes|ser ótimo em música
um almoço com a família|um encontro com amigos
aprender a nadar|aprender a patinar
comédia|aventura
um gato tranquilo|um cachorro brincalhão
uma varanda grande|uma cozinha grande
sorvete no copinho|sorvete na casquinha
pipoca salgada|pipoca doce
pão de queijo|coxinha
açaí com banana|salada de frutas
um pôr do sol|um nascer do sol
um domingo chuvoso|um sábado ensolarado
fazer cerâmica|fazer jardinagem
ter memória excelente|ter concentração excelente
dirigir com calma|ir de transporte público confortável`);
const choicesMore = lines(`uma rede na varanda|uma poltrona na sala
um mapa antigo|um telescópio moderno
um festival de comida|uma feira de livros
fazer um curso presencial|fazer um curso em casa
um relógio de parede|um relógio de pulso
um quarto colorido|um quarto minimalista
um mercado de rua|um mercado coberto
um castelo histórico|um observatório astronômico
uma câmera instantânea|uma câmera de ação
uma mesa de pingue-pongue|uma mesa de sinuca
comprar ingredientes frescos|ter uma horta em casa
um chocolate amargo|um chocolate ao leite
aprender primeiros socorros|aprender orientação por mapas
construir uma maquete|programar um jogo simples
um passeio de teleférico|um passeio de trem turístico
ter uma coleção de pedras|ter uma coleção de cartões-postais
um banho morno|um banho fresco
fazer uma caminhada curta todo dia|fazer uma caminhada longa no fim de semana
um sofá gigante|uma cama gigante
uma tarde sem notificações|uma manhã sem despertador
escrever uma história|ilustrar uma história
um livro de mistério|um livro de fantasia
um cachorro-quente|um hambúrguer caseiro
uma tapioca salgada|uma tapioca doce
arroz soltinho|risoto cremoso
trabalhar com plantas|trabalhar com animais
conhecer uma ilha|conhecer um deserto
uma noite estrelada|uma noite de lua cheia
um lago calmo|um rio de águas claras
um tênis confortável|uma mochila resistente
uma agenda de papel|uma agenda no celular
um feriado na segunda|um feriado na sexta
aprender xadrez|aprender dominó
um sapato que não molha|um guarda-chuva que não vira
uma festa pequena|uma confraternização grande
receber uma carta|receber um desenho
ganhar uma receita de família|ganhar um álbum de fotos
aprender a fazer pão|aprender a fazer queijo
um cinema com poltronas confortáveis|um cinema com som perfeito
ver neve|ver uma aurora polar
um museu de ciência|um museu de arte
uma rua cheia de árvores|uma praça com fontes
uma janela para o jardim|uma janela para a cidade
um café com vista|um almoço com companhia
aprender um truque de mágica|aprender malabarismo
montar um móvel|consertar uma bicicleta
ter muita paciência|ter muita coragem
fazer um desenho engraçado|escrever um bilhete bonito
ouvir uma história real|inventar uma aventura
um dia para descansar|um dia para explorar`);
await save("wyr", [...choices, ...choicesMore].map((line) => { const options = line.split("|"); return { question: `Você prefere ${options[0]} ou ${options[1]}?`, options }; }), 100);

const habits = lines(`esquecer o próprio guarda-chuva
levar lanches para todo mundo
chegar cedo e esperar sozinho
virar amigo de um gato na rua
contar uma história com muitos detalhes
rir antes de terminar a própria piada
organizar uma viagem em uma planilha
encontrar um atalho no mapa
salvar o grupo com uma ideia simples
criar um apelido que pega
mandar um áudio muito comprido
responder só com figurinhas
vencer um jogo na primeira tentativa
aprender uma receita vendo uma única vez
lembrar o aniversário de todo mundo
perder o celular dentro da própria bolsa
começar uma coleção inesperada
fazer amizade numa fila
adotar uma planta dramática
assistir a todos os créditos de um filme
escolher o restaurante da turma
fazer um desenho no guardanapo
decorar uma fala engraçada de filme
levar um casaco mesmo no calor
trazer sobremesa sem ninguém pedir
trocar os nomes dos personagens
ser o primeiro a testar um aplicativo
resolver um quebra-cabeça difícil
achar uma moeda no caminho
comprar um presente com muita antecedência
esquecer a comida no micro-ondas
fazer propaganda de um produto aleatório
inventar um esporte de sala
tirar vinte fotos da mesma paisagem
lembrar um detalhe de uma conversa antiga
reunir todo mundo para uma foto
conseguir dormir numa viagem curta
marcar um passeio para ver o nascer do sol
abrir um clube de leitura
iniciar uma horta na varanda
consertar algo com criatividade
ser escolhido para explicar as regras
pedir a receita do restaurante
criar um trocadilho sem querer
encontrar uma música que combina com o dia
inventar uma sobremesa na hora
esquecer a senha recém-criada
guardar um ingresso de lembrança
aprender o nome de todos os vizinhos
transformar uma reunião em brincadeira`);
const habitsMore = lines(`aparecer com um corte de cabelo surpresa
ganhar uma partida sem perceber
reconhecer um lugar por uma única foto
escrever um bilhete engraçado
ficar com o último pedaço de bolo
desenhar um mapa para explicar o caminho
dar nome a um objeto da casa
coordenar uma festa surpresa
aprender a assobiar só por desafio
rever um filme para mostrar um detalhe
ser o guia informal da cidade
levar uma mochila com tudo que pode precisar
montar um móvel sem sobrar parafuso
encontrar o controle remoto perdido
notar que alguém mudou os óculos
fazer uma lista de lugares para visitar
ter uma história para cada assunto
decorar a tabela de um campeonato
criar um jogo com papel e caneta
trocar o toque do celular por diversão
fazer pipoca para uma única pessoa
conhecer o atalho do teclado que ninguém sabia
montar um quebra-cabeça enorme
ficar empolgado com uma caneta nova
guardar embalagens bonitas
pensar numa solução durante o banho
comprar frutas demais numa feira
planejar férias por meses
aprender a fazer origami
ser o fotógrafo oficial da turma
ter uma lanterna na mochila
fazer amizade com o atendente da padaria
achar uma nuvem parecida com um animal
escolher o mesmo sabor de sorvete sempre
experimentar o sabor de sorvete mais diferente
organizar uma noite temática
guardar as melhores figurinhas
contar a mesma história de outro ângulo
inventar uma palavra nova
ser o primeiro a notar um arco-íris
trazer um jogo de tabuleiro para o encontro
ler uma placa em voz alta sem perceber
visitar um museu e esquecer a hora
dar uma dica que resolve a rodada
fazer um lanche com o que sobrou
comemorar um pequeno progresso
criar uma playlist para limpar a casa
escolher um passeio gratuito muito bom
levar água extra para um passeio
ficar até o final para ajudar a arrumar`);
await save("paranoia", [...habits, ...habitsMore].map((text) => `Quem é mais provável de ${text}?`), 100);

const wordsByCategory = {
  animais: "capivara girafa elefante jacaré tartaruga borboleta joaninha formiga abelha golfinho baleia tubarão pinguim coruja tucano".split(" "),
  frutas: "abacaxi banana laranja maçã uva melancia melão mamão goiaba manga acerola caju jabuticaba pitanga morango".split(" "),
  cozinha: "panela frigideira escumadeira concha peneira escorredor liquidificador batedeira espátula garfo colher faca prato copo xícara".split(" "),
  escola: "caderno lápis borracha apontador régua compasso esquadro mochila estojo cartolina tesoura cola livro dicionário lousa".split(" "),
  natureza: "montanha floresta cachoeira oceano deserto savana pântano manguezal caverna vulcão ilha península lago riacho geleira".split(" "),
  profissoes: "professor médico enfermeiro bombeiro cozinheiro padeiro pedreiro carpinteiro eletricista jardineiro dentista veterinário arquiteto fotógrafo bibliotecário".split(" "),
  esportes: "futebol basquete vôlei tênis natação atletismo ciclismo judô caratê esgrima ginástica handebol surfe skate remo".split(" "),
  tecnologia: "computador teclado monitor impressora roteador servidor aplicativo navegador processador memória bateria carregador antena satélite algoritmo".split(" "),
  casa: "sofá poltrona cadeira mesa estante armário guarda-roupa cama travesseiro cobertor cortina tapete espelho abajur ventilador".split(" "),
  transporte: "bicicleta motocicleta automóvel ônibus caminhão trem metrô bonde avião helicóptero foguete navio barco canoa submarino".split(" "),
  musica: "violão guitarra piano flauta trompete saxofone clarinete violino violoncelo harpa bateria-musical pandeiro tambor sanfona cavaquinho".split(" "),
  corpo: "cabeça ombro cotovelo punho mão dedo unha pescoço joelho tornozelo calcanhar orelha nariz bochecha sobrancelha".split(" "),
  roupas: "camiseta camisa calça bermuda saia vestido casaco jaqueta blusa colete cachecol luva chapéu boné pijama".split(" "),
  ferramentas: "martelo serrote alicate chave-de-fenda furadeira parafuso prego trena nível lixa pincel rolo espátula-de-pintura grampo formão".split(" "),
  ceu: "estrela planeta cometa asteroide meteoro galáxia nebulosa constelação lua sol eclipse aurora arco-íris nuvem tempestade".split(" "),
  legumes: "cenoura beterraba batata mandioca abóbora abobrinha berinjela pepino tomate pimentão quiabo chuchu rabanete nabo inhame".split(" "),
  cidades: "Recife Salvador Fortaleza Manaus Belém Natal Maceió Aracaju Curitiba Florianópolis Vitória Goiânia Cuiabá Macapá Teresina".split(" "),
  brincadeiras: "amarelinha esconde-esconde pega-pega dominó xadrez damas peteca boliche pião bilboquê bambolê ioiô pipa quebra-cabeça mímica".split(" "),
  lugares: "biblioteca padaria farmácia hospital mercado museu teatro cinema parque praça aeroporto rodoviária restaurante hotel estádio".split(" "),
  qualidades: "paciência coragem alegria gentileza honestidade criatividade curiosidade lealdade humildade respeito generosidade equilíbrio serenidade empatia perseverança".split(" "),
};
const words = Object.entries(wordsByCategory).flatMap(([category, names]) => names.map((word) => ({ word, category })));
await save("words", words, 300);

// Dicas próprias: charadas descritivas, com respostas objetivas.
const riddles = lines(`teclado|Tenho teclas e espaço, mas não abro portas nem sou um quarto.|⌨️🔤
relógio|Tenho ponteiros e marco a passagem do tempo sem caminhar.|🕒⏳
guarda-chuva|Abro minha copa quando a chuva cai e fecho quando o céu melhora.|☔🌧️
espelho|Mostro seu rosto sem guardar sua fotografia.|🪞🙂
livro|Tenho páginas e posso levar você longe sem sair do lugar.|📖🌍
lápis|Fico menor cada vez que deixo uma ideia no papel.|✏️📄
borracha|Trabalho melhor apagando os rastros de um lápis.|🧽✏️
tesoura|Tenho duas lâminas e corto papel sem ser uma faca.|✂️📄
geladeira|Guardo comida e mantenho o frio mesmo no verão.|🧊🥛
forno|Aqueço alimentos dentro de uma caixa sem ser micro-ondas.|🔥🍞
ventilador|Giro minhas pás para mandar o ar passear.|🌀💨
travesseiro|Minha missão é apoiar sua cabeça na hora de dormir.|🛏️😴
escada|Tenho degraus para levar você de um nível a outro.|🪜⬆️
elevador|Viajo entre andares sem precisar de degraus.|🏢↕️
janela|Deixo a luz entrar e mostro o lado de fora pela parede.|🪟☀️
porta|Tenho maçaneta e controlo a passagem entre ambientes.|🚪🔑
chave|Giro na fechadura para abrir o que está trancado.|🔑🔒
cadeado|Sou uma trava portátil que costuma abraçar uma corrente.|🔒⛓️
mochila|Levo seus objetos nas costas e costumo ter alças.|🎒📚
mala|Viajo com suas roupas e às vezes tenho rodinhas.|🧳✈️
bicicleta|Tenho duas rodas, pedais e não preciso de combustível.|🚲🦵
barco|Flutuo e transporto pessoas pela água.|🚤🌊
avião|Tenho asas e levo passageiros pelo céu.|✈️☁️
trem|Ando sobre trilhos e carrego vagões.|🚆🛤️
ônibus|Levo muitos passageiros pelas ruas e paro em pontos.|🚌🚏
semáforo|Uso três cores para organizar o trânsito.|🚦🚗
mapa|Represento lugares e ajudo a encontrar caminhos.|🗺️📍
bússola|Minha agulha ajuda a descobrir onde fica o norte.|🧭⬆️
telescópio|Faço objetos distantes do céu parecerem mais próximos.|🔭🌟
microscópio|Revelo detalhes tão pequenos que seus olhos não enxergam sozinhos.|🔬🦠
termômetro|Meço a temperatura e posso ajudar a conferir uma febre.|🌡️🤒
balança|Comparo massas e digo quanto algo pesa no uso cotidiano.|⚖️📦
lanterna|Guardo uma luz portátil para enfrentar o escuro.|🔦🌑
vela|Ilumino enquanto minha cera vai diminuindo.|🕯️🔥
fósforo|Uma raspada na caixa pode acender minha pequena cabeça.|🔥📦
escova de dentes|Tenho cerdas e ajudo a limpar seu sorriso.|🪥😁
pente|Tenho dentes, mas só organizo cabelos.|💇🦷
sabonete|Com água e movimento, viro espuma para ajudar na limpeza.|🧼🫧
toalha|Fico molhada quando deixo seu corpo seco.|🛁🧺
esponja|Absorvo água e ajudo a lavar a louça.|🧽🍽️
vassoura|Empurro a sujeira do chão com minhas cerdas.|🧹🏠
rodo|Minha faixa de borracha empurra a água do piso.|🧹💧
balde|Carrego líquidos com uma alça e uma boca aberta.|🪣💦
regador|Levo água às plantas com um bico de pequenos furos.|🪴🚿
vaso|Sou a casa de uma planta, com terra dentro de mim.|🪴🏺
semente|Posso virar uma planta quando encontro condições para germinar.|🌱🫘
flor|Posso ter pétalas coloridas e atrair polinizadores.|🌸🐝
raiz|Costumo viver no solo e absorvo água para a planta.|🌳⬇️
cacto|Guardo água e muitas vezes uso espinhos como proteção.|🌵💧
girassol|Minha flor grande lembra um sol amarelo.|🌻☀️
abelha|Visito flores e algumas de nós produzem mel.|🐝🍯
borboleta|Antes das asas coloridas, passei pela fase de lagarta.|🦋🐛
formiga|Sou pequena e vivo em colônias que podem ter rainha.|🐜👑
aranha|Tenho oito pernas e muitas de nós tecemos fios de seda.|🕷️🕸️
joaninha|Sou um besouro conhecido pelas pintinhas no corpo.|🐞⚫
caracol|Ando devagar e levo uma concha nas costas.|🐌🏠
tartaruga|Sou um réptil protegido por um casco.|🐢🛡️
pinguim|Sou ave, nado muito bem e minhas asas não servem para voar.|🐧❄️
coruja|Sou uma ave famosa por grandes olhos e hábitos noturnos.|🦉🌙
tucano|Sou uma ave conhecida pelo bico grande e colorido.|🐦🌈
girafa|Meu pescoço comprido ajuda a alcançar folhas altas.|🦒🌳
elefante|Minha tromba funciona como nariz e ferramenta.|🐘💦
zebra|Meu corpo tem listras pretas e brancas.|🦓⚫
canguru|Sou um marsupial famoso por saltar e carregar filhotes numa bolsa.|🦘👶
camelo|Minhas corcovas guardam gordura, não reservatórios de água.|🐪🏜️
golfinho|Sou mamífero marinho e uso sons para me orientar.|🐬🌊
baleia|Sou um grande mamífero que vive na água e respira ar.|🐋💨
polvo|Tenho oito braços e posso liberar tinta para fugir.|🐙🖋️
caranguejo|Tenho pinças e muitos de nós andamos de lado.|🦀↔️
cavalo-marinho|Sou peixe, mas minha cabeça lembra um cavalo.|🐴🌊
abacaxi|Uso uma coroa de folhas sem ser rei.|🍍👑
banana|Sou uma fruta comprida, curva e com casca que se abre em tiras.|🍌〰️
melancia|Costumo ter casca verde e muita polpa vermelha cheia de água.|🍉💧
morango|Sou pequeno, vermelho quando maduro e tenho pontinhos na superfície.|🍓🔴
uva|Cresço em cachos e posso ser verde ou roxa.|🍇🟣
laranja|Sou uma fruta cítrica famosa pelo suco e pela cor do meu nome.|🍊🥤
limão|Sou cítrico e azedinho; apareço em limonadas.|🍋🥤
coco|Tenho casca resistente e posso guardar água por dentro.|🥥💦
milho|Meus grãos se organizam numa espiga.|🌽🟡
pipoca|Eu era um grão de milho antes de estourar com o calor.|🍿🔥
pão|Costumo levar farinha e posso crescer com fermento.|🍞🌾
queijo|Sou feito a partir do leite e tenho muitos tipos.|🧀🥛
sorvete|Sou uma sobremesa congelada que pode vir na casquinha.|🍦❄️
chocolate|O cacau é um ingrediente fundamental do que sou.|🍫🌰
café|Posso ser uma bebida escura feita de grãos torrados.|☕🫘
violão|Tenho cordas e uma caixa acústica; apareço muito nas rodas de música.|🎸🎶
piano|Tenho teclas pretas e brancas e cordas percutidas internamente.|🎹⚫
flauta|Sou um instrumento de sopro com furos para mudar as notas.|🪈💨
tambor|Meu som aparece quando batem na minha membrana.|🥁👋
sanfona|Meu fole abre e fecha enquanto produzo música.|🪗↔️
bola|Sou redonda e apareço em muitos esportes.|⚽🏀
raquete|Ajudo a rebater uma bola em esportes como o tênis.|🎾🏸
troféu|Costumo marcar uma conquista numa competição.|🏆🎉
medalha|Posso ser de ouro, prata ou bronze numa premiação.|🥇🎖️
apito|Produzo um som agudo quando alguém sopra.|📣💨
calendário|Organizo dias, semanas e meses.|📅🗓️
envelope|Protejo uma carta antes de ela chegar ao destino.|✉️📬
selo|Fico colado na correspondência para indicar o pagamento postal.|✉️🏷️
fotografia|Congelo um momento em uma imagem.|📸🖼️
quebra-cabeça|Preciso juntar peças para revelar uma imagem completa.|🧩🖼️`)
  .map((line) => { const [answer, question, emoji] = line.split("|"); return { question, answer, emoji }; });
await save("riddle", riddles, 100);
await save("emoji", riddles.map(({ answer, emoji }) => ({ prompt: emoji, answer })), 100);

await save("compliment", compliments, 100);
await save("advice", advice, 100);
await save("pickup", pickup, 100);
const jokes = lines(`Meu despertador e eu temos um relacionamento complicado: ele chama, eu ignoro.
Comprei um livro sobre antigravidade. Está difícil largar.
Meu computador pediu férias. Disse que estava cheio de trabalho acumulado na área de trabalho.
O lápis terminou com a borracha. Ela vivia apagando o passado dele.
O relógio ficou nervoso na reunião. Estavam cobrando muito tempo dele.
Minha geladeira é a única que acende quando me vê de madrugada.
Fui organizar minhas ideias. Perdi a caixa onde ia guardar.
O elevador virou conselheiro: toda conversa dele tem altos e baixos.
A escada não discute. Prefere subir o nível.
Minha planta me pediu espaço. Troquei o vaso.
O calendário anda popular: está cheio de encontros marcados.
O tomate foi tirar férias e voltou como molho de praia.
O pão foi ao psicólogo porque se sentia muito pressionado na torradeira.
A tesoura foi elogiada no trabalho: tinha um talento cortante.
A vassoura largou tudo e disse que precisava varrer novos horizontes.
O espelho nunca guarda segredo: entrega tudo na cara.
Meu sofá acredita no meu potencial de ficar deitado.
O guarda-chuva se acha artista: só abre o espetáculo quando chove.
A mochila virou atleta: vivia carregando o time nas costas.
O queijo não conta piada. Tem medo de virar uma graça ralada.
A bicicleta caiu porque estava cansada de duas rodas de conversa.
O café chegou atrasado porque foi passar primeiro.
O travesseiro é meu melhor orientador: sempre apoia minhas ideias.
A bateria entrou na terapia porque todo mundo descarregava nela.
O mapa ficou triste porque ninguém seguia suas indicações.
O chinelo ganhou uma medalha por acompanhar todos os meus passos.
A pipoca ficou famosa depois de estourar na internet.
O ventilador perdeu a discussão porque só sabia enrolar.
A caneta pediu promoção: estava escrevendo a história da empresa.
O teclado brigou com o rato porque ele clicava em tudo.
O computador foi ao médico porque estava com muitas janelas abertas no frio.
Minha agenda reclamou que eu só apareço para marcar compromisso.
O semáforo disse que precisava de um sinal para seguir em frente.
O cacto não abraça, mas mantém uma amizade cheia de pontas interessantes.
A nuvem foi promovida porque tinha potencial para crescer no céu.
O livro de matemática ficou triste: só falavam dos problemas dele.
O zero disse ao oito: belo cinto!
O peixe não usa computador porque tem medo da rede.
A cebola entrou no teatro e todo mundo chorou.
O sapato começou uma banda para encontrar o próprio ritmo de passos.
O armário é reservado: guarda muita coisa para si.
A porta tirou nota boa porque sabia abrir oportunidades.
Meu celular tem memória. Pena que eu não lembro onde deixei.
O carregador se acha motivador: vive dando energia aos outros.
O espaguete foi ao salão só para fazer as pontas.
A panela de pressão precisava desabafar.
O abacaxi chegou de coroa e ninguém discutiu quem era o rei da feira.
O limão fez uma palestra sobre tirar proveito das situações azedas.
A laranja foi ao banco buscar um extrato.
O milho entrou no cinema e saiu estourado de sucesso.
O tênis terminou a corrida dizendo que tinha chegado ao cadarço final.
A almofada não julga ninguém. Só quer deixar o ambiente confortável.
O pão de queijo abriu uma empresa que já nasceu quentinha.
O dominó ficou ofendido: disseram que ele era uma peça fácil.
O xadrez contratou segurança porque o rei vivia ameaçado.
O quebra-cabeça pediu silêncio porque estava tentando se recompor.
O relógio digital não aponta culpados.
A bússola só aceita conversa que tenha um norte.
O trem perdeu a paciência porque tiraram ele dos trilhos.
O barco terminou a reunião dizendo: vamos remar para o mesmo lado.
A bicicleta abriu um negócio de duas rodas e um sonho.
O telescópio só faz planos de longo alcance.
O microscópio valoriza as pequenas conquistas.
A lanterna não tinha solução, mas pelo menos iluminou o problema.
A vela saiu mais cedo da festa porque estava se acabando.
A esponja absorveu muito conhecimento no curso de limpeza.
O sabonete é diplomata: sempre tenta deixar tudo limpo entre as partes.
A toalha foi ao treino e saiu encharcada de experiência.
O balde se recusou a guardar rancor: já estava cheio.
O regador disse à planta: estou investindo no seu crescimento.
A semente tem um plano de carreira de longo prazo.
O girassol tirou o dia para recarregar as pétalas.
A formiga pediu trabalho em equipe. Veio a colônia inteira.
A joaninha foi conferir as pintinhas na lista de presença.
O caracol saiu cedo para não se atrasar na próxima semana.
A tartaruga disse que seu escritório era em casa.
O pinguim preferiu nadar porque o voo dele foi cancelado pela natureza.
A coruja virou supervisora do turno da noite.
A girafa não se mete em conversa baixa.
O elefante foi elogiado por ter um bom faro para oportunidades.
A zebra foi à reunião já com a roupa de listras da firma.
O canguru levou o filho ao trabalho na própria bolsa.
O camelo foi viajar e não precisou despachar as corcovas.
O golfinho achou a reunião muito profunda.
O polvo pediu oito cópias do contrato para assinar tudo de uma vez.
O caranguejo resolveu o problema por um caminho lateral.
A banana deu uma escorregada no discurso.
A melancia chegou hidratada para o verão.
O morango se apresentou como uma fruta cheia de pontinhos de vista.
A uva abriu uma empresa em cacho.
O coco disse que era fechado por fora, mas tinha conteúdo.
O sorvete pediu pressa: estava se derretendo de ansiedade.
O chocolate ficou de mau humor porque levaram tudo ao leite da letra.
O violão chegou na conversa já puxando uma corda.
O piano respeita todos os tons da discussão.
A flauta prefere resolver tudo no sopro da inspiração.
O tambor foi chamado porque a equipe precisava de ritmo.
A sanfona vive um relacionamento de vai e volta.
A bola disse que o importante era continuar rolando.
O troféu ficou humilde: sabia que o esforço tinha sido dos outros.`);
await save("joke", jokes, 100);

const facts = {
  geografia: lines(`Qual é a capital do Brasil?|Brasília|Recife|Salvador|Manaus
Qual é a capital da Bahia?|Salvador|Fortaleza|Natal|Recife
Qual é a capital de Pernambuco?|Recife|Maceió|Aracaju|Teresina
Qual é a capital do Amazonas?|Manaus|Belém|Macapá|Rio Branco
Qual é a capital do Paraná?|Curitiba|Florianópolis|Porto Alegre|Vitória
Qual é a capital da França?|Paris|Roma|Berlim|Madri
Qual é a capital de Portugal?|Lisboa|Porto|Coimbra|Braga
Qual é a capital do Japão?|Tóquio|Osaka|Kyoto|Nagoya
Qual é o maior oceano da Terra?|Pacífico|Atlântico|Índico|Ártico
Em qual continente fica o Egito?|África|Europa|Oceania|América`),
  historia: lines(`Em que ano foi proclamada a República no Brasil?|1889|1822|1500|1930
Em que ano foi declarada a independência do Brasil?|1822|1889|1789|1922
Em que ano terminou a Segunda Guerra Mundial?|1945|1918|1939|1969
Em que ano aconteceu a primeira chegada humana à Lua?|1969|1957|1975|1984
Qual civilização construiu as pirâmides de Gizé?|Egípcia|Romana|Asteca|Viking
Qual cidade foi soterrada pela erupção do Vesúvio em 79?|Pompeia|Atenas|Cartago|Esparta
Qual país teve uma revolução iniciada em 1789?|França|Portugal|Canadá|Japão
Qual foi a primeira capital do Brasil colonial?|Salvador|Rio de Janeiro|Brasília|Recife
Quem assinou a Lei Áurea em 1888?|Princesa Isabel|Maria Quitéria|Anita Garibaldi|Chiquinha Gonzaga
Quem liderou a Inconfidência e ficou conhecido como Tiradentes?|Joaquim José da Silva Xavier|Dom Pedro I|Deodoro da Fonseca|José Bonifácio`),
  tecnologia: lines(`O que significa a sigla CPU?|Unidade central de processamento|Memória de vídeo|Fonte de energia|Disco removível
Qual componente armazena dados temporários de programas em execução?|RAM|Gabinete|Teclado|Monitor
Qual linguagem usa tags como <p> para estruturar páginas?|HTML|SQL|Python|C
Qual linguagem é usada para definir estilos de páginas web?|CSS|SQL|Bash|C
Qual dispositivo encaminha tráfego entre redes?|Roteador|Teclado|Projetor|Scanner
Qual símbolo aparece em endereços de e-mail?|@|%|&|#
O que um navegador web faz?|Abre páginas da internet|Recarrega baterias|Imprime plástico|Mede temperatura
Qual destas unidades é maior?|Gigabyte|Megabyte|Kilobyte|Byte
Qual destes é um sistema operacional?|Linux|HTML|JPEG|USB
Qual formato é usado para imagens com compressão sem perdas?|PNG|MP3|WAV|TXT`),
  cultura: lines(`Qual prato é tradicionalmente feito com feijão e carnes?|Feijoada|Risoto|Sushi|Lasanha
Qual dança é muito associada ao frevo pernambucano?|Frevo|Valsa|Tango|Balé clássico
Qual instrumento pequeno de cordas é comum no samba?|Cavaquinho|Oboé|Trombone|Violoncelo
Qual festa brasileira costuma ter quadrilha e bandeirinhas?|Festa junina|Réveillon|Páscoa|Dia do Trabalho
Qual personagem do folclore tem uma perna só?|Saci|Curupira|Iara|Boitatá
Qual personagem do folclore é conhecido pelos pés virados para trás?|Curupira|Saci|Boto|Cuca
Qual alimento é a base da tapioca?|Mandioca|Trigo|Arroz|Aveia
Qual cidade é conhecida pelo Cristo Redentor?|Rio de Janeiro|Curitiba|Belém|Goiânia
Qual destes é um ritmo de origem brasileira?|Samba|Tango|Flamenco|Polca
Qual escritora criou O Sítio do Picapau Amarelo? (atenção à pergunta)|Nenhuma: foi Monteiro Lobato|Clarice Lispector|Cecília Meireles|Rachel de Queiroz`),
  filmes: lines(`Quem é o brinquedo cowboy de Toy Story?|Woody|Buzz|Rex|Slinky
Qual é o nome do leão protagonista de O Rei Leão?|Simba|Mufasa|Scar|Timon
Qual filme tem um ogro verde como protagonista?|Shrek|Up|Carros|Procurando Nemo
Quem é o pai do peixe Nemo?|Marlin|Bruce|Nigel|Gill
Qual personagem diz ser um patrulheiro espacial em Toy Story?|Buzz Lightyear|Woody|Rex|Sr. Cabeça de Batata
Qual filme da Pixar tem uma casa erguida por balões?|Up|Ratatouille|Vida de Inseto|Os Incríveis
Qual animal é o protagonista Remy de Ratatouille?|Rato|Gato|Cachorro|Coelho
Qual família de heróis protagoniza Os Incríveis?|Família Pêra|Família Adams|Família Jetson|Família Flintstone
Qual personagem de Frozen tem poderes de gelo?|Elsa|Anna|Kristoff|Sven
Qual é o nome do robô coletor de lixo da Pixar?|WALL-E|Baymax|R2-D2|C-3PO`),
  animes: lines(`Qual é o sobrenome de Naruto?|Uzumaki|Uchiha|Hyuga|Nara
Qual é o nome do protagonista de One Piece?|Monkey D. Luffy|Roronoa Zoro|Sanji|Usopp
Qual criatura é parceira de Ash no início de Pokémon?|Pikachu|Eevee|Meowth|Psyduck
Qual personagem de Dragon Ball é um príncipe saiyajin?|Vegeta|Kuririn|Yamcha|Tenshinhan
Qual é o sonho principal de Luffy?|Ser o Rei dos Piratas|Ser Hokage|Ser astronauta|Ser detetive
Qual anime tem um caderno que causa mortes quando nomes são escritos nele?|Death Note|Haikyuu|K-On|Yuru Camp
Qual esporte é central em Haikyuu?|Vôlei|Futebol|Beisebol|Basquete
Qual é o nome do irmão de Edward Elric?|Alphonse|Roy|Maes|Ling
Qual personagem usa o chapéu de palha em One Piece?|Luffy|Shanks|Mihawk|Buggy
Qual é o nome do protagonista de Dragon Ball?|Goku|Freeza|Piccolo|Bills`),
  futebol: lines(`Quantos jogadores cada time tem em campo no início de uma partida oficial de futebol?|11|9|10|12
Quanto dura o tempo regulamentar de uma partida adulta de futebol, sem acréscimos?|90 minutos|60 minutos|80 minutos|100 minutos
Qual cartão determina a expulsão no futebol?|Vermelho|Amarelo|Verde|Azul
Quantos tempos regulamentares há numa partida adulta de futebol?|2|3|4|1
Qual parte do corpo o goleiro pode usar dentro da própria área para defender?|Mãos|Somente cabeça|Somente pés|Somente ombros
Em qual país aconteceu a Copa do Mundo masculina de 2014?|Brasil|Rússia|África do Sul|Alemanha
Qual seleção venceu a Copa do Mundo masculina de 2002?|Brasil|Alemanha|França|Itália
Qual país sediou a primeira Copa do Mundo masculina em 1930?|Uruguai|Brasil|Itália|França
Qual jogada reinicia a partida depois de a bola sair pela linha lateral?|Arremesso lateral|Pênalti|Escanteio|Tiro de meta
Qual cobrança é realizada da marca penal após uma infração punível com pênalti?|Pênalti|Lateral|Bola ao chão|Tiro de meta`),
  freefire: lines(`Em Free Fire, o que significa sobreviver até o final de uma partida battle royale?|Buscar ser o último sobrevivente|Marcar gols|Completar voltas de corrida|Construir uma cidade
Qual expressão é associada à vitória em Free Fire?|BOOYAH|Xeque-mate|Touchdown|Strike
Qual empresa publica Free Fire?|Garena|Nintendo|SEGA|Valve
Em Free Fire, qual item costuma ajudar a recuperar vida?|Kit médico|Volante|Régua|Bússola escolar
Em Free Fire, qual equipamento ajuda a proteger a cabeça?|Capacete|Mochila|Panela|Prancha
Em Free Fire, o que é jogar em dupla?|Jogar em equipe de dois|Jogar sem som|Jogar só de madrugada|Jogar sem itens
Em jogos como Free Fire, o que significa loot?|Itens coletáveis na partida|Tela de login|Velocidade da internet|Nome do controle
Em Free Fire, qual gênero descreve o modo de sobreviver até restar um vencedor?|Battle royale|Jogo de palavras|Simulador de fazenda|Quebra-cabeça
Em Free Fire, o que um colete ajuda a fazer?|Reduzir danos recebidos|Aumentar a bateria do celular|Trocar o idioma|Criar um clã automaticamente
Qual versão de Free Fire foi lançada com foco em experiência gráfica aprimorada?|Free Fire MAX|Free Fire Kart|Free Fire Chess|Free Fire Farm`),
  gerais: lines(`Quantos lados tem um hexágono?|6|5|7|8
Qual planeta é conhecido como planeta vermelho?|Marte|Vênus|Júpiter|Netuno
Qual é a fórmula química da água?|H2O|CO2|O2|NaCl
Quantos minutos há em uma hora?|60|30|100|24
Qual órgão bombeia o sangue pelo corpo humano?|Coração|Pulmão|Estômago|Rim
Qual gás as plantas absorvem na fotossíntese?|Dióxido de carbono|Hélio|Hidrogênio|Neônio
Qual é o satélite natural da Terra?|Lua|Marte|Sol|Vênus
Quantas patas tem uma aranha?|8|6|10|4
Qual é o maior animal vivo conhecido?|Baleia-azul|Elefante-africano|Girafa|Tubarão-branco
Qual destes animais é um mamífero?|Golfinho|Jacaré|Sardinha|Sapo`),
};
facts.cultura[9] = "Quem criou O Sítio do Picapau Amarelo?|Monteiro Lobato|Machado de Assis|José de Alencar|Carlos Drummond de Andrade";
const quiz = Object.entries(facts).flatMap(([category, rows]) => rows.map((line) => {
  const [question, answer, ...wrong] = line.split("|"); return { question, category, options: [answer, ...wrong], answer: 0 };
}));
for (let number = 1; number <= 70; number++) {
  for (const operation of ["soma", "subtracao", "multiplicacao"]) {
    const a = number + 7; const b = number % 9 + 2;
    const answer = operation === "soma" ? a + b : operation === "subtracao" ? a - b : a * b;
    const symbol = operation === "soma" ? "+" : operation === "subtracao" ? "−" : "×";
    quiz.push({ category: "matematica", question: `Quanto é ${a} ${symbol} ${b}?`, options: [String(answer), String(answer + 1), String(answer + 3), String(answer - 2)], answer: 0 });
  }
}
await save("quiz", quiz, 300);
