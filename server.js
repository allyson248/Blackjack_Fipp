import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { Server } from 'socket.io';
import jogoRouter from './routes/jogoRouter.js';
import homeRouter from './routes/homeRouter.js';
import usuarioRouter from './routes/usuarioRouter.js';
import loginRouter from './routes/loginRouter.js';
import configurarSockets from './sockets/socket.js';
import swaggerUi from 'swagger-ui-express';

const require = createRequire(import.meta.url);
const swaggerOutput = require('./swagger-output.json');
const app = express();
const server = createServer(app);
const origemCliente = process.env.CLIENT_ORIGIN ?? 'http://localhost:3000';
const io = new Server(server, { cors: { origin: origemCliente } });

app.use(cors({ origin: origemCliente, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerOutput));
app.use('/', homeRouter);
app.use('/usuario', usuarioRouter);
app.use('/login', loginRouter);
app.use('/jogo', jogoRouter);

// Erros não tratados nas rotas (ex.: JSON mal formado no corpo) sempre respondem no formato { msg }.
app.use((erro, _req, res, _next) => {
  if (erro.type === 'entity.parse.failed') return res.status(400).json({ msg: 'JSON inválido no corpo da requisição.' });
  console.log(erro);
  return res.status(500).json({ msg: 'Erro interno no servidor!' });
});
configurarSockets(io);

const port = Number(process.env.PORT ?? 5000);
server.listen(port, () => console.log(`FIPP21 backend em http://localhost:${port}`));
