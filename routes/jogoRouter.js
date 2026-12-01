import express from 'express';
import JogoController from '../controllers/jogoController.js';
import AutenticacaoMiddleware from '../middlewares/autenticacaoMiddleware.js';

const router = express.Router();
const controller = new JogoController();
const auth = new AutenticacaoMiddleware();

// Utilitários usados para demonstrar a integração com a Deck of Cards API e a regra de pontuação.
// Exigem login para que o servidor não sirva de passagem aberta para a API de cartas.
router.use(auth.validar);

router.post('/baralho', (req, res) => {
  // #swagger.tags = ['Jogo']
  // #swagger.summary = 'Cria e embaralha um baralho novo'
  controller.criarBaralho(req, res);
});

router.post('/baralho/:codigo/comprar', (req, res) => {
  // #swagger.tags = ['Jogo']
  // #swagger.summary = 'Compra cartas do baralho informado'
  // #swagger.parameters['body'] = { in: 'body', schema: { quantidade: 2 } }
  controller.comprarCartas(req, res);
});

router.post('/pontuacao', (req, res) => {
  // #swagger.tags = ['Jogo']
  // #swagger.summary = 'Calcula a pontuação de uma mão considerando o valor flexível do Ás'
  // #swagger.parameters['body'] = { in: 'body', schema: { cartas: ['ACE', 'KING'] } }
  controller.calcularPontuacao(req, res);
});

export default router;
