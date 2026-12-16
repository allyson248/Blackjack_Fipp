import jwt from 'jsonwebtoken';
import UsuarioRepository from '../repositories/usuarioRepository.js';

export const NOME_COOKIE = 'token-fipp21';
const DURACAO_HORAS = 8;
function opcoesCookie() {
  const producao = process.env.NODE_ENV === 'production';

  return {
    httpOnly: true,
    sameSite: producao ? 'none' : 'lax',
    secure: producao,
    partitioned: producao
  };
}
// Segredo padrão para rodar sem .env (ex.: computador da apresentação). Em produção, defina JWT_SECRET.
function segredo() {
  return process.env.JWT_SECRET || 'fipp21-segredo-local';
}

export default class AutenticacaoMiddleware {
  gerarJWT(id, nome, email) {
    return jwt.sign({ id, nome, email }, segredo(), { expiresIn: `${DURACAO_HORAS}h` });
  }

  gravarCookie(res, token) {
  res.cookie(NOME_COOKIE, token, {
    ...opcoesCookie(),
    maxAge: DURACAO_HORAS * 60 * 60 * 1000
  });
}

  limparCookie(res) {
  res.clearCookie(NOME_COOKIE, opcoesCookie());
}

  // Retorna o usuário do banco a partir do token, ou null se o token for inválido/expirado.
  // Também será usado na autenticação do WebSocket.
  async obterUsuarioPorToken(token) {
    if (!token) return null;
    try {
      const payload = jwt.verify(token, segredo());
      return await new UsuarioRepository().obterPorId(payload.id);
    } catch {
      return null;
    }
  }

  // Arrow function: pode ser passada direto para o router (auth.validar) sem perder o "this".
  validar = async (req, res, next) => {
    const token = req.cookies?.[NOME_COOKIE];
    if (!token) return res.status(401).json({ msg: 'Token inexistente!' });

    try {
      const usuario = await this.obterUsuarioPorToken(token);
      if (!usuario) return res.status(401).json({ msg: 'Sessão inválida ou expirada. Faça login novamente.' });
      req.usuario = usuario;
      return next();
    } catch (ex) {
      console.log(ex);
      return res.status(500).json({ msg: 'Erro interno no servidor!' });
    }
  };
}
