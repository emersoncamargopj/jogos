import { aoMudarUsuario, db, nomeDe } from "../js/firebase.js";
import { mostrarUsuario, escapar, embaralhar } from "../js/ui.js";
import { NOMES_CATEGORIAS, sortearPalavra } from "./palavras.js";
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch, deleteField, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
let usuario = null;
let telaAtual = "telaCarregando";

/* =====================================================================
   Navegação (voltar, início, encerrar)
   ===================================================================== */
function ir(tela, voltando = false) {
  if (tela !== telaAtual) document.querySelector("main").classList.toggle("tras", voltando);
  telaAtual = tela;
  document.querySelectorAll("main > section").forEach((s) => s.classList.toggle("oculto", s.id !== tela));
  const enc = $("btnEncerrar");
  enc.classList.toggle("oculto", !["telaPartida", "telaOnline", "telaSala"].includes(tela));
  enc.textContent = tela === "telaSala" ? "Sair da sala" : "Encerrar partida";
  window.scrollTo(0, 0);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ir]");
  if (b) ir(b.dataset.ir);
  const a = e.target.closest("[data-acao]");
  if (a) acao(a.dataset.acao);
});

const emPartida = () => (telaAtual === "telaPartida" && local.fase !== "resultado") || telaAtual === "telaOnline";

async function acao(qual) {
  if (qual === "menu") { encerrarLocal(); ir("telaMenu", true); }
  if (qual === "inicio") { encerrarLocal(); location.href = "../"; }
  if (qual === "sair-sala") { await sairDaSala(); ir("telaMenu", true); }
  if (qual === "sair-inicio") { await sairDaSala(); location.href = "../"; }
}

$("btnVoltar").onclick = async () => {
  switch (telaAtual) {
    case "telaMenu": case "telaCarregando": location.href = "../"; break;
    case "telaLocalConfig": case "telaOnlineEntrar": ir("telaMenu", true); break;
    case "telaPartida":
      if (local.fase === "resultado" || confirm("Encerrar a partida?")) { encerrarLocal(); ir("telaLocalConfig", true); }
      break;
    case "telaSala": await sairDaSala(); ir("telaOnlineEntrar", true); break;
    case "telaOnline":
      if (confirm("Sair da partida online?")) { await sairDaSala(); ir("telaMenu", true); }
      break;
    default: ir("telaMenu", true);
  }
};
$("btnInicio").onclick = async () => {
  if (emPartida() && !confirm("Sair da partida e ir pro início?")) return;
  encerrarLocal();
  if (on.codigo) await sairDaSala();
  location.href = "../";
};
$("btnEncerrar").onclick = async () => {
  if (telaAtual === "telaPartida") {
    if (local.fase === "resultado" || confirm("Encerrar a partida e voltar pro menu do Impostor?")) { encerrarLocal(); ir("telaMenu", true); }
  } else if (telaAtual === "telaSala") {
    await sairDaSala(); ir("telaOnlineEntrar", true);
  } else if (telaAtual === "telaOnline") {
    if (confirm("Sair da partida e voltar pro menu do Impostor?")) { await sairDaSala(); ir("telaMenu", true); }
  }
};

/* =====================================================================
   Palco: envelope + carta, com animações
   ===================================================================== */
