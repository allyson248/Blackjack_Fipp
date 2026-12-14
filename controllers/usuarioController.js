import bcrypt from 'bcryptjs';
import UsuarioEntity from '../entities/usuarioEntity.js';
import UsuarioRepository from '../repositories/usuarioRepository.js';

export default class UsuarioController {
  #repo;

  constructor() {
    this.#repo = new UsuarioRepository();
  }

  async cadastrar(req, res) {
    try {
      const { nome, email, senha } = req.body ?? {};
      const usuario = new UsuarioEntity(0, nome, email, senha);

      const erros = usuario.validar();
      if (erros.length > 0) return res.status(400).json({ msg: erros.join(' ') });

      if (await this.#repo.obterPorEmail(usuario.email))
        return res.status(409).json({ msg: 'Já existe uma conta com este e-mail!' });

      usuario.definirSenha(await bcrypt.hash(senha, 10));
      if (await this.#repo.cadastrar(usuario)) return res.status(201).json(usuario);

      throw new Error('Erro ao inserir usuário no banco de dados');
    } catch (ex) {
      console.log(ex);
      return res.status(500).json({ msg: 'Erro interno no servidor!' });
    }
  }
}
