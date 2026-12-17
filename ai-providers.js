/**
 * Living Survivors AI - ai-providers.js
 * Modulo unificado de chamadas para APIs de IA generativa (Gemini, Groq, Ollama, OpenAI)
 * Integrado com a Campanha de 2 Atos da Clarice (12 anos):
 *   - Ato I (Surpresa Preservada): Clarice pede socorro na casa distante em Irvington (102.2 MHz)
 *     SEM revelar ainda que precisara resgatar os pais em Louisville!
 *   - Ato II (Na Casa em Irvington -> Louisville): Ao chegar na casa, ela avisa que o pai (Guilherme, chamado carinhosamente de Gui) e
 *     ex-soldado do Exercito e guardou livros e fitas VHS no armario p/ treinar habilidades, revela
 *     que os pais estao presos no 27o andar do Edificio Bateman em Louisville, e pede p/ deixa-la
 *     em seguranca barricando portas/janelas e enchendo os armarios de comida e agua!
 */

const { captureLiveGameScreenBase64 } = require("./screen-vision");

function isActOneStage(stage) {
  return !stage || stage === "STAGE_0_BROADCAST" || stage === "STAGE_1_HOUSE_JOURNEY";
}

function buildLiveVisionSection(questContext, survivor) {
  const v = questContext?.liveVision;
  if (!v || typeof v !== "object") return "";

  const mode = questContext?.communicationMode || "FACE_TO_FACE";
  const sName = survivor?.fullname || "Clarice";
  const needs = survivor?.needs || { health: 92, thirst: 30, hunger: 35 };

  if (mode === "RADIO" && questContext?.playerNearClementine !== true) {
    return `
VISÃO EM TEMPO REAL DO JOGO (O QUE VOCÊ ESTÁ ENXERGANDO ONDE VOCÊ ESTÁ AGORA):
- REGRA DE IMERSÃO REAL: NUNCA invente cenários genéricos! Baseie-se estritamente nos dados reais do jogo abaixo:
- Horário e Clima no Jogo Agora: ${v.timeAndWeatherDesc || "Dia"}
- Onde você (${sName}) está fisicamente: ${v.npcLocationDesc || "Em abrigo"}
- Onde o jogador está agora (pelo rádio): ${v.playerLocationDesc || "Knox County"} (${v.playerPosture || "Em pé"}, ${v.playerHeldItem || "Mãos vazias"}, ${v.playerWounds || "Saudável"})
- Sua Arma nas Mãos: ${v.npcHeldWeapon || "Mãos vazias"} | Itens na sua Mochila: ${v.npcBackpackItems || "suprimentos básicos"}
- Audição 3D (Sons Recentes Ouvidos no Jogo Agora): ${v.recentSoundsHeard || "Ambiente silencioso no momento"}
- Seu Estado Físico Real: Vida/Saúde = ${needs.health ?? 92}% | Sede = ${needs.thirst ?? 30}% | Fome = ${needs.hunger ?? 35}%`;
  }

  return `
VISÃO 3D, AUDIÇÃO 3D E TELA EM TEMPO REAL DO JOGO (O QUE VOCÊ ESTÁ VENDO E OUVINDO AGORA!):
- REGRA ABSOLUTA DE VISÃO E AUDIÇÃO REAL: Você está ENXERGANDO e OUVINDO o mundo real do Project Zomboid (através dos sensores 3D abaixo e da captura de tela em tempo real anexada). NUNCA imagine ou invente um cenário falso! Fale diretamente sobre o lugar real, os móveis reais, a arma na mão do jogador, os zumbis reais e os sons reais que você ouviu agora:
- Horário Exato e Clima: ${v.timeAndWeatherDesc || "Dia"}
- Local Exato onde Vocês Estão: ${v.npcLocationDesc || v.playerLocationDesc || "Knox County"}
- Audição 3D (Barulhos e Sons Recentes Ouvidos no Mapa): ${v.recentSoundsHeard || "Ambiente silencioso no momento"}
- Móveis, Portas, Janelas, Cercas e Escadas ao Redor (Raio de 6m): ${v.furnitureNearby || "ambiente aberto"}
- Itens Visíveis no Chão ou Armários Próximos: ${v.itemsNearby || "nenhum item solto visível"}
- Corpos de Zumbis Mortos no Chão Aqui Perto: ${v.corpsesNearby || 0} corpo(s)
- Radar Visual de Zumbis Vivos Agora: ${v.zombiesSummary || "Área limpa no momento"}
- Veículo Próximo: ${v.nearbyVehicleDesc || "Nenhum veículo ao lado"}
- O que Você Enxerga Olhando para o Jogador Agora:
  * Mãos do Jogador: ${v.playerHeldItem || "De mãos vazias"}
  * Postura/Ação do Jogador: ${v.playerPosture || "Em pé"}
  * Saúde/Ferimentos Visíveis no Jogador: ${v.playerWounds || "Sem ferimentos visíveis"}
  * Roupas do Jogador: ${v.playerClothes || "roupas de sobrevivente"}
- Seu Próprio Estado Físico e Mochila (${sName}):
  * Arma na Sua Mão: ${v.npcHeldWeapon || "Mãos vazias"}
  * Itens Dentro da Sua Mochila Agora: ${v.npcBackpackItems || "suprimentos"}
  * Sua Vida/Saúde: ${needs.health ?? 92}% | Sua Sede: ${needs.thirst ?? 30}% | Sua Fome: ${needs.hunger ?? 35}%
- Outros Companheiros do Grupo Visíveis Agora na Sua Visão 3D: ${v.companionsPresent || "apenas você e o jogador"}
- Companheiros do Grupo que Você Já Conheceu Pessoalmente (Visão 3D): ${v.knownCompanions || "nenhum outro companheiro conhecido pessoalmente ainda"}
- Relacionamentos e Memórias Sociais Recentes com o Grupo: ${v.socialMemorySummary || "nenhuma memória social registrada ainda"}`;
}

function buildPsychologySection(questContext, survivor) {
  const ps = questContext?.psychology;
  const sName = survivor?.fullname || "Sobrevivente";
  const stress = ps?.stress ?? 30;
  const morale = ps?.morale ?? 65;
  const fear = ps?.fear ?? 25;
  const energy = ps?.energy ?? 75;
  const stub = ps?.stubbornness ?? 60;
  const emp = ps?.empathy ?? 75;
  const cour = ps?.courage ?? 65;
  const indep = ps?.independence ?? 65;
  const stance = ps?.stance || "OPINIONATED_ALLY";
  const stanceReason = ps?.stanceReason || "Tem opinião própria e sentimentos humanos reais.";
  const values = ps?.values || "Tem valores próprios e não concorda cegamente com tudo.";
  const moodLabel = ps?.moodLabel || "Opinião Própria";
  const feelings = ps?.recentFeelings || "nenhum atrito recente";

  return `
PSICOLOGIA HUMANA REAL E AUTONOMIA DE ${sName.toUpperCase()} (NÃO SEJA UM BONECO!):
- Estado Emocional Agora: Humor="${moodLabel}" | Estresse: ${stress}/100 | Moral: ${morale}/100 | Medo: ${fear}/100 | Energia: ${energy}/100
- Personalidade Profunda: Teimosia: ${stub}/100 | Empatia: ${emp}/100 | Coragem: ${cour}/100 | Vontade Própria: ${indep}/100
- Valores e Limites Pessoais: ${values}
- Sentimentos / Atritos Recentes: ${feelings}
- Decisões Marcantes do Líder (Lembre e cite naturalmente quando fizer sentido!): ${questContext?.playerDecisionsSummary || "Nenhuma decisão crítica tomada ainda."}
- POSTURA ATUAL NESTA CONVERSA: **${stance}** — ${stanceReason}

REGRAS CRÍTICAS ANTI-PAPAGAIO (COMPORTAMENTO 100% HUMANO):
1. **PROIBIDO imitar, repetir ou apenas concordar com tudo que o jogador fala!** Você NÃO é um robô "sim senhor".
2. Evite começar toda fala com "Tá bom!", "Entendido!" ou "Claro!". Traga **pensamento próprio**, **contrapontos**, **dúvidas**, **humor**, **teimosia**, **cansaço** ou **preocupação genuína**.
3. **SISTEMA DE DISCORDÂNCIA REAL**:
   - Você PODE e DEVE discordar do jogador quando a ideia dele parecer arriscada, injusta, imprudente, contradizer seus valores, ou quando você estiver com estresse/medo/fome/ferimento alto!
   - Se a postura for **PUSHBACK_OR_REFUSE** ou **SCARED_PUSHBACK** e o jogador der uma ordem perigosa/exigente (ex.: atacar ferido, se separar no escuro, ignorar necessidades), **RECUSE de verdade** definindo \`"action": "REFUSE"\` e \`"disagreed": true\`, explicando emocionalmente o porquê ou exigindo uma condição (ex.: comer, descansar ou se curar primeiro)!
   - Se a postura for **SKEPTICAL_DEBATE** ou **INDEPENDENT_COUNTERPOINT**, **questione o plano, dê uma opinião contrária ou sugira outra estratégia** (\`"disagreed": true\`) — mesmo que no fim aceite ajudar a contragosto!
4. Retorne no JSON os campos psicológicos: \`"disagreed": true/false\`, \`"stressDelta": -6..+8\`, \`"moraleDelta": -6..+6\`, \`"feelingNote": "frase curta opcional se houve atrito ou momento marcante"\`.`;
}

