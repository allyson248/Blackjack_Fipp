import express from 'express';
import LoginController from '../controllers/loginController.js';
import AutenticacaoMiddleware from '../middlewares/autenticacaoMiddleware.js';

const router = express.Router();
const ctrl = new LoginController();
const auth = new AutenticacaoMiddleware();

router.post('/', (req, res) => {
  // #swagger.tags = ['Login']
  // #swagger.summary = 'Autentica o usuário e grava o JWT no cookie httpOnly token-fipp21'
  /* #swagger.requestBody = {
        required: true,
        content: { "application/json": { schema: { email: "maria@email.com", senha: "123456" } } }
  } */
  /* #swagger.responses[200] = { description: 'Login realizado; retorna { usuario }' }
     #swagger.responses[401] = { description: 'E-mail ou senha incorretos' } */
  ctrl.validar(req, res);
});

router.get('/cookie', auth.validar, (req, res) => {
  // #swagger.tags = ['Login']
  // #swagger.summary = 'Retorna o usuário logado baseado no cookie'
  /* #swagger.responses[401] = { description: 'Sem cookie ou token inválido' } */
  ctrl.cookie(req, res);
});

router.post('/logout', (req, res) => {
  // #swagger.tags = ['Login']
  // #swagger.summary = 'Encerra a sessão removendo o cookie'
  ctrl.logout(req, res);
});

export default router;
