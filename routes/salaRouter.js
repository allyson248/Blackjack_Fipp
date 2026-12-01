import express from 'express';
import SalaController from '../controllers/salaController.js';
import AutenticacaoMiddleware from '../middlewares/autenticacaoMiddleware.js';

const router = express.Router();
const ctrl = new SalaController();
const auth = new AutenticacaoMiddleware();

// Todas as rotas de sala são da área restrita.
router.use(auth.validar);

router.get('/', (req, res) => {
  // #swagger.tags = ['Sala']
  // #swagger.summary = 'Lista as salas do usuário logado (criadas por ele ou em que participa/participou)'
  ctrl.listar(req, res);
});

router.post('/', (req, res) => {
  // #swagger.tags = ['Sala']
  // #swagger.summary = 'Cria uma sala; o criador entra como participante com saldo 1000'
  /* #swagger.requestBody = {
        required: true,
        content: { "application/json": { schema: { nome: "Mesa dos amigos" } } }
  } */
  ctrl.criar(req, res);
});

router.get('/:id', (req, res) => {
  // #swagger.tags = ['Sala']
  // #swagger.summary = 'Detalhes da sala, participantes ativos e a participação do usuário logado'
  ctrl.obter(req, res);
});

router.get('/:id/rodadas', (req, res) => {
  // #swagger.tags = ['Sala']
  // #swagger.summary = 'Últimas 8 rodadas encerradas: dealer e jogadores (soma, status, total apostado)'
  ctrl.rodadas(req, res);
});

router.get('/:id/estado', (req, res) => {
  // #swagger.tags = ['Sala']
  // #swagger.summary = 'Estado atual da mesa: fase, jogadores, cartas visíveis, dealer e saldos (o mesmo do evento mesa:estado do WebSocket)'
  ctrl.estado(req, res);
});

router.post('/:id/entrar', (req, res) => {
  // #swagger.tags = ['Sala']
  // #swagger.summary = 'Entra na sala pelo código (id). 201 = nova participação, 200 = já estava na sala'
  ctrl.entrar(req, res);
});

router.post('/:id/sair', (req, res) => {
  // #swagger.tags = ['Sala']
  // #swagger.summary = 'Sai da sala (registra a data de saída do participante)'
  ctrl.sair(req, res);
});

export default router;
