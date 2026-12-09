import { $, vibrar, iniciarPagina, criarNav, cronometro, virarCarta, embaralhar, sortearIndice, escapar } from "../js/base.js";
import { CATEGORIAS } from "../impostor/palavras.js";
import { ACOES, EXTRAS } from "../js/palavras-extra.js";

const nav = criarNav("telaInicio");
const MODOS = { mimica: "Mímica", desenho: "Desenho", misto: "Misturado" };
const CORES = ["#3BCEAC", "#E8743B"];
// Palavras boas pra cada modo
const FONTES = {
  mimica: { "Ações": ACOES, "Animais": CATEGORIAS["Animais"], "Profissões": CATEGORIAS["Profissões"], "Esportes": CATEGORIAS["Esportes"], "Filmes e séries": EXTRAS["Filmes e séries"] },
  desenho: { "Objetos": CATEGORIAS["Objetos"], "Animais": CATEGORIAS["Animais"], "Comidas": CATEGORIAS["Comidas"], "Lugares": CATEGORIAS["Lugares"], "Personagens": EXTRAS["Personagens"] },
};

let cfg = { modo: "misto", times: ["Time Verde", "Time Laranja"], tempo: 60, meta: 10 };
try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem("mi.cfg") || "{}") }; } catch { /* ok */ }
const salvar = () => { try { localStorage.setItem("mi.cfg", JSON.stringify(cfg)); } catch { /* ok */ } };

function seg(el, opcoes, valor, rotulo, aoEscolher) {
  el.innerHTML = opcoes.map((o) => `<button type="button" data-v="${o}" class="${String(o) === String(valor) ? "ativo" : ""}" aria-pressed="${String(o) === String(valor)}">${rotulo(o)}</button>`).join("");
  el.querySelectorAll("[data-v]").forEach((b) => { b.onclick = () => aoEscolher(b.dataset.v); });
}
function renderConfig() {
  seg($("modos"), Object.keys(MODOS), cfg.modo, (m) => MODOS[m], (v) => { cfg.modo = v; salvar(); renderConfig(); });
  seg($("tempos"), [30, 60, 90], cfg.tempo, (t) => `${t}s`, (v) => { cfg.tempo = Number(v); salvar(); renderConfig(); });
  seg($("metas"), [5, 10, 15], cfg.meta, (m) => `${m} pontos`, (v) => { cfg.meta = Number(v); salvar(); renderConfig(); });
  $("timeA").value = cfg.times[0]; $("timeB").value = cfg.times[1];
}
renderConfig();
$("timeA").oninput = () => { cfg.times[0] = $("timeA").value.trim() || "Time 1"; salvar(); };
$("timeB").oninput = () => { cfg.times[1] = $("timeB").value.trim() || "Time 2"; salvar(); };

/* ---------- Partida ---------- */
let pontos = [0, 0], vez = 0, atual = null, filas = {}, acertosVez = 0, ocupado = false, ativo = false;
const relogio = cronometro($("timer"), { segundos: cfg.tempo, aoTerminar: () => fimDoTempo() });

function sortearPalavra() {
  const modo = cfg.modo === "misto" ? (sortearIndice(2) ? "mimica" : "desenho") : cfg.modo;
  if (!filas[modo]?.length) {
    filas[modo] = embaralhar(Object.entries(FONTES[modo]).flatMap(([c, l]) => l.map((p) => ({ p, c, modo }))));
  }
  return filas[modo].shift();
}
function htmlPlacar() {
  return cfg.times.map((t, i) => `<div class="time ${i === vez ? "vez" : ""}" style="background:${CORES[i]}"><span>${escapar(t)}</span><b>${pontos[i]}</b></div>`).join("");
}
function htmlPalavra(w) {
  return `<div class="rotulo"><span>${w.modo === "mimica" ? "Mímica" : "Desenho"}</span><span>${escapar(w.c)}</span></div>
    <div class="texto gigante">${escapar(w.p)}</div>
    <div class="pe">${w.modo === "mimica" ? "Sem falar e sem apontar objetos." : "Sem letras, números ou falar."}</div>`;
}

