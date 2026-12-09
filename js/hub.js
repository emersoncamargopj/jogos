import {
  configurado, aoMudarUsuario, entrarGoogle, entrarEmail, criarConta, recuperarSenha, sair, nomeDe, mensagemErro,
} from "./firebase.js";
import { mostrarUsuario } from "./ui.js";

const $ = (id) => document.getElementById(id);
let modo = "entrar"; // entrar | criar | recuperar

if (!configurado) $("avisoConfig").classList.remove("oculto");

// Volta para a página de onde a pessoa veio (ex.: link de convite de sala)
function destinoVolta() {
  const v = new URLSearchParams(location.search).get("volta");
  if (v && /^[a-z0-9_\-/]+\/?(\?[a-zA-Z0-9=&_\-]*)?$/.test(v) && !v.startsWith("/")) return v;
  return null;
}

aoMudarUsuario((user) => {
  $("telaCarregando").classList.add("oculto");
  if (user) {
    const volta = destinoVolta();
    if (volta) { location.replace(volta); return; }
    mostrarUsuario(user);
    $("saudacao").textContent = `Oi, ${nomeDe(user).split(" ")[0]}! 👋`;
    $("telaLogin").classList.add("oculto");
    $("telaJogos").classList.remove("oculto");
  } else {
    $("usuario").classList.add("oculto");
    $("telaJogos").classList.add("oculto");
    $("telaLogin").classList.remove("oculto");
  }
});

function erro(msg, ok = false) {
  $("erro").textContent = msg;
  $("erro").classList.toggle("ok", ok);
}

function mudarModo(novo) {
  modo = novo;
  erro("");
  $("campoNome").classList.toggle("oculto", modo !== "criar");
  $("campoSenha").classList.toggle("oculto", modo === "recuperar");
  $("senha").autocomplete = modo === "criar" ? "new-password" : "current-password";
  $("btnEnviar").textContent = { entrar: "Entrar", criar: "Criar conta", recuperar: "Enviar link de recuperação" }[modo];
  $("btnModo").textContent = modo === "entrar" ? "Criar conta" : "Já tenho conta";
  $("btnEsqueci").classList.toggle("oculto", modo !== "entrar");
}

$("btnModo").onclick = () => mudarModo(modo === "entrar" ? "criar" : "entrar");
$("btnEsqueci").onclick = () => mudarModo("recuperar");

$("btnGoogle").onclick = async () => {
  erro("");
  try { await entrarGoogle(); } catch (e) { erro(mensagemErro(e)); }
};

$("formEmail").onsubmit = async (ev) => {
  ev.preventDefault();
  const email = $("email").value.trim();
  const senha = $("senha").value;
  const nome = $("nome").value.trim();
  if (!email) return erro("Digite seu e-mail.");
  if (modo !== "recuperar" && !senha) return erro("Digite sua senha.");
  if (modo === "criar" && !nome) return erro("Digite seu nome.");
  $("btnEnviar").disabled = true;
  try {
    if (modo === "entrar") await entrarEmail(email, senha);
    else if (modo === "criar") { await criarConta(nome, email, senha); location.reload(); }
    else { await recuperarSenha(email); erro("Pronto! Confira seu e-mail para criar uma nova senha.", true); }
  } catch (e) {
    erro(mensagemErro(e));
  } finally {
    $("btnEnviar").disabled = false;
  }
};

$("btnSair").onclick = () => sair();
