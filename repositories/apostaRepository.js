import Database from '../database/database.js';
import ApostaEntity from '../entities/apostaEntity.js';

export default class ApostaRepository {
  #banco;

  constructor(banco = new Database()) {
    this.#banco = banco;
  }

  async inserir(aposta) {
    const sql = 'insert into tb_aposta (apo_valor, par_id, rod_id) values (?, ?, ?)';
    const idGerado = await this.#banco.ExecutaComandoLastInserted(sql, [aposta.valor, aposta.participanteId, aposta.rodadaId]);
    if (idGerado) {
      aposta.id = idGerado;
      return true;
    }
    return false;
  }

  async listarPorRodada(rodadaId) {
    const rows = await this.#banco.ExecutaComando('select * from tb_aposta where rod_id = ?', [rodadaId]);
    return rows.map((row) => ApostaEntity.toMap(row));
  }
}
