# FIPP21 — Blackjack multiplayer

Plataforma fullstack para jogar **21 (Blackjack)** em tempo real com outras pessoas. Cada usuário cria uma conta, cria salas ou entra nelas pelo código, e joga rodadas contra o dealer. Projeto da disciplina de Programação Fullstack 2.

| Camada | Tecnologias |
|---|---|
| Backend | Node.js, Express 5 (API REST), Swagger, JWT em cookie httpOnly, Socket.IO, MySQL/MariaDB |
| Frontend | Next.js 16, React 19, Context API, middleware de navegação (`proxy.js`), Socket.IO client, template SB Admin 2 |
| Cartas | [Deck of Cards API](https://deckofcardsapi.com/): um baralho novo por rodada |

---

## Como rodar (passo a passo)

Requisitos: **Node.js 20+** e **XAMPP** (MySQL), com o usuário `root` sem senha. MySQL 8 também funciona.

1. **Banco de dados**
   - No painel do XAMPP, clique em **Start** no **MySQL**.
   - No **MySQL Workbench**, crie a conexão `localhost`, porta `3306`, usuário `root`, sem senha.
   - Abra `database/sql-fipp21.sql` (*File → Open SQL Script*) e execute (ícone do raio). O script **cria o banco `fipp21`** e as 7 tabelas. Também funciona pelo phpMyAdmin → Importar.

2. **Backend** (pasta raiz). Fica em http://localhost:5000, com a documentação Swagger em http://localhost:5000/docs.
   ```powershell
   npm install
   npm start
   ```

3. **Frontend** (outro terminal). Fica em http://localhost:3000.
   ```powershell
   cd client
   npm install
   npm run dev
   ```

Não é preciso `.env`: os valores padrão são os do XAMPP (`localhost:3306`, `root`, sem senha, banco `fipp21`). Para outra conexão, copie `.env.example` para `.env` e ajuste só o que for diferente (ex.: `DB_PORT=3307`).

### Jogando com várias pessoas

- **No mesmo computador:** cada navegador guarda um login. Use uma janela normal e uma anônima, ou Chrome e Edge, cada uma com uma conta.
- **Na rede local:** os outros computadores abrem `http://<IP-desta-máquina>:3000`. O frontend encontra o backend sozinho (mesmo endereço, porta 5000). Na primeira execução, permita o Node no Firewall do Windows (rede privada).
- **Sozinho, com um bot:** crie uma sala no navegador e rode `npm run bot -- <codigoDaSala> Robô`. O bot aposta 20 por rodada e pede carta até 15 pontos.

---

## Funcionalidades

**Área pública:** página institucional (`/`), cadastro (`/cadastro`) e login (`/login`).

**Área restrita:**

- **Minhas salas** (`/salas`): criar sala, ver as salas que criou ou em que joga/jogou, entrar pelo código e sair. Cada sala aparece como uma mesinha com quem está sentado nela agora.
- **Mesa** (`/sala/[id]`): o jogo em tempo real numa mesa de cassino em meia-lua (feltro, trilho de couro, impressão dourada). Para sair da sala é preciso confirmar.
  - **Maximizar mesa:** a mesa ocupa a janela inteira, só com a mesa e as ações; `Esc` volta ao normal.
  - **Fichas:** cada clique **soma** o valor (50 + 50 = 100). Há "Limpar", clicar na pilha tira a última ficha, e **All In** (com confirmação no segundo clique) leva todas as fichas para a mesa e já confirma a aposta. As fichas voam até o círculo de aposta do jogador; os outros veem a pilha depois do "Apostar".
  - **Cartas:** saem do baralho (shoe) fixo na mesa, viradas para baixo, deslizam até o lugar e viram, na ordem real da distribuição. A carta oculta do dealer vira na revelação.
  - **Pagamento:** quem ganha recebe fichas vindas do dealer; as fichas de quem perde vão para a bandeja do dealer.
  - **Dobrar** (regra extra): na primeira decisão, com saldo para cobrir, o jogador dobra a aposta, recebe 1 carta e para.
  - **Jogadas com cores próprias:** Pedir carta em verde, Dobrar em azul e Parar em vermelho, ao lado do seu lugar.
  - **Repetir aposta:** um clique (ou `R`) refaz a aposta da rodada anterior. Nos últimos 5s das apostas, a mesa avisa.
  - **Painel com abas:** Placar (saldos da sala), Rodadas (últimas 8 rodadas encerradas) e Acontecimentos.
  - **Reações:** 👏 😮 😂 😬 🔥 🍀 aparecem sobre o avatar para todos da mesa (no máximo 1 por segundo).
  - **Sons** gerados no navegador (Web Audio, sem arquivos), com botão para ligar e desligar.
  - **Atalhos de teclado:** `C` pede carta, `P` para, `D` dobra, `R` repete a aposta e `Enter` confirma a aposta.
  - Cada jogador tem um avatar com uma cor própria. As animações usam a Web Animations API (só `transform`/`opacity`) e respeitam `prefers-reduced-motion`.

### Como funciona uma rodada

1. **Apostas:** a fase abre quando há um participante com a mesa aberta e saldo **maior que 10**. Ela dura 30s ou termina quando todos apostam. A aposta mínima é 10 e a máxima é o saldo.
2. **Distribuição:** um **baralho novo** é criado na Deck of Cards API (com tempo limite e até 3 tentativas, porque a API às vezes devolve uma página de erro). Cada jogador recebe 2 cartas visíveis; o dealer recebe 1 visível e 1 oculta.
3. **Turnos:** um jogador por vez, na ordem de entrada na sala. Cada um pode **pedir carta** ou **parar** (ou **dobrar**, regra extra), com 30s por decisão (se o tempo acabar, ele para). Quem passa de 21 **estoura** e perde na hora.
4. **Dealer:** revela a carta oculta, **pede com 16 ou menos** e **para com 17 ou mais**.
5. **Pagamentos:** vitória paga **1:1** (50 → 100), empate devolve a aposta, **blackjack natural paga 3:2** (50 → 125) e dealer estourado faz quem não estourou vencer. O resultado aparece no meio da tela, com a mesa escurecida, mostrando quanto você ganhou ou perdeu e o saldo. A próxima rodada começa depois de 6s (4s quando há um só jogador), ou na hora, quando todos clicam em **Próxima rodada**.

Todos começam a sala com **1000 fichas**. Quem entra com a rodada em andamento joga **a partir da próxima**.

**Situações especiais:**

- **Saiu da sala no meio da rodada:** a mão para e a aposta é resolvida normalmente.
- **Fechou ou recarregou a página:** volta com o estado atual, inclusive a sua vez.
- **Saldo de 10 ou menos:** não pode apostar e não trava a mesa. Saindo e entrando de novo, recomeça com 1000.
- **Servidor caiu no meio de uma rodada:** ao reiniciar, a rodada é encerrada e **as apostas são devolvidas**.

---

## Arquitetura

O backend segue o padrão do projeto de referência da disciplina: `routes` → `controllers` → `entities` + `repositories` → `database`.

```
├── server.js / swagger.js      # Express + Socket.IO; swagger.js gera a documentação e sobe o servidor
├── routes/                     # usuário, login, sala, jogo, health
├── controllers/
│   ├── mesaController.js       # motor do jogo: uma mesa por sala, fases, timers, fila de ações
│   └── ...                     # usuário, login, sala, jogo
├── entities/                   # entidades das tabelas + regras puras do 21 (regras21.js, maoEntity.js)
├── repositories/               # SQL por tabela + Deck of Cards API (baralhoRepository.js)
├── middlewares/                # JWT (cookie httpOnly token-fipp21)
├── sockets/socket.js           # eventos do jogo, autenticados pelo cookie
├── database/                   # pool MySQL, transações, script do banco e migração
├── tests/                      # testes das regras (node:test)
├── scripts/                    # simulações e bot
└── client/                     # frontend Next.js
    ├── proxy.js                # middleware de navegação (área restrita)
    ├── app/context/            # Context API do usuário logado
    ├── app/components/mesa/    # mesa do jogo (WebSocket)
    └── utils/                  # ApiClient (fetch) e socket
```

### API REST

Todas as rotas estão documentadas em `/docs`. As de Sala e Jogo exigem login.

| Método | Rota | Descrição |
|---|---|---|
| POST | `/usuario` | Cadastro (`nome`, `email`, `senha`), com senha em hash bcrypt |
| POST | `/login` | Login: grava o JWT (8h) no cookie httpOnly |
| GET | `/login/cookie` | Usuário logado |
| POST | `/login/logout` | Encerra a sessão |
| GET / POST | `/sala` | Minhas salas / criar sala (o criador entra com 1000 fichas) |
| GET | `/sala/:id` | Detalhes, participantes e a minha participação |
| GET | `/sala/:id/rodadas` | Últimas 8 rodadas encerradas (dealer e jogadores) |
| GET | `/sala/:id/estado` | Estado da mesa (o mesmo do WebSocket) |
| POST | `/sala/:id/entrar` | Entrar pelo código (`12` ou `#12`) |
| POST | `/sala/:id/sair` | Sair da sala |
| POST | `/jogo/baralho`, `/jogo/baralho/:codigo/comprar`, `/jogo/pontuacao` | Utilitários da Deck of Cards API e da pontuação |
| GET | `/health` | Situação da API |

### WebSocket (Socket.IO)

| Cliente → servidor | Servidor → clientes da sala |
|---|---|
| `sala:entrar { salaId }` | `mesa:estado`: estado completo da mesa |
| `rodada:apostar { valor }` | `mesa:evento { texto }`: o que aconteceu |
| `turno:pedir` / `turno:parar` | `mesa:historico`: últimos acontecimentos (ao entrar) |
| `turno:dobrar` (regra extra) | `mesa:reacao { usuarioId, emoji }`: reação de um jogador |
| `rodada:proxima` ("Próxima rodada" no resultado) | |
| `mesa:reagir { emoji }` | `erro { msg }`: ação inválida, só para quem a fez |

O servidor é a única fonte da verdade: valida a vez, o saldo e as apostas, e **nunca envia a carta oculta do dealer** antes da revelação.

---

## Banco de dados

Segue o modelo fornecido (`tb_usuario`, `tb_sala`, `tb_participante`, `tb_rodada`, `tb_aposta`, `tb_turno`, `tb_carta`).

- O dealer é representado com **`par_id = NULL`** em `tb_turno` e `tb_carta`.
- O código da sala é o próprio `sal_id`, porque o modelo não tem coluna de código.
- `car_valor` guarda os pontos da carta (Ás = 11, figuras = 10), e o símbolo fica em `car_codigo`.
- Operações em várias tabelas (início e resultado da rodada) rodam em **transação**.

Ajustes no script fornecido:

- `tb_turno.tur_status` recebeu **`'Parou'`** (o jogador parou) e **`'Empatou'`** (empate), exigidos pelas regras.
- O script ficou compatível com **XAMPP/MariaDB**: sem `VISIBLE` nos índices, com collation `utf8mb4_general_ci` e criando o banco `fipp21`.
- Para um banco criado com o script original, aplique `database/migracoes/001-tur-status-parou-empatou.sql`.

---

## Testes

```powershell
npm test                # 50 testes das regras do 21 (pontuação, dealer, pagamentos, apostas, dobrar)
npm run simular         # rodada completa com 3 jogadores pelo WebSocket + conferência no banco
npm run simular:casos   # estouro, entrar/sair no meio, saldo baixo, reconexão na própria vez
```

As simulações precisam do backend rodando. Para ficarem rápidas, rode o backend com tempos curtos (`TEMPO_APOSTAS_MS=4000 TEMPO_VEZ_MS=4000 TEMPO_RESULTADO_MS=1500 TEMPO_CARTA_DEALER_MS=100`) e passe o endereço dele, por exemplo `node scripts/simularCasos.js http://localhost:5001`.
