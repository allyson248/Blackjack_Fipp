// Bot jogador: entra em uma sala e joga sozinho pelo WebSocket. Útil para testar a mesa com uma pessoa só.
// Uso (com o backend rodando):  node scripts/bot.js <codigoSala> [nome] [urlBackend]
//   ex.: npm run bot -- 3 Robô
// Estratégia simples: aposta 20 a cada rodada e pede carta enquanto tiver menos de 15 pontos.
import { io } from 'socket.io-client';

const [codigoSala, nome = 'Bot', API = 'http://localhost:5000'] = process.argv.slice(2);
if (!codigoSala) {
  console.log('Uso: node scripts/bot.js <codigoSala> [nome] [urlBackend]');
  process.exit(1);
}

const email = `bot.${nome.toLowerCase().replace(/[^a-z0-9]/g, '')}@fipp21.local`;
const senha = 'bot-fipp21';

async function requisitar(metodo, rota, corpo, cookie) {
  const resposta = await fetch(API + rota, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  return { status: resposta.status, corpo: await resposta.json().catch(() => null), cookie: resposta.headers.get('set-cookie')?.split(';')[0] };
}

// Cria a conta do bot na primeira vez; depois só faz login.
await requisitar('POST', '/usuario', { nome, email, senha });
const login = await requisitar('POST', '/login', { email, senha });
if (!login.cookie) throw new Error(`Login do bot falhou: ${JSON.stringify(login.corpo)}`);
const usuarioId = login.corpo.usuario.id;

const entrada = await requisitar('POST', `/sala/${codigoSala}/entrar`, null, login.cookie);
if (!entrada.corpo?.sala) throw new Error(`Não foi possível entrar na sala: ${entrada.corpo?.msg}`);
const salaId = entrada.corpo.sala.id;
console.log(`${nome} entrou na sala #${salaId} (${entrada.corpo.sala.nome}).`);

const socket = io(API, { extraHeaders: { Cookie: login.cookie }, transports: ['websocket'] });
let ocupado = false;

socket.on('connect', () => socket.emit('sala:entrar', { salaId }, (r) => console.log(r.ok ? 'Na mesa.' : r.msg)));
socket.on('connect_error', (e) => console.log('Erro de conexão:', e.message));
socket.on('mesa:evento', (e) => console.log(`  ${e.texto}`));

let ultimoEstado = null;

// Decide a próxima ação a partir do estado mais recente da mesa.
function decidir() {
  const estado = ultimoEstado;
  if (ocupado || !estado) return;
  const eu = estado.participantes.find((p) => p.usuarioId === usuarioId);
  const meuJogador = estado.jogadores.find((j) => j.usuarioId === usuarioId);

  let acao = null;
  if (estado.fase === 'apostas' && eu?.podeJogar && eu.aposta == null) {
    acao = ['rodada:apostar', { valor: Math.min(20, Math.floor(eu.saldo)) }];
  } else if (estado.fase === 'jogando' && meuJogador?.daVez) {
    acao = meuJogador.pontuacao < 15 ? ['turno:pedir', {}] : ['turno:parar', {}];
  }
  if (!acao) return;

  ocupado = true;
  // pequena pausa para parecer uma pessoa jogando
  setTimeout(() => socket.emit(acao[0], acao[1], () => {
    ocupado = false;
    decidir();
  }), 1200);
}

socket.on('mesa:estado', (estado) => {
  ultimoEstado = estado;
  decidir();
});

process.on('SIGINT', () => { socket.close(); process.exit(0); });
