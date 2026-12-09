import { $, esperar, vibrar, iniciarPagina, criarNav, editorJogadores, virarCarta, sortearIndice, embaralhar, escapar } from "../js/base.js";

const nav = criarNav("telaInicio");
const CORES = ["#EE4266", "#3BCEAC", "#5B3F8C", "#F4EBD9", "#2E4F7A", "#E8743B", "#FFD23F", "#2B6B5E"];
const TEXTO_ESCURO = new Set(["#3BCEAC", "#F4EBD9", "#FFD23F", "#E8743B"]);
const FERRAMENTAS = { Roleta: "ferRoleta", Times: "ferTimes", Moeda: "ferMoeda", Ordem: "ferOrdem", "Número": "ferNumero" };
const PRECISA_JOGADORES = new Set(["Roleta", "Times", "Ordem"]);
let aba = "Roleta";
const editor = editorJogadores($("editor"), { minimo: 2, onMudar: () => desenharRoda() });

function renderAbas() {
  $("abas").innerHTML = Object.keys(FERRAMENTAS).map((n) => `<button type="button" data-a="${n}" class="${n === aba ? "ativo" : ""}" aria-pressed="${n === aba}">${n}</button>`).join("");
  $("abas").querySelectorAll("[data-a]").forEach((b) => { b.onclick = () => { aba = b.dataset.a; renderAbas(); }; });
  Object.entries(FERRAMENTAS).forEach(([n, id]) => $(id).classList.toggle("oculto", n !== aba));
  $("painelJogadores").classList.toggle("oculto", !PRECISA_JOGADORES.has(aba));
}

/* ---------- Roleta de nomes ---------- */
let giroRoda = 0, girando = false;
function desenharRoda() {
  const nomes = editor.lista.length ? editor.lista : ["?", "?"];
  const n = nomes.length, R = 104;
  const pt = (graus) => { const a = (graus - 90) * Math.PI / 180; return [Math.cos(a) * R, Math.sin(a) * R]; };
  $("roda").innerHTML = nomes.map((nome, i) => {
    const a0 = i * 360 / n, a1 = (i + 1) * 360 / n;
    const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
    const cor = CORES[i % CORES.length];
    const meio = (a0 + a1) / 2;
    const txt = nome.length > 11 ? nome.slice(0, 10) + "…" : nome;
    return `<path d="M0 0 L${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)} Z" fill="${cor}" stroke="#000" stroke-width="3" stroke-linejoin="round"/>
      <text transform="rotate(${meio - 90}) translate(${R - 12} 0)" text-anchor="end" dominant-baseline="middle" font-family="Rubik, sans-serif" font-weight="700" font-size="${n > 10 ? 9 : 12}" fill="${TEXTO_ESCURO.has(cor) ? "#111" : "#F4EBD9"}">${escapar(txt)}</text>`;
  }).join("") + '<circle r="14" fill="#111" stroke="#F4EBD9" stroke-width="3"/>';
}
$("btnGirarRoleta").onclick = async () => {
  const nomes = editor.lista;
  if (nomes.length < 2) { editor.erro("Coloque pelo menos 2 nomes."); return; }
  if (girando) return;
  girando = true; $("btnGirarRoleta").disabled = true;
  $("resRoleta").innerHTML = '<span class="sub" style="margin:0">Girando…</span>';
  const n = nomes.length, i = sortearIndice(n);
  const centro = (i + 0.5) * 360 / n + (Math.random() * 0.6 - 0.3) * (360 / n);
  const atual = ((giroRoda % 360) + 360) % 360;
  giroRoda += 360 * (5 + sortearIndice(3)) + ((360 - centro - atual) % 360 + 360) % 360;
  $("roda").style.transform = `rotate(${giroRoda}deg)`;
  await esperar(4100);
  vibrar([60, 40, 120]);
  $("resRoleta").innerHTML = `<div class="caso" style="color:var(--suave)">A ROLETA ESCOLHEU</div><div style="font-family:var(--titulo);font-weight:800;font-size:34px;line-height:1.1">${escapar(nomes[i])}</div>`;
  $("resRoleta").style.animation = "none"; void $("resRoleta").offsetWidth; $("resRoleta").style.animation = "surgir .4s";
  girando = false; $("btnGirarRoleta").disabled = false;
};

