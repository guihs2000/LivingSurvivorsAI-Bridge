
































/**
 * Living Survivors AI - Servidor Intermediario em Node.js (Etapa 2)
 * Ponte entre o Project Zomboid (Build 42) e Provedores de IA Generativa.
 */

const http = require("http");
const fs = require("fs");
const path = require("path");
const { generateDialogue, generateVoiceDialogue, generateSocialDialogue } = require("./ai-providers");
const { audioIO, enhanceCapturedMicWav } = require("./audio-io");
const { speakElenaReply } = require("./voice-engine");
const { startBackgroundVisionRefresh } = require("./screen-vision");

const CONFIG_FILE = path.join(__dirname, "config.json");
let config = {
  provider: "gemini",
  geminiKey: "",
  groqKey: "",
  openaiKey: "",
  ollamaUrl: "http://127.0.0.1:11434",
  ollamaModel: "llama3:latest",
  voiceVolume: 1.5,
  port: 3000
};

// Carrega configuracao persistida
function loadConfig() {
  if (fs.existsSync(CONFIG_FILE)) {
    try {
      const data = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
      config = { ...config, ...data };
    } catch (e) {
      console.error("[Erro] Falha ao ler config.json:", e.message);
    }
  }
}

function saveConfig(newConfig) {
  config = { ...config, ...newConfig };
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), "utf-8");
}

loadConfig();

// Localiza todos os diretorios IPC possiveis do Project Zomboid Build 42:
// - B42 atual: Zomboid/mod_storage/livingsurvivorsai (Publico) e livingsurvivorsai_dev (ADM/DEV)
// - B42 legado: Zomboid/Lua
const IPC_REQ_NAME = "living_ai_request.json";
const IPC_RES_NAME = "living_ai_response.json";
const IPC_VOICE_NAME = "living_voice_cmd.json";
const IPC_HB_NAME = "living_heartbeat.json";

function getZomboidRootDir() {
  const userProfile = process.env.USERPROFILE || process.env.HOME || "";
  return path.join(userProfile, "Zomboid");
}

function getZomboidLuaDir() {
  const luaDir = path.join(getZomboidRootDir(), "Lua");
  if (!fs.existsSync(luaDir)) {
    try { fs.mkdirSync(luaDir, { recursive: true }); } catch (e) { }
  }
  return luaDir;
}

const zomboidRootDir = getZomboidRootDir();
const zomboidLuaDir = getZomboidLuaDir();
const zomboidModStorageDir = path.join(zomboidRootDir, "mod_storage");

let activeIpcDir = zomboidLuaDir;
let lastCandidateScanMs = 0;
let cachedCandidateDirs = [zomboidLuaDir];

function getCandidateIpcDirs(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && now - lastCandidateScanMs < 2000 && cachedCandidateDirs.length > 0) {
    return cachedCandidateDirs;
  }
  lastCandidateScanMs = now;

  const seen = new Set();
  const dirs = [];
  const addDir = (d) => {
    if (!d) return;
    const norm = path.normalize(d);
    const key = norm.toLowerCase();
    if (!seen.has(key) && fs.existsSync(norm)) {
      seen.add(key);
      dirs.push(norm);
    }
  };

  // Prioridade 1: Pastas oficiais do mod_storage (Project Zomboid Build 42 atual!)
  addDir(path.join(zomboidModStorageDir, "livingsurvivorsai"));
  addDir(path.join(zomboidModStorageDir, "livingsurvivorsai_dev"));

  // Prioridade 2: Qualquer outra subpasta de mod_storage que contenha arquivos living_*
  try {
    if (fs.existsSync(zomboidModStorageDir)) {
      const entries = fs.readdirSync(zomboidModStorageDir, { withFileTypes: true });
      for (const ent of entries) {
        if (!ent.isDirectory()) continue;
        const full = path.join(zomboidModStorageDir, ent.name);
        if (
          ent.name.toLowerCase().includes("living") ||
          fs.existsSync(path.join(full, IPC_HB_NAME)) ||
          fs.existsSync(path.join(full, IPC_REQ_NAME))
        ) {
          addDir(full);
        }
      }
    }
  } catch (e) { }

  // Prioridade 3: Pasta legada Zomboid/Lua (compatibilidade com versoes anteriores da B42)
  addDir(zomboidLuaDir);

  if (dirs.length === 0) dirs.push(zomboidLuaDir);
  cachedCandidateDirs = dirs;
  return dirs;
}

// Leitura e escrita seguras contra travamento simultaneo (EBUSY / EPERM) no Windows
function safeStatSync(filePath) {
  try {
    return fs.statSync(filePath);
  } catch (e) {
    return null;
  }
}

function safeReadFileSync(filePath, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      return fs.readFileSync(filePath, "utf-8");
    } catch (e) {
      if (e && (e.code === "ENOENT")) return "";
      if (i === retries - 1) return "";
    }
  }
  return "";
}

function safeWriteFileSync(filePath, content, retries = 4) {
  for (let i = 0; i < retries; i++) {
    try {
      fs.writeFileSync(filePath, content, "utf-8");
      return true;
    } catch (e) {
      if (i === retries - 1) {
        addLog("ERRO", `Falha ao gravar arquivo IPC (${path.basename(filePath)}): ${e.message}`);
        return false;
      }
    }
  }
  return false;
}

function setActiveIpcDir(dir) {
  if (!dir) return;
  const norm = path.normalize(dir);
  if (norm.toLowerCase() !== String(activeIpcDir || "").toLowerCase()) {
    activeIpcDir = norm;
    addLog("IPC", `Canal IPC ativo conectado automaticamente: ${activeIpcDir}`);
  }
}

function clearFileInAllCandidates(fileName) {
  for (const dir of getCandidateIpcDirs()) {
    const fp = path.join(dir, fileName);
    if (fs.existsSync(fp)) {
      safeWriteFileSync(fp, "");
    }
  }
}

