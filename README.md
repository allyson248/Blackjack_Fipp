# FIPP21 — Blackjack multiplayer

API REST para a plataforma multiplayer de Blackjack da atividade de Fullstack 2. A organização segue o padrão usado no projeto de locação: `routes` encaminham para `controllers`, que usam `entities` e `repositories`; o acesso MySQL fica em `database`.

## Requisitos e início

- Node.js 20 ou superior
- XAMPP (MySQL/MariaDB) com usuário `root` sem senha, ou MySQL 8

1. No XAMPP, clique em **Start** no módulo **MySQL**.
2. No MySQL Workbench, crie uma conexão `localhost`, porta `3306`, usuário `root`, sem senha. Abra `database/sql-fipp21.sql` (*File → Open SQL Script*) e execute (ícone do raio). O script cria o banco `fipp21` e todas as tabelas. Também funciona pelo phpMyAdmin → Importar.
3. Inicie o backend (pasta raiz):

```powershell
npm install
npm start
```

4. Em outro terminal, inicie o frontend (Next.js, pasta `client/`):

```powershell
cd client
npm install
npm run dev
```

Acesse `http://localhost:3000`. Para jogar com outros computadores da mesma rede, eles acessam `http://<IP-desta-máquina>:3000`. O frontend descobre sozinho o endereço do backend (mesmo host, porta 5000). Na primeira execução, permita o Node no Firewall do Windows (rede privada).

Não é preciso `.env`: os valores padrão já são os do XAMPP (`localhost:3306`, `root`, sem senha, banco `fipp21`). Para usar outra conexão, copie `.env.example` para `.env` e ajuste. Exemplo: se o MySQL do XAMPP estiver na porta 3307, basta um `.env` com `DB_PORT=3307`.

O backend inicia em `http://localhost:5000`. A documentação Swagger fica em `/docs`.

## Frontend (`client/`)

Next 16 + React 19, template SB Admin 2 (Bootstrap + FontAwesome), no mesmo padrão do projeto de referência.

- `proxy.js` é o middleware de navegação. Sem o cookie de login, `/salas` e `/sala/*` redirecionam para `/login`; já logado, `/login` e `/cadastro` vão para `/salas`.
- `app/context/userContext.jsx` (Context API) guarda o usuário logado, carregado de `/login/cookie`, e oferece `logout()`.
- `utils/apiClient.js` faz o fetch com `credentials: 'include'` e mostra os erros da API em toast.
- Área pública: `/` (institucional), `/cadastro`, `/login`. Área restrita: `/salas` (criar sala, entrar por código, minhas salas, sair) e `/sala/[id]` (a mesa do jogo).
- **Mesa em tempo real** (`app/components/mesa/`) conectada por WebSocket (`utils/socket.js`, cookie de login enviado com `withCredentials`). Mostra o dealer (carta oculta virada até a revelação), os assentos dos jogadores (cartas, pontos, aposta, status e resultado), a faixa da fase com contagem regressiva, o painel de ações (fichas para apostar, Pedir carta e Parar), os saldos e o histórico de acontecimentos. Todo o estado vem do servidor; a página só envia as ações.
- Animações com CSS (`app/mesa.css`): cartas entrando em leque, a carta do dealer girando na revelação e o resultado aparecendo. São curtas, usam curvas ease-out e respeitam `prefers-reduced-motion`.

### Testar sozinho com um bot

Com o backend rodando, crie uma sala no navegador e coloque um bot para jogar com você:

```powershell
npm run bot -- <codigoDaSala> Robô
```

O bot aposta 20 por rodada e pede carta enquanto tiver menos de 15 pontos.

## Funcionalidades

### Autenticação

- `POST /usuario` com `{ nome, email, senha }` registra o usuário. A senha é gravada com hash bcrypt, o e-mail é único, e a senha nunca volta nas respostas.
- `POST /login` com `{ email, senha }` grava o JWT (8h) no cookie httpOnly `token-fipp21` e retorna `{ usuario }`.
- `GET /login/cookie` retorna o usuário logado (protegida pelo middleware JWT).
- `POST /login/logout` remove o cookie.

As rotas protegidas usam `AutenticacaoMiddleware.validar`, que valida o JWT do cookie e carrega o usuário do banco em `req.usuario`.

### Salas (área restrita)

O código da sala é o próprio `sal_id` (o modelo não tem coluna de código).

- `POST /sala` com `{ nome }` cria a sala. O criador já entra como participante com saldo 1000, na mesma transação.
- `GET /sala` lista as salas do usuário: as que ele criou e as que participa ou já participou, com `jogadores` ativos e `estouNaSala`.
- `GET /sala/:id` retorna os detalhes, os participantes ativos e `meuParticipante` (`null` se o usuário não está na sala).
- `POST /sala/:id/entrar` entra pelo código (`12` ou `#12`). Responde 201 para uma nova participação e 200 se o usuário já estava na sala. Quem saiu e volta entra como novo participante, com saldo 1000. A linha da sala é bloqueada (`FOR UPDATE`) para evitar participações duplicadas.
- `POST /sala/:id/sair` registra `par_dtsaida`.

### Regras do 21 (`entities/regras21.js`, `entities/maoEntity.js`)

