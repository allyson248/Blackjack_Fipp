import Entity from './entity.js';

// tb_turno: a mão de um participante na rodada (soma das cartas e status).
// participanteId = null representa o turno do dealer.
export default class TurnoEntity extends Entity {
  #id;
  #somaCartas;
  #status;
  #participanteId;
  #rodadaId;

  get id() { return this.#id; }
  set id(value) { this.#id = value; }

  get somaCartas() { return this.#somaCartas; }
  set somaCartas(value) { this.#somaCartas = value; }

  // Jogando | Parou | Estourou | Ganhou | Perdeu | Empatou
  get status() { return this.#status; }
  set status(value) { this.#status = value; }

  get participanteId() { return this.#participanteId; }
  set participanteId(value) { this.#participanteId = value; }

  get rodadaId() { return this.#rodadaId; }
  set rodadaId(value) { this.#rodadaId = value; }

  constructor(id, somaCartas, status, participanteId, rodadaId) {
    super();
    this.#id = id;
    this.#somaCartas = somaCartas;
    this.#status = status;
    this.#participanteId = participanteId;
    this.#rodadaId = rodadaId;
  }

  static toMap(row) {
    return new TurnoEntity(row['tur_id'], row['tur_somacartas'], row['tur_status'], row['par_id'], row['rod_id']);
  }
}
