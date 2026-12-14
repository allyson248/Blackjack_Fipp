import Database from '../database/database.js';
import ParticipanteEntity, { SALDO_INICIAL } from '../entities/participanteEntity.js';
import SalaEntity from '../entities/salaEntity.js';
import ParticipanteRepository from '../repositories/participanteRepository.js';
import RodadaRepository from '../repositories/rodadaRepository.js';
import SalaRepository from '../repositories/salaRepository.js';
import mesas from './mesaController.js';

// Aceita "12" ou "#12" (o código exibido para o usuário é o id da sala).
function lerCodigoSala(valor) {
  const id = Number(String(valor ?? '').trim().replace(/^#/, ''));
  return Number.isInteger(id) && id > 0 ? id : null;
}

export default class SalaController {
  #repoSala;
  #repoParticipante;

  constructor() {
    this.#repoSala = new SalaRepository();
    this.#repoParticipante = new ParticipanteRepository();
  }

  // Cria a sala e já coloca o criador como participante (saldo inicial 1000), na mesma transação.
  async criar(req, res) {
    try {
      const { nome } = req.body ?? {};
      const sala = new SalaEntity(0, nome, req.usuario);
      const erros = sala.validar();
      if (erros.length > 0) return res.status(400).json({ msg: erros.join(' ') });

      const participante = await Database.transacao(async (banco) => {
        if (!(await new SalaRepository(banco).criar(sala))) throw new Error('Erro ao inserir sala no banco de dados');
        const novo = new ParticipanteEntity(0, null, null, null, SALDO_INICIAL, sala.id, req.usuario);
        if (!(await new ParticipanteRepository(banco).inserir(novo))) throw new Error('Erro ao inserir participante');
        return novo;
      });

      return res.status(201).json({
        sala: await this.#repoSala.obterPorId(sala.id),
        participante: await this.#repoParticipante.obterPorId(participante.id)
      });
    } catch (ex) {
      console.log(ex);
      return res.status(500).json({ msg: 'Erro interno no servidor!' });
    }
  }

  async listar(req, res) {
    try {
      const lista = await this.#repoSala.listarDoUsuario(req.usuario.id);
      const ativos = await this.#repoParticipante.listarAtivosDasSalas(lista.map(({ sala }) => sala.id));
      return res.status(200).json(lista.map(({ sala, estouNaSala }) => ({
        ...sala.toJSON(),
        estouNaSala,
        // quem está sentado agora (para o saguão mostrar os avatares)
        naMesa: ativos.filter((p) => p.salaId === sala.id).map((p) => ({ usuarioId: p.usuario.id, nome: p.usuario.nome }))
      })));
    } catch (ex) {
      console.log(ex);
      return res.status(500).json({ msg: 'Erro interno no servidor!' });
    }
  }

  // Detalhes da sala, participantes ativos e a participação do usuário logado (null se não está na sala).
  async obter(req, res) {
    try {
      const id = lerCodigoSala(req.params.id);
      if (!id) return res.status(400).json({ msg: 'Código de sala inválido!' });

      const sala = await this.#repoSala.obterPorId(id);
      if (!sala) return res.status(404).json({ msg: 'Sala não encontrada!' });

      sala.participantes = await this.#repoParticipante.listarAtivos(id);
      const meuParticipante = sala.participantes.find((p) => p.usuario.id === req.usuario.id) ?? null;
      return res.status(200).json({ sala, meuParticipante });
    } catch (ex) {
      console.log(ex);
      return res.status(500).json({ msg: 'Erro interno no servidor!' });
    }
  }

  // Entrar pelo código. Se já está na sala, apenas retorna a participação atual.
  // Quem saiu e volta entra como novo participante, com saldo inicial de 1000.
  async entrar(req, res) {
    try {
      const id = lerCodigoSala(req.params.id);
      if (!id) return res.status(400).json({ msg: 'Código de sala inválido!' });

      const resultado = await Database.transacao(async (banco) => {
        const repoParticipante = new ParticipanteRepository(banco);
        if (!(await new SalaRepository(banco).bloquear(id))) return null;

        const atual = await repoParticipante.obterAtivo(id, req.usuario.id);
        if (atual) return { participante: atual, novo: false };

        const novo = new ParticipanteEntity(0, null, null, null, SALDO_INICIAL, id, req.usuario);
        if (!(await repoParticipante.inserir(novo))) throw new Error('Erro ao inserir participante');
        return { participante: await repoParticipante.obterPorId(novo.id), novo: true };
      });

      if (!resultado) return res.status(404).json({ msg: 'Sala não encontrada! Confira o código.' });
      if (resultado.novo) mesas.emitirEstado(id); // jogadores na mesa veem o novo participante

      return res.status(resultado.novo ? 201 : 200).json({
        sala: await this.#repoSala.obterPorId(id),
        participante: resultado.participante
      });
    } catch (ex) {
      console.log(ex);
      return res.status(500).json({ msg: 'Erro interno no servidor!' });
    }
  }

  // Últimas rodadas encerradas da sala (histórico do placar).
  async rodadas(req, res) {
    try {
      const id = lerCodigoSala(req.params.id);
      if (!id) return res.status(400).json({ msg: 'Código de sala inválido!' });
      if (!(await this.#repoSala.obterPorId(id))) return res.status(404).json({ msg: 'Sala não encontrada!' });
      return res.status(200).json(await new RodadaRepository().listarHistorico(id, 8));
    } catch (ex) {
      console.log(ex);
      return res.status(500).json({ msg: 'Erro interno no servidor!' });
    }
  }

  // Estado atual da mesa (o mesmo enviado pelo WebSocket no evento mesa:estado).
  async estado(req, res) {
    try {
      const id = lerCodigoSala(req.params.id);
      if (!id) return res.status(400).json({ msg: 'Código de sala inválido!' });
      if (!(await this.#repoSala.obterPorId(id))) return res.status(404).json({ msg: 'Sala não encontrada!' });
      return res.status(200).json(await mesas.estado(id));
    } catch (ex) {
      console.log(ex);
      return res.status(500).json({ msg: 'Erro interno no servidor!' });
    }
  }

  async sair(req, res) {
    try {
      const id = lerCodigoSala(req.params.id);
      if (!id) return res.status(400).json({ msg: 'Código de sala inválido!' });

      const participante = await this.#repoParticipante.obterAtivo(id, req.usuario.id);
      if (!participante) return res.status(400).json({ msg: 'Você não está nesta sala!' });

      await this.#repoParticipante.registrarSaida(participante.id);
      await mesas.aoSair(id, participante.id, req.usuario.id);
      return res.status(200).json({ msg: 'Você saiu da sala!' });
    } catch (ex) {
      console.log(ex);
      return res.status(500).json({ msg: 'Erro interno no servidor!' });
    }
  }
}