// Buffer de logs recentes para a interface web
const recentLogs = [];
function addLog(type, message) {
  const timestamp = new Date().toLocaleTimeString("pt-BR");
  const entry = { timestamp, type, message };
  recentLogs.unshift(entry);
  if (recentLogs.length > 80) recentLogs.pop();
  console.log(`[${timestamp}] [${type}] ${message}`);
}

// Protecao global anti-crash: garante que o servidor NUNCA feche por erro transitorio de rede/disco/audio
process.on("uncaughtException", (err) => {
  addLog("ERRO", `[RECUPERADO] Exceção não tratada capturada (servidor mantido online): ${err?.message || err}`);
});
process.on("unhandledRejection", (reason) => {
  addLog("ERRO", `[RECUPERADO] Promise rejeitada capturada (servidor mantido online): ${reason?.message || reason}`);
});

// -------------------------------------------------------------
// DETECÇÃO DE ATIVIDADE DO PROJECT ZOMBOID (CORTE AUTOMÁTICO DE ÁUDIO)
// -------------------------------------------------------------
let lastKnownHeartbeat = 0;
let lastHeartbeatInGame = false;
let isZomboidProcAlive = false;
let isCheckingProc = false;
let lastProcessCheckTime = 0;
const { exec } = require("child_process");

function checkZomboidProcessAsync() {
  const now = Date.now();
  if (isCheckingProc || now - lastProcessCheckTime < 10000) return;
  lastProcessCheckTime = now;
  isCheckingProc = true;
  try {
    const cp = exec('tasklist /FI "IMAGENAME eq ProjectZomboid64.exe" /NH', { timeout: 4000 }, (err, stdout) => {
      isCheckingProc = false;
      if (!err && stdout) {
        isZomboidProcAlive = stdout.toLowerCase().includes("projectzomboid64");
      } else {
        isZomboidProcAlive = false;
      }
    });
    if (cp) {
      cp.on("error", () => { isCheckingProc = false; });
    }
  } catch (e) {
    isCheckingProc = false;
  }
}

function readZomboidHeartbeat() {
  const dirs = getCandidateIpcDirs();
  const now = Date.now();
  let bestDir = null;
  let bestMtime = 0;
  let bestInGame = false;

  for (const dir of dirs) {
    const hbFile = path.join(dir, IPC_HB_NAME);
    const stats = safeStatSync(hbFile);
    if (!stats || stats.mtimeMs <= bestMtime) continue;

    // Janela tolerante de 12s (evita falso-desconectado durante travadinhas ou autosave do PZ!)
    if (now - stats.mtimeMs < 12000) {
      const raw = safeReadFileSync(hbFile).trim();
      if (raw) {
        try {
          const hb = JSON.parse(raw);
          bestMtime = stats.mtimeMs;
          bestDir = dir;
          bestInGame = (hb && hb.inGame !== false);
        } catch (e) { }
      }
    }
  }

  if (bestDir && bestInGame) {
    setActiveIpcDir(bestDir);
    lastKnownHeartbeat = bestMtime;
    lastHeartbeatInGame = true;
    return true;
  }

  lastHeartbeatInGame = false;
  return false;
}

function isGameActive() {
  checkZomboidProcessAsync();
  const hasFreshHeartbeat = readZomboidHeartbeat();
  if (hasFreshHeartbeat) {
    return true;
  }
  return false;
}

// Watchdog de 1s: corte de audio se jogador sair do PZ + destravamento automatico de isProcessing
let gamePreviouslyActive = false;
let isProcessing = false;
let processingStartedAt = 0;

setInterval(async () => {
  const active = isGameActive();

  // Watchdog anti-travamento: se alguma requisicao ficar presa > 40s, destrava a fila automaticamente!
  if (isProcessing && processingStartedAt > 0 && Date.now() - processingStartedAt > 40000) {
    addLog("AVISO", "⚠️ Watchdog detectou requisição travada (>40s). Destravando fila IPC automaticamente!");
    isProcessing = false;
    processingStartedAt = 0;
  }

  if (gamePreviouslyActive && !active) {
    addLog("SISTEMA", "🔌 Project Zomboid fechado/no menu. Áudio e pedidos interrompidos imediatamente.");
    try { await audioIO.stopPlayback(); } catch (e) { }
    try { await audioIO.cancelRecording(); } catch (e) { }
    isProcessing = false;
    processingStartedAt = 0;
    clearFileInAllCandidates(IPC_REQ_NAME);
    clearFileInAllCandidates(IPC_RES_NAME);
  }
  gamePreviouslyActive = active;
}, 1000);

// -------------------------------------------------------------
// MOTOR DE COMUNICACAO IPC (Project Zomboid <-> Node.js)
// -------------------------------------------------------------

// Converte objeto em JSON 100% ASCII (\uXXXX para acentos), garantindo leitura perfeita no getFileReader do PZ Windows
function toAsciiJson(obj) {
  const jsonStr = JSON.stringify(
    obj,
    (_key, val) => (typeof val === "string" ? val.normalize("NFC").replace(/\uFFFD+/g, "") : val),
    2
  );
  return jsonStr.replace(/[\u0080-\uFFFF]/g, (ch) => {
    return "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0");
  });
}

// Limpa eventuais caracteres de substituicao (\uFFFD) vindos de historicos antigos
function sanitizeInputString(str) {
  if (typeof str !== "string") return "";
  return str.replace(/\uFFFD+/g, "").trim();
}

function findPendingIpcFile(fileName) {
  const dirs = getCandidateIpcDirs();
  let best = null;
  for (const dir of dirs) {
    const filePath = path.join(dir, fileName);
    const stats = safeStatSync(filePath);
    if (!stats || stats.size === 0) continue;
    if (!best || stats.mtimeMs > best.mtimeMs) {
      best = { dir, filePath, mtimeMs: stats.mtimeMs, size: stats.size };
    }
  }
  return best;
}