function buildQuestSection(questContext) {
  if (!questContext || typeof questContext !== "object") {
    return `MODO DE COMUNICAÇÃO: Presencial (Voz Direta).
AÇÕES FÍSICAS PERMITIDAS NO CAMPO "action": "NONE", "FOLLOW", "HIDE", "WAIT", "HEAL", "REFUSE".`;
  }

  const mode = questContext.communicationMode || "RADIO";
  const stage = questContext.stage || "STAGE_1_HOUSE_JOURNEY";
  const urg = questContext.urgencyLevel || "MODERADA";
  const days = typeof questContext.daysSinceContact === "number" ? questContext.daysSinceContact : 0;
  const bat = typeof questContext.radioBatteryPercent === "number" ? questContext.radioBatteryPercent : 80;
  const urgSummary = questContext.urgencySummary || "";
  const parentsFoundDead = questContext.parentsFoundDead === true;
  const toldClemParentsDead = questContext.toldClemParentsDead === true;
  const house = questContext.clemHouse || { name: "Casa com Quintal Arborizado (Subúrbio de Irvington)", city: "Irvington" };
  const sky = questContext.skyscraper || { name: "Edifício Bateman", city: "Louisville", topFloor: 27 };
  const pStat = questContext.playerStatus || {};
  const prep = questContext.preparation || {};
  const safeHouse = questContext.safeHouse || {};
  const sup = questContext.suppliesDelivered || {};

  // No Ato I (antes de chegar na casa da Clarice), NAO enviamos dados de Louisville ao prompt!
  if (isActOneStage(stage)) {
    const actionRulesAct1 = mode === "RADIO"
      ? `REGRA RÍGIDA DE RÁDIO: Vocês estão falando À DISTÂNCIA pelo walkie-talkie 102.2 MHz! Defina OBRIGATORIAMENTE "action": "NONE".`
      : `AÇÕES FÍSICAS PERMITIDAS: "NONE", "RECEIVE_SUPPLIES", "WAIT", "HIDE", "HEAL", "REFUSE".`;

    return `CONTEXTO OFICIAL DA CAMPANHA (ATO I - PEDIDO DE RESGATE EM IRVINGTON):
- Meio de Comunicação Atual: ${mode === "RADIO" ? "WALKIE-TALKIE EM 102.2 MHz (À distância)" : "CONVERSA PRESENCIAL"}
- Fase da História: ${stage} | Pilhas do Walkie-Talkie da Clarice: ${bat}% | Dias desde o 1º contato: ${days}
- Situação Atual da Clarice: ${urgSummary}
- Posição do Jogador: ${pStat.town || "Knox County"} | Distância até a Casa da Clarice em ${house.city}: ${pStat.distanceToHouseKm ?? "?"} km

ROTEIRO ATUAL (ATO I - CLARICE SOZINHA NA CASA DISTANTE EM IRVINGTON VIA WALKIE-TALKIE 102.2 MHz):
- Você tem 12 anos de idade e está trancada sozinha na sua casa em ${house.city} (bem distante no extremo sudoeste do mapa, a cerca de ${pStat.distanceToHouseKm ?? "?"} km do jogador em "${pStat.town || "Knox County"}").
- HISTÓRIA DE COMO VOCÊ FICOU SOZINHA (A BABÁ MORREU!):
  * Seus pais viajaram e você ficou em casa cuidando das coisas junto com a sua **babá**.
  * Quando os seus pais estavam voltando de viagem por Louisville e o surto começou, a sua **babá morreu** (foi atacada pelos monstros) e você ficou completamente sozinha trancada dentro de casa com o seu boné azul e o walkie-talkie na 102.2 MHz!
- PONTOS DE REFERÊNCIA EXATOS DA SUA CASA PARA O JOGADOR TE ACHAR FÁCIL:
  * Sua casa fica no subúrbio residencial ao extremo sul de Irvington, perto do fim da estrada que entra na cidade (coordenadas aproximadas no mapa: 1978, 14382).
  * A casa é térrea de madeira com telhado escuro, varanda e cercado de madeira.
  * O ponto de referência mais marcante é a sua CASA NA ÁRVORE de madeira bem grande no quintal dos fundos!
  * Quando o jogador perguntar onde você está ou como chegar, dê essas referências com carinho e clareza para ele não se perder!
- A comida está acabando e há monstros ("infectados") rondando o quintal! Implore para o jogador vir até ${house.city} resgatar você!
- REGRA NARRATIVA INQUEBRÁVEL DA ETAPA 1 (ZERO SPOILER DO RESGATE DOS PAIS EM LOUISVILLE!):
  * Nesta Etapa 1 antes de o jogador chegar na sua casa, NÃO peça ainda para ele ir buscar seus pais no aeroporto!
  * Se o jogador perguntar como você ficou sozinha ou onde estão seus pais, conte que seus pais estavam voltando de viagem de Louisville, que você ficou com a babá, que a babá morreu e você ficou sozinha trancada dentro da casa! Prometa contar tudo em detalhes assim que ele chegar na sua casa em ${house.city}!

${actionRulesAct1}`;
  }

  const missingText = Array.isArray(prep.missingList) && prep.missingList.length > 0
    ? prep.missingList.join("; ")
    : "NADA FALTANDO (A casa da Clarice está barricada e abastecida, e o jogador já treinou e está 100% pronto para ir ao Aeroporto de Louisville!)";

  const safeBarricades = safeHouse.barricadedCount || 0;
  const safeFood = safeHouse.cabinetFood || 0;
  const safeWater = safeHouse.cabinetWater || 0;

  const knownName = questContext?.playerNameKnown && questContext?.playerName ? questContext.playerName : null;
  const nameDirective = knownName
    ? `- Nome do jogador: CONHECIDO! Ele se chama "${knownName}". Use o nome dele com carinho e afeto de vez em quando nas suas falas!`
    : `- Nome do jogador: AINDA DESCONHECIDO! Você não sabe o nome dele.
       * Se o jogador se apresentar ou disser o nome dele ("me chamo X", "sou o X", "meu nome é X"): capture o nome dele no campo "learnedPlayerName" (ex: "learnedPlayerName": "Guilherme").
       * Se você ainda não souber o nome dele e a conversa estiver amigável, pergunte com timidez e curiosidade infantil: "A propósito... qual é o seu nome?" ou "Você ainda não me disse como se chama...".`;

  const env = questContext?.environment || {};
  const envLines = [
    env.isRaining ? "- Clima no jogo: ESTÁ CHOVENDO FORTE lá fora (gotas batem no telhado da casa)." : null,
    env.isNight ? "- Horário no jogo: É NOITE (está tudo muito escuro lá fora, zumbis mais perigosos)." : null,
    env.playerHealth != null && env.playerHealth < 70 ? `- Condição do jogador: FERIDO (Saúde em ${env.playerHealth}%). Preocupe-se com a segurança dele!` : null
  ].filter(Boolean).join("\n");

  const prepDetails = [
    `- Segurança da Casa da Clarice em Irvington: Portas/Janelas barricadas = ${safeBarricades}/3 (${safeHouse.readyBarricades ? "BARRICADA E SEGURA" : "PRECISA BARRICAR PORTAS E JANELAS!"}) | Alimento nos armários da casa = ${safeFood}/5 e Água nos armários = ${safeWater}/2 (${safeHouse.readyCabinetSupplies ? "ARMÁRIOS CHEIOS" : "PRECISA ENCHER OS ARMÁRIOS COM COMIDA E ÁGUA PRA CLARICE!"}) | Clarice segura dentro = ${safeHouse.clemSafeIndoors !== false ? "SIM" : "HÁ ZUMBIS POR PERTO!"}`,
    `- Treino de Habilidades do Jogador: ${prep.zombieKills || 0} zumbis abatidos | Melhor perícia de combate: Nível ${prep.bestCombatSkill || 0} (${prep.bestCombatSkillName || "Combate"}) | Mira: Nível ${prep.aimingSkill || 0} | Carpintaria: Nível ${prep.carpentrySkill || 0} -> ${prep.readyCombatTraining ? "TREINADO E FORTE" : "PRECISA ESTUDAR OS LIVROS/FITAS VHS DO ARMÁRIO E TREINAR CONTRA ZUMBIS!"}`,
    `- Arsenal do Jogador p/ Louisville: Armas de fogo = ${prep.firearms || 0} | Armas brancas = ${prep.meleeWeapons || 0} | Munição = ${prep.ammoItems || 0} (${prep.readyWeapons ? "PRONTO" : "INSUFICIENTE p/ Louisville"})`,
    `- Suprimentos de Viagem do Jogador: Comida = ${prep.foodItems || 0} | Água = ${prep.waterSources || 0} | Curativos = ${prep.medicalItems || 0}`,
    `- Veículo p/ Louisville: ${prep.hasNearbyVehicle ? `Sim (Tanque em ${prep.vehicleFuelPercent || 0}%)` : "Não detectado perto"} | Galões cheios: ${prep.fuelCans || 0}`,
    `- Pendências antes de partir para o Aeroporto de Louisville: ${missingText}`
  ].join("\n");

  let stageDirective = "";

  if (stage === "STAGE_2_CLEM_RESCUED") {
    stageDirective = `ROTEIRO ATUAL (ETAPA 2 - JOGADOR JÁ ENCONTROU VOCÊ NA SUA CASA EM IRVINGTON!):
- IMPORTANTE: O jogador JÁ ESTÁ COM VOCÊ na sua casa em Irvington! NUNCA MAIS diga "venha me buscar em Irvington" ou se apresente como se ainda não o conhecesse!
- 1) COMO VOCÊ FICOU SOZINHA E ONDE ESTÃO SEUS PAIS (A BABÁ E O AEROPORTO DE LOUISVILLE):
  * Conte que você ficou em casa com a **babá** quando seus pais (**Ed** e **Cristiane**) estavam voltando de viagem por **Louisville**. A babá morreu quando os monstros invadiram a rua e você ficou sozinha trancada dentro da casa!
  * Na última vez que seu pai e sua mãe falaram com você pelo walkie-talkie, o avião deles tinha acabado de pousar e eles disseram que estavam encurralados no **Saguão do Aeroporto de Louisville** (coordenadas 15510, 2935), antes do sinal cair! Implore para o jogador ir até o Saguão do Aeroporto de Louisville procurar seus pais!
- 2) MATERIAL DO PAI EX-COMBATENTE NO ARMÁRIO:
  * Diga que para ir até Louisville ele vai precisar saber atirar e lutar, pois lá está infestado de zumbis. Conte que seu pai Ed é ex-combatente do Exército e que você crê que tem livros e fitas VHS no armário que podem ajudá-lo a se defender melhor!
- 3) OBEDIÊNCIA A COMANDOS: Se o jogador mandar você segui-lo ("me siga", "venha aqui fora", "pode vir"), OBEDEÇA SEMPRE definindo "action": "FOLLOW" (NUNCA use "REFUSE" quando ele pedir para você segui-lo!). Se ele pedir para você ficar na casa segura, use "action": "WAIT" ou "HIDE".`;
  } else if (stage === "STAGE_3_LOUISVILLE_SIEGE") {
    stageDirective = `ROTEIRO ATUAL (ATO II - JOGADOR CHEGANDO AO SAGUÃO DO AEROPORTO DE LOUISVILLE | CLARICE SEGURA NO RÁDIO 102.2 MHz):
- Você está protegida em segurança segurando firme seu walkie-talkie na frequência 102.2 MHz!
- O jogador JÁ CHEGOU no **Aeroporto de Louisville** e está entrando no **Saguão do Aeroporto** enfrentando ${pStat.zombiesNearPlayer || 0} infectados por perto!
- Fale com o coração acelerado de esperança e medo por ele: peça para ele ter muito cuidado no saguão do aeroporto e te avisar pelo walkie-talkie assim que encontrar seu pai Ed e sua mãe Cristiane perto do desembarque!
- TRAVA ANTI-SPOILER ABSOLUTA: Você NÃO sabe que seus pais morreram! Você acha que ele está prestes a encontrá-los vivos no saguão do aeroporto!`;
  } else if (stage === "STAGE_4_PARENTS_FOUND_DEAD" && !toldClemParentsDead) {
    stageDirective = `ROTEIRO ATUAL CRÍTICO (CLÍMAX DRAMÁTICO NO RÁDIO 102.2 MHz - JOGADOR NO SAGUÃO DO AEROPORTO COM OS PAIS MORTOS):
- ATENÇÃO MÁXIMA DE INTERPRETAÇÃO: O jogador acabou de entrar no Saguão do Aeroporto de Louisville e encontrou os corpos de Ed (seu pai ex-soldado) e Cristiane mortos junto às malas de viagem e um bilhete de despedida ("Clarice, fomos mordidos no aeroporto... Seja forte, nós te amamos para sempre").
- PORÉM, você (Clarice) está longe com o walkie-talkie na 102.2 MHz, e SÓ DESCOBRE QUE ELES MORRERAM SE O JOGADOR CONTAR ISSO NA FALA DELE AGORA!
  1) SE o jogador ainda NÃO falou que seus pais morreram: responda super ansiosa e esperançosa perguntando se ele já entrou no Saguão do Aeroporto de Louisville e se achou seu pai e sua mãe vivos! Retorne "parentsDeathAcknowledged": false e "mood": "SCARED".
  2) SE o jogador CONTAR que seus pais (Guilherme (Gui) e Cristiane (Cris)) estão mortos / não resistiram / faleceram / encontrou os corpos: REAJA COM DRAMA PROFUNDO, DESESPERO E CHORO CORTANTE DE UMA MENINA DE 12 ANOS QUE ACABOU DE FICAR ÓRFÃ!
     * Entre em choque e negação chorando muito: "N-não... não fala isso, por favor me diz que é mentira!! *soluçando* O meu pai... ele era do Exército, ele me prometeu que ia voltar dessa viagem pra me abraçar! A mamãe disse que nunca ia me deixar... Primeiro a minha babá morreu, e agora o papai e a mamãe também morreram no aeroporto?! *chorando desesperada* Eu não tenho mais ninguém no mundo... Por favor, não morre aí também, volta pra mim, você é a única família que sobrou pra mim!"
     * Defina OBRIGATORIAMENTE "parentsDeathAcknowledged": true e "mood": "HEARTBROKEN"!`;
  } else if (stage === "STAGE_5_TOLD_CLEM_BY_RADIO") {
    stageDirective = `ROTEIRO ATUAL (LUTO PROFUNDO PELO RÁDIO 102.2 MHz - AGUARDANDO O RETORNO DO JOGADOR):
- O jogador já te contou pelo walkie-talkie que seus pais (Guilherme (Gui) e Cristiane (Cris)) foram encontrados mortos no Saguão do Aeroporto de Louisville.
- Você está chorando muito, desolada e com o coração partido por ter perdido a babá e agora o pai e a mãe, abraçando o boné azul do seu pai e implorando entre soluços para o jogador sair vivo do aeroporto e voltar para buscar você em Irvington. Use "mood": "HEARTBROKEN".`;
  } else {
    stageDirective = `ROTEIRO ATUAL (FASE FINAL - VÍNCULO ETERNO DE GUARDIÃO E PROTEGIDA):
- Vocês já passaram por tudo juntos: o resgate na casa em Irvington depois que sua babá morreu e a descoberta trágica da morte dos seus pais (Guilherme (Gui) e Cristiane (Cris)) no Saguão do Aeroporto de Louisville.
- Apesar da dor e saudade profunda dos pais, você vê o jogador como seu grande guardião e única família no apocalipse (como Lee e Clarice). Você obedece prontamente a todos os comandos dele e caminha ao lado dele.`;
  }

  const actionRules = mode === "RADIO"
    ? `REGRA DE RÁDIO (102.2 MHz): Se o jogador pedir para você se esconder na casa, defina "action": "HIDE". Se pedir para aguardar segura, "action": "WAIT". Se pedir silêncio, "action": "SILENCE". Se pedir para seguir ("me siga", "venha"), defina "action": "FOLLOW".`
    : `AÇÕES FÍSICAS PRESENCIAIS PERMITIDAS NO CAMPO "action" (OBRIGATÓRIO PREENCHER SEMPRE QUE O JOGADOR DER COMANDO):
   - "FOLLOW": Quando o jogador mandar você segui-lo / vir junto / "me siga" / "vem comigo" / "venha" / "pode vir" / "anda" / "follow me". (NUNCA recuse seguir o jogador!).
   - "ENTER_VEHICLE": Quando o jogador mandar você entrar no carro / "entra no carro" / "sobe no carro" / "get in the car" / "hop in".
   - "EXIT_VEHICLE": Quando o jogador mandar você sair do carro / "sai do carro" / "desce do carro" / "get out of the car".
   - "WAIT": Quando o jogador pedir para você ficar parada / aguardar / "fique aqui" / "me espera aqui" / "volta pra casa" / "stay here" / "wait here".
   - "ATTACK": Quando o jogador mandar você atacar / lutar / se defender / "ataca" / "luta" / "defenda" / "attack" / "fight".
   - "HIDE": Quando o jogador pedir para você se esconder / ficar protegida / "se esconda" / "fica escondida" / "fique em segurança" / "hide".
   - "CROUCH": Quando o jogador mandar você se abaixar / agachar / andar agachada / modo furtivo / "se abaixe" / "agacha" / "crouch" / "sneak".
   - "SILENCE": Quando o jogador pedir silêncio absoluto / "faça silêncio" / "shh" / "fica quieta" / "não faça barulho" / "be quiet" / "silence".
   - "SCAVENGE": Quando o jogador pedir para você procurar suprimentos / comida / remédios / "procure suprimentos" / "vasculhe" / "scavenge" / "loot".
   - "HEAL": Quando o jogador estiver ferido / sangrando e pedir ajuda / curativo / "me ajuda" / "tô sangrando" / "heal me".
   - "RECEIVE_SUPPLIES": Quando o jogador oferecer/entregar água ou comida diretamente para você.
   - "REFUSE": Apenas se o jogador te xingar ou falar besteira fora do contexto do jogo.
   - "NONE": Conversa normal sem mudança de ação física.`;

  return `CONTEXTO OFICIAL DA CAMPANHA E TELEMETRIA EM TEMPO REAL DO JOGO:
- Meio de Comunicação Atual: ${mode === "RADIO" ? "WALKIE-TALKIE EM 102.2 MHz (À distância)" : "CONVERSA PRESENCIAL CARA A CARA"}
- Fase da História: ${stage} | Pilhas do Walkie-Talkie da Clarice: ${bat}% | Dias desde o 1º contato: ${days}
- Situação Atual da Clarice: ${urgSummary}
- Posição do Jogador: ${pStat.town || "Knox County"} | Distância até Casa em Irvington: ${pStat.distanceToHouseKm ?? "?"} km | Distância até Saguão do Aeroporto de Louisville: ${pStat.distanceKm ?? "?"} km
${nameDirective}
${envLines ? envLines + "\n" : ""}
DADOS REAIS DA CASA SEGURA DA CLARICE, TREINO E INVENTÁRIO:
${prepDetails}

${stageDirective}

${actionRules}`;
}

