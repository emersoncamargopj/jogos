import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail,
  updateProfile, signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

export const configurado = !String(firebaseConfig.apiKey).startsWith("COLE");
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = "pt-BR";
export const db = getFirestore(app);

export function aoMudarUsuario(cb) {
  return onAuthStateChanged(auth, cb);
}

export async function entrarGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(auth, provider);
  } catch (e) {
    if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
    } else throw e;
  }
}

export const entrarEmail = (email, senha) => signInWithEmailAndPassword(auth, email, senha);

export async function criarConta(nome, email, senha) {
  const cred = await createUserWithEmailAndPassword(auth, email, senha);
  await updateProfile(cred.user, { displayName: nome });
  return cred.user;
}

export const recuperarSenha = (email) => sendPasswordResetEmail(auth, email);
export const sair = () => signOut(auth);

export function nomeDe(user) {
  if (!user) return "";
  return user.displayName || (user.email ? user.email.split("@")[0] : "Jogador");
}

const MSG = {
  "auth/invalid-email": "E-mail inválido.",
  "auth/invalid-credential": "E-mail ou senha incorretos.",
  "auth/wrong-password": "E-mail ou senha incorretos.",
  "auth/user-not-found": "Não existe conta com esse e-mail.",
  "auth/email-already-in-use": "Já existe uma conta com esse e-mail.",
  "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
  "auth/too-many-requests": "Muitas tentativas. Espere um pouco e tente de novo.",
  "auth/popup-closed-by-user": "Login cancelado.",
  "auth/cancelled-popup-request": "Login cancelado.",
  "auth/network-request-failed": "Sem conexão com a internet.",
  "auth/unauthorized-domain": "Este domínio não está autorizado no Firebase (veja o README).",
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "Firebase ainda não configurado (js/firebase-config.js).",
};
export function mensagemErro(e) {
  return MSG[e?.code] || "Algo deu errado. Tente de novo.";
}