// Processa comandos instantaneos de controle de microfone/audio vindos do PZ (tecla V / botao Falar)
let isHandlingVoiceCmd = false;
async function checkVoiceControlCommands() {
  if (isHandlingVoiceCmd) return;
  const pending = findPendingIpcFile(IPC_VOICE_NAME);
  if (!pending) return;

  try {
    const raw = safeReadFileSync(pending.filePath).trim();
    if (!raw) return;

    // Ignora comandos muito antigos de sessoes anteriores (> 15s quando o jogo esta fechado)
    if (!isGameActive() && Date.now() - pending.mtimeMs > 15000) {
      safeWriteFileSync(pending.filePath, "");
      return;
    }

    setActiveIpcDir(pending.dir);
    isHandlingVoiceCmd = true;
    safeWriteFileSync(pending.filePath, "");

    let cmdData = null;
    try {
      cmdData = JSON.parse(raw);
    } catch (e) {
      return;
    }

    const cmd = String(cmdData?.cmd || "").toUpperCase();
    if (cmd === "START_RECORD") {
      const recRes = await audioIO.startRecording();
      if (recRes.ok) {
        addLog("VOZ", "🎙️ Microfone aberto! Ouvindo transmissão do jogador...");
      } else {
        addLog("ERRO", `Falha ao abrir microfone: ${recRes.error || "desconhecido"}`);
      }
    } else if (cmd === "CANCEL_RECORD") {
      await audioIO.cancelRecording();
      addLog("VOZ", "Gravação de microfone cancelada.");
    } else if (cmd === "STOP_AUDIO") {
      await audioIO.stopPlayback();
    }
  } catch (err) {
    addLog("ERRO", `Erro no comando de voz: ${err.message}`);
  } finally {
    isHandlingVoiceCmd = false;
  }
}

