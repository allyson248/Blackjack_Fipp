import Database from '../database/database.js';
import ParticipanteEntity from '../entities/participanteEntity.js';

const SELECT_PARTICIPANTE = `
  select p.*, u.usu_nome
    from tb_participante p
    inner join tb_usuario u on u.usu_id = p.usu_id`;

export default class ParticipanteRepository {
  #banco;

  constructor(banco = new Database()) {
    this.#banco = banco;
  }

  // Insere com data de entrada = agora e a próxima ordem da sala.
  async inserir(participante) {
    const sql = `insert into tb_participante (par_dtentrada, par_ordem, par_saldo, sal_id, usu_id)
                 select now(), coalesce(max(par_ordem), 0) + 1, ?, ?, ?
                   from tb_participante where sal_id = ?`;
    const valores = [participante.saldo, participante.salaId, participante.usuario.id, participante.salaId];
    const idGerado = await this.#banco.ExecutaComandoLastInserted(sql, valores);
    if (idGerado) {
      participante.id = idGerado;
      return true;
    }
    return false;
  }

  async obterPorId(id) {
    const rows = await this.#banco.ExecutaComando(`${SELECT_PARTICIPANTE} where p.par_id = ?`, [id]);
    return rows.length > 0 ? ParticipanteEntity.toMap(rows[0]) : null;
  }

  // Participação atual (sem data de saída) do usuário na sala.
  async obterAtivo(salaId, usuarioId) {
    const sql = `${SELECT_PARTICIPANTE} where p.sal_id = ? and p.usu_id = ? and p.par_dtsaida is null`;
    const rows = await this.#banco.ExecutaComando(sql, [salaId, usuarioId]);
    return rows.length > 0 ? ParticipanteEntity.toMap(rows[0]) : null;
  }

  async listarAtivos(salaId) {
    const sql = `${SELECT_PARTICIPANTE} where p.sal_id = ? and p.par_dtsaida is null order by p.par_ordem`;
    const rows = await this.#banco.ExecutaComando(sql, [salaId]);
    return rows.map((row) => ParticipanteEntity.toMap(row));
  }

  // Participantes ativos de várias salas de uma vez (para o saguão "Minhas salas").
  async listarAtivosDasSalas(salaIds) {
    if (salaIds.length === 0) return [];
    const sql = `${SELECT_PARTICIPANTE} where p.sal_id in (?) and p.par_dtsaida is null order by p.sal_id, p.par_ordem`;
    const rows = await this.#banco.ExecutaComando(sql, [salaIds]);
    return rows.map((row) => ParticipanteEntity.toMap(row));
  }

  async registrarSaida(participanteId) {
    const sql = 'update tb_participante set par_dtsaida = now() where par_id = ? and par_dtsaida is null';
    return await this.#banco.ExecutaComandoNonQuery(sql, [participanteId]);
  }

  // Desconta a aposta só se o participante ainda está na sala e tem saldo suficiente (operação atômica).
  async debitar(participanteId, valor) {
    const sql = `update tb_participante set par_saldo = par_saldo - ?
                  where par_id = ? and par_dtsaida is null and par_saldo >= ?`;
    return await this.#banco.ExecutaComandoNonQuery(sql, [valor, participanteId, valor]);
  }

  async creditar(participanteId, valor) {
    const sql = 'update tb_participante set par_saldo = par_saldo + ? where par_id = ?';
    return await this.#banco.ExecutaComandoNonQuery(sql, [valor, participanteId]);
  }
}
