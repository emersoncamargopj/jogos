import { nomeDe } from "./firebase.js";

// Preenche o cabeçalho com nome e foto do usuário logado
export function mostrarUsuario(user) {
  const box = document.getElementById("usuario");
  if (!box) return;
  const nome = nomeDe(user);
  document.getElementById("nomeUsuario").textContent = nome.split(" ")[0];
  const av = document.getElementById("avatar");
  av.textContent = "";
  if (user.photoURL) {
    const img = document.createElement("img");
    img.src = user.photoURL;
    img.alt = "";
    img.referrerPolicy = "no-referrer";
    av.appendChild(img);
  } else {
    av.textContent = nome.charAt(0).toUpperCase();
  }
  box.classList.remove("oculto");
}

export function escapar(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function embaralhar(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
