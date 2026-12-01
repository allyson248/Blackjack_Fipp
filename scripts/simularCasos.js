// Simula os casos difíceis da mesa e confere os resultados (estado enviado + banco).
// Uso (backend rodando, de preferência com tempos curtos):
//   TEMPO_APOSTAS_MS=4000 TEMPO_VEZ_MS=4000 TEMPO_RESULTADO_MS=1500 TEMPO_CARTA_DEALER_MS=100 node server.js
//   node scripts/simularCasos.js http://localhost:5000
//
// Rodada 1: jogador que estoura, aposta durante a rodada (recusada), alguém entra no meio da rodada,
//           jogador sai da sala na própria vez.
// Rodada 2: saldo baixo (não pode apostar e não trava a mesa), quem entrou no meio passa a jogar,
//           jogador recarrega a página (reconecta) na própria vez e continua jogando.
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
  return { nome, cookie: login.cookie, id: login.corpo.usuario.id, estado: null, eventos: [], estrategia: null, pausado: false };
}

// Conecta (ou reconecta) o jogador à mesa. A estratégia decide pedir (true) ou parar (false) na vez dele.
function conectar(jogador, salaId) {
  return new Promise((resolve, reject) => {
    const socket = io(API, { extraHeaders: { Cookie: jogador.cookie }, transports: ['websocket'], reconnection: false });
    jogador.socket = socket;
    socket.on('connect_error', reject);
    socket.on('mesa:evento', (e) => jogador.eventos.push(e.texto));
    // Decide sobre o estado mais recente; depois de cada ação, decide de novo
    // (o novo estado pode ter chegado antes da confirmação da ação anterior).
    const decidir = () => {
      const eu = jogador.estado?.jogadores.find((j) => j.usuarioId === jogador.id);
      if (!jogador.estrategia || jogador.pausado || !eu?.daVez || jogador.agindo) return;
      jogador.agindo = true;
      // a estratégia devolve true (pedir), false (parar) ou o nome da ação ('dobrar')
      const decisao = jogador.estrategia(eu);
      const evento = typeof decisao === 'string' ? `turno:${decisao}` : decisao ? 'turno:pedir' : 'turno:parar';
      setTimeout(() => socket.emit(evento, () => { jogador.agindo = false; decidir(); }), 150);
    };
    socket.on('mesa:estado', (estado) => {
      jogador.estado = estado;
      decidir();
    });
    socket.on('connect', () => socket.emit('sala:entrar', { salaId }, (r) => (r.ok ? resolve() : reject(new Error(r.msg)))));
  });
}

const emitir = (jogador, evento, dados) => new Promise((resolve) => jogador.socket.emit(evento, dados ?? {}, resolve));
const esperarAte = async (condicao, descricao, ms = 60000) => {
  const inicio = Date.now();
  while (!condicao()) {
    if (Date.now() - inicio > ms) throw new Error(`Tempo esgotado esperando: ${descricao}`);
    await new Promise((r) => setTimeout(r, 50));
  }
  return Date.now() - inicio;
};
const meu = (jogador, estado = jogador.estado) => estado?.jogadores.find((j) => j.usuarioId === jogador.id);
const participante = (jogador, estado = jogador.estado) => estado?.participantes.find((p) => p.usuarioId === jogador.id);

