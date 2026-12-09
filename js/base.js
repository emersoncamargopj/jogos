/* Peças comuns a todos os jogos: login, navegação entre telas, jogadores da mesa,
   cronômetro, carta que vira e sorteio justo. */
import { aoMudarUsuario } from "./firebase.js";
import { mostrarUsuario, escapar, embaralhar } from "./ui.js";

export { escapar, embaralhar };
export const $ = (id) => document.getElementById(id);
export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
export const vibrar = (p) => { try { navigator.vibrate?.(p); } catch { /* ok */ } };

/** Exige login (igual ao resto do site) e chama `pronto(user)` uma vez. */
export function iniciarPagina(pasta, pronto) {
  let feito = false;
  aoMudarUsuario((user) => {
    if (!user) { location.replace("../?volta=" + encodeURIComponent(pasta + "/")); return; }
    mostrarUsuario(user);
    if (!feito) { feito = true; pronto(user); }
  });
}

/** Navegação entre as <section> da página, com pilha para o botão Voltar. */
export function criarNav(inicial) {
  const pilha = [];
  let atual = null;
  const main = document.querySelector("main");
  function mostrar(tela, voltando) {
    if (tela !== atual) main.classList.toggle("tras", voltando);
    atual = tela;
    document.querySelectorAll("main > section").forEach((s) => s.classList.toggle("oculto", s.id !== tela));
    window.scrollTo(0, 0);
    nav.aoMudar?.(tela);
  }
  const nav = {
    get atual() { return atual; },
    ir(tela) { if (atual && atual !== tela && atual !== "telaCarregando") pilha.push(atual); mostrar(tela, false); },
    trocar(tela) { mostrar(tela, false); },
    voltarPara(tela) { const i = pilha.lastIndexOf(tela); if (i >= 0) pilha.length = i; mostrar(tela, true); },
    voltar() {
      if (nav.antesDeVoltar && nav.antesDeVoltar(atual, "voltar") === false) return;
      const ant = pilha.pop();
      if (ant) mostrar(ant, true); else location.href = "../";
    },
    inicio() {
      if (nav.antesDeVoltar && nav.antesDeVoltar(atual, "inicio") === false) return;
      location.href = "../";
    },
    comecar() { mostrar(inicial, false); },
    aoMudar: null,
    antesDeVoltar: null,
  };
  $("btnVoltar")?.addEventListener("click", () => nav.voltar());
  $("btnInicio")?.addEventListener("click", () => nav.inicio());
  return nav;
}

/* ---------- Jogadores da mesa (compartilhados entre os jogos) ---------- */
const CHAVE_JOG = "mesa.jogadores";
export function lerJogadores() {
  try { const j = JSON.parse(localStorage.getItem(CHAVE_JOG)); return Array.isArray(j) ? j : []; } catch { return []; }
}
export function salvarJogadores(lista) { try { localStorage.setItem(CHAVE_JOG, JSON.stringify(lista)); } catch { /* ok */ } }

/** Editor de jogadores: campo + lista com remover. Chama onMudar(lista). */
export function editorJogadores(el, { minimo = 2, onMudar } = {}) {
  let lista = lerJogadores();
  el.innerHTML = `
    <form class="duas" style="gap:8px">
      <input placeholder="Nome do jogador" maxlength="16" autocomplete="off" style="flex:3" aria-label="Nome do jogador">
      <button class="btn primario pequeno" type="submit" style="flex:1">Pôr</button>
    </form>
    <ul class="lista" style="margin-top:12px"></ul>
    <div class="erro" style="margin-top:6px"></div>`;
  const form = el.querySelector("form"), inp = el.querySelector("input"), ul = el.querySelector("ul"), erro = el.querySelector(".erro");
  function render() {
    ul.innerHTML = lista.map((n, i) => `<li><span>${escapar(n)}</span><button class="x" type="button" data-rem="${i}" aria-label="Remover ${escapar(n)}">×</button></li>`).join("")
      || `<li><span style="color:var(--apagado)">Ninguém na mesa ainda (mínimo ${minimo})</span></li>`;
    ul.querySelectorAll("[data-rem]").forEach((b) => { b.onclick = () => { lista.splice(Number(b.dataset.rem), 1); salvar(); }; });
  }
  function salvar() { salvarJogadores(lista); render(); onMudar?.(lista); }
  form.onsubmit = (e) => {
    e.preventDefault();
    const n = inp.value.trim(); erro.textContent = "";
    if (!n) return;
    if (lista.length >= 30) { erro.textContent = "Máximo de 30 jogadores."; return; }
    if (lista.some((x) => x.toLowerCase() === n.toLowerCase())) { erro.textContent = "Já tem alguém com esse nome."; return; }
    lista.push(n); inp.value = ""; salvar(); inp.focus();
  };
  render();
  return { get lista() { return lista; }, erro: (m) => { erro.textContent = m; } };
}

/* ---------- Cronômetro ---------- */
export function cronometro(el, { segundos, aoTerminar, aoTick } = {}) {
  let total = segundos, resta = segundos, id = null;
  const pintar = () => {
    const m = Math.floor(resta / 60), s = String(resta % 60).padStart(2, "0");
    el.textContent = `${m}:${s}`;
    el.classList.toggle("acabando", resta <= 5 && resta > 0);
  };
  const c = {
    get resta() { return resta; },
    get rodando() { return id !== null; },
    definir(s) { total = s; c.zerar(); },
    iniciar() {
      if (id || resta <= 0) return;
      id = setInterval(() => {
        resta--; pintar(); aoTick?.(resta);
        if (resta <= 5 && resta > 0) vibrar(40);
        if (resta <= 0) { c.pausar(); vibrar([300, 100, 300]); aoTerminar?.(); }
      }, 1000);
    },
    pausar() { clearInterval(id); id = null; },
    zerar() { c.pausar(); resta = total; pintar(); },
  };
  pintar();
  return c;
}

/* ---------- Carta que vira (2D: encolhe, troca e estica) ---------- */
export async function virarCarta(el, trocar, ms = 640) {
  const meio = ms / 2;
  el.style.transition = `transform ${meio}ms cubic-bezier(.55,0,.8,.3)`;
  el.style.transform = "scale(0.03, 1.04)";
  await esperar(meio);
  trocar();
  el.style.transition = `transform ${meio}ms cubic-bezier(.2,.7,.45,1)`;
  el.style.transform = "scale(1, 1)";
  await esperar(meio);
}

/** Inteiro justo entre 0 e n-1. */
export function sortearIndice(n) {
  const buf = new Uint32Array(1);
  const limite = Math.floor(0xFFFFFFFF / n) * n;
  do { crypto.getRandomValues(buf); } while (buf[0] >= limite);
  return buf[0] % n;
}

/** Baralho que não repete até acabar; guarda a posição no aparelho. */
export function baralho(chave, itens) {
  let ordem = [];
  try { const s = JSON.parse(localStorage.getItem(chave)); if (s && s.n === itens.length) ordem = s.ordem; } catch { /* ok */ }
  const salvar = () => { try { localStorage.setItem(chave, JSON.stringify({ n: itens.length, ordem })); } catch { /* ok */ } };
  return {
    proxima() {
      if (!ordem.length) ordem = embaralhar([...itens.keys()]);
      const i = ordem.shift(); salvar();
      return itens[i];
    },
    get restantes() { return ordem.length; },
  };
}
