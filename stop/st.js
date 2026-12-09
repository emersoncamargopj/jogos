import { $, esperar, vibrar, iniciarPagina, criarNav, cronometro, sortearIndice, escapar } from "../js/base.js";
import { iniciarOnline } from "./online.js";

const nav = criarNav("telaMenu");
export const CATEGORIAS = ["Nome", "Animal", "Cor", "Fruta", "Comida", "Objeto", "Profissão", "Cidade, estado ou país", "Marca", "Filme ou série", "Parte do corpo", "Esporte", "Música ou cantor", "Personagem", "Adjetivo", "Meu sogro é…"];
const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const DIFICEIS = ["K", "Q", "W", "X", "Y", "Z"];
let cfg = { cats: CATEGORIAS.slice(0, 8), tempo: 90, semDificeis: true };
try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem("st.cfg") || "{}") }; } catch { /* ok */ }
const salvar = () => { try { localStorage.setItem("st.cfg", JSON.stringify(cfg)); } catch { /* ok */ } };

function render() {
  $("cats").innerHTML = CATEGORIAS.map((c) => `<button type="button" class="chip ${cfg.cats.includes(c) ? "ativo" : ""}" data-c="${escapar(c)}" aria-pressed="${cfg.cats.includes(c)}">${escapar(c)}</button>`).join("");
  $("cats").querySelectorAll("[data-c]").forEach((b) => {
    b.onclick = () => { const c = b.dataset.c; cfg.cats = cfg.cats.includes(c) ? cfg.cats.filter((x) => x !== c) : [...cfg.cats, c]; salvar(); render(); };
  });
  $("tempos").innerHTML = [60, 90, 120, 0].map((t) => `<button type="button" data-t="${t}" class="${t === cfg.tempo ? "ativo" : ""}" aria-pressed="${t === cfg.tempo}">${t ? t + "s" : "Sem tempo"}</button>`).join("");
  $("tempos").querySelectorAll("[data-t]").forEach((b) => { b.onclick = () => { cfg.tempo = Number(b.dataset.t); salvar(); render(); }; });
  $("semDificeis").checked = cfg.semDificeis;
}
render();
$("semDificeis").onchange = (e) => { cfg.semDificeis = e.target.checked; salvar(); };

let usadas = [], rodada = 0, sorteando = false, emJogo = false;
const relogio = cronometro($("timer"), { segundos: cfg.tempo || 60, aoTerminar: () => stop(true) });

$("btnComecar").onclick = () => {
  if (cfg.cats.length < 3) { $("erroInicio").textContent = "Escolha pelo menos 3 categorias."; return; }
  $("erroInicio").textContent = "";
  usadas = []; rodada = 0;
  $("listaCats").innerHTML = cfg.cats.map((c) => `<li>${escapar(c)}</li>`).join("");
  prepararRodada();
  nav.ir("telaRodada");
};

function prepararRodada() {
  $("letra").textContent = "?";
  $("timer").classList.add("oculto");
  $("btnSortear").classList.remove("oculto");
  $("btnSortear").textContent = rodada ? "Sortear próxima letra" : "Sortear letra";
  $("btnStop").classList.add("oculto");
  $("infoRodada").textContent = `Rodada ${rodada + 1}`;
  $("infoUsadas").textContent = usadas.length ? `Já saíram: ${usadas.join(", ")}` : "";
}

$("btnSortear").onclick = async () => {
  if (sorteando) return;
  let possiveis = LETRAS.filter((l) => !usadas.includes(l) && !(cfg.semDificeis && DIFICEIS.includes(l)));
  if (!possiveis.length) { usadas = []; possiveis = LETRAS.filter((l) => !(cfg.semDificeis && DIFICEIS.includes(l))); }
  sorteando = true;
  $("btnSortear").disabled = true;
  const tile = $("letra");
  tile.classList.remove("pousou"); tile.classList.add("girando");
  // letras passando cada vez mais devagar
  let espera = 50;
  for (let i = 0; i < 18; i++) {
    tile.textContent = possiveis[sortearIndice(possiveis.length)];
    vibrar(8);
    await esperar(espera);
    espera *= 1.13;
  }
  const letra = possiveis[sortearIndice(possiveis.length)];
  tile.textContent = letra;
  tile.classList.remove("girando"); void tile.offsetWidth; tile.classList.add("pousou");
  vibrar(80);
  usadas.push(letra); rodada++;
  $("infoRodada").textContent = `Rodada ${rodada}`;
  $("infoUsadas").textContent = `Já saíram: ${usadas.join(", ")}`;
  $("btnSortear").classList.add("oculto");
  $("btnSortear").disabled = false;
  $("btnStop").classList.remove("oculto");
  $("btnStop").textContent = "STOP!";
  emJogo = true;
  if (cfg.tempo) { relogio.definir(cfg.tempo); $("timer").classList.remove("oculto"); relogio.iniciar(); }
  sorteando = false;
};

function stop(porTempo = false) {
  if (!emJogo) return;
  emJogo = false;
  relogio.pausar();
  vibrar([300, 80, 300]);
  $("btnStop").classList.add("oculto");
  $("letra").classList.remove("pousou"); void $("letra").offsetWidth; $("letra").classList.add("pousou");
  $("infoRodada").textContent = porTempo ? "Acabou o tempo! Canetas pra baixo." : "STOP! Canetas pra baixo.";
  $("btnSortear").textContent = "Sortear próxima letra";
  $("btnSortear").classList.remove("oculto");
}
$("btnStop").onclick = () => stop(false);

nav.antesDeVoltar = (tela) => {
  if (tela === "telaRodada" && emJogo && !confirm("Sair da rodada?")) return false;
  relogio.pausar(); emJogo = false;
  return true;
};

$("btnIrPapel").onclick = () => nav.ir("telaInicio");
let online = null;
$("btnIrOnline").onclick = () => online.abrir();

const antes = nav.antesDeVoltar;
nav.antesDeVoltar = (tela, destino) => {
  if (tela.startsWith("telaOn")) return online.antesDeVoltar(tela, destino);
  return antes(tela);
};

iniciarPagina("stop", (user) => {
  online = iniciarOnline({ nav, user, categorias: CATEGORIAS });
  nav.comecar();
  online.verConvite();
});
