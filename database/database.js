import mysql from 'mysql2/promise';

// Pool único para toda a aplicação: cada repositório cria um Database, mas todos compartilham as conexões.
let pool = null;

function obterPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST ?? 'localhost',
      port: Number(process.env.DB_PORT ?? 3306),
      database: process.env.DB_NAME ?? 'fipp21',
      user: process.env.DB_USER ?? 'root',
      password: process.env.DB_PASSWORD ?? '',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      decimalNumbers: true
    });
  }
  return pool;
}

export default class Database {
  #conexao;

  // Sem parâmetro usa o pool; dentro de uma transação recebe a conexão dela.
  constructor(conexao = null) {
    this.#conexao = conexao ?? obterPool();
  }

  async ExecutaComando(sql, valores = []) {
    const [linhas] = await this.#conexao.query(sql, valores);
    return linhas;
  }

  async ExecutaComandoNonQuery(sql, valores = []) {
    const [resultado] = await this.#conexao.query(sql, valores);
    return resultado.affectedRows > 0;
  }

  async ExecutaComandoLastInserted(sql, valores = []) {
    const [resultado] = await this.#conexao.query(sql, valores);
    return resultado.insertId;
  }

  // Executa o callback dentro de uma transação: COMMIT se tudo der certo, ROLLBACK em qualquer erro.
  // Uso: await Database.transacao(async (banco) => { new XRepository(banco)... })
  static async transacao(callback) {
    const conexao = await obterPool().getConnection();
    try {
      await conexao.beginTransaction();
      const resultado = await callback(new Database(conexao));
      await conexao.commit();
      return resultado;
    } catch (erro) {
      await conexao.rollback();
      throw erro;
    } finally {
      conexao.release();
    }
  }
}