/* ---------- Times ---------- */
let qtdTimes = 2;
function renderQtd() {
  $("qtdTimes").innerHTML = [2, 3, 4].map((q) => `<button type="button" data-q="${q}" class="${q === qtdTimes ? "ativo" : ""}" aria-pressed="${q === qtdTimes}">${q}</button>`).join("");
  $("qtdTimes").querySelectorAll("[data-q]").forEach((b) => { b.onclick = () => { qtdTimes = Number(b.dataset.q); renderQtd(); }; });
}
$("btnTimes").onclick = async () => {
  const nomes = editor.lista;
  if (nomes.length < qtdTimes) { editor.erro(`Coloque pelo menos ${qtdTimes} nomes.`); return; }
  const mist = embaralhar(nomes);
  const times = Array.from({ length: qtdTimes }, () => []);
  mist.forEach((n, i) => times[i % qtdTimes].push(n));
  $("resTimes").innerHTML = times.map((t, i) => `
    <div class="time" style="background:${CORES[i]};color:${TEXTO_ESCURO.has(CORES[i]) ? "#111" : "#F4EBD9"};text-align:left;animation:surgir .4s ${i * 0.12}s both">
      <span>TIME ${i + 1}</span>
      <div style="font-weight:700;font-size:17px;margin-top:4px">${t.map(escapar).join(" · ")}</div>
    </div>`).join("");
  vibrar(60);
};

/* ---------- Moeda ---------- */
let placar = { Cara: 0, Coroa: 0 }, jogando = false;
$("btnMoeda").onclick = async () => {
  if (jogando) return;
  jogando = true; $("btnMoeda").disabled = true;
  const m = $("moeda");
  const lados = ["Cara", "Coroa"];
  for (let i = 0; i < 7; i++) await virarCarta(m, () => { m.textContent = lados[i % 2]; m.style.background = i % 2 ? "#F4EBD9" : "#FFD23F"; }, 160 + i * 25);
  const r = lados[sortearIndice(2)];
  await virarCarta(m, () => { m.textContent = r; m.style.background = r === "Cara" ? "#FFD23F" : "#F4EBD9"; }, 420);
  placar[r]++;
  vibrar(80);
  $("placarMoeda").textContent = `Cara ${placar.Cara} × ${placar.Coroa} Coroa`;
  jogando = false; $("btnMoeda").disabled = false;
};

/* ---------- Ordem ---------- */
$("btnOrdem").onclick = () => {
  const nomes = editor.lista;
  if (nomes.length < 2) { editor.erro("Coloque pelo menos 2 nomes."); return; }
  $("resOrdem").innerHTML = embaralhar(nomes).map((n, i) => `<li style="animation:surgir .35s ${i * 0.08}s both"><span><b style="font-family:var(--titulo);color:var(--destaque);margin-right:10px">${i + 1}º</b>${escapar(n)}</span></li>`).join("");
  vibrar(60);
};

/* ---------- Número ---------- */
let sorteandoNum = false;
$("btnNumero").onclick = async () => {
  let a = Math.trunc(Number($("nMin").value)), b = Math.trunc(Number($("nMax").value));
  if (!Number.isFinite(a) || !Number.isFinite(b)) return;
  if (a > b) [a, b] = [b, a];
  if (b - a > 1e9) return;
  if (sorteandoNum) return;
  sorteandoNum = true;
  const el = $("numero");
  el.classList.remove("pousou"); el.classList.add("girando");
  let espera = 45;
  for (let i = 0; i < 14; i++) { el.textContent = a + sortearIndice(b - a + 1); await esperar(espera); espera *= 1.15; }
  el.textContent = a + sortearIndice(b - a + 1);
  el.classList.remove("girando"); void el.offsetWidth; el.classList.add("pousou");
  vibrar(80);
  sorteandoNum = false;
};

renderAbas(); renderQtd(); desenharRoda();
iniciarPagina("sorteios", () => nav.comecar());
