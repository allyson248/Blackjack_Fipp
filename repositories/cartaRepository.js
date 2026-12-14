import Database from '../database/database.js';

export default class CartaRepository {
  #banco;

  constructor(banco = new Database()) {
    this.#banco = banco;
  }

  // participanteId null = carta do dealer
  async inserir(carta) {
    const sql = `insert into tb_carta (car_codigo, car_imagem, car_ordem, car_visivel, car_valor, car_naipe, par_id, rod_id)
                 values (?, ?, ?, ?, ?, ?, ?, ?)`;
    const valores = [carta.codigo, carta.imagem, carta.ordem, carta.visivel, carta.valor, carta.naipe, carta.participanteId, carta.rodadaId];
    const idGerado = await this.#banco.ExecutaComandoLastInserted(sql, valores);
    if (idGerado) {
      carta.id = idGerado;
      return true;
    }
    return false;
  }

  // Turno do dealer: a carta oculta passa a ser visível.
  async revelarDealer(rodadaId) {
    const sql = "update tb_carta set car_visivel = 'S' where rod_id = ? and par_id is null and car_visivel = 'N'";
    return await this.#banco.ExecutaComandoNonQuery(sql, [rodadaId]);
  }
}
