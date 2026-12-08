import 'dotenv/config';
import swaggerAutogen from 'swagger-autogen';

const documento = {
  info: {
    title: 'FIPP21 API',
    version: '1.0.0',
    description: `API da plataforma multiplayer do jogo 21 (Blackjack) - Programação Fullstack 2.

**Autenticação:** faça \`POST /login\` aqui mesmo no Swagger. O JWT é gravado no cookie httpOnly \`token-fipp21\`,
e o navegador passa a enviá-lo nas rotas protegidas (Sala, Jogo e \`GET /login/cookie\`). \`POST /login/logout\` remove o cookie.

**Jogo em tempo real (Socket.IO, mesmo endereço da API):** o socket é autenticado pelo mesmo cookie.

| Cliente → servidor | Servidor → clientes da sala |
|---|---|
| \`sala:entrar { salaId }\` | \`mesa:estado\` - estado completo da mesa |
| \`rodada:apostar { valor }\` | \`mesa:evento { texto }\` - o que aconteceu |
| \`turno:pedir\` / \`turno:parar\` / \`turno:dobrar\` | \`mesa:historico\` - últimos acontecimentos (ao entrar) |
| \`rodada:proxima\` - "Próxima rodada" no resultado | \`mesa:reacao { usuarioId, emoji }\` - reação |
| \`mesa:reagir { emoji }\` | \`erro { msg }\` - ação inválida |

O estado da mesa também pode ser consultado em \`GET /sala/{id}/estado\`.`
  },
  // URL relativa: o "Try it out" funciona tanto em localhost quanto pelo IP da máquina na rede.
  servers: [{ url: '/', description: 'Este servidor' }],
  tags: [
    { name: 'Sistema', description: 'Situação da API' },
    { name: 'Usuário', description: 'Registro (área pública)' },
    { name: 'Login', description: 'Autenticação com JWT em cookie httpOnly' },
    { name: 'Sala', description: 'Salas de jogo (área restrita)' },
    { name: 'Jogo', description: 'Utilitários da Deck of Cards API e da pontuação (área restrita)' }
  ]
};

const arquivoSaida = './swagger-output.json';
const rotas = ['./server.js'];

swaggerAutogen({ openapi: '3.0.0' })(arquivoSaida, rotas, documento)
  .then(async () => {
    await import('./server.js');
  });
