// Simula uma sala com 3 jogadores pelo WebSocket e confere o resultado no banco.
// Uso (com o backend rodando):  node scripts/simularRodada.js [http://localhost:5000]
// Dica: inicie o backend com tempos curtos, ex.: TEMPO_APOSTAS_MS=4000 TEMPO_VEZ_MS=3000
import 'dotenv/config';
import { io } from 'socket.io-client';
import Database from '../database/database.js';

const API = process.argv[2] ?? 'http://localhost:5000';
const SUFIXO = Date.now();
const db = new Database();
const falhas = [];
const verificar = (condicao, mensagem) => {
  console.log(`${condicao ? '  ok ' : '  FALHOU'} ${mensagem}`);
  if (!condicao) falhas.push(mensagem);
};

async function requisitar(metodo, rota, corpo, cookie) {
  const resposta = await fetch(API + rota, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  return { status: resposta.status, corpo: await resposta.json().catch(() => null), cookie: resposta.headers.get('set-cookie')?.split(';')[0] };
}

async function criarJogador(nome) {
  const email = `${nome.toLowerCase()}.${SUFIXO}@fipp21.test`;
  await requisitar('POST', '/usuario', { nome, email, senha: 'teste123' });
  const login = await requisitar('POST', '/login', { email, senha: 'teste123' });
  return { nome, cookie: login.cookie, id: login.corpo.usuario.id, estados: [], eventos: [] };
}

function conectar(jogador, salaId, estrategia) {
  return new Promise((resolve, reject) => {
    const socket = io(API, { extraHeaders: { Cookie: jogador.cookie }, transports: ['websocket'] });
    jogador.socket = socket;
    socket.on('connect_error', reject);
    socket.on('mesa:evento', (e) => jogador.eventos.push(e.texto));
    // Decide sobre o estado mais recente; depois de cada ação, decide de novo.
    const decidir = () => {
      const eu = jogador.estados.at(-1)?.jogadores.find((j) => j.usuarioId === jogador.id);
      if (!estrategia || !eu?.daVez || jogador.agindo) return;
      jogador.agindo = true;
      const evento = estrategia(eu) ? 'turno:pedir' : 'turno:parar';
      setTimeout(() => socket.emit(evento, () => { jogador.agindo = false; decidir(); }), 200);
    };
    socket.on('mesa:estado', (estado) => {
      jogador.estados.push(estado);
      decidir();
    });
    socket.on('connect', () => socket.emit('sala:entrar', { salaId }, (r) => (r.ok ? resolve() : reject(new Error(r.msg)))));
  });
}

const emitir = (jogador, evento, dados) => new Promise((resolve) => jogador.socket.emit(evento, dados, resolve));
const esperarAte = async (condicao, ms = 60000) => {
  const inicio = Date.now();
  while (!condicao()) {
    if (Date.now() - inicio > ms) throw new Error('Tempo esgotado esperando a condição');
    await new Promise((r) => setTimeout(r, 100));
  }
};

let salaId;
try {
  console.log('> Criando jogadores e sala');
  const [ana, bruno, carla] = await Promise.all(['Ana', 'Bruno', 'Carla'].map(criarJogador));
  salaId = (await requisitar('POST', '/sala', { nome: 'Simulação' }, ana.cookie)).corpo.sala.id;
  await requisitar('POST', `/sala/${salaId}/entrar`, null, bruno.cookie);
  await requisitar('POST', `/sala/${salaId}/entrar`, null, carla.cookie);

  console.log('> Conectando pelo WebSocket');
  const semCookie = io(API, { transports: ['websocket'] });
  const recusado = await new Promise((r) => semCookie.on('connect_error', (e) => r(e.message)));
  verificar(recusado === 'nao-autenticado', 'socket sem cookie é recusado');
  semCookie.close();

  // Ana pede carta até 15, Bruno até 12, Carla nunca age (testa o tempo esgotado = parar).
  await conectar(ana, salaId, (eu) => eu.pontuacao < 15);
  await conectar(bruno, salaId, (eu) => eu.pontuacao < 12);
  await conectar(carla, salaId, null);
  await esperarAte(() => ana.estados.at(-1)?.fase === 'apostas');
  verificar(true, 'fase de apostas abriu quando os jogadores entraram');

  console.log('> Apostas');
  verificar((await emitir(ana, 'rodada:apostar', { valor: 5 })).ok === false, 'aposta abaixo do mínimo é recusada');
  verificar((await emitir(ana, 'turno:pedir')).ok === false, 'pedir carta fora da vez é recusado');
  verificar((await emitir(ana, 'rodada:apostar', { valor: 100 })).ok, 'Ana apostou 100');
  verificar((await emitir(bruno, 'rodada:apostar', { valor: 50 })).ok, 'Bruno apostou 50');
  verificar((await emitir(carla, 'rodada:apostar', { valor: 15 })).ok, 'Carla apostou 15 (todos apostaram -> rodada começa)');

  await esperarAte(() => ana.estados.some((e) => e.fase === 'jogando'));
  const distribuido = ana.estados.find((e) => e.fase === 'jogando');
  verificar(distribuido.jogadores.length === 3 && distribuido.jogadores.every((j) => j.cartas.length === 2), 'cada jogador recebeu 2 cartas');
  const oculta = distribuido.dealer.cartas.find((c) => c.visivel === 'N');
  verificar(distribuido.dealer.cartas.length === 2 && oculta && !oculta.codigo && !oculta.imagem && oculta.valor === undefined,
    'dealer com 2 cartas e a oculta sem código/imagem/valor no estado enviado');

  console.log('> Turnos e dealer (aguardando o resultado)');
  await esperarAte(() => ana.estados.at(-1)?.fase === 'resultado', 120000);
  const final = ana.estados.at(-1);
  console.log('  dealer:', final.dealer.pontuacao, final.dealer.status, '| cartas:', final.dealer.cartas.map((c) => c.codigo).join(' '));
  for (const j of final.jogadores) console.log(`  ${j.nome}: ${j.pontuacao} pts, ${j.status}, aposta ${j.aposta}, recebeu ${j.resultado.pagamento}`);
  verificar(final.dealer.revelado && final.dealer.cartas.every((c) => c.visivel === 'S'), 'dealer revelou todas as cartas');
  verificar(final.dealer.pontuacao >= 17, 'dealer terminou com 17 ou mais');
  verificar(carla.eventos.some((t) => t.startsWith('Tempo esgotado: Carla')), 'Carla não agiu e parou por tempo esgotado');

  console.log('> Conferindo o banco');
  const [rodada] = await db.ExecutaComando('select * from tb_rodada where sal_id = ?', [salaId]);
  verificar(rodada && rodada.rod_codigobaralho && rodada.rod_dtfim, 'tb_rodada com código do baralho e data de fim');
  const apostas = await db.ExecutaComando('select * from tb_aposta where rod_id = ?', [rodada.rod_id]);
  verificar(apostas.length === 3, 'tb_aposta: 3 apostas');
  const turnos = await db.ExecutaComando('select * from tb_turno where rod_id = ?', [rodada.rod_id]);
  verificar(turnos.length === 4 && turnos.filter((t) => t.par_id === null).length === 1, 'tb_turno: 3 jogadores + 1 dealer (par_id NULL)');
  const cartasDealer = await db.ExecutaComando('select * from tb_carta where rod_id = ? and par_id is null', [rodada.rod_id]);
  verificar(cartasDealer.length === final.dealer.cartas.length && cartasDealer.every((c) => c.car_visivel === 'S'), 'tb_carta: cartas do dealer com par_id NULL, todas visíveis');
  for (const j of final.jogadores) {
    const [p] = await db.ExecutaComando('select par_saldo from tb_participante where par_id = ?', [j.participanteId]);
    const [t] = await db.ExecutaComando('select * from tb_turno where rod_id = ? and par_id = ?', [rodada.rod_id, j.participanteId]);
    verificar(Number(p.par_saldo) === 1000 - j.aposta + j.resultado.pagamento, `${j.nome}: saldo ${p.par_saldo} = 1000 - ${j.aposta} + ${j.resultado.pagamento}`);
    verificar(t.tur_status === j.status && t.tur_somacartas === j.pontuacao, `${j.nome}: tb_turno ${t.tur_status}/${t.tur_somacartas}`);
  }

  console.log('> Próxima rodada');
  await esperarAte(() => ana.estados.at(-1)?.fase === 'apostas', 30000);
  verificar(true, 'nova fase de apostas abriu automaticamente');

  for (const j of [ana, bruno, carla]) j.socket.close();
} catch (erro) {
  console.log('ERRO:', erro);
  falhas.push(erro.message);
} finally {
  if (salaId) {
    const rodadas = `(select rod_id from tb_rodada where sal_id = ${Number(salaId)})`;
    await db.ExecutaComando(`delete from tb_carta where rod_id in ${rodadas}`);
    await db.ExecutaComando(`delete from tb_turno where rod_id in ${rodadas}`);
    await db.ExecutaComando(`delete from tb_aposta where rod_id in ${rodadas}`);
    await db.ExecutaComando('delete from tb_rodada where sal_id = ?', [salaId]);
    await db.ExecutaComando('delete from tb_participante where sal_id = ?', [salaId]);
    await db.ExecutaComando('delete from tb_sala where sal_id = ?', [salaId]);
  }
  await db.ExecutaComando("delete from tb_usuario where usu_email like ?", [`%.${SUFIXO}@fipp21.test`]);
  console.log(falhas.length === 0 ? '\nSIMULAÇÃO OK' : `\n${falhas.length} FALHA(S):\n- ${falhas.join('\n- ')}`);
  process.exit(falhas.length === 0 ? 0 : 1);
}
