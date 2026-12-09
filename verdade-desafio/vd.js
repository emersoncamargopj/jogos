import { $, esperar, vibrar, iniciarPagina, criarNav, editorJogadores, virarCarta, sortearIndice, baralho, escapar } from "../js/base.js";
import { CARTAS } from "./cartas.js";

const NIVEIS = { leve: "Leve", medio: "Médio", ousado: "Ousado" };
let nivel = "leve";
try { nivel = localStorage.getItem("vd.nivel") || "leve"; } catch { /* ok */ }
const nav = criarNav("telaInicio");
const editor = editorJogadores($("editor"), { minimo: 2 });
const baralhos = {};
const pegar = (tipo) => {
  const k = `${nivel}.${tipo}`;
  baralhos[k] ||= baralho(`vd.${k}`, CARTAS[nivel][tipo]);
  return baralhos[k].proxima();
};

function renderNiveis() {
  $("niveis").innerHTML = Object.entries(NIVEIS).map(([k, n]) => `<button type="button" data-n="${k}" class="${k === nivel ? "ativo" : ""}" aria-pressed="${k === nivel}">${n}</button>`).join("");
  $("niveis").querySelectorAll("[data-n]").forEach((b) => {
    b.onclick = () => { nivel = b.dataset.n; try { localStorage.setItem("vd.nivel", nivel); } catch { /* ok */ } renderNiveis(); };
  });
}
renderNiveis();

/* ---------- Roda de nomes + garrafa ---------- */
let jogadores = [], giro = 0, girando = false, vez = null;

function montarRoda() {
  const mesa = $("mesa");
  mesa.querySelectorAll(".nome-roda").forEach((n) => n.remove());
  const n = jogadores.length, R = 118;
  jogadores.forEach((nome, i) => {
    const a = (i * 360 / n - 90) * Math.PI / 180;
    const el = document.createElement("span");
    el.className = "nome-roda";
    el.textContent = nome;
    el.dataset.i = i;
    el.style.left = `calc(50% + ${Math.cos(a) * R}px)`;
    el.style.top = `calc(50% + ${Math.sin(a) * R}px)`;
    el.style.transform = "translate(-50%, -50%)";
    mesa.appendChild(el);
  });
}

$("btnComecar").onclick = () => {
  jogadores = [...editor.lista];
  if (jogadores.length < 2) { $("erroInicio").textContent = "Precisa de pelo menos 2 jogadores."; return; }
  $("erroInicio").textContent = "";
  montarRoda();
  resetAnuncio();
  nav.ir("telaGarrafa");
};

function resetAnuncio() {
  $("anuncio").innerHTML = '<p class="sub" style="margin:0">Toque em girar e veja pra onde a garrafa aponta.</p>';
  $("escolha").classList.add("oculto");
  $("btnGirar").classList.remove("oculto");
  document.querySelectorAll(".nome-roda").forEach((e) => e.classList.remove("escolhido"));
}

/* Gira: o gargalo aponta pra quem responde; o fundo, pra quem pergunta */
$("btnGirar").onclick = async () => {
  if (girando) return;
  girando = true;
  $("btnGirar").disabled = true;
  resetAnuncio();
  const n = jogadores.length;
  const responde = sortearIndice(n);
  // quem pergunta: o mais perto do lado oposto (fundo da garrafa), nunca a mesma pessoa
  const oposto = (responde + n / 2) % n;
  let pergunta = Math.round(oposto) % n;
  if (pergunta === responde) pergunta = (responde + 1) % n;
  const alvo = responde * 360 / n + (Math.random() * 10 - 5);
  const atual = ((giro % 360) + 360) % 360;
  giro += 360 * (4 + sortearIndice(3)) + ((alvo - atual + 360) % 360);
  $("garrafa").style.transform = `rotate(${giro}deg)`;
  await esperar(3300);
  vibrar(60);
  vez = { responde: jogadores[responde], pergunta: jogadores[pergunta] };
  document.querySelectorAll(".nome-roda").forEach((e) => {
    const i = Number(e.dataset.i);
    e.classList.toggle("escolhido", i === responde || i === pergunta);
  });
  $("anuncio").innerHTML = `<div style="font-size:15px;color:var(--suave)"><b style="color:var(--creme)">${escapar(vez.pergunta)}</b> pergunta pra</div>
    <div style="font-family:var(--titulo);font-weight:800;font-size:30px;line-height:1.1">${escapar(vez.responde)}</div>
    <div style="font-size:15px;color:var(--suave)">Verdade ou desafio?</div>`;
  $("btnGirar").classList.add("oculto");
  $("btnGirar").disabled = false;
  $("escolha").classList.remove("oculto");
  girando = false;
};

/* ---------- Carta ---------- */
let tipoAtual = "verdade";
function htmlVerso() {
  return `<div class="selo-verso"><small>${tipoAtual === "verdade" ? "VERDADE" : "DESAFIO"} PRA</small>${escapar(vez.responde)}</div>`;
}
function htmlFrente(texto) {
  return `<div class="rotulo"><span>${tipoAtual === "verdade" ? "Verdade" : "Desafio"}</span><span>${NIVEIS[nivel]}</span></div>
    <div class="texto">${escapar(texto)}</div>
    <div class="pe">${escapar(vez.pergunta)} lê em voz alta pra ${escapar(vez.responde)}.</div>`;
}
function mostrarVerso() {
  const c = $("carta");
  c.className = "carta-grande verso listras";
  c.style.backgroundColor = tipoAtual === "verdade" ? "#2E6F64" : "#EE4266";
  c.innerHTML = htmlVerso();
}
async function mostrarFrente() {
  const c = $("carta");
  await virarCarta(c, () => {
    c.className = "carta-grande";
    c.style.backgroundColor = "";
    c.style.setProperty("--cor-jogo", tipoAtual === "verdade" ? "#3BCEAC" : "#EE4266");
    c.innerHTML = htmlFrente(pegar(tipoAtual));
  });
}

document.querySelectorAll("#escolha [data-tipo]").forEach((b) => {
  b.onclick = async () => {
    tipoAtual = b.dataset.tipo;
    $("infoVez").textContent = `${vez.pergunta} → ${vez.responde}`;
    $("infoNivel").textContent = NIVEIS[nivel];
    $("dicaCarta").textContent = tipoAtual === "verdade"
      ? "Pode usar a pergunta da carta ou inventar outra."
      : "Não quis cumprir? A roda decide a punição.";
    mostrarVerso();
    nav.ir("telaCarta");
    await esperar(550);
    await mostrarFrente();
  };
});
$("btnOutra").onclick = async () => {
  const c = $("carta");
  await virarCarta(c, () => { c.innerHTML = htmlFrente(pegar(tipoAtual)); });
};
$("btnProxima").onclick = () => { resetAnuncio(); nav.voltarPara("telaGarrafa"); };

iniciarPagina("verdade-desafio", () => nav.comecar());