function criarPalco(el) {
  el.innerHTML = `
    <div class="fundo"></div>
    <div class="carta"><div class="giro">
      <div class="face verso listras"><span></span></div>
      <div class="face frente"></div>
    </div></div>
    <div class="frente-env">
      <div><div class="caso"></div><b>Impostor</b></div>
      <span class="carimbo">CONFIDENCIAL</span>
    </div>
    <div class="relogio" aria-live="polite">
      <svg viewBox="0 0 100 100" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<line x1="50" y1="8" x2="50" y2="${i % 3 ? 13 : 17}" stroke="#111" stroke-width="${i % 3 ? 2 : 3.5}" stroke-linecap="round" transform="rotate(${i * 30} 50 50)"/>`).join("")}</svg>
      <span class="num"></span>
      <i class="ponteiro"></i><b class="eixo"></b>
    </div>
    <div class="aba">
      <svg viewBox="0 0 338 140" preserveAspectRatio="none" aria-hidden="true"><polygon points="2,2 336,2 169,136" fill="#C79D58" stroke="#000" stroke-width="3" stroke-linejoin="round"/></svg>
      <div class="selo"></div>
    </div>`;
  const q = (s) => el.querySelector(s);
  const cl = el.classList;
  let estado = "fechada"; // fechada | aberta | virada
  let fila = Promise.resolve();

  /* Tempos (ms) — os mesmos das variáveis --t-* do CSS do palco */
  const T = { giro: 800, subir: 900, mesa: 600, rapido: 500, aba: 750 };

  /* Vira a carta: encolhe até ficar de lado, troca a face e estica de novo */
  async function girar(paraFrente) {
    const g = q(".giro"), meio = T.giro / 2;
    g.style.transition = `transform ${meio}ms cubic-bezier(.55,0,.8,.3)`;
    g.style.transform = "scale(0.03, 1.04)";
    await esperar(meio);
    cl.toggle("virada", paraFrente);
    g.style.transition = `transform ${meio}ms cubic-bezier(.2,.7,.45,1)`;
    g.style.transform = "scale(1, 1)";
    await esperar(meio);
  }

  /* Tira a carta do envelope: sobe até sair por inteiro e só então desce por cima dele */
  async function tirar(rapido) {
    cl.toggle("rapido", rapido);
    cl.add("alto"); await esperar(rapido ? T.rapido : T.subir);
    cl.add("frente-z"); cl.remove("alto"); cl.add("mesa"); await esperar(rapido ? T.rapido : T.mesa);
    cl.remove("rapido");
  }
  /* Guarda a carta: sobe por cima do envelope e desce por dentro dele */
  async function guardar(rapido) {
    const t = rapido ? T.rapido : T.subir;
    cl.toggle("rapido", rapido);
    cl.remove("mesa"); cl.add("alto"); await esperar(t);
    cl.remove("frente-z"); cl.remove("alto"); await esperar(t);
    cl.remove("rapido");
  }

  async function para(alvo) {
    if (alvo === "fechada") {
      if (estado === "virada") { await girar(false); estado = "aberta"; }
      if (estado === "aberta") {
        await guardar(false);
        cl.remove("aberta"); await esperar(T.aba);
        estado = "fechada";
      }
    } else {
      if (estado === "fechada") {
        cl.add("aberta"); await esperar(T.aba);
        await tirar(false);
        estado = "aberta";
      }
      if (alvo === "virada" && estado === "aberta") { await esperar(60); await girar(true); estado = "virada"; }
      if (alvo === "aberta" && estado === "virada") { await girar(false); estado = "aberta"; }
    }
  }

  /* Devolve a carta ao envelope e tira de novo (troca de jogador) */
  async function recolocar(trocar) {
    if (estado === "virada") { await girar(false); estado = "aberta"; }
    if (estado !== "aberta") { trocar(); return; }
    await guardar(true);
    trocar();
    await esperar(200);
    await tirar(true);
  }

  return {
    /** Enfileira uma mudança de estado (as animações nunca se atropelam). */
    ir(alvo) { fila = fila.then(() => para(alvo)).catch(() => {}); return fila; },
    /** Enfileira uma ação qualquer (ex.: trocar o conteúdo da carta entre animações). */
    depois(fn) { fila = fila.then(fn).catch(() => {}); return fila; },
    /** Guarda a carta no envelope, troca o conteúdo e tira de novo. */
    recolocar(trocar) { fila = fila.then(() => recolocar(trocar)).catch(() => {}); return fila; },
    get estado() { return estado; },
    resetar() {
      el.className = "palco"; estado = "fechada"; fila = Promise.resolve();
      q(".relogio").classList.remove("ativo");
      const g = q(".giro"); g.style.transition = "none"; g.style.transform = "";
    },
    verso(t) { q(".verso").innerHTML = `<span>${escapar(t)}</span>`; },
    /** Só o nome, sem botões (usado durante o giro da carta). */
    versoSoNome(nome) {
      q(".verso").innerHTML = `<div class="verso-escolha"><div class="nome-verso"><small>CARTA DE</small><b style="font-size:${tamanhoNome(nome)}px">${escapar(nome)}</b></div></div>`;
    },
    versoNome(nome) {
      q(".verso").innerHTML = `<div class="verso-escolha">
        <div class="nome-verso"><small>CARTA DE</small><b style="font-size:${tamanhoNome(nome)}px">${escapar(nome)}</b></div>
        <button type="button" class="btn abrir-carta" data-carta="abrir">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>
          Abrir minha carta
        </button>
        <button type="button" class="btn escuro" data-carta="naosou">Não sou eu</button>
      </div>`;
      const g = q(".giro"); g.classList.remove("pulo"); void g.offsetWidth; g.classList.add("pulo");
    },
    frente(html, resultado = false) { const f = q(".frente"); f.innerHTML = html; f.classList.toggle("resultado", resultado); },
    carimbo(t) { q(".frente-env .carimbo").textContent = t; },
    /** Reloginho de ponteiro: gira uma volta em `seg` segundos com a contagem atrás. */
    relogio(seg) {
      const r = q(".relogio"), p = q(".ponteiro"), n = q(".num");
      if (!seg) { r.classList.remove("ativo"); return; }
      p.style.transition = "none"; p.style.transform = "rotate(0deg)";
      n.textContent = seg; r.classList.add("ativo");
      void p.offsetWidth;
      p.style.transition = `transform ${seg}s linear`; p.style.transform = "rotate(360deg)";
    },
    relogioNumero(v) { q(".relogio .num").textContent = v; },
    caso(t) { q(".frente-env .caso").textContent = t; },
  };
}

function htmlPapel(nome, seg) {
  if (seg.impostor) {
    const cat = seg.categoria ? `Categoria: <b style="color:#111">${escapar(seg.categoria)}</b>. ` : "";
    return `<span class="rotulo vermelho">${escapar(nome)} · sua função</span>
      <span class="grande impostor">Impostor</span>
      <span class="desc">Você não sabe a senha. ${cat}Disfarça.</span>`;
  }
  return `<span class="rotulo">${escapar(nome)} · ${escapar(seg.categoria)}</span>
    <span class="grande" style="font-size:${tamanhoPalavra(seg.palavra)}px">${escapar(seg.palavra)}</span>
    <span class="desc">Tem um impostor na mesa. Fale da senha sem entregar.</span>`;
}
/* Nome grande no verso: diminui a fonte em vez de quebrar o nome no meio */
function tamanhoNome(n) {
  const maior = Math.max(...String(n).split(" ").map((w) => w.length));
  return maior <= 6 ? 38 : maior <= 8 ? 32 : maior <= 10 ? 27 : maior <= 13 ? 22 : 18;
}
/* Diminui a fonte de palavras longas para não quebrar no meio */
function tamanhoPalavra(p) {
  const maior = Math.max(...String(p).split(" ").map((w) => w.length));
  return maior <= 8 ? 50 : maior <= 10 ? 42 : maior <= 12 ? 34 : 28;
}
function htmlResultado(nomes, palavra, categoria, extra = "") {
  return `<span class="rotulo">${nomes.length > 1 ? "Os impostores eram" : "O impostor era"}</span>
    <span class="grande" style="font-size:${Math.min(tamanhoPalavra(nomes.join(" ")), nomes.length > 1 ? 36 : 50)}px">${nomes.map(escapar).join(" e ")}</span>
    <span class="desc">A senha era <b>${escapar(palavra)}</b> (${escapar(categoria)}).${extra}</span>
    <span class="selo-final">CASO ENCERRADO</span>`;
}

const maxImpostores = (n) => Math.max(1, Math.floor((n - 1) / 2));

/* ---------- Configuração da partida ---------- */
function renderConfig(el, cfg, editavel, nJogadores, aoMudar) {
  const opcoes = ["Aleatória", ...NOMES_CATEGORIAS]
    .map((c) => `<option ${c === cfg.categoria ? "selected" : ""}>${escapar(c)}</option>`).join("");
  el.innerHTML = `
    <label for="cat-${el.id}" style="margin-top:0">Categoria</label>
    <select id="cat-${el.id}" ${editavel ? "" : "disabled"}>${opcoes}</select>
    <div class="chave" style="margin-top:8px"><span>Impostores</span>
      <div class="contador">${editavel ? '<button type="button" data-d="-1" aria-label="Menos">−</button>' : ""}<b>${cfg.impostores}</b>${editavel ? '<button type="button" data-d="1" aria-label="Mais">+</button>' : ""}</div>
    </div>
    <div class="chave"><span>Impostor vê a categoria</span>
      <label class="switch"><input type="checkbox" aria-label="Impostor vê a categoria" ${cfg.dica ? "checked" : ""} ${editavel ? "" : "disabled"}><i></i></label>
    </div>`;
  if (!editavel) return;
  el.querySelector("select").onchange = (e) => aoMudar({ ...cfg, categoria: e.target.value });
  el.querySelector("input[type=checkbox]").onchange = (e) => aoMudar({ ...cfg, dica: e.target.checked });
  el.querySelectorAll("[data-d]").forEach((b) => {
    b.onclick = () => {
      const max = maxImpostores(Math.max(nJogadores, 3));
      aoMudar({ ...cfg, impostores: Math.min(max, Math.max(1, cfg.impostores + Number(b.dataset.d))) });
    };
  });
}

/* =====================================================================
   MODO LOCAL (um celular)
   ===================================================================== */
const ARMAZ = "impostor.local";
function lerLocal() { try { return JSON.parse(localStorage.getItem(ARMAZ)) || {}; } catch { return {}; } }
function salvarLocal() {
  try { localStorage.setItem(ARMAZ, JSON.stringify({ jogadores: local.jogadores, cfg: local.cfg })); } catch { /* sem armazenamento */ }
}
const salvo = lerLocal();
const local = {
  jogadores: Array.isArray(salvo.jogadores) ? salvo.jogadores : [],
  cfg: { categoria: "Aleatória", impostores: 1, dica: true, tempoCarta: 5, ...(salvo.cfg || {}) },
  rodada: null, n: 0, fase: "config", vistos: new Set(), atual: null, ocupado: false,
};
const palcoLocal = criarPalco($("palcoLocal"));

function renderLocalConfig() {
  $("listaLocal").innerHTML = local.jogadores.map((n, i) =>
    `<li><span>${escapar(n)}</span><button class="x" data-rem="${i}" aria-label="Remover ${escapar(n)}">×</button></li>`).join("")
    || '<li><span style="color:var(--apagado)">Ninguém na mesa ainda</span></li>';
  $("listaLocal").querySelectorAll("[data-rem]").forEach((b) => {
    b.onclick = () => { local.jogadores.splice(Number(b.dataset.rem), 1); salvarLocal(); renderLocalConfig(); };
  });
  renderConfig($("configLocal"), local.cfg, true, local.jogadores.length, (cfg) => { local.cfg = cfg; salvarLocal(); renderLocalConfig(); });
  const tempo = local.cfg.tempoCarta;
  $("configLocal").insertAdjacentHTML("beforeend", `
    <div class="chave"><span>Tempo pra ver a carta</span>
      <div class="segmento">${[3, 5, 10].map((s) => `<button type="button" data-tempo="${s}" class="${s === tempo ? "ativo" : ""}" aria-pressed="${s === tempo}">${s}s</button>`).join("")}</div>
    </div>`);
  $("configLocal").querySelectorAll("[data-tempo]").forEach((b) => {
    b.onclick = () => { local.cfg = { ...local.cfg, tempoCarta: Number(b.dataset.tempo) }; salvarLocal(); renderLocalConfig(); };
  });
}

$("formJogador").onsubmit = (e) => {
  e.preventDefault();
  const nome = $("novoJogador").value.trim();
  $("erroLocal").textContent = "";
  if (!nome) return;
  if (local.jogadores.length >= 20) { $("erroLocal").textContent = "Máximo de 20 jogadores."; return; }
  if (local.jogadores.some((j) => j.toLowerCase() === nome.toLowerCase())) { $("erroLocal").textContent = "Já tem alguém com esse nome."; return; }
  local.jogadores.push(nome);
  $("novoJogador").value = "";
  salvarLocal(); renderLocalConfig();
  $("novoJogador").focus();
};

function blocoLocal(qual) {
  ["Fechada", "Cartas", "Discussao", "Resultado"].forEach((b) => $("bloco" + b).classList.toggle("oculto", b !== qual));
}
function infoLocal() {
  const total = local.jogadores.length;
  $("infoRodada").textContent = `Impostor · Rodada ${local.n}`;
  $("infoStatus").textContent = {
    fechada: "Pasta lacrada", cartas: `${local.vistos.size} de ${total} já viram`,
    discussao: "Hora de investigar", revelando: "Abrindo…", resultado: "Caso encerrado",
  }[local.fase] || "";
}

function encerrarLocal() {
  zerarTimer();
  clearInterval(contagemCarta); contagemCarta = null; local.cartaAberta = false;
  local.fase = "config"; local.atual = null; local.ocupado = false;
  palcoLocal.resetar();
}

function comecarLocal() {
  const n = local.jogadores.length;
  if (n < 3) { $("erroLocal").textContent = "Precisa de pelo menos 3 jogadores."; ir("telaLocalConfig"); return; }
  $("erroLocal").textContent = "";
  const qtd = Math.min(local.cfg.impostores, maxImpostores(n));
  const { categoria, palavra } = sortearPalavra(local.cfg.categoria);
  local.rodada = { categoria, palavra, impostores: embaralhar([...Array(n).keys()]).slice(0, qtd), comeca: Math.floor(Math.random() * n) };
  local.n++;
  local.fase = "fechada"; local.vistos = new Set(); local.atual = null; local.ocupado = false; local.cartaAberta = false;
  zerarTimer();
  palcoLocal.resetar();
  palcoLocal.caso(`CASO Nº ${String(local.n).padStart(2, "0")}`);
  palcoLocal.carimbo("CONFIDENCIAL");
  palcoLocal.verso("Toque no seu nome");
  palcoLocal.frente("");
  $("textoFechada").textContent = `${n} jogadores na mesa. Abram a pasta pra receber as cartas.`;
  blocoLocal("Fechada"); infoLocal();
  ir("telaPartida");
}
$("btnComecarLocal").onclick = comecarLocal;
$("btnNovaRodada").onclick = comecarLocal;

$("btnAbrir").onclick = async () => {
  if (local.ocupado) return;
  local.ocupado = true;
  await palcoLocal.ir("aberta");
  palcoLocal.carimbo("ABERTO");
  local.fase = "cartas"; local.ocupado = false;
  renderNomes(); blocoLocal("Cartas"); infoLocal();
};

const CHECK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
function renderNomes() {
  $("nomesLocal").innerHTML = local.jogadores.map((nome, i) => {
    const visto = local.vistos.has(i), ativo = local.atual === i;
    const bloq = visto || (local.atual !== null && !ativo) || local.ocupado;
    return `<button class="nome-btn ${ativo ? "ativo" : ""} ${visto ? "visto" : ""}" data-j="${i}" ${bloq ? "disabled" : ""}>${visto ? CHECK : ""}${escapar(nome)}</button>`;
  }).join("");
  $("nomesLocal").querySelectorAll("[data-j]").forEach((b) => { b.onclick = () => escolher(Number(b.dataset.j)); });
  const todos = local.vistos.size === local.jogadores.length;
  const escolhido = local.atual !== null;
  $("nomesLocal").classList.toggle("apagados", escolhido);
  $("btnEsconder").classList.toggle("oculto", !(escolhido && local.cartaAberta));
  $("btnFechar").classList.toggle("oculto", !(todos && !escolhido));
}

/* 1º toque: mostra o nome grande no verso; a carta só abre no botão */
function escolher(i) {
  if (local.fase !== "cartas" || local.ocupado || local.atual !== null || local.vistos.has(i)) return;
  const { rodada, jogadores, cfg } = local;
  const impostor = rodada.impostores.includes(i);
  local.atual = i; local.cartaAberta = false;
  palcoLocal.versoNome(jogadores[i]);
  palcoLocal.frente(htmlPapel(jogadores[i], impostor
    ? { impostor: true, categoria: cfg.dica ? rodada.categoria : null }
    : { impostor: false, categoria: rodada.categoria, palavra: rodada.palavra }));
  renderNomes();
}

function naoSouEu() {
  if (local.ocupado || local.atual === null || local.cartaAberta) return;
  local.atual = null;
  palcoLocal.frente(""); palcoLocal.verso("Toque no seu nome");
  renderNomes();
}

/* Botões que ficam no verso da carta */
$("palcoLocal").addEventListener("click", (e) => {
  const b = e.target.closest("[data-carta]");
  if (!b) return;
  if (b.dataset.carta === "abrir") abrirCarta();
  if (b.dataset.carta === "naosou") naoSouEu();
});

/* Abre a carta e fecha sozinha quando o tempo acaba */
let contagemCarta = null;
async function abrirCarta() {
  if (local.ocupado || local.atual === null || local.cartaAberta) return;
  local.ocupado = true; local.cartaAberta = true; renderNomes();
  /* tira os botões do verso antes de girar: o botão animado vazava no giro */
  palcoLocal.versoSoNome(local.jogadores[local.atual]);
  await palcoLocal.ir("virada");
  local.ocupado = false; renderNomes();
  let resta = local.cfg.tempoCarta || 5;
  $("btnEsconder").textContent = "Esconder agora";
  palcoLocal.relogio(resta);
  const pintar = () => palcoLocal.relogioNumero(resta);
  clearInterval(contagemCarta);
  contagemCarta = setInterval(() => {
    resta--;
    if (resta <= 0) esconderCarta(); else pintar();
  }, 1000);
}

async function esconderCarta() {
  clearInterval(contagemCarta); contagemCarta = null;
  palcoLocal.relogio(0);
  if (local.ocupado || local.atual === null || !local.cartaAberta) return;
  local.ocupado = true; renderNomes();
  await palcoLocal.ir("aberta");
  local.vistos.add(local.atual); local.atual = null; local.cartaAberta = false;
  renderNomes(); infoLocal();
  await palcoLocal.recolocar(() => { palcoLocal.frente(""); palcoLocal.verso("Toque no seu nome"); });
  local.ocupado = false; renderNomes();
}
$("btnEsconder").onclick = esconderCarta;

$("btnFechar").onclick = async () => {
  if (local.ocupado) return;
  local.ocupado = true; $("btnFechar").disabled = true;
  await palcoLocal.ir("fechada");
  $("btnFechar").disabled = false;
  palcoLocal.carimbo("EM INVESTIGAÇÃO");
  $("quemComeca").textContent = local.jogadores[local.rodada.comeca];
  local.fase = "discussao"; local.ocupado = false;
  zerarTimer(); blocoLocal("Discussao"); infoLocal();
};

$("btnRevelar").onclick = async () => {
  if (local.ocupado) return;
  local.ocupado = true; zerarTimer();
  const { rodada, jogadores } = local;
  local.fase = "revelando"; infoLocal();
  blocoLocal(null);
  palcoLocal.verso("Resultado");
  palcoLocal.frente(htmlResultado(rodada.impostores.map((i) => jogadores[i]), rodada.palavra, rodada.categoria), true);
  palcoLocal.carimbo("ABERTO");
  await palcoLocal.ir("virada");
  local.fase = "resultado"; local.ocupado = false;
  blocoLocal("Resultado"); infoLocal();
};

/* Cronômetro da discussão */
const TEMPO = 180;
let restante = TEMPO, intervalo = null;
function pintarTimer() {
  const m = Math.floor(restante / 60), s = String(restante % 60).padStart(2, "0");
  $("timerLocal").textContent = `${m}:${s}`;
  $("timerLocal").style.color = restante <= 10 ? "var(--vermelho)" : "";
}
function zerarTimer() {
  clearInterval(intervalo); intervalo = null; restante = TEMPO;
  $("btnTimer").textContent = "Iniciar"; pintarTimer();
}
$("btnTimer").onclick = () => {
  if (intervalo) { clearInterval(intervalo); intervalo = null; $("btnTimer").textContent = "Continuar"; return; }
  if (restante <= 0) restante = TEMPO;
  $("btnTimer").textContent = "Pausar";
  intervalo = setInterval(() => {
    restante--; pintarTimer();
    if (restante <= 0) {
      clearInterval(intervalo); intervalo = null; $("btnTimer").textContent = "Recomeçar";
      if (navigator.vibrate) navigator.vibrate([300, 100, 300]);
    }
  }, 1000);
};
$("btnTimerZerar").onclick = zerarTimer;

/* =====================================================================
   MODO ONLINE (salas no Firestore)
   ===================================================================== */
const on = { codigo: null, sala: null, segredo: null, pararSala: null, pararSegredo: null, revelando: false, rodadaVista: 0, faseVista: null };
const palcoOnline = criarPalco($("palcoOnline"));
const refSala = (c = on.codigo) => doc(db, "rooms", c);
const souHost = () => on.sala && on.sala.host === usuario.uid;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

function eu() { return { nome: nomeDe(usuario).slice(0, 16), foto: usuario.photoURL || null, t: Date.now() }; }
function erroOnline(msg) { $("erroOnline").textContent = msg; }

$("btnCriarSala").onclick = async () => {
  erroOnline("");
  $("btnCriarSala").disabled = true;
  try {
    let codigo = null;
    for (let i = 0; i < 6 && !codigo; i++) {
      const c = Array.from({ length: 4 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join("");
      if (!(await getDoc(refSala(c))).exists()) codigo = c;
    }
    if (!codigo) throw new Error("sem código");
    await setDoc(refSala(codigo), {
      host: usuario.uid, status: "lobby", players: { [usuario.uid]: eu() },
      config: { categoria: "Aleatória", impostores: 1, dica: true },
      rodada: { n: 0 }, votes: {}, criadoEm: serverTimestamp(),
    });
    escutarSala(codigo);
  } catch (e) {
    console.error(e);
    erroOnline("Não deu pra criar a sala. Confira a conexão.");
  } finally {
    $("btnCriarSala").disabled = false;
  }
};

$("formEntrarSala").onsubmit = (e) => { e.preventDefault(); entrarSala($("codigoSala").value.trim().toUpperCase()); };

async function entrarSala(codigo) {
  erroOnline("");
  if (!/^[A-Z]{4}$/.test(codigo)) { erroOnline("O código tem 4 letras."); ir("telaOnlineEntrar"); return; }
  try {
    const snap = await getDoc(refSala(codigo));
    if (!snap.exists()) { erroOnline("Sala não encontrada."); ir("telaOnlineEntrar"); return; }
    const players = snap.data().players || {};
    if (!players[usuario.uid] && Object.keys(players).length >= 20) { erroOnline("Sala cheia."); ir("telaOnlineEntrar"); return; }
    if (!players[usuario.uid]) await updateDoc(refSala(codigo), { [`players.${usuario.uid}`]: eu() });
    escutarSala(codigo);
  } catch (e) {
    console.error(e);
    erroOnline("Não deu pra entrar na sala.");
    ir("telaOnlineEntrar");
  }
}

function pararEscutas() {
  on.pararSala?.(); on.pararSegredo?.();
  on.pararSala = on.pararSegredo = null;
}

function escutarSala(codigo) {
  pararEscutas();
  on.codigo = codigo; on.sala = null; on.segredo = null; on.rodadaVista = 0; on.faseVista = null;
  palcoOnline.resetar();
  history.replaceState(null, "", `?sala=${codigo}`);
  on.pararSala = onSnapshot(refSala(codigo), (snap) => {
    if (!snap.exists() || !snap.data().players?.[usuario.uid]) {
      sairLocalmente(snap.exists() ? "Você saiu da sala." : "A sala foi encerrada.");
      return;
    }
    on.sala = snap.data();
    renderSala();
  }, (e) => { console.error(e); sairLocalmente("Conexão com a sala perdida."); });
  on.pararSegredo = onSnapshot(doc(db, "rooms", codigo, "secrets", usuario.uid), (snap) => {
    on.segredo = snap.exists() ? snap.data() : null;
    if (on.sala) renderSala();
  }, () => {});
}

function sairLocalmente(msg) {
  pararEscutas();
  on.codigo = null; on.sala = null;
  history.replaceState(null, "", location.pathname);
  erroOnline(msg || "");
  if (["telaSala", "telaOnline"].includes(telaAtual)) ir("telaOnlineEntrar");
}

async function sairDaSala() {
  const { codigo, sala } = on;
  if (!codigo) return;
  pararEscutas();
  try {
    if (sala) {
      const outros = Object.keys(sala.players).filter((id) => id !== usuario.uid);
      if (souHost() && outros.length === 0) {
        await deleteDoc(refSala(codigo));
      } else {
        const mud = { [`players.${usuario.uid}`]: deleteField(), [`votes.${usuario.uid}`]: deleteField() };
        if (souHost()) mud.host = outros[0];
        await updateDoc(refSala(codigo), mud);
      }
    }
  } catch (e) { console.error(e); }
  on.codigo = null; on.sala = null;
  history.replaceState(null, "", location.pathname);
}

$("btnCompartilhar").onclick = async () => {
  const url = `${location.origin}${location.pathname}?sala=${on.codigo}`;
  const texto = `Bora jogar Impostor! Caso ${on.codigo}`;
  try {
    if (navigator.share) await navigator.share({ title: "Impostor", text: texto, url });
    else { await navigator.clipboard.writeText(`${texto}: ${url}`); $("btnCompartilhar").textContent = "Link copiado!"; }
  } catch { /* cancelado */ }
};

const jogadoresOrdenados = () => Object.entries(on.sala.players).sort((a, b) => (a[1].t || 0) - (b[1].t || 0));
const nomeJogador = (id) => on.sala.players[id]?.nome || "Alguém que saiu";

function renderSala() {
  const s = on.sala;
  if (s.status === "lobby") return renderLobby();
  if (on.rodadaVista !== s.rodada.n) novaRodadaOnline();
  if (s.status === "jogando") renderJogando();
  else if (s.status === "votacao") renderVotacao();
  else if (s.status === "resultado") renderResultado();
  on.faseVista = s.status;
}

function renderLobby() {
  const s = on.sala, host = souHost();
  const lista = jogadoresOrdenados();
  on.faseVista = "lobby";
  $("codigoAtual").textContent = on.codigo;
  $("qtdJogadores").textContent = `(${lista.length})`;
  $("listaSala").innerHTML = lista.map(([id, p]) => `<li><span>${escapar(p.nome)}${id === usuario.uid ? " (você)" : ""}</span>${id === s.host ? '<span class="etiqueta dono">dono</span>' : ""}</li>`).join("");
  renderConfig($("configOnline"), s.config, host, lista.length, (cfg) => updateDoc(refSala(), { config: cfg }).catch(console.error));
  $("btnComecarOnline").classList.toggle("oculto", !host);
  $("esperandoHost").classList.toggle("oculto", host);
  $("btnComecarOnline").disabled = lista.length < 3;
  $("btnComecarOnline").textContent = lista.length < 3 ? `Falta ${3 - lista.length} jogador(es)` : "Lacrar as pastas e começar";
  ir("telaSala");
}

$("btnComecarOnline").onclick = async () => {
  const s = on.sala;
  const ids = Object.keys(s.players);
  if (ids.length < 3) return;
  $("btnComecarOnline").disabled = true;
  $("erroSala").textContent = "";
  try {
    const qtd = Math.min(s.config.impostores, maxImpostores(ids.length));
    const { categoria, palavra } = sortearPalavra(s.config.categoria);
    const impostores = embaralhar(ids).slice(0, qtd);
    const n = (s.rodada?.n || 0) + 1;
    const lote = writeBatch(db);
    ids.forEach((id) => {
      lote.set(doc(db, "rooms", on.codigo, "secrets", id), impostores.includes(id)
        ? { rodada: n, impostor: true, categoria: s.config.dica ? categoria : null, palavra: null }
        : { rodada: n, impostor: false, categoria, palavra });
    });
    lote.set(doc(db, "rooms", on.codigo, "privado", "rodada"), { rodada: n, impostores, categoria, palavra });
    lote.update(refSala(), {
      status: "jogando",
      rodada: { n, comeca: ids[Math.floor(Math.random() * ids.length)], participantes: ids },
      votes: {}, resultado: deleteField(),
    });
    await lote.commit();
  } catch (e) {
    console.error(e);
    $("erroSala").textContent = "Não deu pra começar a rodada.";
    $("btnComecarOnline").disabled = false;
  }
};

function blocoOnline(qual) {
  ["Jogo", "Votacao", "Resultado"].forEach((b) => $("onBloco" + b).classList.toggle("oculto", b !== qual));
}

function novaRodadaOnline() {
  on.rodadaVista = on.sala.rodada.n;
  palcoOnline.resetar();
  palcoOnline.caso(`CASO Nº ${on.codigo}`);
  palcoOnline.carimbo("CONFIDENCIAL");
  palcoOnline.verso(`Carta de ${nomeDe(usuario).split(" ")[0]}`);
  palcoOnline.frente("");
}

function segredoAtual() {
  return on.segredo && on.segredo.rodada === on.sala.rodada.n ? on.segredo : null;
}

function renderJogando() {
  const s = on.sala, host = souHost();
  const participa = s.rodada.participantes?.includes(usuario.uid);
  const seg = segredoAtual();
  $("onInfoRodada").textContent = `Impostor · Rodada ${s.rodada.n}`;
  $("onInfoStatus").textContent = palcoOnline.estado === "fechada" ? "Pasta lacrada" : "Pasta aberta";
  if (seg) palcoOnline.frente(htmlPapel(nomeDe(usuario).split(" ")[0], seg));
  const b = $("btnOnCarta");
  if (!participa) { b.disabled = true; b.textContent = "Você entrou no meio · espere a próxima"; }
  else if (!seg) { b.disabled = true; b.textContent = "Recebendo sua carta…"; }
  else {
    b.disabled = false;
    b.textContent = { fechada: "Abrir minha pasta", aberta: "Ver minha carta", virada: "Esconder carta" }[palcoOnline.estado];
  }
  $("onQuemComeca").textContent = nomeJogador(s.rodada.comeca) + (s.rodada.comeca === usuario.uid ? " (você)" : "");
  $("btnIrVotacao").classList.toggle("oculto", !host);
  $("onEsperaVotacao").classList.toggle("oculto", host);
  blocoOnline("Jogo");
  ir("telaOnline");
}

$("btnOnCarta").onclick = async () => {
  const b = $("btnOnCarta");
  b.disabled = true;
  const alvo = { fechada: "aberta", aberta: "virada", virada: "aberta" }[palcoOnline.estado];
  await palcoOnline.ir(alvo);
  if (palcoOnline.estado !== "fechada") palcoOnline.carimbo("ABERTO");
  if (on.sala?.status === "jogando") renderJogando();
};
$("btnIrVotacao").onclick = () => updateDoc(refSala(), { status: "votacao" }).catch(console.error);

function renderVotacao() {
  const s = on.sala, host = souHost();
  if (on.faseVista !== "votacao") {
    palcoOnline.ir("fechada").then(() => palcoOnline.carimbo("EM INVESTIGAÇÃO"));
  }
  const participantes = (s.rodada.participantes || []).filter((id) => s.players[id]);
  const votos = s.votes || {};
  const jaVotaram = participantes.filter((id) => votos[id]).length;
  const participa = participantes.includes(usuario.uid);
  $("onInfoRodada").textContent = `Impostor · Rodada ${s.rodada.n}`;
  $("onInfoStatus").textContent = "Hora de investigar";
  $("votosInfo").textContent = participa
    ? `${jaVotaram} de ${participantes.length} votaram. Dá pra mudar o voto até revelar.`
    : `Você está assistindo. ${jaVotaram} de ${participantes.length} votaram.`;
  $("opcoesVoto").innerHTML = participantes.filter((id) => id !== usuario.uid).map((id) =>
    `<button class="btn escuro voto ${votos[usuario.uid] === id ? "marcado" : ""}" data-voto="${id}" ${participa ? "" : "disabled"}>
      <span>${escapar(nomeJogador(id))}</span>${votos[id] ? '<span class="etiqueta votou">votou</span>' : ""}
    </button>`).join("");
  $("opcoesVoto").querySelectorAll("[data-voto]").forEach((b) => {
    b.onclick = () => updateDoc(refSala(), { [`votes.${usuario.uid}`]: b.dataset.voto }).catch(console.error);
  });
  $("btnRevelarOnline").classList.toggle("oculto", !host);
  blocoOnline("Votacao");
  ir("telaOnline");
  if (host && participantes.length && jaVotaram === participantes.length) revelarOnline();
}

async function revelarOnline() {
  if (on.revelando) return;
  on.revelando = true;
  try {
    const priv = (await getDoc(doc(db, "rooms", on.codigo, "privado", "rodada"))).data();
    await updateDoc(refSala(), {
      status: "resultado",
      resultado: { impostores: priv.impostores, palavra: priv.palavra, categoria: priv.categoria },
    });
  } catch (e) { console.error(e); } finally { on.revelando = false; }
}
$("btnRevelarOnline").onclick = revelarOnline;

function renderResultado() {
  const s = on.sala, host = souHost(), r = s.resultado;
  if (!r) return;
  const contagem = {};
  Object.values(s.votes || {}).forEach((alvo) => { contagem[alvo] = (contagem[alvo] || 0) + 1; });
  const max = Math.max(0, ...Object.values(contagem));
  const maisVotados = Object.keys(contagem).filter((id) => contagem[id] === max && max > 0);
  const pegou = maisVotados.length === 1 && r.impostores.includes(maisVotados[0]);
  if (on.faseVista !== "resultado") {
    const extra = `<br><b>${pegou ? "Pegaram o impostor!" : "O impostor escapou!"}</b>`;
    palcoOnline.ir("fechada");
    palcoOnline.depois(() => {
      palcoOnline.verso("Resultado");
      palcoOnline.frente(htmlResultado(r.impostores.map(nomeJogador), r.palavra, r.categoria, extra), true);
      palcoOnline.carimbo("ABERTO");
    });
    palcoOnline.ir("virada");
  }
  $("onInfoRodada").textContent = `Impostor · Rodada ${s.rodada.n}`;
  $("onInfoStatus").textContent = "Caso encerrado";
  const ordem = (s.rodada.participantes || []).slice().sort((a, b) => (contagem[b] || 0) - (contagem[a] || 0));
  $("placarVotos").innerHTML = ordem.map((id) => `<li><span>${r.impostores.includes(id) ? '<b style="color:var(--vermelho)">●</b> ' : ""}${escapar(nomeJogador(id))}${id === usuario.uid ? " (você)" : ""}</span><span class="etiqueta">${contagem[id] || 0} voto(s)</span></li>`).join("");
  $("btnNovaRodadaOnline").classList.toggle("oculto", !host);
  $("onEsperaNova").classList.toggle("oculto", host);
  blocoOnline("Resultado");
  ir("telaOnline");
}
$("btnNovaRodadaOnline").onclick = () =>
  updateDoc(refSala(), { status: "lobby", votes: {}, resultado: deleteField() }).catch(console.error);

/* =====================================================================
   Início: exige login
   ===================================================================== */
renderLocalConfig();
aoMudarUsuario((user) => {
  if (!user) {
    location.replace("../?volta=" + encodeURIComponent("impostor/" + location.search));
    return;
  }
  const primeiraVez = !usuario;
  usuario = user;
  mostrarUsuario(user);
  if (!primeiraVez) return;
  const sala = new URLSearchParams(location.search).get("sala");
  if (sala) { ir("telaOnlineEntrar"); entrarSala(sala.toUpperCase()); }
  else ir("telaMenu");
});