let salaId;
try {
  console.log('> Preparando: Ana (pede até 21), Bruno (não age), Carla (para sempre)');
  const [ana, bruno, carla, dani] = await Promise.all(['Ana', 'Bruno', 'Carla', 'Dani'].map(criarJogador));
  salaId = (await requisitar('POST', '/sala', { nome: 'Casos difíceis' }, ana.cookie)).corpo.sala.id;
  await requisitar('POST', `/sala/${salaId}/entrar`, null, bruno.cookie);
  await requisitar('POST', `/sala/${salaId}/entrar`, null, carla.cookie);
  ana.estrategia = (eu) => eu.pontuacao < 21;
  carla.estrategia = () => false;
  for (const j of [ana, bruno, carla]) await conectar(j, salaId);

  // ---------------- Rodada 1 ----------------
  console.log('\n> Rodada 1');
  await esperarAte(() => ana.estado?.fase === 'apostas', 'fase de apostas');
  await emitir(ana, 'rodada:apostar', { valor: 100 });
  await emitir(bruno, 'rodada:apostar', { valor: 50 });
  await emitir(carla, 'rodada:apostar', { valor: 30 });
  await esperarAte(() => ['jogando', 'dealer', 'resultado'].includes(ana.estado?.fase), 'rodada 1 começar');
  const rodada1 = ana.estado.rodadaId;

  const apostaDurante = await emitir(carla, 'rodada:apostar', { valor: 20 });
  verificar(apostaDurante.ok === false, `aposta durante a rodada é recusada ("${apostaDurante.msg}")`);

  console.log('  Dani entra na sala no meio da rodada');
  await requisitar('POST', `/sala/${salaId}/entrar`, null, dani.cookie);
  await conectar(dani, salaId);
  verificar(Boolean(participante(dani)) && !meu(dani), 'Dani aparece na sala, mas fora da rodada atual');
  verificar(participante(dani)?.naRodada === false, 'Dani marcado como "naRodada: false"');

  await esperarAte(() => meu(bruno)?.daVez || ana.estado.fase !== 'jogando', 'vez do Bruno');
  if (meu(bruno)?.daVez) {
    console.log('  Bruno sai da sala na própria vez');
    const saida = await requisitar('POST', `/sala/${salaId}/sair`, null, bruno.cookie);
    verificar(saida.status === 200, 'Bruno saiu da sala (200)');
    await esperarAte(() => !meu(bruno, ana.estado)?.daVez, 'passar a vez do Bruno', 5000);
    const brunoNaMesa = meu(bruno, ana.estado);
    verificar(brunoNaMesa?.saiu === true && brunoNaMesa.status === 'Parou', 'Bruno ficou como "saiu" e "Parou", e a vez passou');
    verificar(!participante(bruno, ana.estado), 'Bruno não aparece mais entre os participantes');
  } else {
    verificar(false, 'a vez do Bruno não chegou (rodada terminou antes)');
  }

  await esperarAte(() => ana.estado.fase === 'resultado' && ana.estado.rodadaId === rodada1, 'resultado da rodada 1', 60000);
  const final1 = ana.estado;
  console.log(`  dealer ${final1.dealer.pontuacao} (${final1.dealer.status}) | ` +
    final1.jogadores.map((j) => `${j.nome}: ${j.pontuacao} ${j.status} ${j.resultado.pagamento}`).join(' | '));
  const anaFinal = meu(ana, final1);
  verificar(anaFinal.pontuacao >= 21, `Ana pediu carta até 21 ou estourar (${anaFinal.pontuacao})`);
  if (anaFinal.pontuacao > 21) verificar(anaFinal.status === 'Estourou' && anaFinal.resultado.pagamento === 0, 'Ana estourou e não recebeu nada');

  const [parBruno] = await db.ExecutaComando(
    'select p.par_saldo, p.par_dtsaida from tb_participante p where p.sal_id = ? and p.usu_id = ?', [salaId, bruno.id]);
  const brunoFinal = meu(bruno, final1);
  verificar(parBruno.par_dtsaida !== null, 'tb_participante do Bruno com par_dtsaida preenchida');
  verificar(Number(parBruno.par_saldo) === 1000 - 50 + brunoFinal.resultado.pagamento,
    `aposta do Bruno foi resolvida mesmo após sair (saldo ${parBruno.par_saldo})`);

  // ---------------- Rodada 2 ----------------
  console.log('\n> Rodada 2: Carla fica com saldo 10; Ana vai recarregar a página na vez dela');
  await db.ExecutaComando('update tb_participante set par_saldo = 10 where sal_id = ? and usu_id = ? and par_dtsaida is null', [salaId, carla.id]);
  ana.pausado = true;
  await esperarAte(() => ana.estado.fase === 'apostas', 'apostas da rodada 2', 30000);
  // o estado pode ter sido gerado antes da mudança de saldo; espera um estado que já reflita o saldo 10
  await emitir(carla, 'sala:entrar', { salaId });
  verificar(participante(carla)?.podeJogar === false, 'Carla (saldo 10) aparece como "não pode jogar"');
  const apostaSemSaldo = await emitir(carla, 'rodada:apostar', { valor: 10 });
  verificar(apostaSemSaldo.ok === false, `Carla não consegue apostar ("${apostaSemSaldo.msg}")`);

  dani.estrategia = (eu) => (eu.podeDobrar ? 'dobrar' : false); // Dani dobra na primeira decisão
  await emitir(ana, 'rodada:apostar', { valor: 40 });
  const inicioAposta = Date.now();
  await emitir(dani, 'rodada:apostar', { valor: 25 });
  await esperarAte(() => ana.estado.fase === 'jogando', 'rodada 2 começar');
  verificar(Date.now() - inicioAposta < 2000, 'rodada começou logo após Ana e Dani apostarem (Carla sem saldo não trava a mesa)');
  verificar(Boolean(meu(dani)) && !meu(carla), 'Dani (entrou no meio da rodada 1) joga a rodada 2; Carla fica de fora');

  await esperarAte(() => meu(ana)?.daVez || ana.estado.fase !== 'jogando', 'vez da Ana');
  if (meu(ana)?.daVez) {
    const cartasAntes = meu(ana).cartas.length;
    console.log('  Ana "recarrega a página" (fecha o socket e conecta de novo)');
    ana.socket.close();
    ana.estado = null;
    await conectar(ana, salaId);
    verificar(meu(ana)?.daVez === true && meu(ana).cartas.length === cartasAntes, 'depois de reconectar, continua sendo a vez da Ana, com as mesmas cartas');
    const parada = await emitir(ana, 'turno:parar');
    verificar(parada.ok === true, 'Ana consegue jogar (parar) depois de reconectar');
  } else if (meu(ana)?.blackjackNatural) {
    console.log('  (Ana fez blackjack natural e não teve vez: teste de reconexão pulado nesta execução)');
  } else {
    verificar(false, 'a vez da Ana não chegou');
  }

  await esperarAte(() => ana.estado.fase === 'resultado' && ana.estado.rodadaId !== rodada1, 'resultado da rodada 2', 60000);
  const final2 = ana.estado;
  console.log(`  dealer ${final2.dealer.pontuacao} (${final2.dealer.status}) | ` +
    final2.jogadores.map((j) => `${j.nome}: ${j.pontuacao} ${j.status} ${j.resultado.pagamento}`).join(' | '));
  verificar(final2.jogadores.length === 2, 'rodada 2 teve exatamente 2 jogadores (Ana e Dani)');

  const daniFinal = meu(dani, final2);
  if (daniFinal.blackjackNatural) {
    console.log('  (Dani fez blackjack natural e não podia dobrar: teste de dobrar pulado nesta execução)');
  } else {
    verificar(daniFinal.dobrou === true && daniFinal.aposta === 50 && daniFinal.cartas.length === 3,
      `Dani dobrou: aposta 25 -> ${daniFinal.aposta}, recebeu 1 carta (${daniFinal.cartas.length} cartas) e parou`);
    const apostasDani = await db.ExecutaComando(
      'select apo_valor from tb_aposta a inner join tb_participante p on p.par_id = a.par_id where a.rod_id = ? and p.usu_id = ?',
      [final2.rodadaId, dani.id]);
    verificar(apostasDani.length === 2 && apostasDani.every((a) => Number(a.apo_valor) === 25), 'tb_aposta: duas apostas de 25 da Dani (a original e a dobra)');
    const [parDani] = await db.ExecutaComando('select par_saldo from tb_participante where sal_id = ? and usu_id = ? and par_dtsaida is null', [salaId, dani.id]);
    verificar(Number(parDani.par_saldo) === 1000 - 50 + daniFinal.resultado.pagamento, `saldo da Dani ${parDani.par_saldo} = 1000 - 50 + ${daniFinal.resultado.pagamento}`);
  }
  const historico = await requisitar('GET', `/sala/${salaId}/rodadas`, null, ana.cookie);
  verificar(historico.status === 200 && historico.corpo.length === 2 && historico.corpo[0].dealer && historico.corpo[0].jogadores.length === 2,
    'GET /sala/:id/rodadas traz as 2 rodadas com dealer e jogadores');

  for (const j of [ana, bruno, carla, dani]) j.socket.close();
} catch (erro) {
  console.log('ERRO:', erro.message);
  falhas.push(erro.message);
} finally {
  if (salaId) {
    const rodadas = `(select rod_id from tb_rodada where sal_id = ${Number(salaId)})`;
    for (const tabela of ['tb_carta', 'tb_turno', 'tb_aposta']) await db.ExecutaComando(`delete from ${tabela} where rod_id in ${rodadas}`);
    await db.ExecutaComando('delete from tb_rodada where sal_id = ?', [salaId]);
    await db.ExecutaComando('delete from tb_participante where sal_id = ?', [salaId]);
    await db.ExecutaComando('delete from tb_sala where sal_id = ?', [salaId]);
  }
  await db.ExecutaComando('delete from tb_usuario where usu_email like ?', [`%.${SUFIXO}@fipp21.test`]);
  console.log(falhas.length === 0 ? '\nCASOS DIFÍCEIS OK' : `\n${falhas.length} FALHA(S):\n- ${falhas.join('\n- ')}`);
  process.exit(falhas.length === 0 ? 0 : 1);
}
