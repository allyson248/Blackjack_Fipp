import Database from '../database/database.js';
import UsuarioEntity from '../entities/usuarioEntity.js';

export default class UsuarioRepository {
  #banco;

  constructor(banco = new Database()) {
    this.#banco = banco;
  }

  async cadastrar(usuario) {
    const sql = 'insert into tb_usuario (usu_nome, usu_email, usu_senha) values (?, ?, ?)';
    const valores = [usuario.nome, usuario.email, usuario.obterSenha()];
    const idGerado = await this.#banco.ExecutaComandoLastInserted(sql, valores);
    if (idGerado) {
      usuario.id = idGerado;
      return true;
    }
    return false;
  }

  async obterPorEmail(email) {
    const sql = 'select * from tb_usuario where usu_email = ?';
    const rows = await this.#banco.ExecutaComando(sql, [email]);
    return rows.length > 0 ? UsuarioEntity.toMap(rows[0]) : null;
  }

  async obterPorId(id) {
    const sql = 'select * from tb_usuario where usu_id = ?';
    const rows = await this.#banco.ExecutaComando(sql, [id]);
    return rows.length > 0 ? UsuarioEntity.toMap(rows[0]) : null;
  }
}
