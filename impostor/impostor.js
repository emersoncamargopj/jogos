import { aoMudarUsuario, db, nomeDe } from "../js/firebase.js";
import { mostrarUsuario, escapar, embaralhar } from "../js/ui.js";
import { NOMES_CATEGORIAS, sortearPalavra } from "./palavras.js";
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch, deleteField, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = (id) => document.getElementById(id);
let usuario = null;

/* ---------- Navegação ---------- */
function ir(tela) {
  document.querySelectorAll("main > section").forEach((s) => s.classList.toggle("oculto", s.id !== tela));
  window.scrollTo(0, 0);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ir]");
  if (b) ir(b.dataset.ir);
});

const maxImpostores = (n) => Math.max(1, Math.floor((n - 1) / 2));

/* ---------- Carta (palavra ou impostor) ---------- */
function htmlCarta(segredo) {
  if (segredo.impostor) {
    const dica = segredo.categoria
      ? `Categoria: <b>${escapar(segredo.categoria)}</b>`
      : "Você não sabe a palavra. Disfarça!";
    return `<div class="emoji">🤫</div><div class="grande">IMPOSTOR</div><div class="categoria">${dica}</div>`;
  }
  return `<div class="categoria">Categoria: ${escapar(segredo.categoria)}</div>
    <div class="grande">${escapar(segredo.palavra)}</div>
    <div class="placar">Não deixe o impostor descobrir!</div>`;
}
function pintarCarta(el, segredo) {
  el.className = "carta" + (segredo.impostor ? " impostor" : "");
  el.innerHTML = htmlCarta(segredo);
}
function cartaVirada(el, texto) {
  el.className = "carta";
  el.innerHTML = `<div class="emoji">🂠</div><div class="categoria">${texto}</div>`;
}

/* ---------- Configuração da partida (categoria, impostores, dica) ---------- */
function renderConfig(el, cfg, editavel, nJogadores, aoMudar) {
  const opcoes = ["Aleatória", ...NOMES_CATEGORIAS]
    .map((c) => `<option ${c === cfg.categoria ? "selected" : ""}>${escapar(c)}</option>`).join("");
  el.innerHTML = `
    <label style="margin-top:0">Categoria</label>
    <select ${editavel ? "" : "disabled"}>${opcoes}</select>
    <div class="chave" style="margin-top:8px"><span>Impostores</span>
      <div class="contador">${editavel ? '<button type="button" data-d="-1">−</button>' : ""}<b>${cfg.impostores}</b>${editavel ? '<button type="button" data-d="1">+</button>' : ""}</div>
    </div>
    <div class="chave"><span>Impostor vê a categoria</span>
      <label class="switch"><input type="checkbox" ${cfg.dica ? "checked" : ""} ${editavel ? "" : "disabled"}><i></i></label>
    </div>`;
  if (!editavel) return;
  el.querySelector("select").onchange = (e) => aoMudar({ ...cfg, categoria: e.target.value });
  el.querySelector("input[type=checkbox]").onchange = (e) => aoMudar({ ...cfg, dica: e.target.checked });
  el.querySelectorAll("[data-d]").forEach((b) => {
    b.onclick = () => {
      const max = maxImpostores(Math.max(nJogadores, 3));
      const v = Math.min(max, Math.max(1, cfg.impostores + Number(b.dataset.d)));
      aoMudar({ ...cfg, impostores: v });
    };
  });
}

/* =====================================================================
   MODO LOCAL (um celular)
   ===================================================================== */
const ARMAZ = "impostor.local";
function lerLocal() {
  try { return JSON.parse(localStorage.getItem(ARMAZ)) || {}; } catch { return {}; }
}
function salvarLocal() {
  try { localStorage.setItem(ARMAZ, JSON.stringify({ jogadores: local.jogadores, cfg: local.cfg })); } catch { /* sem armazenamento */ }
}
const salvo = lerLocal();
const local = {
  jogadores: Array.isArray(salvo.jogadores) ? salvo.jogadores : [],
  cfg: { categoria: "Aleatória", impostores: 1, dica: true, ...(salvo.cfg || {}) },
  rodada: null,
  vez: 0,
  mostrando: false,
};

