import jwt from 'jsonwebtoken';

// Segredo padrão para rodar sem .env (ex.: computador da apresentação). Em produção, defina JWT_SECRET.
const SEGREDO_PADRAO = 'fipp21-segredo-local';

export default class AutenticacaoMiddleware {
  #segredo;

  constructor() {
    this.#segredo = process.env.JWT_SECRET || SEGREDO_PADRAO;
  }

  gerarJWT(id, nome, email) {
    return jwt.sign({ id, nome, email }, this.#segredo, { expiresIn: '8h' });
  }

  validar(req, res, next) {
    const token = req.cookies?.['token-fipp21'];
    if (!token) return res.status(401).json({ msg: 'Token inexistente.' });

    try {
      req.usuario = jwt.verify(token, this.#segredo);
      return next();
    } catch {
      return res.status(401).json({ msg: 'Token inválido ou expirado.' });
    }
  }
}