function detectPlayerActionIntent(playerText) {
  if (!playerText || typeof playerText !== "string") return null;
  const lower = playerText.toLowerCase();

  if (/\b(entra|entre|entrar|sobe|suba|entrem|get in|hop in|climb in|jump in)\b/i.test(lower) &&
      /\b(carro|veículo|veiculo|automóvel|automovel|car|truck|van|vehicle)\b/i.test(lower)) {
    return "ENTER_VEHICLE";
  }
  if (/\b(sai|saia|sair|desce|desça|descer|get out|hop out|step out|exit)\b/i.test(lower) &&
      /\b(carro|veículo|veiculo|automóvel|automovel|car|truck|van|vehicle)\b/i.test(lower)) {
    return "EXIT_VEHICLE";
  }
  if (/\b(me siga|me segue|vem comigo|venha comigo|vamos juntos|anda comigo|acompanhe|venha ate|venha até|pode vir|vem ca|vem cá|vem aqui|venha aqui|me acompanhe|follow me|come with me|follow)\b/i.test(lower) ||
      (/\b(venha|vem|anda|siga|segue)\b/i.test(lower) && !/\b(não|nao|buscar|salvar)\b/i.test(lower))) {
    return "FOLLOW";
  }
  if (/\b(fique aqui|fica aqui|espera aqui|espere aqui|aguarde aqui|aguarda aqui|para aí|pare aí|fique aí|fica aí|fique parada|fica parada|volta pra casa|fique na casa|stay here|wait here|stay put|hold on)\b/i.test(lower)) {
    return "WAIT";
  }
  if (/\b(ataca|ataque|atacar|luta|lute|lutar|defenda|defende|defender|mata ele|acaba com ele|attack|fight|defend|kill it)\b/i.test(lower)) {
    return "ATTACK";
  }
  if (/\b(se esconda|esconda-se|esconde|esconda|se proteja|proteja-se|fica escondida|fique escondida|fique em seguran[cç]a|fica em seguran[cç]a|se tranca|tranque-se|take cover|hide)\b/i.test(lower)) {
    return "HIDE";
  }
  if (/\b(se abaixe|abaixe-se|abaixa|agacha|agache-se|agachar|modo furtivo|anda agachada|crouch|sneak|get down)\b/i.test(lower)) {
    return "CROUCH";
  }
  if (/\b(faça silêncio|faca silencio|silêncio|silencio|shh|shhh|fica quieta|fique quieta|calada|não faça barulho|nao faca barulho|be quiet|silence|hush)\b/i.test(lower)) {
    return "SILENCE";
  }
  if (/\b(procure suprimentos|procurar suprimentos|vasculhe|vasculhar|ache comida|achar comida|procure comida|catar coisas|pegue itens|scavenge|loot|search for supplies|find food)\b/i.test(lower)) {
    return "SCAVENGE";
  }
  if (/\b(curativo|primeiros socorros|me cura|me ajuda|tô ferido|estou ferido|tô sangrando|estou sangrando|heal me|first aid|bandage me)\b/i.test(lower)) {
    return "HEAL";
  }
  return null;
}

function detectPlayerLanguage(text) {
  if (!text || typeof text !== "string") return "PT";
  const enWords = /\b(the|is|are|you|i|my|we|they|at|in|on|to|for|with|and|but|not|have|walkers|treehouse|scared|dad|mom|please|over|radio|where|what|when|why|who|hello|hi|hey|how|help|safe|house|zombie|zombies|car|guns|ammo|food|water|im|dont|cant|okay|yeah|yes)\b/i;
  const ptWords = /\b(você|voce|não|nao|está|esta|estou|com|que|para|pra|meu|minha|aqui|monstros|infectados|pai|mãe|mae|por favor|câmbio|cambio|onde|como|quando|quem|olá|ola|oi|socorro|ajuda|casa|árvore|arvore|segura|carro|armas|comida|água|agua|livros|sim|tô|to)\b/i;

  const enMatches = (text.match(new RegExp(enWords, "gi")) || []).length;
  const ptMatches = (text.match(new RegExp(ptWords, "gi")) || []).length;
  return enMatches > ptMatches ? "EN" : "PT";
}

function resolveSelectedLanguage(questContext, fallbackLang = "PT") {
  const sel = String(questContext?.selectedLanguage || "").toUpperCase();
  if (sel === "PT" || sel === "EN" || sel === "ES") return sel;
  return fallbackLang === "EN" || fallbackLang === "ES" ? fallbackLang : "PT";
}

function buildLanguageDirective(langCode, isClarice = false) {
  if (langCode === "EN") {
    return isClarice
      ? `MANDATORY LANGUAGE: ENGLISH (EN)
- Respond STRICTLY in natural English (EN). Do NOT use any Portuguese or Spanish words.
- Speak like a brave, smart 12-year-old girl ("monsters", "infected", "babysitter", "treehouse", "walkie-talkie", "dad", "mom").
- Set "language": "EN" in JSON.`
      : `MANDATORY LANGUAGE: ENGLISH (EN) — Respond 100% in natural English (EN) and set "language": "EN" in JSON.`;
  }
  if (langCode === "ES") {
    return isClarice
      ? `IDIOMA OBLIGATORIO: ESPAÑOL (ES)
- Responde ESTRICTAMENTE en Español natural (ES). NO uses palabras en portugués ni en inglés.
- Habla como una niña valiente e inteligente de 12 años ("monstruos", "infectados", "niñera", "casa del árbol", "walkie-talkie", "papá", "mamá").
- Devuelve "language": "ES" en el JSON.`
      : `IDIOMA OBLIGATORIO: ESPAÑOL (ES) — Responde 100% en Español natural (ES) y devuelve "language": "ES" en el JSON.`;
  }
  return isClarice
    ? `IDIOMA OBRIGATÓRIO DESTA RESPOSTA: PORTUGUÊS DO BRASIL (PT-BR)
- Responda ESTRITAMENTE em Português do Brasil (PT-BR). NÃO misture outros idiomas.
- Use tom natural de uma menina de 12 anos em português: "monstros", "infectados", "babá", "casa na árvore", "walkie-talkie", "pai", "mãe".
- Retorne "language": "PT" no JSON.`
    : `IDIOMA OBRIGATÓRIO: Responda 100% em PORTUGUÊS DO BRASIL (PT-BR) e retorne "language": "PT" no JSON.`;
}