function renderLocalConfig() {
  $("listaLocal").innerHTML = local.jogadores.map((n, i) =>
    `<li><span>${escapar(n)}</span><button class="x" data-rem="${i}" aria-label="Remover">×</button></li>`).join("")
    || '<li><span class="placar">Nenhum jogador ainda</span></li>';
  $("listaLocal").querySelectorAll("[data-rem]").forEach((b) => {
    b.onclick = () => { local.jogadores.splice(Number(b.dataset.rem), 1); salvarLocal(); renderLocalConfig(); };
  });
  renderConfig($("configLocal"), local.cfg, true, local.jogadores.length, (cfg) => {
    local.cfg = cfg; salvarLocal(); renderLocalConfig();
  });
}

$("formJogador").onsubmit = (e) => {
  e.preventDefault();
  const nome = $("novoJogador").value.trim();
  $("erroLocal").textContent = "";
  if (!nome) return;
  if (local.jogadores.some((j) => j.toLowerCase() === nome.toLowerCase())) {
    $("erroLocal").textContent = "Já tem um jogador com esse nome.";
    return;
  }
  local.jogadores.push(nome);
  $("novoJogador").value = "";
  salvarLocal();
  renderLocalConfig();
  $("novoJogador").focus();
};

function comecarLocal() {
  const n = local.jogadores.length;
  if (n < 3) { $("erroLocal").textContent = "Precisa de pelo menos 3 jogadores."; ir("telaLocalConfig"); return; }
  $("erroLocal").textContent = "";
  const qtd = Math.min(local.cfg.impostores, maxImpostores(n));
  const { categoria, palavra } = sortearPalavra(local.cfg.categoria);
  const impostores = embaralhar([...Array(n).keys()]).slice(0, qtd);
  local.rodada = { categoria, palavra, impostores, comeca: Math.floor(Math.random() * n) };
  local.vez = 0;
  local.mostrando = false;
  renderVez();
  ir("telaLocalVez");
}

function renderVez() {
  const { jogadores, rodada, vez } = local;
  $("vezProgresso").textContent = `Jogador ${vez + 1} de ${jogadores.length}`;
  if (!local.mostrando) {
    cartaVirada($("cartaLocal"), `Passe o celular para<br><span class="destaque" style="color:var(--texto)">${escapar(jogadores[vez])}</span>`);
    $("btnVez").textContent = `Sou ${jogadores[vez]}, ver minha palavra`;
  } else {
    const ehImpostor = rodada.impostores.includes(vez);
    pintarCarta($("cartaLocal"), ehImpostor
      ? { impostor: true, categoria: local.cfg.dica ? rodada.categoria : null }
      : { impostor: false, categoria: rodada.categoria, palavra: rodada.palavra });
    $("btnVez").textContent = vez < jogadores.length - 1 ? "Esconder e passar" : "Esconder e começar";
  }
}

$("btnVez").onclick = () => {
  if (!local.mostrando) { local.mostrando = true; renderVez(); return; }
  local.mostrando = false;
  if (local.vez < local.jogadores.length - 1) { local.vez++; renderVez(); return; }
  $("quemComeca").textContent = local.jogadores[local.rodada.comeca];
  zerarTimer();
  ir("telaLocalJogo");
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
  $("btnTimer").textContent = "Iniciar cronômetro"; pintarTimer();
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

$("btnRevelarLocal").onclick = () => {
  zerarTimer();
  const { rodada, jogadores } = local;
  const nomes = rodada.impostores.map((i) => escapar(jogadores[i])).join(" e ");
  $("resultadoLocal").innerHTML = `
    <div class="emoji">🕵️</div>
    <div class="categoria">${rodada.impostores.length > 1 ? "Os impostores eram" : "O impostor era"}</div>
    <div class="grande">${nomes}</div>
    <div class="categoria" style="margin-top:10px">A palavra era <b style="color:var(--texto)">${escapar(rodada.palavra)}</b> (${escapar(rodada.categoria)})</div>`;
  ir("telaLocalResultado");
};
$("btnComecarLocal").onclick = comecarLocal;
$("btnNovaRodadaLocal").onclick = comecarLocal;

/* =====================================================================
   MODO ONLINE (salas no Firestore)
   ===================================================================== */
const on = { codigo: null, sala: null, segredo: null, pararSala: null, pararSegredo: null, mostrando: false, rodadaVista: 0, revelando: false };
const refSala = (c = on.codigo) => doc(db, "rooms", c);
const souHost = () => on.sala && on.sala.host === usuario.uid;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ";

function eu() {
  return { nome: nomeDe(usuario).slice(0, 20), foto: usuario.photoURL || null, t: Date.now() };
}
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
      host: usuario.uid,
      status: "lobby",
      players: { [usuario.uid]: eu() },
      config: { categoria: "Aleatória", impostores: 1, dica: true },
      rodada: { n: 0 },
      votes: {},
      criadoEm: serverTimestamp(),
    });
    escutarSala(codigo);
  } catch (e) {
    console.error(e);
    erroOnline("Não deu para criar a sala. Confira a conexão e a configuração do Firebase.");
  } finally {
    $("btnCriarSala").disabled = false;
  }
};