Funções puras, sem banco nem API: pontuação com o Ás valendo 1 ou 11, blackjack natural, dealer (pede com 16 ou menos e para com 17 ou mais), validação de aposta (mínimo 10, inteira, até o saldo; só joga quem tem saldo > 10) e resolução com pagamento (1:1, push, 3:2 no natural, estouro). `car_valor` guarda os pontos da carta (Ás = 11).

```powershell
npm test   # 44 testes em tests/regras21.test.js
```

### Jogo em tempo real (WebSocket / Socket.IO)

O motor fica em `controllers/mesaController.js`: uma mesa por sala, com as ações enfileiradas (uma de cada vez) e todo o andamento gravado no banco. O socket autentica pelo mesmo cookie JWT da API.

Fluxo de cada rodada:

1. **Apostas.** A fase abre quando um participante com saldo > 10 está com a mesa aberta, e dura 30s ou até todos apostarem. Se ninguém apostar, a mesa fica aguardando, e a primeira aposta abre a fase de novo.
2. **Baralho e distribuição.** Cada rodada cria um baralho novo na Deck of Cards API (`rod_codigobaralho`). Cada jogador recebe 2 cartas; o dealer recebe 1 visível e 1 oculta (`car_visivel = 'N'`). Em uma única transação são gravados `tb_rodada`, `tb_aposta`, `tb_turno` e `tb_carta`, e a aposta é descontada do saldo. O dealer usa `par_id = NULL`.
3. **Turnos.** Na ordem de entrada (`par_ordem`), cada jogador pede carta ou para, com 30s por decisão; se o tempo acabar, ele para. Estourar ou fazer 21 encerra a vez.
4. **Dealer.** Revela a carta oculta e pede carta até ter 17 ou mais.
5. **Resultado.** Em uma transação, atualiza `tur_status` (`Ganhou`/`Perdeu`/`Empatou`/`Estourou`), credita os pagamentos e grava `rod_dtfim`. Depois de 6s, abre a próxima rodada.

Quem entra durante uma rodada joga só a partir da próxima. A carta oculta do dealer nunca é enviada antes da revelação. Se o servidor cair no meio de uma rodada, ao reiniciar a rodada é encerrada e as apostas são devolvidas.

| Cliente → servidor | Servidor → clientes da sala |
|---|---|
| `sala:entrar { salaId }` | `mesa:estado`: estado completo (fase, prazo, jogadores, cartas, dealer, saldos) |
| `rodada:apostar { valor }` | `mesa:evento { texto }`: histórico do que aconteceu |
| `turno:pedir` / `turno:parar` | `erro { msg }`: só para quem fez uma ação inválida |

Os tempos podem ser ajustados no `.env` (`TEMPO_APOSTAS_MS`, `TEMPO_VEZ_MS`, `TEMPO_RESULTADO_MS`, `TEMPO_CARTA_DEALER_MS`). `GET /sala/:id/estado` devolve o mesmo estado pela API REST.

**Situações especiais tratadas:**

- **Entrou com a rodada em andamento:** acompanha a mesa e joga a partir da próxima rodada.
- **Saiu da sala no meio da rodada:** a mão fica como `Parou`, a vez passa, e a aposta é resolvida normalmente contra o dealer.
- **Fechou ou recarregou a página:** continua na sala. Ao voltar, recebe o estado atual e os últimos acontecimentos. Se era a vez dele, ainda pode jogar até o tempo acabar.
- **Saldo de 10 ou menos:** não pode apostar e não trava a mesa, porque a fase de apostas não espera por ele. Para recomeçar com 1000 fichas, é só sair e entrar de novo na sala.
- **Aposta durante a rodada** ou **ação fora da vez:** são recusadas pelo servidor.

```powershell
npm run simular         # 3 jogadores numa rodada completa + conferência no banco (backend rodando)
npm run simular:casos   # casos difíceis: estouro, entrar/sair no meio, saldo baixo, reconexão
```

Para as simulações ficarem rápidas, rode o backend com tempos curtos: `TEMPO_APOSTAS_MS=4000 TEMPO_VEZ_MS=4000 TEMPO_RESULTADO_MS=1500 TEMPO_CARTA_DEALER_MS=100`.

### Utilitários

- `GET /health` — verifica a API.
- `POST /jogo/baralho` — cria e embaralha um baralho pela Deck of Cards API.
- `POST /jogo/baralho/:codigo/comprar` com `{ "quantidade": 2 }` — compra cartas daquele baralho.
- `POST /jogo/pontuacao` com `{ "cartas": ["ACE", "KING"] }` — calcula a pontuação; o Ás vale 11 ou 1 para evitar estouro quando possível.
- Socket.IO: evento `sala:entrar` com o código da sala; clientes recebem `sala:participantes` com a contagem conectada.

## Banco

O SQL fornecido está em `database/sql-fipp21.sql`, ajustado para importar tanto no XAMPP (MariaDB) quanto no MySQL 8. Quem já tinha o banco criado com o script original aplica `database/migracoes/001-tur-status-parou-empatou.sql`. A classe `database/database.js` lê a conexão do `.env`, usa um pool único e oferece `Database.transacao(...)` para operações em várias tabelas; não há credenciais fixas no código.

Única alteração no modelo: `tb_turno.tur_status` recebeu os valores `'Parou'` (jogador parou/stand) e `'Empatou'` (push), que as regras do jogo exigem e o ENUM original não tinha (`migracoes/001-tur-status-parou-empatou.sql`). Persistência de salas e rodadas e regras completas do dealer também ficam para as próximas etapas.

