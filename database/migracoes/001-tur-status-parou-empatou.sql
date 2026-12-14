-- Bancos criados com o script original: adiciona 'Parou' (stand) e 'Empatou' (push) ao status do turno.
ALTER TABLE `tb_turno`
  MODIFY `tur_status` ENUM('Jogando', 'Parou', 'Estourou', 'Ganhou', 'Perdeu', 'Empatou') NULL;
