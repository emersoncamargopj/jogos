import { $, esperar, vibrar, iniciarPagina, criarNav, cronometro, virarCarta, embaralhar, escapar } from "../js/base.js";
import { TODAS } from "../js/palavras-extra.js";

const nav = criarNav("telaInicio");
const NOMES = Object.keys(TODAS);
let cfg = { cats: ["Animais", "Personagens", "Famosos"], tempo: 60 };
try { cfg = { ...cfg, ...JSON.parse(localStorage.getItem("qs.cfg") || "{}") }; } catch { /* ok */ }
const salvar = () => { try { localStorage.setItem("qs.cfg", JSON.stringify(cfg)); } catch { /* ok */ } };

function render() {
  $("cats").innerHTML = NOMES.map((c) => `<button type="button" class="chip ${cfg.cats.includes(c) ? "ativo" : ""}" data-c="${escapar(c)}" aria-pressed="${cfg.cats.includes(c)}">${escapar(c)}</button>`).join("");
  $("cats").querySelectorAll("[data-c]").forEach((b) => {
    b.onclick = () => {
      const c = b.dataset.c;
      cfg.cats = cfg.cats.includes(c) ? cfg.cats.filter((x) => x !== c) : [...cfg.cats, c];
      salvar(); render();
    };
  });
  $("tempos").innerHTML = [60, 90, 120].map((t) => `<button type="button" data-t="${t}" class="${t === cfg.tempo ? "ativo" : ""}" aria-pressed="${t === cfg.tempo}">${t}s</button>`).join("");
  $("tempos").querySelectorAll("[data-t]").forEach((b) => { b.onclick = () => { cfg.tempo = Number(b.dataset.t); salvar(); render(); }; });
}
render();

let fila = [], resultados = [], palavraAtual = null, ativo = false, ocupado = false;
const relogio = cronometro($("timer"), { segundos: cfg.tempo, aoTerminar: () => terminar() });

function proxima() {
  if (!fila.length) {
    fila = embaralhar(cfg.cats.flatMap((c) => TODAS[c].map((p) => ({ p, c }))));
  }
  return fila.shift();
}

$("btnComecar").onclick = async () => {
  if (!cfg.cats.length) { $("erroInicio").textContent = "Escolha pelo menos uma categoria."; return; }
  $("erroInicio").textContent = "";
  fila = []; resultados = [];
  if (nav.atual === "telaInicio") nav.ir("telaPreparar"); else nav.trocar("telaPreparar");
  for (const n of [3, 2, 1]) {
    $("contagem").textContent = n;
    $("contagem").classList.remove("pousou"); void $("contagem").offsetWidth; $("contagem").classList.add("pousou");
    vibrar(40);
    await esperar(900);
  }
  palavraAtual = proxima();
  $("palavra").textContent = palavraAtual.p;
  $("infoCat").textContent = palavraAtual.c;
  $("infoPontos").textContent = "0 acertos";
  relogio.definir(cfg.tempo);
  ativo = true;
  nav.trocar("telaRodada");
  relogio.iniciar();
};

async function marcar(acertou) {
  if (!ativo || ocupado) return;
  ocupado = true;
  resultados.push({ ...palavraAtual, acertou });
  vibrar(acertou ? 60 : [30, 40, 30]);
  const carta = $("carta");
  carta.style.background = acertou ? "var(--verde)" : "var(--vermelho)";
  const pontos = resultados.filter((r) => r.acertou).length;
  $("infoPontos").textContent = `${pontos} acerto${pontos === 1 ? "" : "s"}`;
  palavraAtual = proxima();
  await virarCarta(carta, () => {
    carta.style.background = "";
    $("palavra").textContent = palavraAtual.p;
    $("infoCat").textContent = palavraAtual.c;
  }, 420);
  ocupado = false;
}
$("btnAcertei").onclick = () => marcar(true);
$("btnPassar").onclick = () => marcar(false);

function terminar() {
  ativo = false;
  const pontos = resultados.filter((r) => r.acertou).length;
  $("fimPontos").textContent = pontos;
  $("fimTexto").textContent = pontos === 1 ? "acerto" : "acertos";
  $("fimCat").textContent = `${cfg.tempo}s`;
  $("fimLista").innerHTML = resultados.map((r) => `<li><span>${escapar(r.p)}</span><span class="etiqueta ${r.acertou ? "votou" : ""}">${r.acertou ? "acertou" : "passou"}</span></li>`).join("")
    || '<li><span style="color:var(--apagado)">Nenhuma palavra</span></li>';
  nav.trocar("telaFim");
}

$("btnDeNovo").onclick = () => $("btnComecar").onclick();
$("btnMudar").onclick = () => nav.voltarPara("telaInicio");
nav.antesDeVoltar = (tela) => {
  if (tela === "telaRodada" && ativo && !confirm("Encerrar a rodada?")) return false;
  relogio.pausar(); ativo = false;
  return true;
};

iniciarPagina("quem-sou-eu", () => nav.comecar());