function prepararVez() {
  $("placar").innerHTML = htmlPlacar();
  const c = $("cartaVez");
  c.className = "carta-grande verso listras";
  c.style.backgroundColor = CORES[vez];
  c.innerHTML = `<div class="selo-verso"><small>VEZ DO</small>${escapar(cfg.times[vez])}</div>`;
  $("btnVer").classList.remove("oculto");
  $("btnIniciarTempo").classList.add("oculto");
  $("dicaVez").textContent = "Escolham quem vai fazer. Só essa pessoa olha a tela!";
  atual = sortearPalavra();
}

$("btnComecar").onclick = () => {
  pontos = [0, 0]; vez = 0; filas = {};
  prepararVez();
  if (nav.atual === "telaInicio") nav.ir("telaVez"); else nav.trocar("telaVez");
};

$("btnVer").onclick = async () => {
  const c = $("cartaVez");
  await virarCarta(c, () => {
    c.className = "carta-grande"; c.style.backgroundColor = "";
    c.style.setProperty("--cor-jogo", CORES[vez]);
    c.innerHTML = htmlPalavra(atual);
  });
  $("btnVer").classList.add("oculto");
  $("btnIniciarTempo").classList.remove("oculto");
  $("dicaVez").textContent = "Decorou? Toque em começar e mostre pro time.";
};

$("btnIniciarTempo").onclick = () => {
  acertosVez = 0; ativo = true;
  $("infoTime").textContent = cfg.times[vez];
  $("infoPontos").textContent = `${pontos[vez]} ponto${pontos[vez] === 1 ? "" : "s"}`;
  $("cartaRodada").style.setProperty("--cor-jogo", CORES[vez]);
  $("cartaRodada").innerHTML = htmlPalavra(atual);
  relogio.definir(cfg.tempo);
  nav.trocar("telaRodada");
  relogio.iniciar();
};

async function proximaPalavra(acertou) {
  if (!ativo || ocupado) return;
  ocupado = true;
  if (acertou) { pontos[vez]++; acertosVez++; vibrar(60); } else vibrar(30);
  $("infoPontos").textContent = `${pontos[vez]} ponto${pontos[vez] === 1 ? "" : "s"}`;
  if (pontos[vez] >= cfg.meta) { ocupado = false; return fimDeJogo(); }
  atual = sortearPalavra();
  const c = $("cartaRodada");
  await virarCarta(c, () => { c.innerHTML = htmlPalavra(atual); }, 420);
  ocupado = false;
}
$("btnAcertaram").onclick = () => proximaPalavra(true);
$("btnPular").onclick = () => proximaPalavra(false);

function fimDoTempo() {
  if (!ativo) return;
  ativo = false;
  $("resumoVez").textContent = `${cfg.times[vez]} fez ${acertosVez} ponto${acertosVez === 1 ? "" : "s"} nesta vez.`;
  vez = 1 - vez;
  $("placar2").innerHTML = htmlPlacar();
  $("btnProximoTime").textContent = `Vez do ${cfg.times[vez]}`;
  nav.trocar("telaTempo");
}
$("btnProximoTime").onclick = () => { prepararVez(); nav.trocar("telaVez"); };

function fimDeJogo() {
  ativo = false; relogio.pausar();
  vibrar([200, 80, 200, 80, 400]);
  $("vencedor").textContent = cfg.times[vez];
  $("placarFinal").textContent = `${cfg.times[0]} ${pontos[0]} × ${pontos[1]} ${cfg.times[1]}`;
  nav.trocar("telaFim");
}
$("btnRevanche").onclick = () => $("btnComecar").onclick();
$("btnAjustar").onclick = () => nav.voltarPara("telaInicio");

nav.antesDeVoltar = (tela) => {
  if (["telaRodada", "telaVez", "telaTempo"].includes(tela) && !confirm("Encerrar a partida?")) return false;
  relogio.pausar(); ativo = false;
  return true;
};

iniciarPagina("mimica", () => nav.comecar());