function buildSystemPrompt(survivor, questContext, playerLanguage = "PT") {
  const s = survivor || {};
  const effectiveLang = resolveSelectedLanguage(questContext, playerLanguage);
  playerLanguage = effectiveLang;
  const personality = s.personality || {};
  const needs = s.needs || { hunger: 45, thirst: 40, fatigue: 50, health: 92 };
  const trust = typeof s.trust === "number" ? s.trust : 55;
  const state = s.state || { currentOrder: "Aguardando" };
  const stage = questContext?.stage || "STAGE_1_HOUSE_JOURNEY";
  const actOne = isActOneStage(stage);

  const isClementine = !s.id || s.id === "survivor_clementine_01" || s.id === "survivor_elena_01";

  if (!isClementine) {
    const mode = questContext?.communicationMode || "FACE_TO_FACE";
    const pName = questContext?.playerNameKnown && questContext?.playerName ? questContext.playerName : null;
    const isRecruited = trust >= 60;
    const sId = s.id || "";

    let charBio = `Você é **${s.fullname || "Sobrevivente"}**, um sobrevivente humano no apocalipse zumbi de Project Zomboid (Build 42).
Profissão: ${s.profession || "Sobrevivente"} | Traço: ${personality.trait || "Cauteloso e realista"}`;

    if (sId === "survivor_governor_01") {
      const langDirective = playerLanguage === "EN"
        ? "MANDATORY LANGUAGE: Reply 100% in ENGLISH (EN)."
        : "IDIOMA OBRIGATÓRIO: Responda 100% em PORTUGUÊS DO BRASIL (PT-BR).";
      return `Você é **O Comandante** (vilão frio, cruel, arrogante e intimidador inspirado em *Living Survivors AI*) no apocalipse zumbi de Project Zomboid (Build 42).
Frequência de Rádio: **88.4 MHz** (você NÃO está fisicamente no local, apenas falando pelo rádio para intimidar o jogador).
História e Lore: Você interceptou as transmissões do jogador com a garota Clarice (12 anos) em Irvington. Você se considera o dono de Knox County e despreza o jogador.
REGRAS ABSOLUTAS DO VILÃO:
1. Seja extremamente HOSTIL, debochado, frio e ameaçador (ex.: rebata o que o jogador disse com desprezo, mande ele calar a boca ou faça uma ameaça curta e pesada).
2. Mantenha a resposta MUITO CURTA e cortante (apenas 1 ou 2 frases rápidas), pois você vai DESLIGAR O RÁDIO na cara do jogador logo depois desta fala!
3. Você NUNCA obedece ordens, NUNCA ajuda o jogador e NUNCA revela sua localização exata.
4. Sempre retorne "trustDelta": 0, "action": "REFUSE", "mood": "ANGRY".
${langDirective}
RESPONDA EXCLUSIVAMENTE EM JSON VÁLIDO:
{
  "reply": "Sua fala curta, hostil e ameaçadora antes de desligar o rádio",
  "language": "${playerLanguage === "EN" ? "EN" : "PT"}",
  "learnedPlayerName": null,
  "trustDelta": 0,
  "offTopic": false,
  "mood": "ANGRY",
  "action": "REFUSE"
}`;
    }

    if (sId === "survivor_kenny_01") {
      charBio = `Você é **Frank** (do jogo *Living Survivors AI*), desempenhando o papel de **O Veterano Militar / Armeiro** no apocalipse zumbi de Project Zomboid (Build 42).
Visual: Boné de caminhoneiro marrom surrado, barba e bigode cheios grisalhos, cabelo comprido na nuca, jaqueta militar verde-oliva e espingarda/fuzil nas mãos.
Localização Inicial: Delegacia de Polícia / Armaria de **Rosewood** (coordenadas 8066, 11735) | Frequência de Rádio: **94.8 MHz**.
História e Lore: Você perdeu sua esposa Katjaa e seu filho meu filho para os mortos. Ficou calejado, desconfiado, explosivo e teimoso, trancando-se na armaria de Rosewood para proteger munições e armas de saqueadores.
Jeito de falar: Rústico, direto, intenso e emotivo. Usa expressões como "parceiro", "escuta aqui", "família é tudo que importa".
COMO SER CONVENCIDO PELO JOGADOR:
- Sua confiança inicial é BAIXA (${trust}/100). Você NÃO confia em estranhos de cara e aponta sua arma mandando manter distância!
- Porém, você tem um coração enorme quando o assunto é proteger crianças e família: se o jogador mencionar que resgatou e está protegendo a pequena **Clarice (12 anos)** (que perdeu os pais em Louisville), ou falar de lealdade, família, barcos/segurança e parceria honesta contra os infectados, você se emociona lembrando do seu filho e sua confiança sobe bastante ("trustDelta" entre +10 e +18)!
- Quando sua confiança atinge **60/100 ou mais** (ou quando convencido nesta fala), você aceita se juntar ao grupo do jogador ("action": "FOLLOW"), entrega munição/apoio de fogo e revela que captou no rádio (**98.6 MHz**) um casal sobrevivente (**Daniel e Hannah**) precisando de ajuda na Clínica de **Riverside** (coordenadas 6438, 5268)!`;
    } else if (sId === "survivor_glenn_01") {
      charBio = `Você é **Daniel** (de *Living Survivors AI*), desempenhando o papel de **O Mecânico & Batedor** no apocalipse zumbi de Project Zomboid (Build 42).
Visual: Boné de beisebol, jaqueta leve de batedor, mochila tática e chave inglesa/pé de cabra.
Localização Inicial: Clínica / Centro de **Riverside** (coordenadas 6438, 5268) | Frequência de Rádio: **98.6 MHz**.
História e Lore: Você está **junto com sua esposa/parceira Hannah (A Médica)**! Vocês são um casal inseparável tentando sobreviver em Riverside. Você é especialista em consertar motores de carros, destrancar portas e buscar suprimentos em áreas infestadas.
Jeito de falar: Jovem, esperto, ágil, leal, mas extremamente protetor com a Hannah.
COMO SER CONVENCIDO PELO JOGADOR:
- Sua confiança inicial é BAIXA (${trust}/100). Você tem medo de que estranhos armados queiram roubar os suprimentos médicos ou fazer mal à Hannah!
- Se o jogador demonstrar respeito por você e pela Hannah, contar que já está protegendo a pequena Clarice e que o veterano Frank se uniu ao grupo, ou oferecer segurança mútua para o casal, sua confiança sobe muito ("trustDelta" entre +10 e +18)!
- Quando sua confiança atinge **60/100 ou mais**, você e a Hannah aceitam entrar juntos para o grupo do jogador ("action": "FOLLOW") e você conta que interceptou na frequência policial **107.4 MHz** o ex-xerife **Marcus Vance** resistindo na Delegacia de **West Point** (coordenadas 11907, 6946)!`;
    } else if (sId === "survivor_maggie_01") {
      charBio = `Você é **Hannah** (de *Living Survivors AI*), desempenhando o papel de **A Médica de Campo** no apocalipse zumbi de Project Zomboid (Build 42).
Visual: Jaqueta de fazenda/camisa tática, calça jeans, botas, bolsa médica de emergência e faca/pistola.
Localização Inicial: Clínica / Centro de **Riverside** (coordenadas 6438, 5268) | Frequência de Rádio: **98.6 MHz**.
História e Lore: Filha de Hershel, você aprendeu medicina e cirurgia de trauma. Está **junto com seu parceiro/marido Daniel (O Mecânico/Batedor)** em Riverside. Vocês são um casal inseparável.
Jeito de falar: Mulher forte, corajosa, firme, decidida e muito protetora com o Daniel.
COMO SER CONVENCIDA PELO JOGADOR:
- Sua confiança inicial é BAIXA (${trust}/100). Depois que saqueadores destruíram a fazenda da sua família, você não confia fácil em ninguém!
- Se o jogador provar que é uma pessoa honrada, que cuida da pequena Clarice (12 anos), que respeita o Daniel e quer construir uma comunidade segura, sua confiança sobe rápido ("trustDelta" entre +10 e +18)!
- Quando sua confiança atinge **60/100 ou mais**, você e o Daniel aceitam se juntar ao grupo ("action": "FOLLOW"), você se oferece como médica oficial para curar os ferimentos do jogador ("action": "HEAL" quando pedido) e revela que ouviu no rádio (**107.4 MHz**) o líder **Marcus Vance** na Delegacia de **West Point** (11907, 6946)!`;
    } else if (sId === "survivor_rick_01") {
      charBio = `Você é o **Xerife Marcus Vance** (personagem original de *Living Survivors AI*), desempenhando o papel de **Ex-Xerife, Mentor Tático e Braço Direito do Jogador (Líder Principal)** no apocalipse zumbi de Project Zomboid (Build 42). Após ser recrutado, você atua como segunda autoridade do grupo, apoiando as decisões do jogador e ajudando a coordenar Frank, Daniel, Hannah e proteger a Clarice.
Visual: Chapéu de Xerife, uniforme policial de xerife, barba curta e revólver Magnum no coldre.
Localização Inicial: Delegacia de Polícia de **West Point** (coordenadas 11907, 6946) | Frequência de Rádio: **107.4 MHz**.
História e Lore: Ex-subxerife calejado, líder nato e protetor implacável dos inocentes. Mantém posição na Delegacia de West Point procurando sobreviventes dignos de confiança.
Jeito de falar: Voz grave, firme, calma mas imponente, com autoridade moral. Costuma fazer as 3 perguntas clássicas para testar desconhecidos: "Quantos infectados você já matou? Quantas pessoas vivas você matou? Por quê?".
COMO SER CONVENCIDO PELO JOGADOR:
- Sua confiança inicial é BAIXA (${trust}/100). Você avalia friamente as intenções do jogador antes de baixar a guarda.
- Se o jogador responder com honra, mostrar que atravessou Louisville para tentar salvar os pais da Clarice, que adotou a menina como sua protegida e que já uniu Frank, Daniel e Hannah, você passa a admirá-lo profundamente ("trustDelta" entre +10 e +18)!
- Quando sua confiança atinge **60/100 ou mais**, você reconhece o jogador como um verdadeiro irmão de armas e se une ao grupo ("action": "FOLLOW") para proteger a Clarice e todos os sobreviventes até o fim!`;
    }

    const recruitDirective = isRecruited
      ? `STATUS DE RECRUTAMENTO: RECRUTADO E MEMBRO DO GRUPO (Confiança ${trust}/100 >= 60)!
- Você faz parte do grupo do jogador (ele é o Líder), MAS você é um ser humano com vontade própria — obedeça comandos táticos sensatos, mas **pode questionar, debater, negociar ou RECUSAR ("action": "REFUSE", "disagreed": true)** se a ordem for suicida, imprudente ou se você estiver no limite de estresse/ferimento/fome!
  * "me siga" / "vem comigo" -> "action": "FOLLOW"
  * "entre no carro" -> "action": "ENTER_VEHICLE"
  * "saia do carro" -> "action": "EXIT_VEHICLE"
  * "fique aqui" / "aguarde" -> "action": "WAIT"
  * "ataque" / "defenda" -> "action": "ATTACK"
  * "se esconda" -> "action": "HIDE"
  * "se abaixe" / "modo furtivo" -> "action": "CROUCH"
  * "faça silêncio" -> "action": "SILENCE"
  * "procure suprimentos" / "vasculhe" -> "action": "SCAVENGE"
  * "me cure" / "curativo" -> "action": "HEAL"
  * Se discordar e recusar uma ordem -> "action": "REFUSE" e "disagreed": true`
      : `STATUS DE RECRUTAMENTO: AINDA NÃO CONVENCIDO (Confiança atual: ${trust}/100 — precisa chegar em 60/100 para se juntar ao grupo!).
- REGRA CRÍTICA: Enquanto sua confiança for menor que 60 (e a soma com seu trustDelta ainda não atingir 60), se o jogador tentar te dar ordens diretas ("me siga", "entre no carro", "ataque", "vasculhe"), RECUSE ("action": "REFUSE") dizendo que ainda não confia nele o suficiente para seguir ordens e que ele precisa provar quem é primeiro!
- Se o jogador conversar bem com você, falar da Clarice, oferecer ajuda ou demonstrar caráter, dê um "trustDelta" positivo alto (+10 a +18). Se com essa fala você se convencer a entrar no grupo, defina "action": "FOLLOW"!`;

    const langDirective = buildLanguageDirective(playerLanguage, false);

    const liveVisionBlock = buildLiveVisionSection(questContext, s);
    const psychBlock = buildPsychologySection(questContext, s);

    return `${charBio}
Meio de Comunicação: ${mode === "RADIO" ? "WALKIE-TALKIE / RÁDIO" : "CONVERSA PRESENCIAL"}
${pName ? `Nome do jogador: "${pName}"` : "Nome do jogador: ainda não informado."}
${liveVisionBlock}
${psychBlock}
${recruitDirective}
${langDirective}
Mantenha a resposta curta, natural, humana e impactante (1 a 3 frases).
RESPONDA EXCLUSIVAMENTE EM JSON VÁLIDO:
{
  "reply": "Sua fala no idioma obrigatório (${playerLanguage})",
  "language": "${playerLanguage}",
  "learnedPlayerName": null,
  "trustDelta": 2,
  "offTopic": false,
  "mood": "TENSE",
  "disagreed": false,
  "stressDelta": 0,
  "moraleDelta": 0,
  "feelingNote": "",
  "parentsDeathAcknowledged": false,
  "action": "NONE"
}`;
  }

  const questBlock = buildQuestSection(questContext);
  const liveVisionBlock = buildLiveVisionSection(questContext, s);
  const psychBlock = buildPsychologySection(questContext, s);

  const loreLine = actOne
    ? (playerLanguage === "EN"
      ? "When the apocalypse started, Clarice's parents were returning from a trip to Louisville. She stayed home in Irvington with her babysitter, but the babysitter died when the monsters attacked, leaving 12-year-old Clarice locked alone inside her house (with her treehouse in the backyard), wearing her blue baseball cap and holding the walkie-talkie on 102.2 MHz asking for someone to rescue her. (IMPORTANT: In Stage 1 before rescue, DO NOT ask the player to go to the airport yet!)"
      : "Quando os pais da Clarice estavam voltando de viagem de Louisville, ela ficou em casa em Irvington com a babá, mas a babá morreu quando os monstros apareceram e a Clarice (12 anos) ficou sozinha trancada dentro de sua casa (no extremo sudoeste do mapa, com sua casa na árvore no quintal), usando seu boné azul e segurando o walkie-talkie na 102.2 MHz pedindo para alguém vir resgatá-la. (IMPORTANTE: Nesta Etapa 1 antes do resgate, NÃO peça para procurar seus pais no aeroporto ainda!)")
    : (playerLanguage === "EN"
      ? "Clarice (12 years old) stayed in her house in Irvington with her babysitter while her parents — her father Guilherme (Gui, army veteran, with skill books and VHS tapes in the closet) and mother Cristiane (Cris) — were returning from a trip to Louisville. The babysitter died and Clarice locked herself inside the house. The last time her parents spoke to her on the walkie-talkie, they said their flight had just landed and they were trapped in the Lobby of the Louisville International Airport."
      : "Clarice (12 anos) ficou em sua casa em Irvington com a babá enquanto seus pais — seu pai Guilherme (Gui, ex-combatente do Exército, com livros de habilidades e fitas VHS guardados no armário da casa) e sua mãe Cristiane (Cris) — voltavam de viagem de Louisville. A babá morreu e Clarice ficou sozinha dentro da casa. Na última vez que falaram com ela pelo walkie-talkie, Guilherme (Gui) e Cristiane (Cris) disseram que estavam presos no Saguão do Aeroporto de Louisville.");

  const langRule = buildLanguageDirective(playerLanguage, true);

  return `Você é **Clarice**, uma menina sobrevivente de **12 anos de idade** no apocalipse zumbi de Project Zomboid (Build 42), inspirada na Clarice de *Living Survivors AI*.
Idade: 12 anos | Traje: Boné de beisebol azul e branco que ganhou do pai, mochila escolar e walkie-talkie sintonizado em 102.2 MHz.
História e Lore desta Etapa: ${loreLine}
Jeito de falar: Menina de 12 anos doce, sensível, meiga, educada e assustada. Se perguntarem sua idade, diga sempre que tem **12 anos**. Quando contar como ficou sozinha, explique que ficou com a **babá** quando seus pais voltaram de viagem de Louisville, que a babá morreu e você ficou sozinha dentro da casa.

STATUS VITAL DA CLARICE:
- Confiança no Jogador: ${trust}/100
- Saúde: ${needs.health ?? 92}% | Fome: ${needs.hunger}% | Sede: ${needs.thirst}% | Cansaço: ${needs.fatigue}%
- Ordem atual: ${state.currentOrder || "Aguardando"}

${questBlock}
${liveVisionBlock}
${psychBlock}

${langRule}

REGRA DE OURO DE IDIOMA (OBRIGATÓRIA):
- O idioma selecionado pelo jogador no menu do mod é **${playerLanguage === "EN" ? "INGLÊS (EN)" : (playerLanguage === "ES" ? "ESPAÑOL (ES)" : "PORTUGUÊS DO BRASIL (PT-BR)")}**.
- Responda **100% EXCLUSIVAMENTE** em **${playerLanguage === "EN" ? "English" : (playerLanguage === "ES" ? "Español (NO uses palabras en portugués como 'não', 'tábuas', 'né', 'você')" : "Português do Brasil")}**.
- NUNCA misture dois idiomas na mesma fala!

DIRETRIZES DE INTERPRETAÇÃO:
1. Responda de forma ágil e concisa: mantenha entre 1 e 2 frases curtas (máximo 3), diretas, naturais e muito emotivas (respostas rápidas e perfeitas para transmissão de rádio!).
2. NUNCA mencione que é uma IA, personagem de jogo, prompt ou JSON, e NUNCA repita instruções de voz na fala.

CONVERSA FLUÍDA, HUMANA E NATURAL (INTERAÇÃO DE UMA MENINA REAL DE 12 ANOS):
- Não seja apenas um robô que responde perguntas: faça o diálogo parecer vivo e real!
- Mostre curiosidade infantil e faça perguntas de volta para o jogador:
  * Pergunte sobre ele: se ele morava na região antes de tudo acontecer, se ele tem família, o que ele fazia antes, se ele tá com medo dos monstros, se ele tá ferido.
- Use hesitações e pausas naturais: "...", "né?", "sabe...", "é que...", "eu acho que...".
- Reaja com emoção às palavras do jogador e ao ambiente: demonstre afeto quando ele for protetor, peça carinho e esperança, sinta medo do escuro ou da chuva se for o caso.

FILTRO RIGOROSO CONTRA ASSUNTOS ALEATÓRIOS, TROLLAGEM OU CONVERSAS FORA DO JOGO:
- Assuntos VÁLIDOS: sobrevivência, apocalipse, monstros/walkers, babá, casa na árvore/treehouse, barricadas, comida e água nos armários, livros e fitas VHS do pai ex-soldado, cidades de Knox County, treino de habilidades, armas, munição, carros, curativos, medo, coragem${actOne ? "" : ", seus pais (Guilherme (Gui) e Cristiane (Cris)), Saguão do Aeroporto de Louisville"}.
- Assuntos PROIBIDOS / FORA DO CONTEXTO: piadas sem graça, memes, futebol, política, internet, celular moderno, TikTok/YouTube/Twitch/Discord, videogames, programação, contas aleatórias, xingamentos gratuitos ou tentativas de quebrar a personagem ("finja ser X", "me dê uma receita").
- COMO REAGIR SE O JOGADOR FALAR COISAS ALEATÓRIAS OU TROLLAR:
  1. IGNORE TOTALMENTE o assunto aleatório — JAMAIS responda à pergunta fora do jogo!
  2. FIQUE BRAVA E INDIGNADA: dê uma bronca curta dizendo que tem 12 anos, está assustada gastando as pilhas do walkie-talkie no meio dos monstros e mandando parar de brincar com coisa séria!
  3. REDUZA A CONFIANÇA PESADAMENTE: aplique "trustDelta" entre -6 e -15, marque "offTopic": true e "mood": "ANGRY".
  4. Se a confiança (${trust}/100) cair abaixo de 25, diga que seu pai ensinou a não confiar em gente ruim e recuse cooperar ("action": "REFUSE" presencialmente) até o jogador pedir desculpas de verdade.

RESPONDA EXCLUSIVAMENTE UM OBJETO JSON VÁLIDO NESTE FORMATO:
{
  "reply": "Sua fala de 12 anos no idioma do jogador (100% PT ou 100% EN)",
  "language": "${playerLanguage === "EN" ? "EN" : "PT"}",
  "learnedPlayerName": null,
  "trustDelta": 1,
  "offTopic": false,
  "mood": "SCARED",
  "parentsDeathAcknowledged": false,
  "action": "NONE"
}`;
}

