import { aoMudarUsuario } from "../js/firebase.js";
import { mostrarUsuario } from "../js/ui.js";

const $ = (id) => document.getElementById(id);
const TIPOS = [4, 6, 8, 10, 12, 20];
const MAX = 10;
const FORMAS = {
  4: "50,6 95,88 5,88",
  8: "50,4 94,50 50,96 6,50",
  10: "50,4 92,40 50,96 8,40",
  12: "50,5 95,38 78,93 22,93 5,38",
  20: "50,4 93,27 93,73 50,96 7,73 7,27",
};
// Posições das bolinhas do d6 numa grade 3x3
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const CADEADO = '<span class="cadeado" aria-hidden="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>';

/* ---------- Estado (guardado no aparelho) ---------- */
const ARMAZ = "dados.estado";
let salvo = {};
try { salvo = JSON.parse(localStorage.getItem(ARMAZ)) || {}; } catch { /* sem armazenamento */ }
const est = {
  lados: TIPOS.includes(salvo.lados) ? salvo.lados : 6,
  qtd: Math.min(MAX, Math.max(1, salvo.qtd || 2)),
  valores: [], travados: [], inclinacao: [],
  historico: Array.isArray(salvo.historico) ? salvo.historico.slice(0, 8) : [],
  rolando: false,
};
function salvar() {
  try { localStorage.setItem(ARMAZ, JSON.stringify({ lados: est.lados, qtd: est.qtd, historico: est.historico })); } catch { /* ok */ }
}
function reiniciarDados() {
  est.valores = Array(est.qtd).fill(null);
  est.travados = Array(est.qtd).fill(false);
  est.inclinacao = Array.from({ length: est.qtd }, () => 0);
}

/* Sorteio justo usando o gerador criptográfico do navegador */
function sortear(lados) {
  const buf = new Uint32Array(1);
  const limite = Math.floor(0xFFFFFFFF / lados) * lados;
  do { crypto.getRandomValues(buf); } while (buf[0] >= limite);
  return (buf[0] % lados) + 1;
}

/* ---------- Desenho ---------- */
function htmlCara(lados, v) {
  if (lados === 6) {
    const on = v ? PIPS[v] : [];
    return `<span class="cara">${Array.from({ length: 9 }, (_, i) => `<i class="${on.includes(i) ? "on" : ""}"></i>`).join("")}</span>${v ? "" : "<b>?</b>"}`;
  }
  return `<span class="cara"><svg viewBox="0 0 100 100" aria-hidden="true"><polygon points="${FORMAS[lados]}"/></svg></span><b>${v ?? "?"}</b>`;
}
function tamanho() { return est.qtd <= 4 ? 76 : est.qtd <= 6 ? 66 : 56; }

function desenhar() {
  const t = tamanho();
  $("bandeja").innerHTML = est.valores.map((v, i) =>
    `<button class="dado d${est.lados} ${est.travados[i] ? "travado" : ""}" data-i="${i}" style="--tam:${t}px;transform:rotate(${est.inclinacao[i]}deg)" aria-label="Dado ${i + 1}: ${v ?? "não rolado"}${est.travados[i] ? ", travado" : ""}">
      ${htmlCara(est.lados, v)}${CADEADO}
    </button>`).join("");
  $("bandeja").querySelectorAll("[data-i]").forEach((b) => { b.onclick = () => travar(Number(b.dataset.i)); });
  const rolados = est.valores.every((v) => v !== null);
  $("soma").textContent = rolados ? est.valores.reduce((a, b) => a + b, 0) : "–";
  $("detalhe").textContent = rolados && est.qtd > 1 ? est.valores.join(" + ") : "";
  $("dica").textContent = rolados && est.qtd > 1 ? "Toque num dado pra travar e rolar só os outros." : "Escolha o tipo e quantos dados, e role.";
  $("qtd").textContent = est.qtd;
  $("tipos").innerHTML = TIPOS.map((l) => `<button type="button" data-l="${l}" class="${l === est.lados ? "ativo" : ""}" aria-pressed="${l === est.lados}">d${l}</button>`).join("");
  $("tipos").querySelectorAll("[data-l]").forEach((b) => {
    b.onclick = () => { if (est.rolando) return; est.lados = Number(b.dataset.l); reiniciarDados(); salvar(); desenhar(); };
  });
  $("btnRolar").disabled = est.rolando || est.travados.every(Boolean);
  $("historico").innerHTML = est.historico.map((h) =>
    `<li><span>${h.qtd}d${h.lados}${h.qtd > 1 ? ` <span style="color:var(--suave)">(${h.valores.join(", ")})</span>` : ""}</span><b>${h.soma}</b></li>`).join("")
    || '<li><span style="color:var(--apagado)">Nenhuma rolagem ainda</span></li>';
}

