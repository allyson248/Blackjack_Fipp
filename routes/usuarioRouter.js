import express from 'express';
import UsuarioController from '../controllers/usuarioController.js';

const router = express.Router();
const ctrl = new UsuarioController();

router.post('/', (req, res) => {
  // #swagger.tags = ['Usuário']
  // #swagger.summary = 'Registra um novo usuário (área pública)'
  /* #swagger.requestBody = {
        required: true,
        content: { "application/json": { schema: { nome: "Maria", email: "maria@email.com", senha: "123456" } } }
  } */
  /* #swagger.responses[201] = { description: 'Usuário criado (sem a senha)' }
     #swagger.responses[400] = { description: 'Campos inválidos' }
     #swagger.responses[409] = { description: 'E-mail já cadastrado' } */
  ctrl.cadastrar(req, res);
});

export default router;
