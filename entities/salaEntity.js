import Entity from './entity.js';
import UsuarioEntity from './usuarioEntity.js';

export default class SalaEntity extends Entity {
  #id;
  #nome;
  #dono;
  #jogadores;
  #participantes;

  get id() { return this.#id; }
  set id(value) { this.#id = value; }

  // O código da sala é o próprio sal_id (o modelo de banco não tem coluna de código).
  get codigo() { return this.#id; }

  get nome() { return this.#nome; }
  set nome(value) { this.#nome = value; }

  get dono() { return this.#dono; }
  set dono(value) { this.#dono = value; }

  // Quantidade de participantes ativos (sem data de saída).
  get jogadores() { return this.#jogadores; }
  set jogadores(value) { this.#jogadores = value; }

  get participantes() { return this.#participantes; }
  set participantes(value) { this.#participantes = value; }

  constructor(id, nome, dono, jogadores = 0, participantes = undefined) {
    super();
    this.#id = id;
    this.#nome = typeof nome === 'string' ? nome.trim() : nome;
    this.#dono = dono;
    this.#jogadores = jogadores;
    this.#participantes = participantes;
  }

  validar() {
    if (typeof this.#nome !== 'string' || this.#nome.length < 2 || this.#nome.length > 200)
      return ['O nome da sala deve ter entre 2 e 200 caracteres.'];
    return [];
  }

  static toMap(row) {
    const dono = new UsuarioEntity(row['usu_id'], row['dono_nome']);
    return new SalaEntity(row['sal_id'], row['sal_nome'], dono, Number(row['jogadores'] ?? 0));
  }
}
