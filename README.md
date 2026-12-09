# emersonjogos

Sistema de jogos em HTML puro (sem build), com login por Google ou e-mail via Firebase.

**Jogos**
- **Impostor**: todo mundo recebe a mesma palavra, menos o impostor. Dois modos:
  - *Neste celular*: passa o celular de mão em mão.
  - *Online*: sala com código de 4 letras, cada um no seu celular (Firestore em tempo real).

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

Novo jogo = nova pasta (ex.: `forca/`) + um card no `index.html`.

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
