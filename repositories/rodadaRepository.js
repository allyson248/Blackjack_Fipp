import Database from '../database/database.js';
import RodadaEntity from '../entities/rodadaEntity.js';

export default class RodadaRepository {
  #banco;

  constructor(banco = new Database()) {
    this.#banco = banco;
  }

  async criar(rodada) {
    const sql = 'insert into tb_rodada (rod_codigobaralho, rod_dtinicio, sal_id) values (?, now(), ?)';
    const idGerado = await this.#banco.ExecutaComandoLastInserted(sql, [rodada.codigoBaralho, rodada.salaId]);
    if (idGerado) {
      rodada.id = idGerado;
      return true;
    }
    return false;
  }

  async finalizar(id) {
    return await this.#banco.ExecutaComandoNonQuery('update tb_rodada set rod_dtfim = now() where rod_id = ?', [id]);
  }

  // Últimas rodadas encerradas da sala: dealer e cada jogador (soma, status e total apostado).
  async listarHistorico(salaId, limite = 8) {
    const sql = `
      select r.rod_id, r.rod_dtfim, t.par_id, t.tur_somacartas, t.tur_status, u.usu_id, u.usu_nome,
             (select sum(a.apo_valor) from tb_aposta a where a.rod_id = r.rod_id and a.par_id = t.par_id) as aposta
        from tb_rodada r
        inner join tb_turno t on t.rod_id = r.rod_id
        left join tb_participante p on p.par_id = t.par_id
        left join tb_usuario u on u.usu_id = p.usu_id
       where r.rod_id in (select x.rod_id from (select rod_id from tb_rodada
                                                 where sal_id = ? and rod_dtfim is not null
                                                 order by rod_id desc limit ?) x)
       order by r.rod_id desc, t.par_id is not null, t.tur_id`;
    const rows = await this.#banco.ExecutaComando(sql, [salaId, Number(limite)]);
    const rodadas = new Map();
    for (const row of rows) {
      if (!rodadas.has(row.rod_id)) rodadas.set(row.rod_id, { id: row.rod_id, dtFim: row.rod_dtfim, dealer: null, jogadores: [] });
      const rodada = rodadas.get(row.rod_id);
      if (row.par_id == null) rodada.dealer = { soma: row.tur_somacartas, status: row.tur_status };
      else rodada.jogadores.push({ usuarioId: row.usu_id, nome: row.usu_nome, soma: row.tur_somacartas, status: row.tur_status, aposta: Number(row.aposta ?? 0) });
    }
    return [...rodadas.values()];
  }

  // Rodadas que não terminaram (ex.: servidor reiniciado no meio de uma rodada).
  async listarAbertas() {
    const rows = await this.#banco.ExecutaComando('select * from tb_rodada where rod_dtfim is null');
    return rows.map((row) => RodadaEntity.toMap(row));
  }
}