$("formEntrarSala").onsubmit = (e) => {
  e.preventDefault();
  entrarSala($("codigoSala").value.trim().toUpperCase());
};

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
    erroOnline("Não deu para entrar na sala.");
    ir("telaOnlineEntrar");
  }
}

function pararEscutas() {
  on.pararSala?.(); on.pararSegredo?.();
  on.pararSala = on.pararSegredo = null;
}

function escutarSala(codigo) {
  pararEscutas();
  on.codigo = codigo; on.sala = null; on.segredo = null; on.rodadaVista = 0;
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
  ir("telaOnlineEntrar");
}

$("btnSairSala").onclick = async () => {
  const { codigo, sala } = on;
  if (!codigo || !sala) return sairLocalmente();
  const outros = Object.keys(sala.players).filter((id) => id !== usuario.uid);
  try {
    pararEscutas();
    if (souHost() && outros.length === 0) {
      await deleteDoc(refSala(codigo));
    } else {
      const mud = { [`players.${usuario.uid}`]: deleteField(), [`votes.${usuario.uid}`]: deleteField() };
      if (souHost()) mud.host = outros[0];
      await updateDoc(refSala(codigo), mud);
    }
  } catch (e) { console.error(e); }
  sairLocalmente();
};

$("btnCompartilhar").onclick = async () => {
  const url = `${location.origin}${location.pathname}?sala=${on.codigo}`;
  const texto = `Bora jogar Impostor! Sala ${on.codigo}`;
  try {
    if (navigator.share) await navigator.share({ title: "Impostor", text: texto, url });
    else { await navigator.clipboard.writeText(`${texto}: ${url}`); $("btnCompartilhar").textContent = "Link copiado!"; }
  } catch { /* cancelado */ }
};

function jogadoresOrdenados() {
  return Object.entries(on.sala.players).sort((a, b) => (a[1].t || 0) - (b[1].t || 0));
}
const nomeJogador = (id) => on.sala.players[id]?.nome || "Alguém que saiu";

function renderSala() {
  const s = on.sala;
  if (s.status === "lobby") return renderLobby();
  if (s.status === "jogando") return renderJogando();
  if (s.status === "votacao") return renderVotacao();
  if (s.status === "resultado") return renderResultado();
}

function renderLobby() {
  const s = on.sala, host = souHost();
  const lista = jogadoresOrdenados();
  $("codigoAtual").textContent = on.codigo;
  $("qtdJogadores").textContent = `(${lista.length})`;
  $("listaSala").innerHTML = lista.map(([id, p]) => `<li><span>${escapar(p.nome)}${id === usuario.uid ? " (você)" : ""}</span>${id === s.host ? '<span class="etiqueta host">dono</span>' : ""}</li>`).join("");
  renderConfig($("configOnline"), s.config, host, lista.length, (cfg) => updateDoc(refSala(), { config: cfg }).catch(console.error));
  $("btnComecarOnline").classList.toggle("oculto", !host);
  $("esperandoHost").classList.toggle("oculto", host);
  $("btnComecarOnline").disabled = lista.length < 3;
  $("btnComecarOnline").textContent = lista.length < 3 ? `Precisa de ${3 - lista.length} jogador(es) a mais` : "Começar rodada";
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
      const imp = impostores.includes(id);
      lote.set(doc(db, "rooms", on.codigo, "secrets", id), imp
        ? { rodada: n, impostor: true, categoria: s.config.dica ? categoria : null, palavra: null }
        : { rodada: n, impostor: false, categoria, palavra });
    });
    lote.set(doc(db, "rooms", on.codigo, "privado", "rodada"), { rodada: n, impostores, categoria, palavra });
    lote.update(refSala(), {
      status: "jogando",
      rodada: { n, comeca: ids[Math.floor(Math.random() * ids.length)], participantes: ids },
      votes: {},
      resultado: deleteField(),
    });
    await lote.commit();
  } catch (e) {
    console.error(e);
    $("erroSala").textContent = "Não deu para começar a rodada.";
    $("btnComecarOnline").disabled = false;
  }
};

