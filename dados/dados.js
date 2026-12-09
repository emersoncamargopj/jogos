import { aoMudarUsuario } from "../js/firebase.js";
import { mostrarUsuario } from "../js/ui.js";

const $ = (id) => document.getElementById(id);
const vibrar = (p) => { try { navigator.vibrate?.(p); } catch { /* ok */ } };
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
  valores: [], travados: [], pos: null,
  historico: Array.isArray(salvo.historico) ? salvo.historico.slice(0, 8) : [],
  rolando: false,
};
function salvar() {
  try { localStorage.setItem(ARMAZ, JSON.stringify({ lados: est.lados, qtd: est.qtd, historico: est.historico })); } catch { /* ok */ }
}
function reiniciarDados() {
  est.valores = Array(est.qtd).fill(null);
  est.travados = Array(est.qtd).fill(false);
  est.pos = null;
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
function tamanho() { return est.qtd <= 3 ? 74 : est.qtd <= 6 ? 62 : 52; }
const bandeja = $("bandeja");
const area = () => ({ w: bandeja.clientWidth, h: bandeja.clientHeight });

/* Posições dos dados na bandeja (centro, em px) */
function arrumarDados() {
  const { w, h } = area(), t = tamanho();
  const porLinha = Math.min(est.qtd, est.qtd <= 4 ? 4 : Math.ceil(est.qtd / 2));
  const linhas = Math.ceil(est.qtd / porLinha);
  est.pos = est.valores.map((_, i) => {
    const l = Math.floor(i / porLinha), c = i % porLinha;
    const nl = Math.min(porLinha, est.qtd - l * porLinha);
    return { x: w / 2 + (c - (nl - 1) / 2) * (t + 18), y: h / 2 + (l - (linhas - 1) / 2) * (t + 18), a: Math.random() * 16 - 8 };
  });
}

function posicionar(el, p, t, z = 0) {
  el.style.transform = `translate(${p.x - t / 2}px, ${p.y - t / 2}px) rotate(${p.a}deg) scale(${1 + z / 200})`;
  el.style.setProperty("--z", z.toFixed(0));
}

function desenhar() {
  const t = tamanho();
  if (!est.pos || est.pos.length !== est.qtd) arrumarDados();
  bandeja.innerHTML = est.valores.map((v, i) =>
    `<button class="dado d${est.lados} ${est.travados[i] ? "travado" : ""}" data-i="${i}" style="--tam:${t}px" aria-label="Dado ${i + 1}: ${v ?? "não rolado"}${est.travados[i] ? ", travado" : ""}">
      ${htmlCara(est.lados, v)}${CADEADO}
    </button>`).join("");
  bandeja.querySelectorAll("[data-i]").forEach((b) => {
    posicionar(b, est.pos[Number(b.dataset.i)], t);
    b.onclick = () => travar(Number(b.dataset.i));
  });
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

/* ---------- Rolagem com física: os dados são jogados na mesa, quicam,
   batem nas bordas e entre si, e vão parando com o atrito ---------- */
const aleat = (a, b) => a + Math.random() * (b - a);
async function rolar() {
  if (est.rolando) return;
  const alvos = est.valores.map((_, i) => i).filter((i) => !est.travados[i]);
  if (!alvos.length) return;
  est.rolando = true;
  $("btnRolar").disabled = true;
  const { w, h } = area(), t = tamanho(), r = t * 0.5;
  const els = [...bandeja.querySelectorAll(".dado")];
  const finais = {};
  alvos.forEach((i) => { finais[i] = sortear(est.lados); });

  // Cada dado entra pela parte de baixo, como se jogado pela mão, já no ar
  const corpos = est.valores.map((_, i) => {
    const solto = alvos.includes(i);
    const p = est.pos[i];
    if (!solto) return { i, x: p.x, y: p.y, a: p.a, fixo: true };
    return {
      i, x: aleat(r + 10, w - r - 10), y: h + r + aleat(0, 60), a: aleat(0, 360),
      vx: aleat(-260, 260), vy: aleat(-1050, -780), va: aleat(500, 1100) * (Math.random() < 0.5 ? -1 : 1),
      z: aleat(70, 130), vz: aleat(150, 320), entrou: false, parado: false, troca: 0,
    };
  });
  let ultimo = performance.now(), tempo = 0, ultimaBatida = 0;

  await new Promise((fim) => {
    function passo(agora) {
      const dt = Math.min(0.033, (agora - ultimo) / 1000);
      ultimo = agora; tempo += dt;
      for (const c of corpos) {
        if (c.fixo || c.parado) continue;
        // altura: gravidade e quiques na mesa
        c.vz -= 2200 * dt; c.z += c.vz * dt;
        if (c.z <= 0) {
          c.z = 0;
          if (Math.abs(c.vz) > 140) { c.vz = -c.vz * 0.42; c.va += aleat(-300, 300); if (agora - ultimaBatida > 90) { vibrar(8); ultimaBatida = agora; } }
          else c.vz = 0;
        }
        // atrito só quando encosta na mesa
        const atrito = c.z === 0 ? 2.6 : 0.25;
        c.vx *= 1 - atrito * dt; c.vy *= 1 - atrito * dt; c.va *= 1 - (c.z === 0 ? 3 : 0.3) * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
        if (!c.entrou && c.y < h - r) c.entrou = true;
        // bordas da bandeja
        const bate = (eixo, lim, sinal) => {
          c[eixo] = lim; c["v" + eixo] = -c["v" + eixo] * 0.55; c.va = -c.va * 0.7 + aleat(-200, 200) * sinal;
          if (agora - ultimaBatida > 80) { vibrar(12); ultimaBatida = agora; }
        };
        if (c.x < r) bate("x", r, 1); else if (c.x > w - r) bate("x", w - r, -1);
        if (c.y < r) bate("y", r, 1); else if (c.entrou && c.y > h - r) bate("y", h - r, -1);
        // troca de face enquanto ainda rola
        c.troca -= dt;
        const vel = Math.hypot(c.vx, c.vy);
        if (c.troca <= 0 && (vel > 90 || c.z > 0)) {
          c.troca = 0.07 + 0.25 * (1 - Math.min(1, vel / 900));
          els[c.i].innerHTML = htmlCara(est.lados, sortear(est.lados)) + CADEADO;
        }
        if (c.entrou && c.z === 0 && c.vz === 0 && vel < 14 && Math.abs(c.va) < 25) {
          c.parado = true; c.vx = c.vy = c.va = 0;
          els[c.i].innerHTML = htmlCara(est.lados, finais[c.i]) + CADEADO;
        }
      }
      // batidas entre dados (círculos)
      for (let m = 0; m < corpos.length; m++) for (let n = m + 1; n < corpos.length; n++) {
        const A = corpos[m], B = corpos[n];
        if ((A.z || 0) > 25 || (B.z || 0) > 25) continue;
        const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 0.01, min = r * 1.9;
        if (d >= min) continue;
        const nx = dx / d, ny = dy / d, sob = min - d;
        const ma = A.fixo ? 0 : 1, mb = B.fixo ? 0 : 1;
        if (!ma && !mb) continue;
        A.x -= nx * sob * (ma / (ma + mb)); A.y -= ny * sob * (ma / (ma + mb));
        B.x += nx * sob * (mb / (ma + mb)); B.y += ny * sob * (mb / (ma + mb));
        const va = (A.vx || 0) * nx + (A.vy || 0) * ny, vb = (B.vx || 0) * nx + (B.vy || 0) * ny, rel = va - vb;
        if (rel > 0) {
          const j = (1.5 * rel) / (ma + mb);
          if (ma) { A.vx -= j * ma * nx; A.vy -= j * ma * ny; A.va = (A.va || 0) + aleat(-250, 250); A.parado = false; }
          if (mb) { B.vx += j * mb * nx; B.vy += j * mb * ny; B.va = (B.va || 0) + aleat(-250, 250); B.parado = false; }
          if (agora - ultimaBatida > 80) { vibrar(10); ultimaBatida = agora; }
        }
      }
      corpos.forEach((c) => { if (!c.fixo) posicionar(els[c.i], c, t, c.z); });
      const acabou = corpos.every((c) => c.fixo || c.parado) || tempo > 4;
      if (acabou) return fim();
      requestAnimationFrame(passo);
    }
    requestAnimationFrame(passo);
  });

  corpos.forEach((c) => { if (!c.fixo) { est.pos[c.i] = { x: c.x, y: c.y, a: c.a % 360 }; est.valores[c.i] = finais[c.i]; } });
  vibrar(30);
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
  window.addEventListener("resize", () => { if (!est.rolando) { est.pos = null; desenhar(); } });
});
