import mesas, { ErroJogo } from '../controllers/mesaController.js';
import AutenticacaoMiddleware, { NOME_COOKIE } from '../middlewares/autenticacaoMiddleware.js';
import ParticipanteRepository from '../repositories/participanteRepository.js';

// Reações rápidas permitidas na mesa (lista fechada: nada de texto livre).
export const REACOES = ['👏', '😮', '😂', '😬', '🔥', '🍀'];
const INTERVALO_REACAO_MS = 1000;

function lerCookie(cabecalho, nome) {
  for (const parte of String(cabecalho ?? '').split(';')) {
    const [chave, ...valor] = parte.trim().split('=');
    if (chave === nome) return decodeURIComponent(valor.join('='));
  }
  return null;
}

// Eventos do jogo (Socket.IO)
//
// Cliente -> servidor (todos aceitam um callback de confirmação: { ok, msg })
//   sala:entrar     { salaId }   passa a acompanhar a mesa (precisa ser participante ativo)
//   rodada:apostar  { valor }    aposta na fase de apostas (ou abre a fase, se a mesa está aguardando)
//   turno:pedir                  pede carta (Hit) na sua vez
//   turno:parar                  para (Stand) na sua vez
//   turno:dobrar                 dobra a aposta, recebe 1 carta e para (regra extra)
//   rodada:proxima               "Próxima rodada" no resultado: quando todos pedem, a próxima começa na hora
//   mesa:reagir     { emoji }    reação rápida (um dos REACOES), no máximo 1 por segundo
//
// Servidor -> clientes da sala
//   mesa:estado     estado completo da mesa (fase, prazo, jogadores, cartas, dealer, saldos)
//   mesa:evento     { texto }    mensagens do que aconteceu (para o histórico da mesa)
//   mesa:historico  [{ texto }]  últimos acontecimentos, enviado a quem acabou de entrar/reconectar
//   mesa:reacao     { usuarioId, emoji }  reação de um jogador
//   erro            { msg }      só para quem tentou uma ação inválida
export default function configurarSockets(io) {
  mesas.configurar(io);
  const auth = new AutenticacaoMiddleware();

  // Autenticação: o mesmo cookie JWT httpOnly usado pela API REST.
  io.use(async (socket, next) => {
    const usuario = await auth.obterUsuarioPorToken(lerCookie(socket.handshake.headers.cookie, NOME_COOKIE));
    if (!usuario) return next(new Error('nao-autenticado'));
    socket.data.usuario = usuario;
    return next();
  });

  io.on('connection', (socket) => {
    const usuario = socket.data.usuario;

    // Executa o handler e responde pelo callback; sem callback, erros vão no evento "erro".
    const tratar = (handler) => async (dados, callback) => {
      if (typeof dados === 'function') [dados, callback] = [{}, dados];
      try {
        await handler(dados ?? {});
        if (typeof callback === 'function') callback({ ok: true });
      } catch (erro) {
        const msg = erro instanceof ErroJogo ? erro.message : 'Erro interno no servidor!';
        if (!(erro instanceof ErroJogo)) console.log(erro);
        if (typeof callback === 'function') callback({ ok: false, msg });
        else socket.emit('erro', { msg });
      }
    };

    socket.on('sala:entrar', tratar(async ({ salaId }) => {
      const id = Number(salaId);
      if (!Number.isInteger(id) || id <= 0) throw new ErroJogo('Sala inválida.');

      const participante = await new ParticipanteRepository().obterAtivo(id, usuario.id);
      if (!participante) throw new ErroJogo('Você não está nesta sala. Entre pelo código primeiro.');

      if (socket.data.salaId && socket.data.salaId !== id) {
        socket.leave(mesas.nomeSala(socket.data.salaId));
        mesas.desconectar(socket.data.salaId, usuario.id);
      }
      if (socket.data.salaId !== id) {
        socket.join(mesas.nomeSala(id));
        socket.data.salaId = id;
        mesas.conectar(id, usuario.id);
      }
      socket.emit('mesa:historico', mesas.obter(id).historico);
      socket.emit('mesa:estado', await mesas.estado(id));
    }));

    socket.on('rodada:apostar', tratar(({ valor }) =>
      mesas.acao(socket.data.salaId, (mesa) => mesa.apostar(usuario.id, Number(valor)))));

    socket.on('turno:pedir', tratar(() =>
      mesas.acao(socket.data.salaId, (mesa) => mesa.pedir(usuario.id))));

    socket.on('turno:parar', tratar(() =>
      mesas.acao(socket.data.salaId, (mesa) => mesa.parar(usuario.id))));

    socket.on('turno:dobrar', tratar(() =>
      mesas.acao(socket.data.salaId, (mesa) => mesa.dobrar(usuario.id))));

    socket.on('rodada:proxima', tratar(() =>
      mesas.acao(socket.data.salaId, (mesa) => mesa.proximaRodada(usuario.id))));

    socket.on('mesa:reagir', tratar(({ emoji }) => {
      if (!socket.data.salaId) throw new ErroJogo('Entre em uma sala primeiro.');
      if (!REACOES.includes(emoji)) throw new ErroJogo('Reação inválida.');
      const agora = Date.now();
      if (agora - (socket.data.ultimaReacao ?? 0) < INTERVALO_REACAO_MS) return;
      socket.data.ultimaReacao = agora;
      io.to(mesas.nomeSala(socket.data.salaId)).emit('mesa:reacao', { usuarioId: usuario.id, emoji, id: `${usuario.id}-${agora}` });
    }));

    socket.on('disconnect', () => {
      if (socket.data.salaId) mesas.desconectar(socket.data.salaId, usuario.id);
    });
  });
}