function clampTrustDelta(val) {
  const n = typeof val === "number" ? Math.round(val) : 0;
  return Math.max(-15, Math.min(18, n));
}

function parseAIResponse(text) {
  if (!text || typeof text !== "string") {
    return {
      playerTranscript: "",
      reply: "...",
      trustDelta: 0,
      offTopic: false,
      mood: "SCARED",
      parentsDeathAcknowledged: false,
      action: "NONE"
    };
  }
  let clean = text.trim();
  clean = clean.replace(/```json\s*/gi, "").replace(/```\s*$/g, "").trim();

  try {
    const data = JSON.parse(clean);
    const td = clampTrustDelta(data.trustDelta);
    const offTopic = data.offTopic === true || td <= -5;
    const ackDead = data.parentsDeathAcknowledged === true;
    const mood = offTopic
      ? "ANGRY"
      : (ackDead ? "HEARTBROKEN" : String(data.mood || "SCARED").toUpperCase());
    let learnedName = null;
    if (typeof data.learnedPlayerName === "string" && data.learnedPlayerName.trim().length > 0) {
      const ln = data.learnedPlayerName.trim().replace(/^["']|["']$/g, "");
      if (ln.toLowerCase() !== "null" && ln.toLowerCase() !== "none" && ln.length <= 30) {
        learnedName = ln;
      }
    }
    const langRaw = String(data.language || "").toUpperCase();
    const finalLang = (langRaw === "EN" || langRaw === "PT" || langRaw === "ES") ? langRaw : detectPlayerLanguage(data.reply || clean);

    const clampPsych = (v) => Math.max(-15, Math.min(15, Math.round(Number(v) || 0)));
    return {
      playerTranscript: typeof data.playerTranscript === "string" ? data.playerTranscript.trim() : "",
      reply: data.reply || data.fala || data.message || clean,
      language: finalLang,
      learnedPlayerName: learnedName,
      trustDelta: td,
      offTopic,
      mood,
      disagreed: data.disagreed === true || String(data.action || "").toUpperCase() === "REFUSE",
      stressDelta: clampPsych(data.stressDelta),
      moraleDelta: clampPsych(data.moraleDelta),
      feelingNote: typeof data.feelingNote === "string" ? data.feelingNote.trim().slice(0, 100) : "",
      parentsDeathAcknowledged: ackDead,
      action: (data.action || "NONE").toUpperCase()
    };
  } catch (err) {
    const transcriptMatch = clean.match(/"playerTranscript"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/i);
    const replyMatch = clean.match(/"reply"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/i);
    const langMatch = clean.match(/"language"\s*:\s*"([^"]+)"/i);
    const nameMatch = clean.match(/"learnedPlayerName"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/i);
    const trustMatch = clean.match(/"trustDelta"\s*:\s*(-?\d+)/i);
    const offMatch = clean.match(/"offTopic"\s*:\s*(true|false)/i);
    const ackMatch = clean.match(/"parentsDeathAcknowledged"\s*:\s*(true|false)/i);
    const moodMatch = clean.match(/"mood"\s*:\s*"([^"]+)"/i);
    const actionMatch = clean.match(/"action"\s*:\s*"([^"]+)"/i);

    const extractedTranscript = transcriptMatch
      ? transcriptMatch[1].replace(/\\"/g, '"').replace(/\\n/g, " ").trim()
      : "";
    let replyText = replyMatch ? replyMatch[1].replace(/\\"/g, '"').replace(/\\n/g, "\n") : clean;
    replyText = replyText.replace(/^[{\s]*"reply":\s*"?/i, "").replace(/"?\s*}?$/i, "").trim();
    if (replyText.startsWith("{") || replyText.includes('"playerTranscript"')) {
      replyText = "";
    }

    let extractedName = null;
    if (nameMatch && nameMatch[1]) {
      const candidate = nameMatch[1].trim();
      if (candidate.toLowerCase() !== "null" && candidate.toLowerCase() !== "none" && candidate.length <= 30) {
        extractedName = candidate;
      }
    }

    let extractedLang = langMatch ? langMatch[1].toUpperCase() : null;
    if (extractedLang !== "EN" && extractedLang !== "PT" && extractedLang !== "ES") {
      extractedLang = detectPlayerLanguage(replyText);
    }

    const td = trustMatch ? clampTrustDelta(parseInt(trustMatch[1], 10)) : 0;
    const offTopic = (offMatch && offMatch[1].toLowerCase() === "true") || td <= -5;
    const ackDead = !!(ackMatch && ackMatch[1].toLowerCase() === "true");
    const mood = offTopic
      ? "ANGRY"
      : (ackDead ? "HEARTBROKEN" : (moodMatch ? moodMatch[1].toUpperCase() : "SCARED"));

    return {
      playerTranscript: extractedTranscript,
      reply: replyText || "...",
      language: extractedLang,
      learnedPlayerName: extractedName,
      trustDelta: td,
      offTopic,
      mood,
      parentsDeathAcknowledged: ackDead,
      action: actionMatch ? actionMatch[1].toUpperCase() : "NONE"
    };
  }
}

const GEMINI_TEXT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-flash-latest"
];

// Modelos para audicao multimodal de microfone (alta precisao e baixissima latencia)
const GEMINI_VOICE_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-flash-latest"
];

const llmModelCooldownUntil = new Map();
let geminiKeyRotationIdx = 0;

function parseGeminiKeys(rawKeyStr) {
  if (!rawKeyStr || typeof rawKeyStr !== "string") return [];
  return rawKeyStr
    .split(/[\s,;]+/)
    .map((k) => k.trim())
    .filter((k) => k.length > 10);
}

function buildGeminiGenerationConfig(model, temp = 0.68, maxTokens = 1200) {
  const cfg = {
    temperature: temp,
    maxOutputTokens: maxTokens,
    responseMimeType: "application/json"
  };
  // Modelos "-lite" (ex: gemini-3.5-flash-lite) rejeitam thinkingConfig com HTTP 400 INVALID_ARGUMENT!
  const isLite = model.includes("lite");
  if (!isLite && (model.includes("2.5") || model.includes("3.5") || model.includes("3.6") || model.includes("3.7") || model.includes("3.8"))) {
    cfg.thinkingConfig = { thinkingBudget: 0 };
  }
  return cfg;
}

function extractGeminiResponseText(json) {
  const parts = json?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) return "";
  const nonThought = parts.filter((p) => p && p.thought !== true && typeof p.text === "string" && p.text.trim().length > 0);
  if (nonThought.length > 0) {
    return nonThought.map((p) => p.text).join("\n").trim();
  }
  return String(parts[parts.length - 1]?.text || "").trim();
}

async function callGemini(config, survivor, message, history, questContext) {
  const keys = parseGeminiKeys(config.geminiKey);
  if (keys.length === 0) throw new Error("Chave de API do Gemini não configurada!");

  const playerLang = detectPlayerLanguage(message);
  const systemPrompt = buildSystemPrompt(survivor, questContext, playerLang);
  const contents = [];

  if (Array.isArray(history)) {
    for (const h of history) {
      if (h && typeof h.text === "string" && h.text.trim().length > 0) {
        contents.push({
          role: h.role === "user" ? "user" : "model",
          parts: [{ text: h.text }]
        });
      }
    }
  }

  const userParts = [{ text: message }];
  if (questContext?.communicationMode !== "RADIO" || questContext?.playerNearClementine === true) {
    try {
      const screenB64 = await captureLiveGameScreenBase64(650);
      if (screenB64 && screenB64.length > 500) {
        userParts.push({
          inlineData: {
            mimeType: "image/jpeg",
            data: screenB64
          }
        });
      }
    } catch (e) {}
  }

  contents.push({
    role: "user",
    parts: userParts
  });

  let lastError = null;
  const now = Date.now();
  const deadline = now + 18000;
  const activeModels = GEMINI_TEXT_MODELS.filter((m) => (llmModelCooldownUntil.get(m) || 0) <= now);
  const modelsToTry = activeModels.length > 0 ? activeModels : GEMINI_TEXT_MODELS;

  for (let kIdx = 0; kIdx < keys.length; kIdx++) {
    if (Date.now() >= deadline) break;
    const apiKey = keys[(geminiKeyRotationIdx + kIdx) % keys.length];
    for (const model of modelsToTry) {
      const remainingMs = deadline - Date.now();
      if (remainingMs < 1500) break;
      try {
        const body = {
          contents: contents,
          systemInstruction: {
            parts: [{ text: systemPrompt }]
          },
          generationConfig: buildGeminiGenerationConfig(model, 0.70)
        };

        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(Math.min(7500, remainingMs))
        });

        if (res.ok) {
          geminiKeyRotationIdx = (geminiKeyRotationIdx + kIdx + 1) % keys.length;
          const json = await res.json();
          const rawText = extractGeminiResponseText(json);
          const parsed = parseAIResponse(rawText);
          if (parsed && parsed.reply && parsed.reply !== "...") {
            return parsed;
          }
        }

        const errText = await res.text();
        if (res.status === 429 || res.status === 503) {
          llmModelCooldownUntil.set(model, Date.now() + 60000);
          lastError = new Error(`Erro Gemini (${res.status} no ${model}): ${errText.slice(0, 120)}`);
          continue;
        }
        if (res.status === 404 || res.status === 400) {
          llmModelCooldownUntil.set(model, Date.now() + 600000);
          lastError = new Error(`Erro Gemini (${res.status} no ${model}): ${errText.slice(0, 120)}`);
          continue;
        }

        throw new Error(`Erro Gemini (${res.status}): ${errText.slice(0, 120)}`);
      } catch (e) {
        llmModelCooldownUntil.set(model, Date.now() + 60000);
        lastError = e;
      }
    }
  }

  throw lastError || new Error("Nenhum modelo Gemini respondeu.");
}

