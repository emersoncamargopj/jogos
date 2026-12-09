# emersonjogos

Sistema de jogos em HTML puro (sem build), com login por Google ou e-mail via Firebase.

**Jogos**
- **Impostor** (`impostor/`): todo mundo recebe a mesma palavra, menos o impostor. Neste celular ou online (salas no Firestore).
- **Verdade ou Desafio** (`verdade-desafio/`): garrafa gira e aponta quem pergunta e quem responde. Cartas em `cartas.js`.
- **Eu Nunca** (`eu-nunca/`): baralho de frases por nível. Frases em `frases.js`.
- **Quem Sou Eu?** (`quem-sou-eu/`): celular na testa, cronômetro e placar.
- **Mímica & Desenho** (`mimica/`): dois times, tempo por vez e placar.
- **Stop** (`stop/`): roleta de letras, categorias e cronômetro.
- **Dados** (`dados/`): d4 a d20, até 10 dados, com física de rolagem.
- **Sorteios** (`sorteios/`): roleta de nomes, times, moeda, ordem e número.

Peças comuns ficam em `js/base.js` (login, navegação, jogadores da mesa, cronômetro, carta que vira).

## Estrutura

```
index.html            Hub: login + lista de jogos
css/style.css         Visual de todo o sistema
js/firebase-config.js Configuração do Firebase (preencher)
js/firebase.js        Login (Google, e-mail/senha, recuperar senha)
js/hub.js, js/ui.js   Tela inicial e utilitários
impostor/             Jogo do Impostor (index.html, impostor.js, palavras.js)
firestore.rules       Regras de segurança do banco
```

Novo jogo = nova pasta (ex.: `forca/`) + um card na vitrine do `index.html`.

## 1. Configurar o Firebase (uma vez)

1. Acesse https://console.firebase.google.com e crie um projeto (ex.: `emersonjogos`). Pode desligar o Google Analytics.
2. **Authentication → Começar → Método de login**: ative **Google** e **E-mail/senha**.
3. **Authentication → Configurações → Domínios autorizados**: adicione `emersonapps.com.br` (e o subdomínio, se usar um).
4. **Firestore Database → Criar banco** (modo produção, região `southamerica-east1`).
5. **Firestore → Regras**: cole o conteúdo de `firestore.rules` e publique.
6. **Configurações do projeto (engrenagem) → Seus apps → Web (`</>`)**: registre o app, copie o objeto `firebaseConfig` e cole em `js/firebase-config.js`.

O plano gratuito (Spark) aguenta tranquilo o uso entre amigos.

## 2. Publicar na VPS (Nginx)

São só arquivos estáticos. Exemplo com subdomínio `jogos.emersonapps.com.br`:

```bash
# na VPS
sudo git clone https://github.com/emersoncamargopj/jogos.git /var/www/jogos
```

```nginx
server {
    server_name jogos.emersonapps.com.br;
    root /var/www/jogos;
    index index.html;
    location / { try_files $uri $uri/ =404; }
}
```

```bash
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d jogos.emersonapps.com.br   # HTTPS (obrigatório pro login do Google)
```

Para atualizar depois: `cd /var/www/jogos && sudo git pull`.

**Login pelo próprio domínio:** o `authDomain` do Firebase é `jogos.emersonapps.com.br`, então o Nginx precisa repassar `/__/auth/` pro Firebase (evita o erro "login cancelado" em navegadores que bloqueiam cookies de terceiros):

```nginx
location /__/auth/ { proxy_pass https://emersonjogos.firebaseapp.com; proxy_ssl_server_name on; }
```

E no Google Cloud (APIs e serviços → Credenciais → cliente OAuth Web) o URI de redirecionamento `https://jogos.emersonapps.com.br/__/auth/handler` precisa estar autorizado.

Se preferir em uma pasta (`emersonapps.com.br/jogos/`), use `location /jogos/ { alias /var/www/jogos/; }` no server existente — os caminhos do projeto são relativos e funcionam igual.

## Testar localmente

```bash
python3 -m http.server 8000
```

Abra http://localhost:8000 (`localhost` já vem autorizado no Firebase).

## Observações

- A palavra de cada jogador fica num documento que só ele consegue ler; o gabarito da rodada só o dono da sala lê.
- O celular de quem cria a sala sorteia a palavra, então tecnicamente o dono poderia espiar pelo DevTools. Pra jogo entre amigos é ok; se um dia precisar de 100% de sigilo, o sorteio vai para uma Cloud Function.
- Palavras e categorias ficam em `impostor/palavras.js`.
