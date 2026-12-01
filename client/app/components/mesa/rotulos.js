// Textos e cores dos status de turno (tb_turno.tur_status).
export const STATUS = {
    Jogando: { texto: "Jogando", classe: "badge-light" },
    Parou: { texto: "Parou", classe: "badge-info" },
    Estourou: { texto: "Estourou", classe: "badge-danger" },
    Ganhou: { texto: "Ganhou", classe: "badge-success" },
    Perdeu: { texto: "Perdeu", classe: "badge-secondary" },
    Empatou: { texto: "Empate", classe: "badge-warning" }
};

export const fichas = (valor) => Number(valor ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

// Texto curto do resultado da rodada para um jogador.
export function textoResultado(resultado, aposta) {
    if (!resultado) return null;
    if (resultado.lucro > 0) return `+${fichas(resultado.lucro)}`;
    if (resultado.lucro === 0) return "aposta devolvida";
    return `-${fichas(aposta)}`;
}
