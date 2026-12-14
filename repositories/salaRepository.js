import Database from '../database/database.js';
import SalaEntity from '../entities/salaEntity.js';

// Colunas comuns: dados da sala + nome do dono + quantidade de participantes ativos.
const SELECT_SALA = `
  select s.sal_id, s.sal_nome, s.usu_id, u.usu_nome as dono_nome,
         (select count(*) from tb_participante p where p.sal_id = s.sal_id and p.par_dtsaida is null) as jogadores
    from tb_sala s
    inner join tb_usuario u on u.usu_id = s.usu_id`;

export default class SalaRepository {
  #banco;

  constructor(banco = new Database()) {
    this.#banco = banco;
  }

  async criar(sala) {
    const sql = 'insert into tb_sala (sal_nome, usu_id) values (?, ?)';
    const idGerado = await this.#banco.ExecutaComandoLastInserted(sql, [sala.nome, sala.dono.id]);
    if (idGerado) {
      sala.id = idGerado;
      return true;
    }
    return false;
  }

  async obterPorId(id) {
    const rows = await this.#banco.ExecutaComando(`${SELECT_SALA} where s.sal_id = ?`, [id]);
    return rows.length > 0 ? SalaEntity.toMap(rows[0]) : null;
  }

  // Bloqueia a linha da sala até o fim da transação: entradas simultâneas na mesma sala
  // ficam em fila, evitando ordem (par_ordem) repetida ou participante duplicado.
  async bloquear(id) {
    const rows = await this.#banco.ExecutaComando('select sal_id from tb_sala where sal_id = ? for update', [id]);
    return rows.length > 0;
  }

  // Salas do usuário: as que ele criou e as que ele participa ou já participou.
  // Retorna também se ele está na sala agora (estouNaSala).
  async listarDoUsuario(usuarioId) {
    const sql = `
      select x.*,
             exists(select 1 from tb_participante p
                     where p.sal_id = x.sal_id and p.usu_id = ? and p.par_dtsaida is null) as estou_na_sala
        from (${SELECT_SALA}
               where s.usu_id = ?
                  or exists(select 1 from tb_participante p where p.sal_id = s.sal_id and p.usu_id = ?)) x
       order by estou_na_sala desc, x.sal_id desc`;
    const rows = await this.#banco.ExecutaComando(sql, [usuarioId, usuarioId, usuarioId]);
    return rows.map((row) => ({ sala: SalaEntity.toMap(row), estouNaSala: Boolean(row['estou_na_sala']) }));
  }
}
