import Database from '../database/database.js';
import RodadaEntity from '../entities/rodadaEntity.js';

export default class RodadaRepository {
  #banco;

  constructor(banco = new Database()) {
    this.#banco = banco;
  }

  async criar(rodada) {
    const sql = 'insert into tb_rodada (rod_codigobaralho, rod_dtinicio, sal_id) values (?, now(), ?)';
    const idGerado = await this.#banco.ExecutaComandoLastInserted(sql, [rodada.codigoBaralho, rodada.salaId]);
    if (idGerado) {
      rodada.id = idGerado;
      return true;
    }
    return false;
  }

  async finalizar(id) {
    return await this.#banco.ExecutaComandoNonQuery('update tb_rodada set rod_dtfim = now() where rod_id = ?', [id]);
  }

  // Rodadas que não terminaram (ex.: servidor reiniciado no meio de uma rodada).
  async listarAbertas() {
    const rows = await this.#banco.ExecutaComando('select * from tb_rodada where rod_dtfim is null');
    return rows.map((row) => RodadaEntity.toMap(row));
  }
}
