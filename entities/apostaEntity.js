import Entity from './entity.js';

// tb_aposta: valor apostado por um participante em uma rodada.
export default class ApostaEntity extends Entity {
  #id;
  #valor;
  #participanteId;
  #rodadaId;

  get id() { return this.#id; }
  set id(value) { this.#id = value; }

  get valor() { return this.#valor; }
  set valor(value) { this.#valor = value; }

  get participanteId() { return this.#participanteId; }
  set participanteId(value) { this.#participanteId = value; }

  get rodadaId() { return this.#rodadaId; }
  set rodadaId(value) { this.#rodadaId = value; }

  constructor(id, valor, participanteId, rodadaId) {
    super();
    this.#id = id;
    this.#valor = valor;
    this.#participanteId = participanteId;
    this.#rodadaId = rodadaId;
  }

  static toMap(row) {
    return new ApostaEntity(row['apo_id'], Number(row['apo_valor']), row['par_id'], row['rod_id']);
  }
}
