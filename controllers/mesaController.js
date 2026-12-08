import Database from '../database/database.js';
import ApostaEntity from '../entities/apostaEntity.js';
import MaoEntity, { LIMITE } from '../entities/maoEntity.js';
import RodadaEntity from '../entities/rodadaEntity.js';
import TurnoEntity from '../entities/turnoEntity.js';
import { dealerDevePedir, podeDobrar, podeJogar, resolverMao, STATUS, validarAposta } from '../entities/regras21.js';
import ApostaRepository from '../repositories/apostaRepository.js';
import BaralhoRepository from '../repositories/baralhoRepository.js';
import CartaRepository from '../repositories/cartaRepository.js';
import ParticipanteRepository from '../repositories/participanteRepository.js';
import RodadaRepository from '../repositories/rodadaRepository.js';
import TurnoRepository from '../repositories/turnoRepository.js';

// Tempos do jogo (ms). Podem ser alterados no .env, ex.: para testes mais rápidos.
const tempo = (nome, padrao) => Number(process.env[nome]) || padrao;
export const TEMPOS = Object.freeze({
  apostas: tempo('TEMPO_APOSTAS_MS', 30000),     // fase de apostas
  vez: tempo('TEMPO_VEZ_MS', 30000),             // decisão de cada jogador (esgotou = parar)
  resultado: tempo('TEMPO_RESULTADO_MS', 6000),  // exibição do resultado antes da próxima rodada
  cartaDealer: tempo('TEMPO_CARTA_DEALER_MS', 900), // intervalo entre as cartas do dealer (animação)
  // Só um jogador contra o dealer: ninguém precisa acompanhar os outros, então a mesa anda mais rápido.
  resultadoSolo: tempo('TEMPO_RESULTADO_SOLO_MS', 4000),
  cartaDealerSolo: tempo('TEMPO_CARTA_DEALER_SOLO_MS', 550)
});

export const FASES = Object.freeze({
  AGUARDANDO: 'aguardando', // ninguém apostou ainda / sem jogadores
  APOSTAS: 'apostas',
  JOGANDO: 'jogando',       // turnos dos jogadores
  DEALER: 'dealer',
  RESULTADO: 'resultado'
});

// Erro de regra do jogo: a mensagem vai para o jogador que tentou a ação.
export class ErroJogo extends Error {}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Estado de uma sala. A fonte da verdade é o banco; aqui fica o andamento da rodada
// (fase, de quem é a vez, timers). As ações passam por uma fila e são executadas uma de cada vez.
class Mesa {
  salaId;
  fase = FASES.AGUARDANDO;
  prazo = null;          // timestamp do fim da fase/vez atual
  apostas = new Map();   // participanteId -> { valor, participante } (fase de apostas)
  rodada = null;         // RodadaEntity da rodada atual
  jogadores = [];        // participantes da rodada, na ordem de jogada
  dealer = null;         // { turno, mao, revelado }
  vez = -1;              // índice em jogadores de quem está jogando
  historico = [];        // últimos acontecimentos (enviados a quem entra ou recarrega a página)
  prontos = new Set();   // usuarioId de quem clicou em "Próxima rodada" na fase de resultado
  tempoResultado = TEMPOS.resultado;

  #ctrl;
  #timer = null;
  #fila = Promise.resolve();

  constructor(salaId, ctrl) {
    this.salaId = salaId;
    this.#ctrl = ctrl;
  }

  // Enfileira uma ação: nunca duas ações da mesma sala rodam ao mesmo tempo.
  executar(fn) {
    const promessa = this.#fila.then(fn);
    this.#fila = promessa.catch(() => {});
    return promessa;
  }

  get jogadorDaVez() {
    return this.fase === FASES.JOGANDO ? this.jogadores[this.vez] ?? null : null;
  }