function renderJogando() {
  const s = on.sala, host = souHost();
  const participa = s.rodada.participantes?.includes(usuario.uid);
  if (on.rodadaVista !== s.rodada.n) { on.rodadaVista = s.rodada.n; on.mostrando = false; }
  $("rodadaInfo").textContent = `Rodada ${s.rodada.n} · sala ${on.codigo}`;
  const seg = on.segredo && on.segredo.rodada === s.rodada.n ? on.segredo : null;
  if (!participa) {
    cartaVirada($("cartaOnline"), "Você entrou no meio da rodada.<br>Espere a próxima!");
    $("btnMostrarOnline").classList.add("oculto");
  } else if (!seg) {
    cartaVirada($("cartaOnline"), "Recebendo sua palavra…");
    $("btnMostrarOnline").classList.add("oculto");
  } else {
    $("btnMostrarOnline").classList.remove("oculto");
    if (on.mostrando) pintarCarta($("cartaOnline"), seg);
    else cartaVirada($("cartaOnline"), "Toque em <b>Mostrar</b> para ver sua palavra.<br>Cuidado com quem está do lado!");
  }
  $("quemComecaOnline").textContent = nomeJogador(s.rodada.comeca) + (s.rodada.comeca === usuario.uid ? " (você)" : "");
  $("btnIrVotacao").classList.toggle("oculto", !host);
  $("esperandoVotacao").classList.toggle("oculto", host);
  ir("telaOnlineJogo");
}
$("btnMostrarOnline").onclick = () => { on.mostrando = !on.mostrando; renderJogando(); };
$("btnIrVotacao").onclick = () => updateDoc(refSala(), { status: "votacao" }).catch(console.error);

function renderVotacao() {
  const s = on.sala, host = souHost();
  const participantes = (s.rodada.participantes || []).filter((id) => s.players[id]);
  const votos = s.votes || {};
  const jaVotaram = participantes.filter((id) => votos[id]).length;
  const participa = participantes.includes(usuario.uid);
  $("votosInfo").textContent = participa
    ? `${jaVotaram} de ${participantes.length} votaram. Você pode mudar o voto até revelar.`
    : `Você está assistindo esta rodada. ${jaVotaram} de ${participantes.length} votaram.`;
  $("opcoesVoto").innerHTML = participantes.filter((id) => id !== usuario.uid).map((id) =>
    `<button class="btn voto ${votos[usuario.uid] === id ? "marcado" : ""}" data-voto="${id}" ${participa ? "" : "disabled"}>
      <span>${escapar(nomeJogador(id))}</span>${votos[id] ? '<span class="etiqueta votou">votou</span>' : ""}
    </button>`).join("");
  $("opcoesVoto").querySelectorAll("[data-voto]").forEach((b) => {
    b.onclick = () => updateDoc(refSala(), { [`votes.${usuario.uid}`]: b.dataset.voto }).catch(console.error);
  });
  $("btnRevelarOnline").classList.toggle("oculto", !host);
  ir("telaVotacao");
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
  const nomes = r.impostores.map((id) => escapar(nomeJogador(id))).join(" e ");
  const euImpostor = r.impostores.includes(usuario.uid);
  $("resultadoOnline").innerHTML = `
    <div class="emoji">${pegou ? "🎯" : "😈"}</div>
    <div class="destaque">${pegou ? "Pegaram o impostor!" : "O impostor escapou!"}</div>
    <div class="categoria">${r.impostores.length > 1 ? "Os impostores eram" : "O impostor era"}</div>
    <div class="grande">${nomes}${euImpostor ? " (você)" : ""}</div>
    <div class="categoria" style="margin-top:8px">A palavra era <b style="color:var(--texto)">${escapar(r.palavra)}</b> (${escapar(r.categoria)})</div>`;
  const ordem = (s.rodada.participantes || []).slice().sort((a, b) => (contagem[b] || 0) - (contagem[a] || 0));
  $("placarVotos").innerHTML = ordem.map((id) => `<li><span>${r.impostores.includes(id) ? "🕵️ " : ""}${escapar(nomeJogador(id))}</span><span class="etiqueta">${contagem[id] || 0} voto(s)</span></li>`).join("");
  $("btnNovaRodadaOnline").classList.toggle("oculto", !host);
  $("esperandoNova").classList.toggle("oculto", host);
  ir("telaResultadoOnline");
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
  usuario = user;
  mostrarUsuario(user);
  const sala = new URLSearchParams(location.search).get("sala");
  if (sala) { ir("telaOnlineEntrar"); entrarSala(sala.toUpperCase()); }
  else ir("telaMenu");
});