async function checkZomboidRequests() {
  if (isProcessing) return;

  const pending = findPendingIpcFile(IPC_REQ_NAME);
  if (!pending) return;

  const reqFile = pending.filePath;
  const resFile = path.join(pending.dir, IPC_RES_NAME);

  try {
    let raw = safeReadFileSync(reqFile).trim();
    if (!raw || raw.length === 0) return;

    const reqAgeMs = Date.now() - pending.mtimeMs;
    const gameActiveNow = isGameActive();

    // Se o jogo estiver realmente fechado e a requisicao for velha (> 20s), descarta lixo antigo.
    // Mas se a requisicao acabou de ser gravada (< 20s), PROCESSA mesmo que o heartbeat tenha dado lag!
    if (!gameActiveNow && reqAgeMs > 20000) {
      safeWriteFileSync(reqFile, "");
      return;
    }

    setActiveIpcDir(pending.dir);
    isProcessing = true;
    processingStartedAt = Date.now();

    let requestData = null;
    try {
      requestData = JSON.parse(raw);
    } catch (e) {
      // PZ pode estar terminando de gravar o arquivo no exato milissegundo: aguarda 60ms e tenta ler novamente!
      await new Promise((r) => setTimeout(r, 60));
      raw = safeReadFileSync(reqFile).trim();
      try {
        requestData = JSON.parse(raw);
      } catch (e2) {
        if (reqAgeMs > 5000) {
          safeWriteFileSync(reqFile, "");
          addLog("AVISO", "Requisição IPC corrompida/incompleta limpa automaticamente.");
        }
        return;
      }
    }

    // Limpa a requisicao para nao processar em duplicidade
    safeWriteFileSync(reqFile, "");

    const survivor = requestData.survivor || { fullname: "Clarice" };
    const questContext = requestData.questContext || null;
    const isVoiceInput = requestData.isVoiceInput === true;
    const voiceReplyEnabled = requestData.voiceReplyEnabled !== false;

    // -----------------------------------------------------------------
    // CHAMADA PROATIVA DA CLARICE NO WALKIE-TALKIE (SEM ESPERA DE LLM)
    // -----------------------------------------------------------------
    if (requestData.isProactiveCall === true) {
      const proactiveText = sanitizeInputString(requestData.proactiveText || "");
      const sName = survivor.fullname || "Clarice";
      addLog("PZ", `[RÁDIO | CHAMADA PROATIVA] ${sName} chamando: "${proactiveText}"`);

      const responsePayload = {
        id: requestData.id,
        isProactiveCall: true,
        reply: proactiveText,
        learnedPlayerName: null,
        trustDelta: 0,
        offTopic: false,
        mood: requestData.mood || "SCARED",
        parentsDeathAcknowledged: false,
        action: "NONE",
        voicePlayed: voiceReplyEnabled,
        timestamp: Date.now()
      };

      safeWriteFileSync(resFile, toAsciiJson(responsePayload));

      if (voiceReplyEnabled && proactiveText) {
        (async () => {
          try {
            const vRes = await speakElenaReply(config, proactiveText, questContext, addLog, {
              mood: requestData.mood || "SCARED"
            }, survivor);
            if (!isGameActive() && !isZomboidProcAlive) {
              await audioIO.stopPlayback();
              return;
            }
            if (vRes.ok) {
              addLog("VOZ", `🔊 Tocando chamada proativa de ${sName} (${vRes.durationSec}s | Walkie-Talkie + Bip | ${vRes.ttsSource})`);
            }
          } catch (vErr) {
            addLog("ERRO", `Falha ao reproduzir voz proativa: ${vErr.message}`);
          }
        })();
      }
      return;
    }

    // -----------------------------------------------------------------
    // CONVERSA SOCIAL ESPONTANEA ENTRE DOIS NPCS (ETAPA 3 - SEM AUDIO ANTECIPADO)
    // -----------------------------------------------------------------
    if (requestData.isSocialConversation === true) {
      const nameA = requestData.participantA?.name || "NPC A";
      const nameB = requestData.participantB?.name || "NPC B";
      addLog("SOCIAL", `[CONVERSA ENTRE NPCS] Gerando diálogo espontâneo: ${nameA} <-> ${nameB} (${requestData.event?.type || "CALM"})...`);

      const socialRes = await generateSocialDialogue(config, requestData, addLog);
      const responsePayload = {
        id: requestData.id,
        isSocialConversation: true,
        ok: socialRes.ok === true,
        topic: socialRes.topic || "",
        turns: Array.isArray(socialRes.turns) ? socialRes.turns : [],
        affinityDelta: Number(socialRes.affinityDelta || 0),
        tensionDelta: Number(socialRes.tensionDelta || 0),
        memorySummary: socialRes.memorySummary || "",
        timestamp: Date.now()
      };

      safeWriteFileSync(resFile, toAsciiJson(responsePayload));
      return;
    }

    const cleanHistory = Array.isArray(requestData.history)
      ? requestData.history.map((h) => ({
        ...h,
        text: sanitizeInputString(h?.text || "")
      }))
      : [];
    const modeTag = questContext?.communicationMode === "RADIO" ? `RÁDIO ${questContext?.frequency || "102.2 MHz"} | ${questContext.stage}` : "PRESENCIAL";

    let aiResult = null;
    let playerTranscript = "";

    if (isVoiceInput) {
      const stopRes = await audioIO.stopRecording();
      if (!stopRes.ok || !stopRes.filePath || !fs.existsSync(stopRes.filePath)) {
        playerTranscript = "[Falha no microfone]";
        aiResult = {
          reply: "*KZZZT*... Não consegui captar seu microfone! Verifique se o microfone está liberado nas permissões do Windows.",
          trustDelta: 0,
          action: "NONE"
        };
      } else if (stopRes.durationSec < 0.25 || stopRes.peak < 25) {
        addLog("VOZ", `Áudio sem sinal detectado (${stopRes.durationSec}s, pico=${stopRes.peak}).`);
        playerTranscript = "[Transmissão sem voz audível]";
        aiResult = {
          reply: questContext?.communicationMode === "RADIO"
            ? "*KZZZT*... Só ouvi chiado na 102.2 MHz! Aperte [V], fale com a Clarice e aperte [V] novamente para enviar o câmbio!"
            : "Não consegui ouvir sua voz... Verifique se o microfone não está no mudo (mute) físico!",
          trustDelta: 0,
          action: "NONE"
        };
      } else {
        const rawWavBuf = fs.readFileSync(stopRes.filePath);
        const normalized = enhanceCapturedMicWav(rawWavBuf);
        try {
          fs.writeFileSync(stopRes.filePath, normalized.wavBuffer);
        } catch (e) { }
        addLog(
          "VOZ",
          `Áudio capturado (${stopRes.durationSec}s | pico=${normalized.rawPeak}${normalized.appliedGain > 1 ? ` -> normalizado=${normalized.boostedPeak} (${normalized.appliedGain}x)` : ""}). Enviando para audição da IA...`
        );
        aiResult = await generateVoiceDialogue(config, survivor, normalized.wavBuffer, cleanHistory, questContext, addLog);
        playerTranscript = aiResult.playerTranscript || "[Mensagem de voz]";
        addLog("PZ", `[${modeTag} | VOZ] Jogador disse: "${playerTranscript}"`);
      }
    } else {
      const playerMsg = sanitizeInputString(requestData.playerMessage || "");
      addLog("PZ", `[${modeTag}] Para "${survivor.fullname}": "${playerMsg}"`);
      addLog("IA", `Processando via [${config.provider.toUpperCase()}]...`);
      aiResult = await generateDialogue(
        config,
        survivor,
        playerMsg,
        cleanHistory,
        questContext
      );
    }

    // Prepara texto limpo para o Lua do PZ ler
    let cleanReply = (aiResult.reply || "...")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u2014\u2013]/g, "-")
      .replace(/\u2026/g, "...")
      .replace(/\uFFFD+/g, "");

    // Remove emojis ou simbolos que causam glitches de fonte bitmap no PZ
    cleanReply = cleanReply.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|\uD83C[\uDF00-\uDFFF]|\uD83D[\uDC00-\uDE4F]/g, "").trim();

    // Extrai nome do jogador se aprendido pela IA ou dito na mensagem
    let finalLearnedName = aiResult.learnedPlayerName || null;
    if (!finalLearnedName) {
      const textToCheck = isVoiceInput ? playerTranscript : sanitizeInputString(requestData.playerMessage || "");
      if (textToCheck && typeof textToCheck === "string") {
        const m = textToCheck.match(/(?:meu nome [ée]|me chamo|pode me chamar de|sou o|sou a)\s+([A-Za-zÀ-ÿ]{2,18})/i);
        if (m && m[1]) {
          const candidate = m[1].trim();
          const lowerCand = candidate.toLowerCase();
          if (!["um", "uma", "o", "a", "ele", "ela", "nao", "não", "sim", "quem", "zumbi", "monstro"].includes(lowerCand)) {
            finalLearnedName = candidate.charAt(0).toUpperCase() + candidate.slice(1);
          }
        }
      }
    }
    if (finalLearnedName) {
      addLog("PZ", `[INTERAÇÃO PESSOAL] Clarice aprendeu o nome do jogador: "${finalLearnedName}"`);
    }

    const responsePayload = {
      id: requestData.id,
      playerTranscript: playerTranscript,
      reply: cleanReply,
      language: aiResult.language || "PT",
      learnedPlayerName: finalLearnedName,
      trustDelta: aiResult.trustDelta,
      offTopic: aiResult.offTopic === true,
      mood: aiResult.mood || "SCARED",
      disagreed: aiResult.disagreed === true,
      stressDelta: Number(aiResult.stressDelta || 0),
      moraleDelta: Number(aiResult.moraleDelta || 0),
      feelingNote: aiResult.feelingNote || "",
      parentsDeathAcknowledged: aiResult.parentsDeathAcknowledged === true,
      action: aiResult.action,
      voicePlayed: voiceReplyEnabled,
      timestamp: Date.now()
    };

    // Envia a resposta de texto e acao IMEDIATAMENTE para a mesma pasta IPC de onde veio o pedido!
    safeWriteFileSync(resFile, toAsciiJson(responsePayload));
    addLog("RESPOSTA", `Enviada instantaneamente para o PZ [${aiResult.language || "PT"}]: "${cleanReply}" (Ação: ${aiResult.action}, Confiança: ${aiResult.trustDelta >= 0 ? '+' : ''}${aiResult.trustDelta})`);

    // Sintetiza e reproduz a voz em paralelo (sem travar a fila de requisicoes do jogo!)
    const sName = survivor.fullname || "Clarice";
    if (voiceReplyEnabled) {
      (async () => {
        try {
          const vRes = await speakElenaReply(config, cleanReply, questContext, addLog, aiResult, survivor);
          if (!isGameActive() && !isZomboidProcAlive) {
            await audioIO.stopPlayback();
            return;
          }
          if (vRes.ok) {
            const fxLabel = questContext?.communicationMode === "RADIO" ? "Walkie-Talkie + Bip" : "Voz Presencial Limpa";
            const moodTag = aiResult.offTopic || aiResult.mood === "ANGRY"
              ? " | BRAVO/BRAVA"
              : (aiResult.parentsDeathAcknowledged || aiResult.mood === "HEARTBROKEN" ? " | CHORANDO" : "");
            addLog("VOZ", `🔊 Tocando voz de ${sName} (${vRes.durationSec}s | ${fxLabel}${moodTag} | ${vRes.ttsSource})`);
          }
        } catch (vErr) {
          addLog("ERRO", `Falha ao reproduzir voz: ${vErr.message}`);
        }
      })();
    }

  } catch (err) {
    addLog("ERRO", `Falha ao processar requisicao: ${err.message}`);
  } finally {
    isProcessing = false;
    processingStartedAt = 0;
  }
}

