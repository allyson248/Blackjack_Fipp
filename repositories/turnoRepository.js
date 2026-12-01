import Database from '../database/database.js';

export default class TurnoRepository {
  #banco;

  constructor(banco = new Database()) {
    this.#banco = banco;
  }

  // participanteId null = turno do dealer
  async inserir(turno) {
    const sql = 'insert into tb_turno (tur_somacartas, tur_status, par_id, rod_id) values (?, ?, ?, ?)';
    const valores = [turno.somaCartas, turno.status, turno.participanteId, turno.rodadaId];
    const idGerado = await this.#banco.ExecutaComandoLastInserted(sql, valores);
    if (idGerado) {
      turno.id = idGerado;
      return true;
    }
    return false;
  }

  async atualizar(turno) {
    const sql = 'update tb_turno set tur_somacartas = ?, tur_status = ? where tur_id = ?';
    return await this.#banco.ExecutaComandoNonQuery(sql, [turno.somaCartas, turno.status, turno.id]);
  }
}
