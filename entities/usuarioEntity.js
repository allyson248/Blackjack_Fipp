import Entity from './entity.js';

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default class UsuarioEntity extends Entity {
  #id;
  #nome;
  #email;
  #senha;

  get id() { return this.#id; }
  set id(value) { this.#id = value; }

  get nome() { return this.#nome; }
  set nome(value) { this.#nome = value; }

  get email() { return this.#email; }
  set email(value) { this.#email = value; }

  constructor(id, nome, email, senha) {
    super();
    this.#id = id;
    this.#nome = typeof nome === 'string' ? nome.trim() : nome;
    this.#email = typeof email === 'string' ? email.trim().toLowerCase() : email;
    this.#senha = senha;
  }

  // A senha não tem getter público: assim ela nunca aparece no toJSON (respostas da API).
  obterSenha() { return this.#senha; }
  definirSenha(value) { this.#senha = value; }

  // Retorna a lista de problemas encontrados (vazia = válido).
  validar() {
    const erros = [];
    if (typeof this.#nome !== 'string' || this.#nome.length < 2 || this.#nome.length > 100)
      erros.push('O nome deve ter entre 2 e 100 caracteres.');
    if (typeof this.#email !== 'string' || !REGEX_EMAIL.test(this.#email) || this.#email.length > 100)
      erros.push('Informe um e-mail válido (até 100 caracteres).');
    if (typeof this.#senha !== 'string' || this.#senha.length < 6 || this.#senha.length > 72)
      erros.push('A senha deve ter entre 6 e 72 caracteres.');
    return erros;
  }

  static toMap(row) {
    return new UsuarioEntity(row['usu_id'], row['usu_nome'], row['usu_email'], row['usu_senha']);
  }
}
