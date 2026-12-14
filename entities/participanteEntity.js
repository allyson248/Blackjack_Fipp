import Entity from './entity.js';
import UsuarioEntity from './usuarioEntity.js';

export const SALDO_INICIAL = 1000;

export default class ParticipanteEntity extends Entity {
  #id;
  #dtEntrada;
  #dtSaida;
  #ordem;
  #saldo;
  #salaId;
  #usuario;

  get id() { return this.#id; }
  set id(value) { this.#id = value; }

  get dtEntrada() { return this.#dtEntrada; }
  set dtEntrada(value) { this.#dtEntrada = value; }

  get dtSaida() { return this.#dtSaida; }
  set dtSaida(value) { this.#dtSaida = value; }

  // Ordem de entrada na sala; define a ordem de jogada nas rodadas.
  get ordem() { return this.#ordem; }
  set ordem(value) { this.#ordem = value; }

  get saldo() { return this.#saldo; }
  set saldo(value) { this.#saldo = value; }

  get salaId() { return this.#salaId; }
  set salaId(value) { this.#salaId = value; }

  get usuario() { return this.#usuario; }
  set usuario(value) { this.#usuario = value; }

  get ativo() { return this.#dtSaida == null; }

  constructor(id, dtEntrada, dtSaida, ordem, saldo, salaId, usuario) {
    super();
    this.#id = id;
    this.#dtEntrada = dtEntrada;
    this.#dtSaida = dtSaida;
    this.#ordem = ordem;
    this.#saldo = saldo;
    this.#salaId = salaId;
    this.#usuario = usuario;
  }

  static toMap(row) {
    return new ParticipanteEntity(
      row['par_id'], row['par_dtentrada'], row['par_dtsaida'], row['par_ordem'],
      Number(row['par_saldo']), row['sal_id'],
      new UsuarioEntity(row['usu_id'], row['usu_nome'])
    );
  }
}
