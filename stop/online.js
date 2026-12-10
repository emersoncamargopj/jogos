/* Stop online: sala no Firestore, cada jogador preenche no próprio celular,
   validação por voto e pontuação estilo StopotS (10 única, 5 repetida, 0 inválida). */
import { $, esperar, vibrar, sortearIndice, escapar } from "../js/base.js";
import { db, nomeDe } from "../js/firebase.js";
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, onSnapshot, collection, deleteField, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const LETRAS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const DIFICEIS = ["K", "Q", "W", "X", "Y", "Z"];
const CODIGO = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const FOLGA_ANIMACAO = 2200; // ms pra animação da letra antes de valer o tempo

/** Tira acento, espaços extras e caixa, pra comparar respostas. */
export function normalizar(t) {
  return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
export const comecaCom = (t, letra) => normalizar(t).startsWith(normalizar(letra));

/** Calcula os pontos da rodada. respostas: {uid: {cat: texto}}; invalidas: Set de "uid|cat". */
export function calcularPontos({ participantes, cats, letra, respostas, invalidas }) {
  const pontos = Object.fromEntries(participantes.map((u) => [u, Object.fromEntries(cats.map((c) => [c, 0]))]));
  cats.forEach((c) => {
    const validas = participantes
      .map((u) => ({ u, t: normalizar(respostas[u]?.[c]) }))
      .filter(({ u, t }) => t && comecaCom(t, letra) && !invalidas.has(`${u}|${c}`));
    const contagem = {};
    validas.forEach(({ t }) => { contagem[t] = (contagem[t] || 0) + 1; });
    validas.forEach(({ u, t }) => { pontos[u][c] = contagem[t] > 1 ? 5 : 10; });
  });
  return pontos;
}

export function iniciarOnline({ nav, user, categorias }) {
  const s = {
    codigo: null, sala: null, pararSala: null, pararResp: null, pararVotos: null,
    respostas: {}, votos: {}, rodadaVista: 0, statusVisto: null, salvarT: null, relogio: null, fechando: false,
  };
  const ref = (c = s.codigo) => doc(db, "stopRooms", c);
  const souDono = () => s.sala?.host === user.uid;
  const eu = () => ({ nome: nomeDe(user).slice(0, 16), t: Date.now() });
  const nome = (uid) => s.sala?.players?.[uid]?.nome || "Alguém que saiu";
  const erro = (m) => { $("onErro").textContent = m || ""; };

  /* ---------- Entrar / criar ---------- */
  $("btnOnCriar").onclick = async () => {
    erro(""); $("btnOnCriar").disabled = true;
    try {
      let codigo = null;
      for (let i = 0; i < 6 && !codigo; i++) {
        const c = Array.from({ length: 4 }, () => CODIGO[sortearIndice(CODIGO.length)]).join("");
        if (!(await getDoc(ref(c))).exists()) codigo = c;
      }
      if (!codigo) throw new Error("sem código");
      await setDoc(ref(codigo), {
        host: user.uid, status: "lobby", players: { [user.uid]: eu() },
        config: { cats: categorias.slice(0, 8), tempo: 120, rodadas: 5, semDificeis: true, tempoVoto: 60 },
        usadas: [], rodada: { n: 0 }, placar: {}, criadoEm: serverTimestamp(),
      });
      escutar(codigo);
    } catch (e) { console.error(e); erro("Não deu pra criar a sala. Confira a conexão."); }
    finally { $("btnOnCriar").disabled = false; }
  };
  $("formOnEntrar").onsubmit = (e) => { e.preventDefault(); entrar($("onCodigo").value.trim().toUpperCase()); };

  async function entrar(codigo) {
    erro("");
    if (!/^[A-Z]{4}$/.test(codigo)) { erro("O código tem 4 letras."); return; }
    try {
      const snap = await getDoc(ref(codigo));
      if (!snap.exists()) { erro("Sala não encontrada."); return; }
      const players = snap.data().players || {};
      if (!players[user.uid] && Object.keys(players).length >= 15) { erro("Sala cheia."); return; }
      if (!players[user.uid]) await updateDoc(ref(codigo), { [`players.${user.uid}`]: eu() });
      escutar(codigo);
    } catch (e) { console.error(e); erro("Não deu pra entrar na sala."); }
  }

  function pararTudo() {
    s.pararSala?.(); s.pararResp?.(); s.pararVotos?.();
    s.pararSala = s.pararResp = s.pararVotos = null;
    clearInterval(s.relogio); s.relogio = null;
    clearInterval(s.relogioVoto); s.relogioVoto = null;
  }

  function escutar(codigo) {
    pararTudo();
    Object.assign(s, { codigo, sala: null, respostas: {}, votos: {}, rodadaVista: 0, statusVisto: null });
    history.replaceState(null, "", `?sala=${codigo}`);
    s.pararSala = onSnapshot(ref(codigo), { includeMetadataChanges: true }, (snap) => {
      if (!snap.exists() || !snap.data().players?.[user.uid]) { sairLocal(snap.exists() ? "Você saiu da sala." : "A sala foi encerrada."); return; }
      s.sala = snap.data();
      s.pendente = !!snap.metadata?.hasPendingWrites;
      render();
    }, (e) => { console.error(e); sairLocal("Conexão com a sala perdida."); });
  }

  function sairLocal(msg) {
    pararTudo();
    s.codigo = null; s.sala = null;
    history.replaceState(null, "", location.pathname);
    erro(msg);
    if (nav.atual.startsWith("telaOn") && nav.atual !== "telaOnEntrar") nav.voltarPara("telaOnEntrar");
  }

  async function sair() {
    const { codigo, sala } = s;
    if (!codigo) return;
    pararTudo();
    try {
      const outros = Object.keys(sala?.players || {}).filter((id) => id !== user.uid);
      if (sala?.host === user.uid && !outros.length) await deleteDoc(ref(codigo));
      else {
        const mud = { [`players.${user.uid}`]: deleteField() };
        if (sala?.host === user.uid) mud.host = outros[0];
        await updateDoc(ref(codigo), mud);
      }
    } catch (e) { console.error(e); }
    s.codigo = null; s.sala = null;
    history.replaceState(null, "", location.pathname);
  }
  $("onBtnSair").onclick = async () => { await sair(); nav.voltarPara("telaOnEntrar"); };

  $("onCompartilhar").onclick = async () => {
    const url = `${location.origin}${location.pathname}?sala=${s.codigo}`;
    const texto = `Bora jogar Stop! Sala ${s.codigo}`;
    try {
      if (navigator.share) await navigator.share({ title: "Stop", text: texto, url });
      else { await navigator.clipboard.writeText(`${texto}: ${url}`); $("onCompartilhar").textContent = "Link copiado!"; }
    } catch { /* cancelado */ }
  };

  /* ---------- Escutas das respostas e votos (só fora da fase de escrever) ---------- */
  function escutarRespostas(ligar) {
    if (!ligar) { s.pararResp?.(); s.pararVotos?.(); s.pararResp = s.pararVotos = null; return; }
    if (s.pararResp) return;
    // Se o servidor ainda não registrou o fim da rodada, a leitura é negada: tenta de novo em seguida
    const falhou = (e) => {
      console.warn("respostas ainda bloqueadas, tentando de novo", e?.code);
      s.pararResp?.(); s.pararVotos?.(); s.pararResp = s.pararVotos = null;
      setTimeout(() => { if (["validacao", "resultado", "fim"].includes(s.sala?.status)) escutarRespostas(true); }, 800);
    };
    s.pararResp = onSnapshot(collection(db, "stopRooms", s.codigo, "respostas"), (q) => {
      s.respostas = {}; q.forEach((d) => { s.respostas[d.id] = d.data(); }); render();
    }, falhou);
    s.pararVotos = onSnapshot(collection(db, "stopRooms", s.codigo, "votos"), (q) => {
      s.votos = {}; q.forEach((d) => { s.votos[d.id] = d.data(); }); render();
    }, falhou);
  }

  /* ---------- Render geral ---------- */
  function irPara(tela) { if (nav.atual !== tela) (nav.atual.startsWith("telaOn") && nav.atual !== "telaOnEntrar" ? nav.trocar(tela) : nav.ir(tela)); }

  function render() {
    const sala = s.sala;
    if (!sala) return;
    const st = sala.status;
    if (!s.pendente) escutarRespostas(st === "validacao" || st === "resultado" || st === "fim");
    if (st === "lobby") renderLobby();
    else if (st === "jogando") renderJogo();
    else if (st === "validacao") renderValidacao();
    else if (st === "resultado" || st === "fim") renderResultado();
    s.statusVisto = st;
  }

  /* ---------- Lobby ---------- */
  function renderLobby() {
    const sala = s.sala, dono = souDono();
    const lista = Object.entries(sala.players).sort((a, b) => a[1].t - b[1].t);
    $("onCodigoAtual").textContent = s.codigo;
    $("onQtd").textContent = `(${lista.length})`;
    $("onLista").innerHTML = lista.map(([id, p]) => `<li><span>${escapar(p.nome)}${id === user.uid ? " (você)" : ""}</span>${id === sala.host ? '<span class="etiqueta dono">dono</span>' : ""}</li>`).join("");
    const c = { tempoVoto: 60, ...sala.config };
    const chips = categorias.map((k) => `<button type="button" class="chip ${c.cats.includes(k) ? "ativo" : ""}" data-c="${escapar(k)}" ${dono ? "" : "disabled"}>${escapar(k)}</button>`).join("");
    const seg = (nomeCampo, ops, rot) => `<div class="opcoes-seg">${ops.map((o) => `<button type="button" data-${nomeCampo}="${o}" class="${c[nomeCampo] === o ? "ativo" : ""}" ${dono ? "" : "disabled"}>${rot(o)}</button>`).join("")}</div>`;
    $("onConfig").innerHTML = `
      <label style="margin-top:0">Categorias (${c.cats.length})</label><div class="chips">${chips}</div>
      <label>Tempo máximo por rodada</label>${seg("tempo", [60, 120, 180], (t) => `${t / 60} min`)}
      <label>Rodadas</label>${seg("rodadas", [3, 5, 8], (r) => `${r}`)}
      <label>Tempo pra validar as respostas</label>${seg("tempoVoto", [30, 60, 90], (t) => (t === 30 ? "30s" : t === 60 ? "1 min" : "1min30s"))}
      <div class="chave" style="margin-top:12px;border-top:2px solid var(--linha)"><span>Tirar letras difíceis</span>
        <label class="switch"><input type="checkbox" id="onDificeis" ${c.semDificeis ? "checked" : ""} ${dono ? "" : "disabled"} aria-label="Tirar letras difíceis"><i></i></label></div>`;
    if (dono) {
      const salvar = (mud) => updateDoc(ref(), { config: { ...c, ...mud } }).catch(console.error);
      $("onConfig").querySelectorAll("[data-c]").forEach((b) => {
        b.onclick = () => { const k = b.dataset.c; salvar({ cats: c.cats.includes(k) ? c.cats.filter((x) => x !== k) : [...c.cats, k] }); };
      });
      $("onConfig").querySelectorAll("[data-tempo]").forEach((b) => { b.onclick = () => salvar({ tempo: Number(b.dataset.tempo) }); });
      $("onConfig").querySelectorAll("[data-rodadas]").forEach((b) => { b.onclick = () => salvar({ rodadas: Number(b.dataset.rodadas) }); });
      $("onConfig").querySelectorAll("[data-tempoVoto], [data-tempovoto]").forEach((b) => { b.onclick = () => salvar({ tempoVoto: Number(b.dataset.tempovoto) }); });
      $("onDificeis").onchange = (e) => salvar({ semDificeis: e.target.checked });
    }
    $("onBtnComecar").classList.toggle("oculto", !dono);
    $("onEsperaDono").classList.toggle("oculto", dono);
    const pode = lista.length >= 2 && c.cats.length >= 3;
    $("onBtnComecar").disabled = !pode;
    $("onBtnComecar").textContent = lista.length < 2 ? "Precisa de 2 jogadores" : c.cats.length < 3 ? "Escolha 3 categorias" : "Começar partida";
    irPara("telaOnSala");
  }
  $("onBtnComecar").onclick = () => novaRodada(true);

  async function novaRodada(doZero = false) {
    const sala = s.sala, c = sala.config;
    let usadas = doZero ? [] : [...(sala.usadas || [])];
    let poss = LETRAS.filter((l) => !usadas.includes(l) && !(c.semDificeis && DIFICEIS.includes(l)));
    if (!poss.length) { usadas = []; poss = LETRAS.filter((l) => !(c.semDificeis && DIFICEIS.includes(l))); }
    const letra = poss[sortearIndice(poss.length)];
    const n = doZero ? 1 : (sala.rodada?.n || 0) + 1;
    try {
      await updateDoc(ref(), {
        status: "jogando",
        rodada: { n, letra, fimEm: Date.now() + c.tempo * 1000 + FOLGA_ANIMACAO, participantes: Object.keys(sala.players), cats: c.cats },
        usadas: [...usadas, letra],
        stop: deleteField(), pontosRodada: deleteField(),
        ...(doZero ? { placar: {} } : {}),
      });
    } catch (e) { console.error(e); $("onErroSala").textContent = "Não deu pra começar a rodada."; }
  }

  /* ---------- Rodada: cada um preenche ---------- */
  let animandoLetra = false;
  async function renderJogo() {
    const sala = s.sala, r = sala.rodada;
    const participa = r.participantes.includes(user.uid);
    irPara("telaOnJogo");
    $("onInfoRodada").textContent = `Rodada ${r.n} de ${sala.config.rodadas}`;
    if (s.rodadaVista !== r.n) {
      s.rodadaVista = r.n;
      // monta os campos da rodada
      $("onRespostas").innerHTML = r.cats.map((c, i) => `
        <div class="resp"><label for="r${i}"><span>${escapar(c)}</span><span class="marca"></span></label>
        <input id="r${i}" data-cat="${escapar(c)}" maxlength="40" autocapitalize="words" disabled></div>`).join("");
      $("onRespostas").querySelectorAll("input").forEach((inp) => { inp.oninput = () => { validarCampos(); salvarDepois(); }; });
      $("onBtnStop").disabled = true;
      // animação da letra
      animandoLetra = true;
      const tile = $("onLetra");
      tile.classList.remove("pousou"); tile.classList.add("girando");
      let espera = 45;
      for (let i = 0; i < 16; i++) { tile.textContent = LETRAS[sortearIndice(26)]; await esperar(espera); espera *= 1.13; }
      tile.textContent = r.letra;
      tile.classList.remove("girando"); void tile.offsetWidth; tile.classList.add("pousou");
      vibrar(80);
      animandoLetra = false;
      if (participa && s.sala?.status === "jogando") {
        $("onRespostas").querySelectorAll("input").forEach((inp) => { inp.disabled = false; });
        $("onRespostas").querySelector("input")?.focus();
      }
      $("onDicaStop").textContent = participa ? "Preencha todas as categorias pra liberar o STOP." : "Você entrou no meio. Joga a partir da próxima rodada!";
      clearInterval(s.relogio);
      s.relogio = setInterval(tick, 250);
      tick();
    }
    validarCampos();
  }

  function respostasMinhas() {
    const r = {};
    $("onRespostas").querySelectorAll("input").forEach((inp) => { r[inp.dataset.cat] = inp.value.trim(); });
    return r;
  }
  function validarCampos() {
    const letra = s.sala?.rodada?.letra;
    let completo = true;
    $("onRespostas").querySelectorAll("input").forEach((inp) => {
      const v = inp.value.trim();
      const ok = v && comecaCom(v, letra);
      inp.classList.toggle("ok", !!ok);
      inp.classList.toggle("ruim", !!v && !ok);
      if (!ok) completo = false;
    });
    const participa = s.sala?.rodada?.participantes?.includes(user.uid);
    $("onBtnStop").disabled = !completo || !participa || animandoLetra || s.sala?.status !== "jogando";
  }
  function salvarDepois() {
    clearTimeout(s.salvarT);
    s.salvarT = setTimeout(() => salvarRespostas(), 600);
  }
  async function salvarRespostas() {
    clearTimeout(s.salvarT);
    const r = s.sala?.rodada;
    if (!r || !r.participantes.includes(user.uid) || !s.codigo) return;
    try { await setDoc(doc(db, "stopRooms", s.codigo, "respostas", user.uid), { rodada: r.n, r: respostasMinhas() }); }
    catch (e) { console.error(e); }
  }

  function tick() {
    const sala = s.sala;
    if (!sala || sala.status !== "jogando") { clearInterval(s.relogio); s.relogio = null; return; }
    const resta = Math.max(0, Math.ceil((sala.rodada.fimEm - Date.now()) / 1000));
    const m = Math.floor(resta / 60), seg = String(resta % 60).padStart(2, "0");
    $("onInfoTempo").textContent = `${m}:${seg}`;
    $("onInfoTempo").classList.toggle("acabando", resta <= 10);
    if (resta <= 0 && !s.fechando) {
      // acabou o tempo: quem estiver na rodada fecha (o dono, ou qualquer um se o dono sumiu)
      s.fechando = true;
      salvarRespostas().then(() => {
        if (s.sala?.status === "jogando" && (souDono() || Date.now() - sala.rodada.fimEm > 4000)) {
          return updateDoc(ref(), { status: "validacao", stop: { uid: user.uid, nome: nomeDe(user).slice(0, 16), porTempo: true, rodada: sala.rodada.n, validaAte: prazoVoto() } });
        }
      }).catch(console.error).finally(() => { setTimeout(() => { s.fechando = false; }, 3000); });
    }
  }

  const prazoVoto = () => Date.now() + ((s.sala?.config?.tempoVoto || 60) * 1000) + 1500;

  $("onBtnStop").onclick = async () => {
    if ($("onBtnStop").disabled) return;
    $("onBtnStop").disabled = true;
    vibrar([200, 60, 200]);
    await salvarRespostas();
    try {
      await updateDoc(ref(), { status: "validacao", stop: { uid: user.uid, nome: nomeDe(user).slice(0, 16), porTempo: false, rodada: s.sala.rodada.n, validaAte: prazoVoto() } });
    } catch (e) { console.error(e); validarCampos(); }
  };

  /* ---------- Validação por voto ---------- */
  function invalidasAtuais() {
    const r = s.sala.rodada, inv = new Set(), contagem = {};
    const n = r.participantes.length;
    Object.entries(s.votos).forEach(([votante, v]) => {
      if (v.rodada !== r.n || !r.participantes.includes(votante)) return;
      Object.keys(v.inv || {}).forEach((k) => { if (!k.startsWith(votante + "|")) contagem[k] = (contagem[k] || 0) + 1; });
    });
    const precisa = Math.max(1, Math.ceil((n - 1) / 2));
    Object.entries(contagem).forEach(([k, q]) => { if (q >= precisa) inv.add(k); });
    return { inv, contagem, precisa };
  }

  function renderValidacao() {
    const sala = s.sala, r = sala.rodada;
    if (s.statusVisto === "jogando") {
      // a rodada acabou: trava os campos e manda o que tiver
      $("onRespostas").querySelectorAll("input").forEach((inp) => { inp.disabled = true; });
      salvarRespostas();
      vibrar([300, 80, 300]);
    }
    irPara("telaOnValida");
    $("onValLetra").textContent = `Rodada ${r.n} de ${sala.config.rodadas} · Letra ${r.letra}`;
    $("onValQuem").textContent = sala.stop?.porTempo ? "Acabou o tempo!" : `${sala.stop?.nome || "Alguém"} gritou STOP!`;
    const { inv, contagem, precisa } = invalidasAtuais();
    const meusVotos = (s.votos[user.uid]?.rodada === r.n && s.votos[user.uid].inv) || {};
    const participo = r.participantes.includes(user.uid);
    $("onValLista").innerHTML = r.cats.map((c) => `
      <div class="val-cat"><h3>${escapar(c)}</h3>
        ${r.participantes.map((u) => {
          const resp = s.respostas[u]?.rodada === r.n ? (s.respostas[u].r?.[c] || "") : "";
          const k = `${u}|${c}`;
          const auto = !resp || !comecaCom(resp, r.letra);
          const invalida = auto || inv.has(k);
          const minha = u === user.uid;
          const votos = contagem[k] || 0;
          return `<button type="button" class="val-item ${minha ? "minha" : ""} ${invalida ? "invalida" : ""} ${meusVotos[k] ? "votei" : ""}" data-k="${escapar(k)}" ${minha || auto || !participo ? "disabled" : ""}>
            <span><span class="quem">${escapar(nome(u))}${minha ? " (você)" : ""}</span><span class="txt">${resp ? escapar(resp) : "—"}</span></span>
            <span class="votos">${auto ? (resp ? "outra letra" : "em branco") : votos ? `✗ ${votos}/${precisa}` : ""}</span>
          </button>`;
        }).join("")}
      </div>`).join("");
    $("onValLista").querySelectorAll(".val-item:not([disabled])").forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.k, novo = { ...meusVotos };
        if (novo[k]) delete novo[k]; else novo[k] = true;
        setDoc(doc(db, "stopRooms", s.codigo, "votos", user.uid), { rodada: r.n, inv: novo }).catch(console.error);
      };
    });
    $("onBtnSomar").classList.toggle("oculto", !souDono());
    $("onEsperaSoma").classList.toggle("oculto", souDono());
    $("onBtnSomar").textContent = "Encerrar votação agora e somar";
    $("onEsperaSoma").textContent = "Quando o tempo acabar, os pontos são somados.";
    if (!s.relogioVoto) { s.relogioVoto = setInterval(tickVoto, 250); tickVoto(); }
  }

  function tickVoto() {
    const sala = s.sala;
    if (!sala || sala.status !== "validacao") { clearInterval(s.relogioVoto); s.relogioVoto = null; return; }
    const ate = sala.stop?.validaAte || (Date.now() + 60000);
    const resta = Math.max(0, Math.ceil((ate - Date.now()) / 1000));
    const m = Math.floor(resta / 60), seg = String(resta % 60).padStart(2, "0");
    $("onValInfo").innerHTML = `Votação <b class="timer ${resta <= 10 ? "acabando" : ""}" style="font-family:var(--titulo);font-size:20px;margin-left:4px">${m}:${seg}</b>`;
    if (resta <= 0 && souDono()) somar();
  }

  $("onBtnSomar").onclick = () => somar();
  async function somar() {
    const sala = s.sala, r = sala?.rodada;
    if (!sala || sala.status !== "validacao" || s.somando) return;
    s.somando = true;
    $("onBtnSomar").disabled = true;
    try {
      const respostas = {};
      r.participantes.forEach((u) => { if (s.respostas[u]?.rodada === r.n) respostas[u] = s.respostas[u].r || {}; });
      const pts = calcularPontos({ participantes: r.participantes, cats: r.cats, letra: r.letra, respostas, invalidas: invalidasAtuais().inv });
      const placar = { ...(sala.placar || {}) };
      Object.entries(pts).forEach(([u, porCat]) => { placar[u] = (placar[u] || 0) + Object.values(porCat).reduce((a, b) => a + b, 0); });
      const fim = r.n >= sala.config.rodadas;
      await updateDoc(ref(), { status: fim ? "fim" : "resultado", pontosRodada: pts, placar });
    } catch (e) { console.error(e); }
    finally { $("onBtnSomar").disabled = false; s.somando = false; }
  }

  /* ---------- Resultado da rodada / fim ---------- */
  function renderResultado() {
    const sala = s.sala, r = sala.rodada, fim = sala.status === "fim";
    irPara("telaOnResultado");
    const pr = sala.pontosRodada || {};
    const daRodada = (u) => Object.values(pr[u] || {}).reduce((a, b) => a + b, 0);
    const todos = Object.keys({ ...(sala.placar || {}), ...Object.fromEntries(r.participantes.map((u) => [u, 0])) });
    const ordem = todos.sort((a, b) => (sala.placar?.[b] || 0) - (sala.placar?.[a] || 0));
    $("onResTitulo").textContent = fim ? "Fim de jogo · placar final" : `Rodada ${r.n} de ${sala.config.rodadas}`;
    $("onResLetra").textContent = fim ? "" : `Letra ${r.letra}`;
    $("onResPlacar").className = "lista" + (fim ? " podio" : "");
    $("onResPlacar").innerHTML = ordem.map((u, i) => `
      <li style="background:${fim && i === 0 ? "var(--destaque)" : "#fff8"};color:#111;border-color:#000">
        <span>${fim ? `<b style="font-family:var(--titulo)">${i + 1}º</b> ` : ""}${escapar(nome(u))}${u === user.uid ? " (você)" : ""}</span>
        <span><b style="font-family:var(--titulo);font-size:20px">${sala.placar?.[u] || 0}</b>${fim ? "" : ` <span style="font-size:12px">(+${daRodada(u)})</span>`}</span>
      </li>`).join("");
    if (s.statusVisto !== sala.status) vibrar(fim ? [200, 80, 200, 80, 400] : 60);
    $("onBtnProxima").classList.toggle("oculto", !souDono());
    $("onEsperaProxima").classList.toggle("oculto", souDono());
    $("onBtnProxima").textContent = fim ? "Jogar de novo" : "Próxima rodada";
  }
  $("onBtnProxima").onclick = async () => {
    if (s.sala.status === "fim") {
      await updateDoc(ref(), { status: "lobby", placar: {}, usadas: [], pontosRodada: deleteField(), stop: deleteField() }).catch(console.error);
    } else novaRodada(false);
  };

  return {
    abrir() { erro(""); nav.ir("telaOnEntrar"); },
    /** Link de convite: ?sala=XXXX abre direto na sala. */
    verConvite() {
      const c = new URLSearchParams(location.search).get("sala");
      if (c) { nav.ir("telaOnEntrar"); entrar(c.toUpperCase()); }
    },
    antesDeVoltar(tela, destino) {
      if (tela === "telaOnEntrar") return true;
      if (["telaOnJogo", "telaOnValida"].includes(tela) && !confirm("Sair da partida?")) return false;
      sair().then(() => { if (destino === "inicio") location.href = "../"; else nav.voltarPara("telaOnEntrar"); });
      return false;
    },
  };
}