// Polling IPC rapido: 90ms para comandos de microfone e 200ms para requisicoes de dialogo
setInterval(checkVoiceControlCommands, 90);
setInterval(checkZomboidRequests, 200);

// -------------------------------------------------------------
// PAINEL DE CONTROLE WEB (Dashboard HTTP)
// -------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://${req.headers.host}`);

  // API: Status
  if (url.pathname === "/api/status" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({
      status: "online",
      zomboidDetected: isGameActive(),
      zomboidProcAlive: isZomboidProcAlive,
      zomboidLuaDir: activeIpcDir,
      activeIpcDir: activeIpcDir,
      watchedIpcDirs: getCandidateIpcDirs(),
      isProcessing: isProcessing,
      uptimeSec: Math.round(process.uptime()),
      provider: config.provider,
      hasGeminiKey: !!config.geminiKey,
      hasGroqKey: !!config.groqKey,
      hasOpenaiKey: !!config.openaiKey
    }));
    return;
  }

  // API: Config
  if (url.pathname === "/api/config") {
    if (req.method === "GET") {
      // Mascara as chaves para seguranca na exibicao
      const safeConfig = {
        ...config,
        geminiKey: config.geminiKey ? config.geminiKey.substring(0, 6) + "..." + config.geminiKey.slice(-4) : "",
        groqKey: config.groqKey ? config.groqKey.substring(0, 6) + "..." + config.groqKey.slice(-4) : "",
        openaiKey: config.openaiKey ? config.openaiKey.substring(0, 6) + "..." + config.openaiKey.slice(-4) : ""
      };
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(safeConfig));
      return;
    }

    if (req.method === "POST") {
      let body = "";
      req.on("data", chunk => body += chunk);
      req.on("end", () => {
        try {
          const updates = JSON.parse(body);
          // Se a chave vier mascarada ou vazia, mantem a anterior
          if (updates.geminiKey && updates.geminiKey.includes("...")) delete updates.geminiKey;
          if (updates.groqKey && updates.groqKey.includes("...")) delete updates.groqKey;
          if (updates.openaiKey && updates.openaiKey.includes("...")) delete updates.openaiKey;

          saveConfig(updates);
          addLog("CONFIG", `Configuração atualizada! Provedor ativo: [${config.provider.toUpperCase()}]`);
          res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ success: true, message: "Configuração salva com sucesso!" }));
        } catch (e) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: e.message }));
        }
      });
      return;
    }
  }

  // API: Teste de Conexao com a IA
  if (url.pathname === "/api/test" && req.method === "POST") {
    let body = "";
    req.on("data", chunk => body += chunk);
    req.on("end", async () => {
      try {
        const payload = JSON.parse(body || "{}");
        const testSurvivor = {
          id: "survivor_clementine_01",
          fullname: "Clarice",
          age: 12,
          profession: "Garota Sobrevivente (12 anos)",
          personality: {
            trait: "Garota de 12 anos corajosa, doce e assustada esperando resgate",
            backstory: "Ficou sozinha em sua casa em Irvington com sua casa na árvore no quintal e o walkie-talkie na 102.2 MHz pedindo socorro."
          },
          needs: { hunger: 48, thirst: 42, fatigue: 50, health: 92 },
          trust: 55,
          state: { currentOrder: "Aguardando" }
        };
        const testQuestContext = {
          communicationMode: "RADIO",
          frequency: "102.2 MHz",
          stage: "STAGE_1_HOUSE_JOURNEY",
          parentsFoundDead: false,
          toldClemParentsDead: false,
          urgencyLevel: "MODERADA",
          daysSinceContact: 0.2,
          radioBatteryPercent: 84,
          urgencySummary: "Sozinha na casa distante em Irvington segurando o walkie-talkie na 102.2 MHz.",
          clemHouse: { name: "Casa com Quintal Arborizado (Subúrbio de Irvington)", city: "Irvington" },
          skyscraper: { name: "Edifício Bateman", city: "Louisville", topFloor: 27 },
          playerStatus: { town: "Rosewood", distanceToHouseKm: 6.7, distanceKm: 13.8, currentFloor: 1 },
          preparation: {}
        };

        const testMsg = payload.message || "Oi Clarice, estou te ouvindo na 102.2 MHz! Onde você está?";
        addLog("TESTE", `Enviando teste da Campanha da Clarice (102.2 MHz) para ${config.provider.toUpperCase()}...`);
        const result = await generateDialogue(config, testSurvivor, testMsg, [], testQuestContext);
        addLog("TESTE", `Sucesso! Resposta: "${result.reply}"`);

        res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ success: true, result }));
      } catch (err) {
        addLog("ERRO", `Erro no teste: ${err.message}`);
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // API: Teste de Voz Infantil da Clarice (102.2 MHz + Bip + Efeito Walkie-Talkie)
  if (url.pathname === "/api/test-voice" && req.method === "POST") {
    try {
      const sampleLine = "Alô? Tem alguém me ouvindo na 102.2 MHz? Meu nome é Clarice, eu tenho doze anos e fiquei sozinha na minha casa em Irvington, perto da minha casa na árvore! Tem monstros lá fora, vem me resgatar por favor!";
      const sampleCtx = {
        communicationMode: "RADIO",
        stage: "STAGE_1_HOUSE_JOURNEY",
        urgencyLevel: "MODERADA",
        radioBatteryPercent: 78
      };
      addLog("VOZ", "Gerando amostra da voz juvenil de 12 anos da Clarice + Bip e filtro de Walkie-Talkie...");
      const vRes = await speakElenaReply(config, sampleLine, sampleCtx, addLog);
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ success: true, voice: vRes, text: sampleLine }));
    } catch (err) {
      addLog("ERRO", `Erro no teste de voz: ${err.message}`);
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ success: false, error: err.message }));
    }
    return;
  }

  // API: Logs recentes
  if (url.pathname === "/api/logs" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(recentLogs));
    return;
  }

  // Pagina Principal do Painel Web (HTML/CSS/JS)
  if (url.pathname === "/" || url.pathname === "/index.html") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(renderDashboardHtml());
    return;
  }

  res.writeHead(404);
  res.end("Not Found");
});