  #agendar(ms, fn) {
    this.#cancelarTimer();
    this.prazo = Date.now() + ms;
    this.#timer = setTimeout(() => {
      this.executar(fn).catch((erro) => this.executar(() => this.#falha(erro)).catch((e) => console.log(e)));
    }, ms);
  }

  #cancelarTimer() {
    clearTimeout(this.#timer);
    this.#timer = null;
    this.prazo = null;
  }

  #evento(texto) {
    this.#ctrl.evento(this.salaId, texto);
  }

  async #emitir() {
    await this.#ctrl.emitirEstado(this.salaId);
  }

  async #participantesAtivos() {
    return await new ParticipanteRepository().listarAtivos(this.salaId);
  }

  // Quem pode participar da próxima rodada: está na sala, com a página aberta e saldo > 10.
  async #elegiveis() {
    const conectados = this.#ctrl.conectados(this.salaId);
    return (await this.#participantesAtivos()).filter((p) => podeJogar(p.saldo) && conectados.has(p.usuario.id));
  }

  // ---------- Fase de apostas ----------

  async verificarInicio() {
    if (this.fase !== FASES.AGUARDANDO) return;
    if ((await this.#elegiveis()).length > 0) await this.#abrirApostas();
  }

  async #abrirApostas() {
    this.fase = FASES.APOSTAS;
    this.apostas.clear();
    this.rodada = null;
    this.jogadores = [];
    this.dealer = null;
    this.vez = -1;
    this.#agendar(TEMPOS.apostas, () => this.#fecharApostas());
    this.#evento('Apostas abertas! Façam suas apostas.');
    await this.#emitir();
  }

  async apostar(usuarioId, valor) {
    if (this.fase !== FASES.AGUARDANDO && this.fase !== FASES.APOSTAS)
      throw new ErroJogo('Rodada em andamento: aguarde a próxima para apostar.');

    const participante = await new ParticipanteRepository().obterAtivo(this.salaId, usuarioId);
    if (!participante) throw new ErroJogo('Você não está nesta sala.');
    const erro = validarAposta(valor, participante.saldo);
    if (erro) throw new ErroJogo(erro);

    if (this.fase === FASES.AGUARDANDO) await this.#abrirApostas();
    this.apostas.set(participante.id, { valor, participante });
    this.#evento(`${participante.usuario.nome} apostou ${valor}.`);

    // Todos apostaram: a rodada começa logo em seguida, na fila da mesa. A aposta é confirmada
    // na hora, sem esperar a Deck of Cards API (que pode demorar alguns segundos).
    if (await this.#todosApostaram()) this.#agendar(0, () => this.#fecharApostas());
    await this.#emitir();
  }

  async #todosApostaram() {
    const elegiveis = await this.#elegiveis();
    return elegiveis.length > 0 && elegiveis.every((p) => this.apostas.has(p.id));
  }

  // Fecha as apostas: baralho novo, distribuição e gravação da rodada (uma transação).
  async #fecharApostas() {
    if (this.fase !== FASES.APOSTAS) return; // já foi fechada (ex.: timer e saída de jogador ao mesmo tempo)
    this.#cancelarTimer();
    const idsAtivos = new Set((await this.#participantesAtivos()).map((p) => p.id));
    const apostas = [...this.apostas.values()]
      .filter((a) => idsAtivos.has(a.participante.id))
      .sort((a, b) => a.participante.ordem - b.participante.ordem);

    if (apostas.length === 0) {
      this.fase = FASES.AGUARDANDO;
      this.#evento('Ninguém apostou. Faça uma aposta para começar a próxima rodada.');
      await this.#emitir();
      return;
    }

    this.fase = FASES.JOGANDO; // bloqueia novas apostas enquanto distribui
    let baralho;
    let cartas;
    try {
      const repoBaralho = new BaralhoRepository();
      baralho = await repoBaralho.criarBaralho();
      cartas = (await repoBaralho.comprarCartas(baralho.codigo, apostas.length * 2 + 2)).cartas;
    } catch (erro) {
      console.log(erro);
      // Nada foi descontado ainda: as apostas são descartadas para que todos possam apostar de novo
      // (sem isso a tela ficava em "aposta na mesa, aguardando…" para sempre).
      this.apostas.clear();
      this.fase = FASES.AGUARDANDO;
      this.#evento('A Deck of Cards API não respondeu e a rodada não começou. Nenhuma ficha foi descontada: apostem novamente.');
      await this.#emitir();
      return;
    }

    // Ordem da distribuição: 1ª carta de cada jogador, carta visível do dealer,
    // 2ª carta de cada jogador e, por fim, a carta oculta do dealer.
    const n = apostas.length;
    const maos = apostas.map((_, i) => [cartas[i], cartas[n + 1 + i]]);
    const cartasDealer = [cartas[n], cartas[2 * n + 1]];
    cartasDealer[1].visivel = 'N';

    let estado;
    try {
      estado = await Database.transacao(async (banco) => {
        const repoParticipante = new ParticipanteRepository(banco);
        const repoTurno = new TurnoRepository(banco);
        const repoCarta = new CartaRepository(banco);
        const repoAposta = new ApostaRepository(banco);

        const rodada = new RodadaEntity(0, baralho.codigo, null, null, this.salaId);
        if (!(await new RodadaRepository(banco).criar(rodada))) throw new Error('Erro ao criar rodada');

        const jogadores = [];
        for (let i = 0; i < n; i++) {
          const { valor, participante } = apostas[i];
          // Desconta a aposta; se o jogador saiu nesse meio-tempo, ele fica fora da rodada.
          if (!(await repoParticipante.debitar(participante.id, valor))) continue;
          await repoAposta.inserir(new ApostaEntity(0, valor, participante.id, rodada.id));

          const mao = new MaoEntity();
          maos[i].forEach((carta, idx) => {
            carta.ordem = idx + 1;
            carta.participanteId = participante.id;
            carta.rodadaId = rodada.id;
            mao.adicionar(carta);
          });
          // Blackjack natural encerra o turno do jogador na hora.
          const status = mao.blackjackNatural ? STATUS.PAROU : STATUS.JOGANDO;
          const turno = new TurnoEntity(0, mao.pontuacao, status, participante.id, rodada.id);
          await repoTurno.inserir(turno);
          for (const carta of mao.cartas) await repoCarta.inserir(carta);

          jogadores.push({
            participanteId: participante.id,
            usuarioId: participante.usuario.id,
            nome: participante.usuario.nome,
            aposta: valor,
            turno,
            mao,
            saiu: false,
            dobrou: false,
            resultado: null
          });
        }
        if (jogadores.length === 0) throw new ErroJogo('Nenhuma aposta pôde ser confirmada.');

        // Dealer: tb_turno e tb_carta com par_id = NULL.
        const maoDealer = new MaoEntity();
        cartasDealer.forEach((carta, idx) => {
          carta.ordem = idx + 1;
          carta.participanteId = null;
          carta.rodadaId = rodada.id;
          maoDealer.adicionar(carta);
        });
        const turnoDealer = new TurnoEntity(0, maoDealer.pontuacao, STATUS.JOGANDO, null, rodada.id);
        await repoTurno.inserir(turnoDealer);
        for (const carta of maoDealer.cartas) await repoCarta.inserir(carta);

        return { rodada, jogadores, dealer: { turno: turnoDealer, mao: maoDealer, revelado: false } };
      });
    } catch (erro) {
      if (!(erro instanceof ErroJogo)) console.log(erro);
      this.apostas.clear(); // a transação foi desfeita: ninguém perdeu fichas
      this.fase = FASES.AGUARDANDO;
      this.#evento('Não foi possível iniciar a rodada. Nenhuma ficha foi descontada: apostem novamente.');
      await this.#emitir();
      return;
    }

    this.rodada = estado.rodada;
    this.jogadores = estado.jogadores;
    this.dealer = estado.dealer;
    this.apostas.clear();
    this.vez = -1;
    this.#evento(`Rodada #${this.rodada.id} começou com ${this.jogadores.length} jogador(es). Cartas distribuídas!`);
    for (const j of this.jogadores) if (j.mao.blackjackNatural) this.#evento(`${j.nome} fez BLACKJACK!`);
    await this.#proximaVez();
  }

  // ---------- Turnos dos jogadores ----------

  // Passa a vez para o primeiro jogador (na ordem) que ainda está jogando; se não houver, joga o dealer.
  async #proximaVez() {
    const indice = this.jogadores.findIndex((j) => j.turno.status === STATUS.JOGANDO);
    if (indice >= 0) {
      this.vez = indice;
      const jogador = this.jogadores[indice];
      this.#agendar(TEMPOS.vez, () => this.#tempoEsgotado(jogador));
      this.#evento(`Vez de ${jogador.nome}.`);
      await this.#emitir();
      return;
    }
    this.vez = -1;
    await this.#turnoDealer();
  }

  #jogadorDaVezDo(usuarioId) {
    if (this.fase !== FASES.JOGANDO) throw new ErroJogo('Não há turno de jogador em andamento.');
    const jogador = this.jogadorDaVez;
    if (!jogador || jogador.usuarioId !== usuarioId) throw new ErroJogo('Não é a sua vez!');
    return jogador;
  }

  async pedir(usuarioId) {
    const jogador = this.#jogadorDaVezDo(usuarioId);
    const { cartas: [carta] } = await new BaralhoRepository().comprarCartas(this.rodada.codigoBaralho, 1);
    carta.ordem = jogador.mao.cartas.length + 1;
    carta.participanteId = jogador.participanteId;
    carta.rodadaId = this.rodada.id;
    jogador.mao.adicionar(carta);

    const pontos = jogador.mao.pontuacao;
    jogador.turno.somaCartas = pontos;
    if (jogador.mao.estourou) jogador.turno.status = STATUS.ESTOUROU;
    else if (pontos === LIMITE) jogador.turno.status = STATUS.PAROU; // 21: não há o que melhorar

    await Database.transacao(async (banco) => {
      await new CartaRepository(banco).inserir(carta);
      await new TurnoRepository(banco).atualizar(jogador.turno);
    });

    if (jogador.turno.status === STATUS.ESTOUROU) this.#evento(`${jogador.nome} pediu carta e ESTOUROU com ${pontos}!`);
    else this.#evento(`${jogador.nome} pediu carta: ${pontos} pontos.`);

    if (jogador.turno.status !== STATUS.JOGANDO) {
      await this.#proximaVez();
    } else {
      this.#agendar(TEMPOS.vez, () => this.#tempoEsgotado(jogador)); // novo prazo para a próxima decisão
      await this.#emitir();
    }
  }

  // Dobrar (regra extra): desconta uma segunda aposta igual à primeira (nova linha em tb_aposta),
  // compra exatamente 1 carta e encerra a vez do jogador.
  async dobrar(usuarioId) {
    const jogador = this.#jogadorDaVezDo(usuarioId);
    const participante = await new ParticipanteRepository().obterPorId(jogador.participanteId);
    if (!podeDobrar(jogador.mao, jogador.aposta, participante?.saldo ?? 0))
      throw new ErroJogo('Só dá para dobrar na primeira decisão, com saldo para cobrir a aposta.');

    const { cartas: [carta] } = await new BaralhoRepository().comprarCartas(this.rodada.codigoBaralho, 1);
    carta.ordem = jogador.mao.cartas.length + 1;
    carta.participanteId = jogador.participanteId;
    carta.rodadaId = this.rodada.id;

    const valorExtra = jogador.aposta;
    await Database.transacao(async (banco) => {
      if (!(await new ParticipanteRepository(banco).debitar(jogador.participanteId, valorExtra)))
        throw new ErroJogo('Saldo insuficiente para dobrar.');
      await new ApostaRepository(banco).inserir(new ApostaEntity(0, valorExtra, jogador.participanteId, this.rodada.id));
      jogador.mao.adicionar(carta);
      jogador.turno.somaCartas = jogador.mao.pontuacao;
      jogador.turno.status = jogador.mao.estourou ? STATUS.ESTOUROU : STATUS.PAROU;
      await new CartaRepository(banco).inserir(carta);
      await new TurnoRepository(banco).atualizar(jogador.turno);
    });
    jogador.aposta += valorExtra;
    jogador.dobrou = true;

    const pontos = jogador.mao.pontuacao;
    this.#evento(jogador.mao.estourou
      ? `${jogador.nome} dobrou a aposta para ${jogador.aposta} e ESTOUROU com ${pontos}!`
      : `${jogador.nome} dobrou a aposta para ${jogador.aposta} e ficou com ${pontos}.`);
    await this.#proximaVez();
  }

  async parar(usuarioId) {
    const jogador = this.#jogadorDaVezDo(usuarioId);
    await this.#marcarParou(jogador);
    this.#evento(`${jogador.nome} parou com ${jogador.mao.pontuacao}.`);
    await this.#proximaVez();
  }

  async #marcarParou(jogador) {
    jogador.turno.status = STATUS.PAROU;
    jogador.turno.somaCartas = jogador.mao.pontuacao;
    await new TurnoRepository().atualizar(jogador.turno);
  }

  async #tempoEsgotado(jogador) {
    if (this.jogadorDaVez !== jogador || jogador.turno.status !== STATUS.JOGANDO) return;
    await this.#marcarParou(jogador);
    this.#evento(`Tempo esgotado: ${jogador.nome} parou com ${jogador.mao.pontuacao}.`);
    await this.#proximaVez();
  }

  // ---------- Dealer e resolução ----------

  async #turnoDealer() {
    this.#cancelarTimer();
    this.fase = FASES.DEALER;
    const { mao } = this.dealer;

    await new CartaRepository().revelarDealer(this.rodada.id);
    mao.cartas.forEach((carta) => { carta.visivel = 'S'; });
    this.dealer.revelado = true;
    this.#evento(`Dealer revela a carta oculta: ${mao.pontuacao} pontos.`);
    await this.#emitir();

    const intervalo = this.jogadores.length === 1 ? TEMPOS.cartaDealerSolo : TEMPOS.cartaDealer;
    // Regra fixa: pede com 16 ou menos, para com 17 ou mais.
    while (dealerDevePedir(mao)) {
      await esperar(intervalo);
      const { cartas: [carta] } = await new BaralhoRepository().comprarCartas(this.rodada.codigoBaralho, 1);
      carta.ordem = mao.cartas.length + 1;
      carta.participanteId = null;
      carta.rodadaId = this.rodada.id;
      mao.adicionar(carta);
      await new CartaRepository().inserir(carta);
      this.#evento(`Dealer pediu carta: ${mao.pontuacao} pontos.`);
      await this.#emitir();
    }

    this.dealer.turno.somaCartas = mao.pontuacao;
    this.dealer.turno.status = mao.estourou ? STATUS.ESTOUROU : STATUS.PAROU;
    this.#evento(mao.estourou ? `Dealer ESTOUROU com ${mao.pontuacao}!` : `Dealer parou com ${mao.pontuacao}.`);
    await esperar(intervalo);
    await this.#resolver();
  }

  // Compara cada jogador com o dealer, credita os pagamentos e encerra a rodada (uma transação).
  async #resolver() {
    const resultados = this.jogadores.map((j) => ({ jogador: j, ...resolverMao(j.mao, this.dealer.mao, j.aposta) }));

    await Database.transacao(async (banco) => {
      const repoTurno = new TurnoRepository(banco);
      const repoParticipante = new ParticipanteRepository(banco);
      for (const { jogador, status, pagamento } of resultados) {
        jogador.turno.status = status;
        jogador.turno.somaCartas = jogador.mao.pontuacao;
        await repoTurno.atualizar(jogador.turno);
        if (pagamento > 0) await repoParticipante.creditar(jogador.participanteId, pagamento);
      }
      await repoTurno.atualizar(this.dealer.turno);
      await new RodadaRepository(banco).finalizar(this.rodada.id);
    });
    this.rodada.dtFim = new Date();

    for (const { jogador, status, pagamento } of resultados) {
      jogador.resultado = { status, pagamento, lucro: pagamento - jogador.aposta };
    }
    this.fase = FASES.RESULTADO;
    this.prontos.clear();
    this.tempoResultado = this.jogadores.length === 1 ? TEMPOS.resultadoSolo : TEMPOS.resultado;
    this.#evento(`Rodada #${this.rodada.id} encerrada.`);
    this.#agendar(this.tempoResultado, () => this.#encerrarResultado());
    await this.#emitir();
  }

  // "Próxima rodada": quando todos os jogadores com a mesa aberta pedirem, o resultado termina na hora.
  async proximaRodada(usuarioId) {
    if (this.fase !== FASES.RESULTADO) return;
    this.prontos.add(usuarioId);
    const conectados = this.#ctrl.conectados(this.salaId);
    const naMesa = this.jogadores.filter((j) => !j.saiu && conectados.has(j.usuarioId));
    if (naMesa.every((j) => this.prontos.has(j.usuarioId))) {
      this.#cancelarTimer();
      await this.#encerrarResultado();
    }
  }

  async #encerrarResultado() {
    if (this.fase !== FASES.RESULTADO) return;
    this.fase = FASES.AGUARDANDO;
    this.prazo = null;
    await this.verificarInicio();
    if (this.fase === FASES.AGUARDANDO) await this.#emitir();
  }

  // Falha inesperada no meio da rodada (ex.: Deck of Cards API fora do ar):
  // cancela a rodada e devolve as apostas, para ninguém perder fichas.
  async #falha(erro) {
    console.log(erro);
    if (this.rodada && !this.rodada.dtFim && this.jogadores.length > 0) {
      try {
        await Database.transacao(async (banco) => {
          const repoParticipante = new ParticipanteRepository(banco);
          for (const j of this.jogadores) await repoParticipante.creditar(j.participanteId, j.aposta);
          await new RodadaRepository(banco).finalizar(this.rodada.id);
        });
        this.rodada.dtFim = new Date();
        this.#evento('Ocorreu um erro e a rodada foi cancelada. As apostas foram devolvidas.');
      } catch (erroDevolucao) {
        console.log(erroDevolucao);
      }
    }
    this.#cancelarTimer();
    this.fase = FASES.RESULTADO;
    this.prontos.clear();
    this.tempoResultado = TEMPOS.resultado;
    this.#agendar(TEMPOS.resultado, () => this.#encerrarResultado());
    await this.#emitir();
  }

  // Erros em ações de jogadores que não são de regra também cancelam a rodada com segurança.
  async tratarFalha(erro) {
    await this.#falha(erro);
  }

  // ---------- Entradas e saídas ----------

  // Participante saiu da sala (botão "Sair da sala").
  async aoSair(participanteId) {
    if (this.fase === FASES.APOSTAS) {
      this.apostas.delete(participanteId);
      if (this.apostas.size > 0 && (await this.#todosApostaram())) {
        await this.#fecharApostas();
        return;
      }
    }

    const jogador = this.jogadores.find((j) => j.participanteId === participanteId);
    if (jogador && this.fase === FASES.JOGANDO && !jogador.saiu) {
      jogador.saiu = true;
      if (jogador.turno.status === STATUS.JOGANDO) {
        const eraAVez = this.jogadorDaVez === jogador;
        await this.#marcarParou(jogador);
        this.#evento(`${jogador.nome} saiu da sala e parou com ${jogador.mao.pontuacao}.`);
        if (eraAVez) {
          await this.#proximaVez();
          return;
        }
      }
    } else if (jogador) {
      jogador.saiu = true;
    }
    await this.#emitir();
  }

  // Alguém fechou a página: se todos os que ficaram já apostaram, a rodada começa.
  async aoDesconectar() {
    if (this.fase === FASES.APOSTAS && this.apostas.size > 0 && (await this.#todosApostaram())) {
      await this.#fecharApostas();
      return;
    }
    await this.#emitir();
  }

  // ---------- Estado enviado aos jogadores ----------

  // Nunca inclui a carta oculta do dealer antes da revelação.
  snapshot(participantes) {
    const saldoPorParticipante = new Map(participantes.map((p) => [p.id, p.saldo]));
    const conectados = this.#ctrl.conectados(this.salaId);
    const naRodada = new Set(this.jogadores.map((j) => j.participanteId));
    const dealer = this.dealer;

    return {
      salaId: this.salaId,
      fase: this.fase,
      restanteMs: this.prazo ? Math.max(0, this.prazo - Date.now()) : null,
      tempos: { apostas: TEMPOS.apostas, vez: TEMPOS.vez, resultado: this.tempoResultado },
      rodadaId: this.rodada?.id ?? null,
      vez: this.jogadorDaVez?.participanteId ?? null,
      participantes: participantes.map((p) => ({
        id: p.id,
        usuarioId: p.usuario.id,
        nome: p.usuario.nome,
        ordem: p.ordem,
        saldo: p.saldo,
        conectado: conectados.has(p.usuario.id),
        podeJogar: podeJogar(p.saldo),
        aposta: this.apostas.get(p.id)?.valor ?? null,
        naRodada: naRodada.has(p.id)
      })),
      jogadores: this.jogadores.map((j) => ({
        participanteId: j.participanteId,
        usuarioId: j.usuarioId,
        nome: j.nome,
        aposta: j.aposta,
        cartas: j.mao.cartas.map((c) => c.paraJogadores()),
        pontuacao: j.mao.pontuacao,
        status: j.turno.status,
        blackjackNatural: j.mao.blackjackNatural,
        daVez: this.jogadorDaVez === j,
        saiu: j.saiu,
        resultado: j.resultado,
        dobrou: j.dobrou,
        podeDobrar: this.jogadorDaVez === j && podeDobrar(j.mao, j.aposta, saldoPorParticipante.get(j.participanteId) ?? 0)
      })),
      dealer: dealer
        ? {
            cartas: dealer.mao.cartas.map((c) => c.paraJogadores()),
            pontuacao: dealer.revelado ? dealer.mao.pontuacao : dealer.mao.pontuacaoVisivel,
            revelado: dealer.revelado,
            status: dealer.revelado ? dealer.turno.status : null
          }
        : null
    };
  }
}

// Gerencia as mesas de todas as salas e a comunicação com o Socket.IO.
class MesaController {
  #io = null;
  #mesas = new Map();
  #conexoes = new Map(); // salaId -> Map(usuarioId -> quantidade de abas abertas)

  configurar(io) {
    this.#io = io;
  }

  nomeSala(salaId) {
    return `sala:${salaId}`;
  }

  obter(salaId) {
    if (!this.#mesas.has(salaId)) this.#mesas.set(salaId, new Mesa(salaId, this));
    return this.#mesas.get(salaId);
  }

  conectados(salaId) {
    return new Set(this.#conexoes.get(salaId)?.keys() ?? []);
  }

  // Executa uma ação de jogador na fila da mesa. Erros que não são de regra cancelam a rodada com segurança.
  async acao(salaId, fn) {
    if (!salaId) throw new ErroJogo('Entre em uma sala primeiro.');
    const mesa = this.obter(salaId);
    return await mesa.executar(async () => {
      try {
        return await fn(mesa);
      } catch (erro) {
        if (!(erro instanceof ErroJogo)) await mesa.tratarFalha(erro);
        throw erro;
      }
    });
  }

  conectar(salaId, usuarioId) {
    if (!this.#conexoes.has(salaId)) this.#conexoes.set(salaId, new Map());
    const mapa = this.#conexoes.get(salaId);
    mapa.set(usuarioId, (mapa.get(usuarioId) ?? 0) + 1);
    const mesa = this.obter(salaId);
    mesa.executar(async () => {
      await mesa.verificarInicio();
      await this.emitirEstado(salaId);
    }).catch((erro) => console.log(erro));
  }

  desconectar(salaId, usuarioId) {
    const mapa = this.#conexoes.get(salaId);
    if (!mapa?.has(usuarioId)) return;
    const restantes = mapa.get(usuarioId) - 1;
    if (restantes > 0) {
      mapa.set(usuarioId, restantes);
      return;
    }
    mapa.delete(usuarioId);
    const mesa = this.obter(salaId);
    mesa.executar(() => mesa.aoDesconectar()).catch((erro) => console.log(erro));
  }

  // Chamado pela rota POST /sala/:id/sair: tira o usuário da room do socket e avisa a mesa.
  async aoSair(salaId, participanteId, usuarioId) {
    this.#conexoes.get(salaId)?.delete(usuarioId);
    if (this.#io) {
      for (const socket of await this.#io.in(this.nomeSala(salaId)).fetchSockets()) {
        if (socket.data.usuario?.id === usuarioId) {
          socket.leave(this.nomeSala(salaId));
          socket.data.salaId = null;
        }
      }
    }
    const mesa = this.obter(salaId);
    await mesa.executar(() => mesa.aoSair(participanteId)).catch((erro) => console.log(erro));
  }

  async estado(salaId) {
    const participantes = await new ParticipanteRepository().listarAtivos(salaId);
    return this.obter(salaId).snapshot(participantes);
  }

  async emitirEstado(salaId) {
    if (!this.#io) return;
    try {
      this.#io.to(this.nomeSala(salaId)).emit('mesa:estado', await this.estado(salaId));
    } catch (erro) {
      console.log(erro);
    }
  }

  evento(salaId, texto) {
    const evento = { texto, momento: Date.now() };
    const mesa = this.obter(salaId);
    mesa.historico.push(evento);
    if (mesa.historico.length > 30) mesa.historico.shift();
    this.#io?.to(this.nomeSala(salaId)).emit('mesa:evento', evento);
  }

  // Na inicialização do servidor: rodadas que ficaram abertas (servidor caiu no meio)
  // são encerradas e as apostas devolvidas.
  async recuperarRodadasInterrompidas() {
    const abertas = await new RodadaRepository().listarAbertas();
    for (const rodada of abertas) {
      await Database.transacao(async (banco) => {
        const repoParticipante = new ParticipanteRepository(banco);
        for (const aposta of await new ApostaRepository(banco).listarPorRodada(rodada.id))
          await repoParticipante.creditar(aposta.participanteId, aposta.valor);
        await new RodadaRepository(banco).finalizar(rodada.id);
      });
    }
    if (abertas.length > 0) console.log(`${abertas.length} rodada(s) interrompida(s) encerrada(s) com apostas devolvidas.`);
  }
}

const mesas = new MesaController();
export default mesas;
