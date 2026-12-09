import { $, iniciarPagina, criarNav, virarCarta, baralho, escapar } from "../js/base.js";
import { FRASES } from "./frases.js";

const NIVEIS = { leve: "Leve", medio: "Médio", ousado: "Ousado" };
let nivel = "leve";
try { nivel = localStorage.getItem("en.nivel") || "leve"; } catch { /* ok */ }
const nav = criarNav("telaInicio");
const baralhos = {};
let contador = 0, virando = false;

function renderNiveis() {
  $("niveis").innerHTML = Object.entries(NIVEIS).map(([k, n]) => `<button type="button" data-n="${k}" class="${k === nivel ? "ativo" : ""}" aria-pressed="${k === nivel}">${n}</button>`).join("");
  $("niveis").querySelectorAll("[data-n]").forEach((b) => {
    b.onclick = () => { nivel = b.dataset.n; try { localStorage.setItem("en.nivel", nivel); } catch { /* ok */ } renderNiveis(); };
  });
}
renderNiveis();

function proximaFrase() {
  baralhos[nivel] ||= baralho(`en.${nivel}`, FRASES[nivel]);
  return baralhos[nivel].proxima();
}

$("btnComecar").onclick = () => {
  contador = 0;
  const c = $("carta");
  c.className = "carta-grande verso listras";
  c.style.backgroundColor = "#E8743B";
  c.innerHTML = '<div class="selo-verso"><small>PRONTOS?</small>Eu nunca…</div>';
  $("infoNivel").textContent = `Nível ${NIVEIS[nivel]}`;
  $("infoContador").textContent = "";
  $("btnProxima").textContent = "Virar a primeira carta";
  nav.ir("telaCarta");
};

$("btnProxima").onclick = async () => {
  if (virando) return;
  virando = true;
  const c = $("carta");
  const frase = proximaFrase();
  contador++;
  await virarCarta(c, () => {
    c.className = "carta-grande";
    c.style.backgroundColor = "";
    // separa o "Eu nunca" do resto da frase pra destacar
    const resto = frase.replace(/^Eu nunca\s*/i, "");
    c.innerHTML = `<div class="rotulo"><span>Eu nunca…</span><span>Carta ${contador}</span></div>
      <div class="texto"><span style="color:var(--cor-jogo)">Eu nunca</span> ${escapar(resto)}</div>
      <div class="pe">Quem já fez, bebe ou paga prenda.</div>`;
  });
  $("infoContador").textContent = `${contador} carta${contador > 1 ? "s" : ""}`;
  $("btnProxima").textContent = "Próxima carta";
  virando = false;
};

iniciarPagina("eu-nunca", () => nav.comecar());