function travar(i) {
  if (est.rolando || est.valores[i] === null || est.qtd < 2) return;
  est.travados[i] = !est.travados[i];
  desenhar();
}

/* ---------- Rolagem animada ---------- */
async function rolar() {
  if (est.rolando) return;
  const alvos = est.valores.map((_, i) => i).filter((i) => !est.travados[i]);
  if (!alvos.length) return;
  est.rolando = true;
  desenhar();
  const botoes = [...$("bandeja").querySelectorAll(".dado")];
  alvos.forEach((i) => {
    const b = botoes[i];
    const giros = (Math.random() < 0.5 ? -1 : 1) * (2 + Math.floor(Math.random() * 2)) * 360;
    const inclina = Math.round(Math.random() * 16 - 8);
    est.inclinacao[i] = inclina;
    b.style.setProperty("--rx", `${Math.round(Math.random() * 50 - 25)}px`);
    b.style.setProperty("--ry", `${Math.round(Math.random() * 20 - 10)}px`);
    b.style.setProperty("--rot", `${giros + inclina}deg`);
    b.style.transform = "";
    b.classList.add("rolando");
  });
  // Faces trocando rápido enquanto os dados rolam
  const troca = setInterval(() => {
    alvos.forEach((i) => {
      botoes[i].innerHTML = htmlCara(est.lados, sortear(est.lados)) + CADEADO;
    });
  }, 75);
  await new Promise((r) => setTimeout(r, 780));
  clearInterval(troca);
  alvos.forEach((i) => { est.valores[i] = sortear(est.lados); });
  alvos.forEach((i) => { botoes[i].innerHTML = htmlCara(est.lados, est.valores[i]) + CADEADO; });
  await new Promise((r) => setTimeout(r, 140));
  if (navigator.vibrate) navigator.vibrate(30);
  est.rolando = false;
  est.historico.unshift({ lados: est.lados, qtd: est.qtd, valores: [...est.valores], soma: est.valores.reduce((a, b) => a + b, 0) });
  est.historico = est.historico.slice(0, 8);
  salvar();
  desenhar();
  $("soma").classList.remove("pulsa"); void $("soma").offsetWidth; $("soma").classList.add("pulsa");
}

$("btnRolar").onclick = rolar;
$("menos").onclick = () => { if (est.rolando || est.qtd <= 1) return; est.qtd--; reiniciarDados(); salvar(); desenhar(); };
$("mais").onclick = () => { if (est.rolando || est.qtd >= MAX) return; est.qtd++; reiniciarDados(); salvar(); desenhar(); };
$("btnLimpar").onclick = () => { est.historico = []; salvar(); desenhar(); };

/* ---------- Chacoalhar o celular pra rolar ---------- */
let ultimoChacoalho = 0;
function aoMover(e) {
  const a = e.accelerationIncludingGravity || e.acceleration;
  if (!a) return;
  const forca = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
  const agora = Date.now();
  if (forca > 24 && agora - ultimoChacoalho > 1500) { ultimoChacoalho = agora; rolar(); }
}
function ligarChacoalhar() {
  window.addEventListener("devicemotion", aoMover);
  $("btnChacoalhar").classList.add("oculto");
  $("textoChacoalhar").classList.remove("oculto");
}
if (typeof DeviceMotionEvent !== "undefined" && "ontouchstart" in window) {
  if (typeof DeviceMotionEvent.requestPermission === "function") {
    // iPhone: precisa pedir permissão com um toque
    $("btnChacoalhar").classList.remove("oculto");
    $("btnChacoalhar").onclick = async () => {
      try { if ((await DeviceMotionEvent.requestPermission()) === "granted") ligarChacoalhar(); } catch { /* negado */ }
    };
  } else if ("ontouchstart" in window) {
    ligarChacoalhar();
  }
}

/* ---------- Início: exige login, como o resto do site ---------- */
reiniciarDados();
aoMudarUsuario((user) => {
  if (!user) { location.replace("../?volta=" + encodeURIComponent("dados/")); return; }
  mostrarUsuario(user);
  $("telaCarregando").classList.add("oculto");
  $("telaDados").classList.remove("oculto");
  desenhar();
});
