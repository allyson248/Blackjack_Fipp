import bcrypt from 'bcryptjs';
import AutenticacaoMiddleware from '../middlewares/autenticacaoMiddleware.js';
import UsuarioRepository from '../repositories/usuarioRepository.js';

export default class LoginController {
  #repoUsuario;
  #auth;

  constructor() {
    this.#repoUsuario = new UsuarioRepository();
    this.#auth = new AutenticacaoMiddleware();
  }

  // Usuário logado, identificado pelo cookie (preenchido pelo middleware).
  cookie(req, res) {
    return res.status(200).json(req.usuario);
  }

  async validar(req, res) {
    try {
      const { email, senha } = req.body ?? {};
      if (typeof email !== 'string' || typeof senha !== 'string' || !email.trim() || !senha)
        return res.status(400).json({ msg: 'Email e senha não informados corretamente!' });

      const usuario = await this.#repoUsuario.obterPorEmail(email.trim().toLowerCase());
      // Mesma mensagem para e-mail inexistente e senha errada: não revela quais e-mails têm conta.
      if (!usuario || !(await bcrypt.compare(senha, usuario.obterSenha() ?? '')))
        return res.status(401).json({ msg: 'E-mail ou senha incorretos!' });

      const token = this.#auth.gerarJWT(usuario.id, usuario.nome, usuario.email);
      this.#auth.gravarCookie(res, token);
      return res.status(200).json({ usuario });
    } catch (ex) {
      console.log(ex);
      return res.status(500).json({ msg: 'Erro interno no servidor!' });
    }
  }

  logout(_req, res) {
    this.#auth.limparCookie(res);
    return res.status(200).json({ msg: 'Logout realizado!' });
  }
}
