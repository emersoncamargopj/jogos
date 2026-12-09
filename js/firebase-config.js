// Configuração do app Web do Firebase (projeto emersonjogos).
// Esses valores são públicos por natureza; a segurança fica nas regras do Firestore.
export const firebaseConfig = {
  apiKey: "AIzaSyDHDo0jBIKRkj_ma36aCjMMA_wGpkJvn1g",
  // Login pelo próprio domínio (o Nginx repassa /__/auth/ pro Firebase) — evita o bloqueio de cookies de terceiros
  authDomain: "jogos.emersonapps.com.br",
  projectId: "emersonjogos",
  storageBucket: "emersonjogos.firebasestorage.app",
  messagingSenderId: "918967387532",
  appId: "1:918967387532:web:906caa92e5f5b47422c2a9",
};