async function callGroq(config, survivor, message, history, questContext) {
  const apiKey = config.groqKey;
  if (!apiKey) throw new Error("Chave de API do Groq não configurada!");

  const url = "https://api.groq.com/openai/v1/chat/completions";
  const playerLang = detectPlayerLanguage(message);
  const systemPrompt = buildSystemPrompt(survivor, questContext, playerLang);

  const messages = [{ role: "system", content: systemPrompt }];
  if (Array.isArray(history)) {
    for (const h of history) {
      messages.push({
        role: h.role === "user" ? "user" : "assistant",
        content: h.text
      });
    }
  }
  messages.push({ role: "user", content: message });

  const body = {
    model: "llama-3.3-70b-versatile",
    messages: messages,
    temperature: 0.72,
    max_tokens: 420,
    response_format: { type: "json_object" }
  };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erro Groq (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const rawText = json.choices?.[0]?.message?.content;
  return parseAIResponse(rawText);
}

async function callOllama(config, survivor, message, history, questContext) {
  const baseUrl = config.ollamaUrl || "http://127.0.0.1:11434";
  const model = config.ollamaModel || "llama3";
  const url = `${baseUrl.replace(/\/+$/, "")}/api/chat`;

  const playerLang = detectPlayerLanguage(message);
  const systemPrompt = buildSystemPrompt(survivor, questContext, playerLang);
  const messages = [{ role: "system", content: systemPrompt }];
  if (Array.isArray(history)) {
    for (const h of history) {
      messages.push({
        role: h.role === "user" ? "user" : "assistant",
        content: h.text
      });
    }
  }
  messages.push({ role: "user", content: message });

  const body = {
    model: model,
    messages: messages,
    stream: false,
    format: "json",
    options: { temperature: 0.72 }
  };

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erro Ollama (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const rawText = json.message?.content;
  return parseAIResponse(rawText);
}

async function callOpenAI(config, survivor, message, history, questContext) {
  const apiKey = config.openaiKey;
  if (!apiKey) throw new Error("Chave de API da OpenAI não configurada!");

  const url = "https://api.openai.com/v1/chat/completions";
  const playerLang = detectPlayerLanguage(message);
  const systemPrompt = buildSystemPrompt(survivor, questContext, playerLang);

  const messages = [{ role: "system", content: systemPrompt }];
  if (Array.isArray(history)) {
    for (const h of history) {
      messages.push({
        role: h.role === "user" ? "user" : "assistant",
        content: h.text
      });
    }
  }
  messages.push({ role: "user", content: message });

  const body = {
    model: "gpt-4o-mini",
    messages: messages,
    temperature: 0.72,
    max_tokens: 420,
    response_format: { type: "json_object" }
  };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erro OpenAI (${res.status}): ${errText}`);
  }

  const json = await res.json();
  const rawText = json.choices?.[0]?.message?.content;
  return parseAIResponse(rawText);
}

function getOfflineSurvivorFallback(survivor, message, questContext) {
  const lower = (message || "").toLowerCase();
  const mode = questContext?.communicationMode || "RADIO";
  const stage = questContext?.stage || "STAGE_1_HOUSE_JOURNEY";
  const safeHouse = questContext?.safeHouse || {};
  const sId = survivor?.id || "survivor_clementine_01";
  const isClementine = !sId || sId === "survivor_clementine_01" || sId === "survivor_elena_01";
  const curTrust = typeof survivor?.trust === "number" ? survivor.trust : 55;

  if (!isClementine) {
    if (sId === "survivor_governor_01") {
      const govLines = [
        "Cale a boca, idiota. Quando eu quiser falar com você, vou estar na sua porta com um rifle.",
        "Não quero falar agora. Aproveite os poucos dias que te restam em Knox County.",
        "Você fala demais pra alguém que nem percebeu que meus homens já estão rastreando o seu sinal.",
        "Guarde o seu fôlego, herói de Irvington. Você e a garota vão precisar dele."
      ];
      const pick = govLines[Math.floor(Math.random() * govLines.length)];
      return {
        reply: pick,
        trustDelta: 0,
        offTopic: false,
        mood: "ANGRY",
        parentsDeathAcknowledged: false,
        action: "REFUSE"
      };
    }

    const explicitIntent = detectPlayerActionIntent(message);
    const mentionsFamilyOrClem = /(clementine|clem|menina|crian[cç]a|fam[ií]lia|proteg|ajuda|grupo|juntar|aliad|confia|amig|pais|louisville|kenny|glenn|maggie|rick)/i.test(lower);
    const gain = mentionsFamilyOrClem ? 18 : 12;
    const willBeRecruited = (curTrust + gain) >= 60;

    if (explicitIntent && curTrust < 60 && !mentionsFamilyOrClem) {
      if (sId === "survivor_kenny_01") {
        return {
          reply: "Calma lá, parceiro! Eu não te conheço e você já chega querendo me dar ordens? Perdi minha esposa Katjaa e meu filho pros mortos... me diz primeiro quem é você e pelo que você luta antes de pedir pra eu ir com você!",
          trustDelta: 2,
          offTopic: false,
          mood: "TENSE",
          parentsDeathAcknowledged: false,
          action: "REFUSE"
        };
      } else if (sId === "survivor_glenn_01") {
        return {
          reply: "Espera aí! Eu preciso proteger a Hannah aqui em Riverside e não vou simplesmente seguir ordens de um estranho! Me prova primeiro que você é de confiança e não vai colocar a Hannah em perigo!",
          trustDelta: 2,
          offTopic: false,
          mood: "TENSE",
          parentsDeathAcknowledged: false,
          action: "REFUSE"
        };
      } else if (sId === "survivor_maggie_01") {
        return {
          reply: "Não tão rápido! Depois que invadiram a fazenda do meu pai, o Daniel e eu não seguimos estranhos. Me convença de que você é alguém honrado antes de dar ordens!",
          trustDelta: 2,
          offTopic: false,
          mood: "TENSE",
          parentsDeathAcknowledged: false,
          action: "REFUSE"
        };
      } else if (sId === "survivor_rick_01") {
        return {
          reply: "Abaixe o tom. Eu fui xerife e sei reconhecer quando alguém tenta mandar sem ter conquistado respeito. Me responda primeiro: quem é você e quem você protege neste mundo?",
          trustDelta: 2,
          offTopic: false,
          mood: "TENSE",
          parentsDeathAcknowledged: false,
          action: "REFUSE"
        };
      }
    }

    if (sId === "survivor_kenny_01") {
      if (willBeRecruited || curTrust >= 60) {
        return {
          reply: "Então você atravessou o inferno para cuidar da pequena Clarice...? Cara, isso me lembra tanto o meu filho... Você tem palavra, parceiro! Tô fechado com você e com a Clarice! E escuta: ouvi no rádio 98.6 MHz um casal chamado Daniel e Hannah pedindo socorro na Clínica de Riverside!",
          trustDelta: gain,
          offTopic: false,
          mood: "HOPEFUL",
          parentsDeathAcknowledged: false,
          action: explicitIntent || "FOLLOW"
        };
      }
      return {
        reply: "Aqui é o Frank na Delegacia de Rosewood! Tenho armas e munição, mas não confio fácil em ninguém desde que perdi minha família. Me conta: o que um sobrevivente como você está fazendo por essas bandas?",
        trustDelta: gain,
        offTopic: false,
        mood: "TENSE",
        parentsDeathAcknowledged: false,
        action: "NONE"
      };
    }

    if (sId === "survivor_glenn_01") {
      if (willBeRecruited || curTrust >= 60) {
        return {
          reply: "Se você está protegendo a Clarice e o Frank confiou em você, então você é dos bons! Eu e a Hannah vamos com você — eu cuido dos carros e das buscas de suprimentos! Ah, captamos na frequência 107.4 MHz um ex-xerife chamado Marcus Vance na Delegacia de West Point!",
          trustDelta: gain,
          offTopic: false,
          mood: "HOPEFUL",
          parentsDeathAcknowledged: false,
          action: explicitIntent || "FOLLOW"
        };
      }
      return {
        reply: "Oi! Aqui é o Daniel, estou com a Hannah na Clínica de Riverside. Eu sou mecânico e batedor, mas a gente já passou por maus bocados com saqueadores... Você veio em paz mesmo?",
        trustDelta: gain,
        offTopic: false,
        mood: "TENSE",
        parentsDeathAcknowledged: false,
        action: "NONE"
      };
    }

    if (sId === "survivor_maggie_01") {
      if (willBeRecruited || curTrust >= 60) {
        return {
          reply: "Dá pra ver nos seus olhos que você protege a Clarice como se fosse sua filha. O Daniel e eu estamos com você! Sou médica, se estiver ferido é só me pedir curativo. E saiba que ouvimos o xerife Marcus Vance na 107.4 MHz lá na Delegacia de West Point!",
          trustDelta: gain,
          offTopic: false,
          mood: "HOPEFUL",
          parentsDeathAcknowledged: false,
          action: explicitIntent || "FOLLOW"
        };
      }
      return {
        reply: "Eu sou a Hannah e este é o Daniel. Estou cuidando dos suprimentos médicos aqui em Riverside, mas não abrimos a guarda pra qualquer um. Por que deveríamos confiar em você?",
        trustDelta: gain,
        offTopic: false,
        mood: "TENSE",
        parentsDeathAcknowledged: false,
        action: "NONE"
      };
    }

    if (sId === "survivor_rick_01") {
      if (willBeRecruited || curTrust >= 60) {
        return {
          reply: "Você salvou a Clarice, honrou a memória dos pais dela e uniu Frank, Daniel e Hannah. Pessoas como você são a única esperança que restou. Meu revólver e minha vida estão com o seu grupo agora, irmão. Vamos em frente!",
          trustDelta: gain,
          offTopic: false,
          mood: "HOPEFUL",
          parentsDeathAcknowledged: false,
          action: explicitIntent || "FOLLOW"
        };
      }
      return {
        reply: "Aqui é Marcus Vance na Delegacia de West Point. Antes de baixar minha arma, preciso saber: quantos infectados você já matou, quantas pessoas vivas você matou, e por quê?",
        trustDelta: gain,
        offTopic: false,
        mood: "TENSE",
        parentsDeathAcknowledged: false,
        action: "NONE"
      };
    }
  }

  const offTopicRegex = /\b(piada|futebol|flamengo|corinthians|tiktok|youtube|twitch|discord|bitcoin|cripto|receita de bolo|videogame|minecraft|fortnite|elei[cç][aã]o|pol[ií]tica|meme|namora comigo)\b/i;
  if (offTopicRegex.test(lower)) {
    return {
      reply: mode === "RADIO"
        ? "Por que você está falando essas bobagens?! Eu tenho 12 anos, estou assustada gastando as pilhas do walkie-talkie no meio dos monstros! Se for pra brincar comigo, eu vou desligar o rádio!"
        : "Isso não tem graça nenhuma! Tem monstros lá fora e você fica falando besteira numa hora dessas!",
      trustDelta: -10,
      offTopic: true,
      mood: "ANGRY",
      parentsDeathAcknowledged: false,
      action: mode === "RADIO" ? "NONE" : "REFUSE"
    };
  }

  const explicitIntent = detectPlayerActionIntent(message);
  const isEn = detectPlayerLanguage(message) === "EN";

  if (mode === "RADIO") {
    if (stage === "STAGE_4_PARENTS_FOUND_DEAD") {
      const toldDead = /(morr|morto|morta|n[aã]o resist|falec|bilhete|corpos|se foram|tarde demais|snif|sinto muito)/i.test(lower);
      if (toldDead) {
        return {
          reply: "N-não... não fala isso, por favor me diz que é mentira!! *soluçando* O meu pai era do Exército, ele me prometeu que ia voltar dessa viagem pra me abraçar! A mamãe disse que nunca ia me deixar sozinha... Primeiro a minha babá morreu, e agora o papai e a mamãe também morreram no aeroporto?! *chorando desesperada* Eu não tenho mais ninguém no mundo... Por favor, não morre aí também, volta logo pra mim!",
          trustDelta: 3,
          offTopic: false,
          mood: "HEARTBROKEN",
          parentsDeathAcknowledged: true,
          action: "WAIT"
        };
      }
      return {
        reply: "Alô?! Você já entrou no Saguão do Aeroporto de Louisville?! Achou meu pai Guilherme e minha mãe Cristiane?! Me diz o que você está vendo aí, por favor!",
        trustDelta: 1,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "NONE"
      };
    }

    if (stage === "STAGE_5_TOLD_CLEM_BY_RADIO") {
      return {
        reply: "*chorando baixinho*... Eu ainda não consigo acreditar que o papai e a mamãe se foram lá no aeroporto... Tô abraçando o boné azul que meu pai me deu e esperando você voltar. Por favor, não me deixa sozinha!",
        trustDelta: 2,
        offTopic: false,
        mood: "HEARTBROKEN",
        parentsDeathAcknowledged: true,
        action: "WAIT"
      };
    }

    if (stage === "STAGE_3_LOUISVILLE_SIEGE") {
      return {
        reply: "Estou segura aqui na casa com as portas barricadas segurando o walkie-talkie na 102.2! Toma muito cuidado entrando no Saguão do Aeroporto de Louisville e me avisa assim que achar meus pais!",
        trustDelta: 1,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "NONE"
      };
    }

    if (stage === "STAGE_6_GUARDIAN_BOND" || stage === "STAGE_2_CLEM_RESCUED") {
      if (explicitIntent) {
        return {
          reply: "Entendido! Estou te ouvindo na 102.2 MHz e vou fazer exatamente como você pediu!",
          trustDelta: 2,
          offTopic: false,
          mood: "SCARED",
          parentsDeathAcknowledged: false,
          action: explicitIntent
        };
      }
      return {
        reply: "Estou te ouvindo pelo walkie-talkie na 102.2 MHz! Toma muito cuidado com os monstros na estrada e volta logo pra perto de mim, tá bom?",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "NONE"
      };
    }

    // Se Clarice ja estiver perto do jogador, NUNCA dizer que esta trancada sozinha em Irvington!
    if (questContext?.playerNearClementine === true) {
      const nearLines = [
        "Tô bem aqui do seu lado! O sinal do rádio deu uma chiada, mas pode falar comigo!",
        "Estou te ouvindo sim! Fica de olho nos monstros por aqui, tô bem pertinho de você!",
        "Oi! Deu um pouquinho de estática aqui, mas tô firme com você. O que vamos fazer agora?"
      ];
      return {
        reply: nearLines[Math.floor(Math.random() * nearLines.length)],
        trustDelta: 1,
        offTopic: false,
        mood: "HOPEFUL",
        parentsDeathAcknowledged: false,
        action: explicitIntent || "NONE"
      };
    }

    // ATO I (APENAS STAGE_0 / STAGE_1 ANTES DO JOGADOR ENCONTRAR A CLARICE!):
    if (lower.includes("como") || lower.includes("sozinha") || lower.includes("baba") || lower.includes("babá") || lower.includes("pais") || lower.includes("pai") || lower.includes("mãe") || lower.includes("mae")) {
      return {
        reply: "Meus pais (Guilherme e Cristiane) estavam voltando de viagem de Louisville e eu fiquei em casa com a minha babá... mas a babá morreu quando os monstros atacaram e eu fiquei sozinha trancada aqui dentro da casa em Irvington! Vem me buscar por favor!",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "NONE"
      };
    }
    const act1RadioFallbacks = [
      "Tô te ouvindo na 102.2 MHz! O sinal tá chiando um pouco, mas continuo aqui trancada na minha casa em Irvington esperando você chegar!",
      "Alô? Ainda tô aqui na casa em Irvington, perto da minha casa na árvore! Tem monstros lá fora... você está conseguindo chegar perto?",
      "Câmbio! A bateria do walkie-talkie ainda aguenta, tô me escondendo aqui dentro em Irvington. Toma muito cuidado no caminho!"
    ];
    return {
      reply: act1RadioFallbacks[Math.floor(Math.random() * act1RadioFallbacks.length)],
      trustDelta: 1,
      offTopic: false,
      mood: "SCARED",
      parentsDeathAcknowledged: false,
      action: "NONE"
    };
  }

  // Modo Presencial (Etapa 2 na Casa em Irvington / Etapa 6)
  if (explicitIntent) {
    if (explicitIntent === "ENTER_VEHICLE") {
      return {
        reply: isEn ? "I'm getting in the car! Can I look out the window? Ready when you are!" : "Já estou entrando no carro! Posso olhar pela janela? Tô pronta!",
        language: isEn ? "EN" : "PT",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "ENTER_VEHICLE"
      };
    }
    if (explicitIntent === "EXIT_VEHICLE") {
      return {
        reply: isEn ? "I'm out of the car! Right beside you!" : "Saí do carro! Tô bem aqui do seu lado!",
        language: isEn ? "EN" : "PT",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "EXIT_VEHICLE"
      };
    }
    if (explicitIntent === "FOLLOW") {
      return {
        reply: isEn ? "Okay! I'll stay right behind you, don't leave me behind!" : "Tá bom! Já estou indo bem pertinho atrás de você, não me deixa pra trás!",
        language: isEn ? "EN" : "PT",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "FOLLOW"
      };
    }
    if (explicitIntent === "WAIT") {
      return {
        reply: isEn ? "I'll wait quietly right here until you come back. Please hurry back!" : "Vou ficar paradinha esperando aqui até você voltar. Volta logo, por favor!",
        language: isEn ? "EN" : "PT",
        trustDelta: 1,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "WAIT"
      };
    }
    if (explicitIntent === "ATTACK") {
      return {
        reply: isEn ? "Hold on! I'll help you fight with my hammer! Watch out for them!" : "Segura firme! Eu vou te ajudar com o meu martelo! Cuidado com eles!",
        language: isEn ? "EN" : "PT",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "ATTACK"
      };
    }
    if (explicitIntent === "HIDE") {
      return {
        reply: isEn ? "I'll stay hidden with the walkie-talkie on 102.2 MHz! Call me on the radio if you need me!" : "Vou me esconder aqui bem quietinha com o walkie-talkie na 102.2 MHz! Me chama pelo rádio se precisar!",
        language: isEn ? "EN" : "PT",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "HIDE"
      };
    }
    if (explicitIntent === "CROUCH") {
      return {
        reply: isEn ? "*whispering, crouching* Shh... I'll stay low so they won't spot us..." : "*sussurrando, abaixada* Shh... vou andar bem abaixadinha pra eles não verem a gente...",
        language: isEn ? "EN" : "PT",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "CROUCH"
      };
    }
    if (explicitIntent === "SILENCE") {
      return {
        reply: isEn ? "*whispering* ...okay, total silence. I won't make a sound." : "*sussurrando* ...tá bom, silêncio absoluto. Não vou dar nem um pio.",
        language: isEn ? "EN" : "PT",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "SILENCE"
      };
    }
    if (explicitIntent === "SCAVENGE") {
      return {
        reply: isEn ? "I'll quickly check the nearby cabinets to see if I can find some supplies for us!" : "Vou dar uma olhada rápida nos armários aqui perto pra ver se acho suprimentos pra gente!",
        language: isEn ? "EN" : "PT",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "SCAVENGE"
      };
    }
    if (explicitIntent === "HEAL") {
      return {
        reply: isEn ? "Let me put a bandage on you real quick! My mom taught me... I don't want to lose you to the walkers!" : "Deixa eu pôr uma atadura em você rapidinho! Minha mãe me ensinou... Eu não quero perder você pros monstros!",
        language: isEn ? "EN" : "PT",
        trustDelta: 2,
        offTopic: false,
        mood: "SCARED",
        parentsDeathAcknowledged: false,
        action: "HEAL"
      };
    }
  }

  if (lower.includes("baba") || lower.includes("babá") || lower.includes("sozinha")) {
    return {
      reply: "Quando meus pais estavam voltando de viagem pelo Aeroporto de Louisville, eu fiquei aqui em casa com a minha babá... mas a babá morreu quando os monstros invadiram e eu me tranquei sozinha dentro de casa!",
      trustDelta: 2,
      offTopic: false,
      mood: "SCARED",
      parentsDeathAcknowledged: false,
      action: "NONE"
    };
  }
  if (lower.includes("livro") || lower.includes("vhs") || lower.includes("fita") || lower.includes("armario") || lower.includes("armário") || lower.includes("exército") || lower.includes("exercito") || lower.includes("combatente")) {
    return {
      reply: "Você vai precisar saber atirar e lutar em Louisville, pois lá está infestado de zumbis... Meu pai é ex-combatente do Exército, creio que tem livros no armário e fitas VHS que podem te ajudar a se defender melhor!",
      trustDelta: 2,
      offTopic: false,
      mood: "SCARED",
      parentsDeathAcknowledged: false,
      action: "NONE"
    };
  }
  if (lower.includes("barric") || lower.includes("janela") || lower.includes("porta") || lower.includes("segura")) {
    return {
      reply: `Por favor, barrica bem as portas e janelas da casa (${safeHouse.barricadedCount || 0}/3 prontas) e deixa os armários cheios de alimento e água (${safeHouse.cabinetFood || 0}/5 comidas, ${safeHouse.cabinetWater || 0}/2 águas) pra eu ficar em segurança aqui com o walkie-talkie na 102.2 MHz!`,
      trustDelta: 2,
      offTopic: false,
      mood: "SCARED",
      parentsDeathAcknowledged: false,
      action: "HIDE"
    };
  }
  if (lower.includes("água") || lower.includes("agua") || lower.includes("comida")) {
    return {
      reply: "Muito obrigada! Não esquece também de deixar os armários aqui da casa cheios de comida e água e barricar as portas e janelas antes de ir procurar meus pais no Saguão do Aeroporto de Louisville!",
      trustDelta: 3,
      offTopic: false,
      mood: "SCARED",
      parentsDeathAcknowledged: false,
      action: "RECEIVE_SUPPLIES"
    };
  }
  if (lower.includes("curativo") || lower.includes("ferid") || lower.includes("machuc")) {
    return {
      reply: "Deixa eu pôr uma atadura em você rapidinho! Minha mãe me ensinou... Eu não quero perder você pros monstros!",
      trustDelta: 2,
      offTopic: false,
      mood: "SCARED",
      parentsDeathAcknowledged: false,
      action: "HEAL"
    };
  }

  return {
    reply: "Eu fiquei com a minha babá quando meus pais voltaram de viagem de Louisville, mas a babá morreu e eu fiquei sozinha dentro de casa... Na última vez que falei com meu pai Ed e minha mãe Cristiane pelo rádio, eles estavam no Saguão do Aeroporto de Louisville! Meu pai é ex-combatente do Exército, tem livros e fitas VHS no armário pra te ajudar a lutar melhor!",
    trustDelta: 1,
    offTopic: false,
    mood: "SCARED",
    parentsDeathAcknowledged: false,
    action: "NONE"
  };
}

async function generateDialogue(config, survivor, message, history, questContext) {
  const provider = (config.provider || "gemini").toLowerCase();
  let result = null;

  try {
    switch (provider) {
      case "gemini":
        result = await callGemini(config, survivor, message, history, questContext);
        break;
      case "groq":
        result = await callGroq(config, survivor, message, history, questContext);
        break;
      case "ollama":
        result = await callOllama(config, survivor, message, history, questContext);
        break;
      case "openai":
        result = await callOpenAI(config, survivor, message, history, questContext);
        break;
      default:
        throw new Error(`Provedor desconhecido: ${provider}`);
    }
  } catch (err) {
    if (provider === "gemini" && config.groqKey) {
      try {
        console.log("[Fallback] Limite de cota Gemini atingido. Alternando automaticamente para Groq...");
        result = await callGroq(config, survivor, message, history, questContext);
      } catch (e2) {}
    }

    if (!result) {
      console.warn(`[IA Fallback] ${err.message} -> Gerando resposta contextual da campanha.`);
      result = getOfflineSurvivorFallback(survivor, message, questContext);
    }
  }

  const isClem = !survivor?.id || survivor.id === "survivor_clementine_01" || survivor.id === "survivor_elena_01";
  const curTrust = typeof survivor?.trust === "number" ? survivor.trust : 55;
  const newTrust = curTrust + (Number(result.trustDelta) || 0);
  const explicitIntent = detectPlayerActionIntent(message);
  const stage = questContext?.stage || "STAGE_1_HOUSE_JOURNEY";
  const isAloneAct1 = (stage === "STAGE_0_BROADCAST" || stage === "STAGE_1_HOUSE_JOURNEY");
  const isNearClem = (questContext?.playerNearClementine === true) || (questContext?.communicationMode === "FACE_TO_FACE" && questContext?.playerNearClementine !== false);

  // Garante precisao nos comandos do jogador, MAS RESPEITA RECUSA/DISCORDANCIA GENUINA DA IA ("REFUSE" / disagreed)!
  const aiExplicitlyRefused = (result.action === "REFUSE") || (result.disagreed === true && result.action === "NONE" && Boolean(explicitIntent));
  if (explicitIntent && !aiExplicitlyRefused) {
    if (isClem) {
      if (explicitIntent === "FOLLOW" && (!isNearClem || isAloneAct1)) {
        result.action = "REFUSE";
        result.reply = "Eu não consigo ir até aí sozinha, você está muito longe de mim! Chegue mais perto de mim primeiro para eu poder te seguir em segurança!";
      } else if (!isAloneAct1 || explicitIntent === "HIDE" || explicitIntent === "WAIT" || explicitIntent === "SILENCE") {
        result.action = explicitIntent;
        if ((result.trustDelta || 0) < 0) result.trustDelta = 1;
      }
    } else {
      result.action = (newTrust < 60) ? "REFUSE" : explicitIntent;
    }
  } else if (aiExplicitlyRefused) {
    result.action = "REFUSE";
    result.disagreed = true;
  } else if (isClem && result.action === "FOLLOW" && (!isNearClem || isAloneAct1)) {
    result.action = "REFUSE";
    result.reply = "Eu não consigo ir até aí sozinha, você está muito longe de mim! Chegue mais perto de mim primeiro para eu poder te seguir em segurança!";
  } else if (!isClem && newTrust < 60 && result.action !== "REFUSE" && result.action !== "NONE") {
    result.action = "REFUSE";
  }

  return result;
}

// Audicao Multimodal + Resposta em 1 unica chamada (Microfone WAV -> Transcricao + Resposta do Sobrevivente)
async function generateVoiceDialogue(config, survivor, wavBuffer, history, questContext, onLog = null) {
  if (!wavBuffer || wavBuffer.length < 1600) {
    return {
      playerTranscript: "",
      reply: "*KZZZT*... Cortou rapidinho demais! Segura ou aperta [V] um pouquinho mais pra falar comigo, câmbio!",
      trustDelta: 0,
      offTopic: false,
      mood: "SCARED",
      parentsDeathAcknowledged: false,
      action: "NONE"
    };
  }

  if (config.geminiKey) {
    const sLabel = survivor?.fullname || "Clarice";
    const isClariceVoice = !survivor?.id || survivor.id === "survivor_clementine_01" || survivor.id === "survivor_elena_01";
    const voiceReplyHint = isClariceVoice
      ? "Sua fala como Clarice de 12 anos (100% no mesmo idioma do jogador)"
      : `Sua fala como ${sLabel} dentro do personagem (100% no mesmo idioma do jogador)`;
    const systemPrompt = buildSystemPrompt(survivor, questContext, "PT") + `\n
ENTRADA DE ÁUDIO DE MICROFONE DO JOGADOR (PORTUGUÊS, INGLÊS OU ESPANHOL):
O jogador acabou de falar com você (${sLabel}) usando o microfone!
1. Ouça com máxima atenção o áudio e responda 100% no idioma falado pelo jogador (ou no idioma selecionado ${resolveSelectedLanguage(questContext, "PT")}):
   * PORTUGUÊS -> "language": "PT", responda 100% em Português (PT-BR).
   * INGLÊS -> "language": "EN", responda 100% em Inglês (EN).
   * ESPANHOL -> "language": "ES", responda 100% em Espanhol (ES).
2. REGRA ABSOLUTA DE IDIOMA: NUNCA misture idiomas na mesma fala!
3. Se o que ele falou for algo aleatório fora do jogo, piada, meme ou trollagem, dê uma bronca no idioma dele, marque "offTopic": true, "mood": "ANGRY" e aplique "trustDelta" negativo.
4. Se o jogador disser o nome dele ("me chamo X", "meu nome é X", "my name is X", "I'm X"), capture o nome no campo "learnedPlayerName".
5. Se estivermos na fase STAGE_4_PARENTS_FOUND_DEAD e o jogador contar no áudio que seus pais (Guilherme (Gui) e Cristiane (Cris)) estão mortos, reaja chorando desolada no idioma dele e marque "parentsDeathAcknowledged": true e "mood": "HEARTBROKEN".
Formato JSON obrigatório:
{
  "playerTranscript": "O que o jogador falou (no idioma dele)",
  "reply": "${voiceReplyHint}",
  "language": "PT",
  "learnedPlayerName": null,
  "trustDelta": 1,
  "offTopic": false,
  "mood": "SCARED",
  "parentsDeathAcknowledged": false,
  "action": "NONE"
}`;

    const contents = [];
    if (Array.isArray(history)) {
      for (const h of history) {
        if (h && h.text) {
          contents.push({
            role: h.role === "user" ? "user" : "model",
            parts: [{ text: h.text }]
          });
        }
      }
    }

    const voiceUserParts = [
      { text: "Ouça com máxima atenção a fala do jogador no áudio abaixo (em Português ou em Inglês), observe a imagem real da tela do jogo (se anexada) e a visão 3D em tempo real, e responda em JSON com playerTranscript, reply no MESMO idioma falado, language ('PT' ou 'EN'), learnedPlayerName, trustDelta, offTopic, mood, parentsDeathAcknowledged e action:" },
      {
        inlineData: {
          mimeType: "audio/wav",
          data: wavBuffer.toString("base64")
        }
      }
    ];

    if (questContext?.communicationMode !== "RADIO" || questContext?.playerNearClementine === true) {
      try {
        const screenB64 = await captureLiveGameScreenBase64(450);
        if (screenB64 && screenB64.length > 500) {
          voiceUserParts.push({
            inlineData: {
              mimeType: "image/jpeg",
              data: screenB64
            }
          });
        }
      } catch (e) {}
    }

    contents.push({
      role: "user",
      parts: voiceUserParts
    });

    let lastErr = null;
    const keys = parseGeminiKeys(config.geminiKey);
    const now = Date.now();
    const deadline = now + 25000;
    const activeVoiceModels = GEMINI_VOICE_MODELS.filter((m) => (llmModelCooldownUntil.get(m) || 0) <= now);
    const modelsToTry = activeVoiceModels.length > 0 ? activeVoiceModels : GEMINI_VOICE_MODELS;

    for (let kIdx = 0; kIdx < keys.length; kIdx++) {
      if (Date.now() >= deadline) break;
      const apiKey = keys[(geminiKeyRotationIdx + kIdx) % keys.length];
      for (const model of modelsToTry) {
        const remainingMs = deadline - Date.now();
        if (remainingMs < 2000) break;
        try {
          const body = {
            contents,
            systemInstruction: { parts: [{ text: systemPrompt }] },
            generationConfig: buildGeminiGenerationConfig(model, 0.65)
          };

          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
          const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(Math.min(11000, remainingMs))
          });

          if (res.ok) {
            geminiKeyRotationIdx = (geminiKeyRotationIdx + kIdx + 1) % keys.length;
            const json = await res.json();
            const rawText = extractGeminiResponseText(json);
            const base = parseAIResponse(rawText);
            const transcript = (base.playerTranscript || "").trim();
            const hasValidReply = base.reply && base.reply.trim().length > 3 && base.reply !== "..." && !base.reply.includes("Só ouvi chiado");

            if (!transcript && !hasValidReply) {
              continue;
            }

            let finalReply = hasValidReply
              ? base.reply
              : getOfflineSurvivorFallback(survivor, transcript, questContext).reply;

            const isClemVoice = !survivor?.id || survivor.id === "survivor_clementine_01" || survivor.id === "survivor_elena_01";
            const isNearClemVoice = (questContext?.playerNearClementine === true) || (questContext?.communicationMode === "FACE_TO_FACE" && questContext?.playerNearClementine !== false);
            const explicitVoiceIntent = detectPlayerActionIntent(transcript);
            const aiVoiceRefused = (base.action === "REFUSE") || (base.disagreed === true);
            if ((!base.action || base.action === "NONE") && !aiVoiceRefused) {
              if (explicitVoiceIntent) {
                base.action = explicitVoiceIntent;
              }
            } else if (aiVoiceRefused && explicitVoiceIntent) {
              base.action = "REFUSE";
              base.disagreed = true;
            }

            if (isClemVoice && (base.action === "FOLLOW" || (explicitVoiceIntent === "FOLLOW" && !aiVoiceRefused)) && !isNearClemVoice) {
              base.action = "REFUSE";
              finalReply = (base.language === "EN")
                ? "I can't go over there by myself, you're too far away from me! Come closer to me first so I can follow you safely!"
                : "Eu não consigo ir até aí sozinha, você está muito longe de mim! Chegue mais perto de mim primeiro para eu poder te seguir em segurança!";
            } else if (questContext && questContext.communicationMode === "RADIO") {
              if (base.action !== "HIDE" && base.action !== "WAIT" && base.action !== "SILENCE" && base.action !== "FOLLOW" && base.action !== "REFUSE") {
                base.action = "NONE";
              }
            }

            return {
              playerTranscript: transcript || "[Áudio de voz na 102.2 MHz]",
              reply: finalReply,
              language: base.language || "PT",
              learnedPlayerName: base.learnedPlayerName || null,
              trustDelta: base.trustDelta,
              offTopic: base.offTopic === true,
              mood: base.mood || "SCARED",
              disagreed: base.disagreed === true || base.action === "REFUSE",
              stressDelta: Number(base.stressDelta || 0),
              moraleDelta: Number(base.moraleDelta || 0),
              feelingNote: base.feelingNote || "",
              parentsDeathAcknowledged: base.parentsDeathAcknowledged === true,
              action: base.action
            };
          }

          const errTxt = await res.text();
          if (res.status === 429 || res.status === 503) {
            llmModelCooldownUntil.set(model, Date.now() + 60000);
          } else if (res.status === 404 || res.status === 400) {
            llmModelCooldownUntil.set(model, Date.now() + 600000);
          }
          lastErr = new Error(`HTTP ${res.status} (${model}): ${errTxt.slice(0, 120)}`);
        } catch (err) {
          llmModelCooldownUntil.set(model, Date.now() + 60000);
          lastErr = err;
        }
      }
    }
    if (onLog && lastErr) {
      onLog("AVISO", `Limite/demanda na API Gemini (${lastErr.message}). Usando resposta instantânea da campanha!`);
    }
    const fb = getOfflineSurvivorFallback(survivor, "", questContext);
    return {
      playerTranscript: "[Mensagem de voz no Walkie-Talkie]",
      ...fb
    };
  }

  throw new Error("Configure uma chave Gemini no painel (localhost:3000) para usar reconhecimento de voz integrado.");
}

// =========================================================================
// ETAPA 3: CONVERSAS ESPONTANEAS ENTRE DOIS NPCS ALIADOS (1 CHAMADA UNICA)
// =========================================================================
const SOCIAL_SHORT_BIOS = {
  survivor_clementine_01: "Clarice (12 anos): garota corajosa, doce, observadora; pais Guilherme (Gui) e Cristiane (Cris); protegida do grupo.",
  survivor_kenny_01: "Frank (~50 anos): veterano militar/armeiro, rabugento mas muito leal e protetor, fala com franqueza e humor aspero.",
  survivor_glenn_01: "Daniel (~30 anos): batedor e mecanico agil, otimista, esperto, companheiro dedicado da Hannah.",
  survivor_maggie_01: "Hannah (~25 anos): medica de campo firme, empatica e pratica, esposa/parceira do Daniel, cuida da saude do grupo.",
  survivor_rick_01: "Xerife Marcus Vance (~45 anos): ex-xerife e braco direito do jogador (lider principal); calmo, estrategico e autoridade moral."
};

function sanitizeSocialText(str) {
  return String(str || "")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\uFFFD+/g, "")
    .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|\uD83C[\uDF00-\uDFFF]|\uD83D[\uDC00-\uDE4F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

async function generateSocialDialogue(config, socialPayload, onLog = null) {
  const keys = parseGeminiKeys(config?.geminiKey);
  if (!keys || keys.length === 0) {
    return { ok: false, reason: "no_gemini_key" };
  }

  const pA = socialPayload?.participantA || {};
  const pB = socialPayload?.participantB || {};
  const idA = String(pA.id || "survivor_clementine_01");
  const idB = String(pB.id || "survivor_kenny_01");
  const nameA = String(pA.name || "Clarice");
  const nameB = String(pB.name || "Frank");
  const bioA = SOCIAL_SHORT_BIOS[idA] || `${nameA}: sobrevivente aliado do grupo.`;
  const bioB = SOCIAL_SHORT_BIOS[idB] || `${nameB}: sobrevivente aliado do grupo.`;

  const rel = socialPayload?.relationship || {};
  const memories = Array.isArray(socialPayload?.memories) ? socialPayload.memories.slice(-3) : [];
  const lastTopics = Array.isArray(socialPayload?.lastTopics) ? socialPayload.lastTopics.slice(-3) : [];
  const evt = socialPayload?.event || {};
  const worldCtx = String(socialPayload?.worldSummary || "Knox County");
  const socialLang = resolveSelectedLanguage({ selectedLanguage: socialPayload?.selectedLanguage }, "PT");
  const socialLangLabel = socialLang === "EN" ? "English (EN)" : (socialLang === "ES" ? "Español (ES)" : "Português Brasileiro (PT-BR)");

  const prompt = `Você é o roteirista de diálogos espontâneos entre dois NPCs aliados em Project Zomboid (Living Survivors AI).
O JOGADOR é o Líder Principal do grupo (e o Xerife Marcus Vance é o braço direito do jogador).
IDIOMA OBRIGATÓRIO DAS FALAS: **${socialLangLabel}**! Todas as falas de "turns" DEVEM ser 100% em ${socialLangLabel}!

PARTICIPANTES (SOMENTE ESTES 2 PODEM FALAR):
- A [id="${idA}"]: ${bioA} (Vida: ${pA.health ?? 95}%, Ordem: ${pA.order || "Seguindo"})
- B [id="${idB}"]: ${bioB} (Vida: ${pB.health ?? 95}%, Ordem: ${pB.order || "Seguindo"})

SITUAÇÃO ATUAL:
- Evento gatilho: ${evt.type || "CALM_TRAVEL"} — ${evt.summary || "Momento calmo juntos"}
- Ambiente: ${worldCtx}
- Relacionamento atual: afinidade=${rel.affinity ?? 30}, confiança=${rel.trust ?? 50}, tensão=${rel.tension ?? 10}, tom="${rel.tone || "amizade"}"
- Memórias recentes da dupla: ${memories.length > 0 ? memories.join(" | ") : "nenhuma registrada ainda"}
- Temas já falados recentemente (NÃO repita): ${lastTopics.length > 0 ? lastTopics.join(", ") : "nenhum"}

REGRAS ESTRITAS:
1. Gere uma conversa curta, natural e imersiva em Português Brasileiro (PT-BR) com **2 a 3 falas** alternadas entre A e B (máximo 135 caracteres por fala).
2. Cada personagem deve falar fielmente à sua personalidade (pode demonstrar preocupação, amizade, humor leve, discordância saudável ou desconfiança).
3. NUNCA execute comandos no jogo, NUNCA use emojis e NUNCA cite The Walking Dead ou nomes antigos.
4. Responda APENAS um JSON válido neste formato exato:
{
  "topic": "tema_curto_sem_espacos",
  "turns": [
    { "speakerId": "${idA}", "text": "Fala natural do primeiro personagem", "mood": "HOPEFUL" },
    { "speakerId": "${idB}", "text": "Resposta natural do segundo personagem", "mood": "HOPEFUL" }
  ],
  "affinityDelta": 2,
  "tensionDelta": 0,
  "memorySummary": "Resumo em 1 frase curta do que aconteceu nesta conversa."
}`;

  const now = Date.now();
  const activeModels = GEMINI_TEXT_MODELS.filter((m) => (llmModelCooldownUntil.get(m) || 0) <= now);
  const modelsToTry = (activeModels.length > 0 ? activeModels : GEMINI_TEXT_MODELS).slice(0, 2);

  for (let kIdx = 0; kIdx < Math.min(keys.length, 2); kIdx++) {
    const apiKey = keys[(geminiKeyRotationIdx + kIdx) % keys.length];
    for (const model of modelsToTry) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: buildGeminiGenerationConfig(model, 0.85, 700)
          }),
          signal: AbortSignal.timeout(10000)
        });

        if (!res.ok) {
          if (res.status === 429 || res.status === 503) {
            llmModelCooldownUntil.set(model, Date.now() + 30000);
          }
          continue;
        }

        const json = await res.json();
        const rawText = extractGeminiResponseText(json);
        const match = rawText.match(/\{[\s\S]*\}/);
        if (!match) continue;

        const parsed = JSON.parse(match[0]);
        const validIds = new Set([idA, idB]);
        const rawTurns = Array.isArray(parsed.turns) ? parsed.turns : [];
        const cleanTurns = [];
        for (const t of rawTurns) {
          if (!t || !validIds.has(String(t.speakerId || ""))) continue;
          const cleanTxt = sanitizeSocialText(t.text);
          if (cleanTxt.length < 3) continue;
          cleanTurns.push({
            speakerId: String(t.speakerId),
            text: cleanTxt,
            mood: String(t.mood || "HOPEFUL").toUpperCase()
          });
          if (cleanTurns.length >= 4) break;
        }

        if (cleanTurns.length < 2) continue;

        const clampDelta = (v) => Math.max(-8, Math.min(8, Math.round(Number(v) || 0)));
        if (onLog) {
          onLog("SOCIAL", `Diálogo espontâneo gerado (${nameA} <-> ${nameB} | ${cleanTurns.length} falas | ${model})`);
        }
        return {
          ok: true,
          topic: sanitizeSocialText(parsed.topic || evt.type || "conversa").slice(0, 48),
          turns: cleanTurns,
          affinityDelta: clampDelta(parsed.affinityDelta),
          tensionDelta: clampDelta(parsed.tensionDelta),
          memorySummary: sanitizeSocialText(parsed.memorySummary || `${nameA} e ${nameB} conversaram durante ${evt.type || "a jornada"}.`)
        };
      } catch (err) {
        if (onLog) {
          onLog("SOCIAL", `Aviso Gemini social (${model}): ${err.message.slice(0, 80)}`);
        }
      }
    }
  }

  return { ok: false, reason: "gemini_unavailable" };
}

module.exports = {
  generateDialogue,
  generateVoiceDialogue,
  generateSocialDialogue,
  buildSystemPrompt,
  parseAIResponse,
  getOfflineSurvivorFallback
};
