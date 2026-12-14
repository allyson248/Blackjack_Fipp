// Textos e cores dos status de turno (tb_turno.tur_status).
export const STATUS = {
    Jogando: { texto: "Jogando", classe: "selo-jogando" },
    Parou: { texto: "Parou", classe: "selo-parou" },
    Estourou: { texto: "Estourou", classe: "selo-estourou" },
    Ganhou: { texto: "Ganhou", classe: "selo-ganhou" },
    Perdeu: { texto: "Perdeu", classe: "selo-perdeu" },
    Empatou: { texto: "Empate", classe: "selo-empate" }
};

export const fichas = (valor) => Number(valor ?? 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

// Texto curto do resultado da rodada para um jogador.
export function textoResultado(resultado, aposta) {
    if (!resultado) return null;
    if (resultado.lucro > 0) return `+${fichas(resultado.lucro)}`;
    if (resultado.lucro === 0) return "aposta devolvida";
    return `-${fichas(aposta)}`;
}