function renderDashboardHtml() {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Living Survivors AI - Central de Controle</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #0b0d11;
      --card-bg: rgba(20, 24, 33, 0.85);
      --card-border: rgba(255, 255, 255, 0.08);
      --primary: #38bdf8;
      --primary-hover: #0ea5e9;
      --success: #34d399;
      --warning: #fbbf24;
      --danger: #f87171;
      --text: #f1f5f9;
      --text-muted: #94a3b8;
      --accent: #818cf8;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: radial-gradient(circle at 15% 15%, #182232 0%, #0b0d11 60%);
      color: var(--text);
      font-family: 'Outfit', sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
    }
    header {
      padding: 20px 32px;
      border-bottom: 1px solid var(--card-border);
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: rgba(11, 13, 17, 0.7);
      backdrop-filter: blur(12px);
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .logo-badge {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      background: linear-gradient(135deg, #0ea5e9, #6366f1);
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 20px;
      color: #fff;
      box-shadow: 0 4px 14px rgba(14, 165, 233, 0.35);
    }
    .brand h1 { font-size: 20px; font-weight: 600; }
    .brand p { font-size: 13px; color: var(--text-muted); }
    .status-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 13px;
      font-weight: 500;
      background: rgba(52, 211, 153, 0.12);
      color: var(--success);
      border: 1px solid rgba(52, 211, 153, 0.3);
    }
    .status-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--success);
      box-shadow: 0 0 8px var(--success);
      animation: pulse 2s infinite;
    }
    @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }
    main {
      flex: 1;
      max-width: 1180px;
      width: 100%;
      margin: 0 auto;
      padding: 32px 20px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
    }
    @media (max-width: 900px) { main { grid-template-columns: 1fr; } }
    .card {
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 16px;
      padding: 24px;
      backdrop-filter: blur(16px);
      box-shadow: 0 10px 30px rgba(0,0,0,0.3);
    }
    .card-title {
      font-size: 18px;
      font-weight: 600;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .card-desc {
      font-size: 13px;
      color: var(--text-muted);
      margin-bottom: 20px;
      line-height: 1.5;
    }
    .provider-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 20px;
    }
    .provider-btn {
      padding: 14px;
      border-radius: 12px;
      border: 1px solid var(--card-border);
      background: rgba(255, 255, 255, 0.03);
      color: var(--text);
      cursor: pointer;
      text-align: left;
      transition: all 0.2s ease;
    }
    .provider-btn:hover {
      background: rgba(255, 255, 255, 0.07);
      border-color: rgba(255, 255, 255, 0.2);
    }
    .provider-btn.active {
      border-color: var(--primary);
      background: rgba(56, 189, 248, 0.12);
      box-shadow: 0 0 16px rgba(56, 189, 248, 0.25);
    }
    .provider-name { font-weight: 600; font-size: 15px; margin-bottom: 2px; }
    .provider-badge { font-size: 11px; color: var(--success); font-weight: 500; }
    .form-group {
      margin-bottom: 18px;
    }
    label {
      display: block;
      font-size: 13px;
      font-weight: 500;
      color: var(--text-muted);
      margin-bottom: 6px;
    }
    input[type="text"], input[type="password"] {
      width: 100%;
      padding: 12px 14px;
      background: rgba(0, 0, 0, 0.4);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 10px;
      color: #fff;
      font-family: inherit;
      font-size: 14px;
      transition: border-color 0.2s;
    }
    input:focus {
      outline: none;
      border-color: var(--primary);
      box-shadow: 0 0 10px rgba(56, 189, 248, 0.25);
    }
    .btn-row {
      display: flex;
      gap: 10px;
      margin-top: 24px;
    }
    button.btn {
      flex: 1;
      padding: 12px 18px;
      border-radius: 10px;
      border: none;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      transition: all 0.2s;
    }
    .btn-primary {
      background: linear-gradient(135deg, #0284c7, #0ea5e9);
      color: #fff;
    }
    .btn-primary:hover {
      background: linear-gradient(135deg, #0369a1, #0284c7);
      transform: translateY(-1px);
    }
    .btn-secondary {
      background: rgba(255, 255, 255, 0.08);
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.12);
    }
    .btn-secondary:hover {
      background: rgba(255, 255, 255, 0.14);
    }
    .log-box {
      background: #060709;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 12px;
      height: 410px;
      overflow-y: auto;
      padding: 14px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      line-height: 1.6;
    }
    .log-line {
      margin-bottom: 6px;
      word-break: break-all;
    }
    .log-time { color: #64748b; margin-right: 6px; }
    .log-type {
      display: inline-block;
      padding: 1px 6px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
      margin-right: 6px;
    }
    .type-PZ { background: rgba(56, 189, 248, 0.2); color: #38bdf8; }
    .type-IA { background: rgba(168, 85, 247, 0.2); color: #c084fc; }
    .type-RESPOSTA { background: rgba(52, 211, 153, 0.2); color: #34d399; }
    .type-VOZ { background: rgba(16, 185, 129, 0.25); color: #6ee7b7; }
    .type-ERRO { background: rgba(248, 113, 113, 0.2); color: #f87171; }
    .type-CONFIG, .type-TESTE { background: rgba(251, 191, 36, 0.2); color: #fbbf24; }
    .alert-banner {
      padding: 12px 16px;
      border-radius: 10px;
      margin-top: 14px;
      font-size: 13px;
      display: none;
    }
    .alert-success { background: rgba(52, 211, 153, 0.15); color: #6ee7b7; border: 1px solid rgba(52, 211, 153, 0.3); }
    .alert-error { background: rgba(248, 113, 113, 0.15); color: #fca5a5; border: 1px solid rgba(248, 113, 113, 0.3); }
    .link-helper { font-size: 12px; color: var(--primary); text-decoration: none; margin-top: 4px; display: inline-block; }
    .link-helper:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <header>
    <div class="brand">
      <div class="logo-badge">LS</div>
      <div>
        <h1>Living Survivors AI &mdash; Servidor Intermediário</h1>
        <p>Project Zomboid Build 42 &bull; Bridge Local em Node.js</p>
      </div>
    </div>
    <div class="status-pill" id="serverStatusPill">
      <div class="status-dot"></div>
      <span id="serverStatusText">PZ Detectado (Conectado)</span>
    </div>
  </header>

  <main>
    <!-- Card de Configuracao -->
    <div class="card">
      <div class="card-title">Configuração do Provedor de IA</div>
      <p class="card-desc">Escolha onde a inteligência dos sobreviventes será processada. Todas as chaves ficam armazenadas localmente no seu computador, fora dos arquivos do jogo.</p>

      <div class="provider-grid">
        <div class="provider-btn active" id="btnGemini" onclick="selectProvider('gemini')">
          <div class="provider-name">Google Gemini</div>
          <div class="provider-badge">100% Gratuito (15 RPM)</div>
        </div>
        <div class="provider-btn" id="btnGroq" onclick="selectProvider('groq')">
          <div class="provider-name">Groq Cloud</div>
          <div class="provider-badge">100% Gratuito (Llama 3)</div>
        </div>
        <div class="provider-btn" id="btnOllama" onclick="selectProvider('ollama')">
          <div class="provider-name">Ollama (Local)</div>
          <div class="provider-badge">Roda no seu PC (Sem Net)</div>
        </div>
        <div class="provider-btn" id="btnOpenai" onclick="selectProvider('openai')">
          <div class="provider-name">OpenAI</div>
          <div class="provider-badge">GPT-4o-mini (BYOK)</div>
        </div>
      </div>

      <!-- Campo Gemini -->
      <div class="form-group" id="groupGemini">
        <label for="geminiKey">Chave de API do Google Gemini (Grátis):</label>
        <input type="password" id="geminiKey" placeholder="Cole sua chave AIzaSy..." />
        <a class="link-helper" href="https://aistudio.google.com/app/apikey" target="_blank">&rarr; Gerar chave gratuita no Google AI Studio (Sem cartão)</a>
      </div>

      <!-- Campo Groq -->
      <div class="form-group" id="groupGroq" style="display:none;">
        <label for="groqKey">Chave de API Groq (Grátis):</label>
        <input type="password" id="groqKey" placeholder="Cole sua chave gsk_..." />
        <a class="link-helper" href="https://console.groq.com/keys" target="_blank">&rarr; Obter chave gratuita na Groq Cloud</a>
      </div>

      <!-- Campo Ollama -->
      <div class="form-group" id="groupOllama" style="display:none;">
        <label for="ollamaUrl">URL do Servidor Ollama:</label>
        <input type="text" id="ollamaUrl" value="http://127.0.0.1:11434" />
        <label for="ollamaModel" style="margin-top:10px;">Nome do Modelo no Ollama:</label>
        <input type="text" id="ollamaModel" value="llama3:latest" placeholder="ex: llama3, qwen2.5:7b" />
      </div>

      <!-- Campo OpenAI -->
      <div class="form-group" id="groupOpenai" style="display:none;">
        <label for="openaiKey">Chave de API OpenAI:</label>
        <input type="password" id="openaiKey" placeholder="Cole sua chave sk-..." />
      </div>

      <!-- Controle de Volume da Voz de Radio da Clarice -->
      <div class="form-group" style="margin-top: 14px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,0.08);">
        <label for="voiceVolume">Volume da Voz da Clarice (Rádio / Presencial): <strong id="voiceVolumeLabel" style="color:#34d399;">150%</strong></label>
        <input type="range" id="voiceVolume" min="50" max="250" step="10" value="150" style="width:100%; accent-color:#38bdf8; cursor:pointer;" oninput="document.getElementById('voiceVolumeLabel').textContent = this.value + '%'" onchange="saveConfiguration()" />
      </div>

      <div class="btn-row">
        <button class="btn btn-primary" onclick="saveConfiguration()">Salvar Configuração</button>
        <button class="btn btn-secondary" onclick="testConnection()">Testar Conexão</button>
        <button class="btn btn-secondary" onclick="testRadioVoice()">Ouvir Voz no Rádio (102.2)</button>
      </div>

      <div class="alert-banner" id="alertBox"></div>
    </div>

    <!-- Card de Logs ao Vivo -->
    <div class="card">
      <div class="card-title">Monitor de Conversas em Tempo Real</div>
      <p class="card-desc">Acompanhe as falas do jogador enviadas a partir do Project Zomboid e as respostas geradas pela IA.</p>
      <div class="log-box" id="logContainer">
        <div class="log-line"><span class="log-time">[00:00:00]</span><span class="log-type type-PZ">INFO</span>Aguardando conexões do Project Zomboid...</div>
      </div>
    </div>
  </main>

  <script>
    let currentProvider = "gemini";

    function selectProvider(p) {
      currentProvider = p;
      document.querySelectorAll('.provider-btn').forEach(b => b.classList.remove('active'));
      document.getElementById('btn' + p.charAt(0).toUpperCase() + p.slice(1)).classList.add('active');

      document.getElementById('groupGemini').style.display = p === 'gemini' ? 'block' : 'none';
      document.getElementById('groupGroq').style.display = p === 'groq' ? 'block' : 'none';
      document.getElementById('groupOllama').style.display = p === 'ollama' ? 'block' : 'none';
      document.getElementById('groupOpenai').style.display = p === 'openai' ? 'block' : 'none';
    }

    async function loadConfig() {
      try {
        const res = await fetch('/api/config');
        const data = await res.json();
        if (data.provider) selectProvider(data.provider);
        if (data.geminiKey) document.getElementById('geminiKey').value = data.geminiKey;
        if (data.groqKey) document.getElementById('groqKey').value = data.groqKey;
        if (data.ollamaUrl) document.getElementById('ollamaUrl').value = data.ollamaUrl;
        if (data.ollamaModel) document.getElementById('ollamaModel').value = data.ollamaModel;
        if (data.openaiKey) document.getElementById('openaiKey').value = data.openaiKey;
        if (typeof data.voiceVolume === 'number') {
          const pct = Math.round(data.voiceVolume * 100);
          document.getElementById('voiceVolume').value = pct;
          document.getElementById('voiceVolumeLabel').textContent = pct + '%';
        }
      } catch (e) {
        console.error(e);
      }
    }

    async function saveConfiguration() {
      const volPct = Number(document.getElementById('voiceVolume').value || 150);
      const payload = {
        provider: currentProvider,
        geminiKey: document.getElementById('geminiKey').value.trim(),
        groqKey: document.getElementById('groqKey').value.trim(),
        ollamaUrl: document.getElementById('ollamaUrl').value.trim(),
        ollamaModel: document.getElementById('ollamaModel').value.trim(),
        openaiKey: document.getElementById('openaiKey').value.trim(),
        voiceVolume: Math.round(volPct) / 100
      };

      try {
        const res = await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json();
        showAlert(data.message || 'Configuração salva!', false);
      } catch (e) {
        showAlert('Erro ao salvar configuração: ' + e.message, true);
      }
    }

    async function testConnection() {
      showAlert('Testando conexão com a IA da Clarice... aguarde.', false);
      try {
        const res = await fetch('/api/test', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: "Oi Clarice, estou ouvindo seu walkie-talkie na 102.2! Onde você está?" })
        });
        const data = await res.json();
        if (data.success) {
          showAlert('Sucesso! Resposta da Clarice: "' + data.result.reply + '"', false);
        } else {
          showAlert('Falha no teste: ' + data.error, true);
        }
      } catch (e) {
        showAlert('Erro ao testar: ' + e.message, true);
      }
    }

    async function testRadioVoice() {
      showAlert('Sintetizando voz juvenil de 12 anos da Clarice + Bip e filtro de Walkie-Talkie... ouça nos alto-falantes!', false);
      try {
        const res = await fetch('/api/test-voice', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
          showAlert('Tocando transmissão de rádio (' + data.voice.durationSec + 's via ' + data.voice.ttsSource + ')!', false);
        } else {
          showAlert('Falha no teste de voz: ' + data.error, true);
        }
      } catch (e) {
        showAlert('Erro no teste de voz: ' + e.message, true);
      }
    }

    function showAlert(msg, isError) {
      const box = document.getElementById('alertBox');
      box.textContent = msg;
      box.className = 'alert-banner ' + (isError ? 'alert-error' : 'alert-success');
      box.style.display = 'block';
      setTimeout(() => { box.style.display = 'none'; }, 8000);
    }

    async function pollLogs() {
      try {
        const res = await fetch('/api/logs');
        const logs = await res.json();
        const container = document.getElementById('logContainer');
        if (logs.length > 0) {
          container.innerHTML = logs.map(l => \`
            <div class="log-line">
              <span class="log-time">[\${l.timestamp}]</span>
              <span class="log-type type-\${l.type}">\${l.type}</span>
              \${l.message}
            </div>
          \`).join('');
        }
      } catch (e) {}
    }

    loadConfig();
    setInterval(pollLogs, 1500);
  </script>
</body>
</html>`;
}

// Inicia servidor HTTP e pre-aquece worker nativo de audio do Windows
const PORT = config.port || 3000;
server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    addLog("AVISO", `Porta ${PORT} já está em uso! Outra janela do Bridge Server provavelmente já está rodando em http://localhost:${PORT}.`);
  } else {
    addLog("ERRO", `Erro no servidor HTTP: ${err?.message || err}`);
  }
});

server.listen(PORT, async () => {
  const watched = getCandidateIpcDirs(true);
  addLog("CONFIG", `Servidor intermediario Living Survivors iniciado na porta ${PORT}!`);
  addLog("CONFIG", `Painel de controle: http://localhost:${PORT}`);
  addLog("CONFIG", `Canais IPC monitorados (${watched.length}): ${watched.join(" | ")}`);
  try {
    const st = await audioIO.getStatus();
    addLog("VOZ", `Motor de Voz e Rádio pronto! Microfones detectados no Windows: ${st.micDevices} (${st.micSummary || "Padrão"})`);
  } catch (e) {
    addLog("AVISO", `Áudio inicializado em modo contingência: ${e.message}`);
  }
  try {
    startBackgroundVisionRefresh(isGameActive);
    addLog("VISAO", "Visão Multimodal 3D + Captura de Tela em Tempo Real do Jogo ativada!");
  } catch (e) {
    addLog("AVISO", `Visão 3D em segundo plano indisponível: ${e.message}`);
  }
});
