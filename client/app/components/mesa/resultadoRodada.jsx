'use client'
import { useEffect, useRef } from "react";
import { fichas } from "./rotulos";

// Resultado da rodada no meio da tela, com a mesa escurecida atrás:
// o que aconteceu, quanto o jogador ganhou ou perdeu e o saldo depois do pagamento.
// Fecha em "Próxima rodada", com Esc, ou sozinho quando a próxima rodada começa.
function descrever(r) {
    if (r.status === "Estourou") {
        return { tom: "perda", titulo: "Você estourou", motivo: `Você fez ${r.pontos} e passou de 21.` };
    }
    if (r.status === "Ganhou") {
        if (r.blackjack) return { tom: "ganho", titulo: "Blackjack!", motivo: "Ás e uma carta de 10 nas duas primeiras: paga 3 para 2." };
        if (r.dealerEstourou) return { tom: "ganho", titulo: "Você ganhou", motivo: `O dealer estourou com ${r.dealerPontos}.` };
        return { tom: "ganho", titulo: "Você ganhou", motivo: `Você fez ${r.pontos} contra ${r.dealerPontos} do dealer.` };
    }
    if (r.status === "Empatou") {
        return { tom: "empate", titulo: "Empate", motivo: `Você e o dealer fizeram ${r.pontos}. A aposta voltou para você.` };
    }
    return { tom: "perda", titulo: "Você perdeu", motivo: `O dealer fez ${r.dealerPontos} contra os seus ${r.pontos}.` };
}

export default function ResultadoRodada({ resultado, onFechar }) {
    const botao = useRef(null);

    useEffect(() => {
        botao.current?.focus();
        const aoTeclar = (e) => { if (e.key === "Escape") onFechar(); };
        window.addEventListener("keydown", aoTeclar);
        return () => window.removeEventListener("keydown", aoTeclar);
    }, [onFechar]);

    const { tom, titulo, motivo } = descrever(resultado);
    const { aposta, pagamento, lucro, saldo } = resultado;
    const valor = tom === "ganho" ? `+${fichas(lucro)}` : tom === "perda" ? `−${fichas(aposta)}` : "±0";
    const legendaValor = tom === "ganho" ? "fichas ganhas" : tom === "perda" ? "fichas perdidas" : "nenhuma ficha ganha ou perdida";

    return (
        <div className="resultado-fundo" onClick={onFechar}>
            <div className={`resultado-cartao resultado-${tom}`} role="dialog" aria-modal="true" aria-labelledby="resultado-titulo"
                aria-describedby="resultado-motivo" onClick={(e) => e.stopPropagation()}>
                <h2 id="resultado-titulo" className="resultado-titulo">{titulo}</h2>
                <p id="resultado-motivo" className="resultado-motivo">{motivo}</p>

                <p className="resultado-valor numeros" aria-label={`${valor} ${legendaValor}`}>{valor}</p>
                <p className="resultado-legenda">{legendaValor}</p>

                <dl className="resultado-conta numeros">
                    <div><dt>Sua aposta</dt><dd>{fichas(aposta)}</dd></div>
                    <div><dt>Você recebeu</dt><dd>{fichas(pagamento)}</dd></div>
                    {saldo != null && <div><dt>Saldo agora</dt><dd>{fichas(saldo)}</dd></div>}
                </dl>

                <button ref={botao} type="button" className="botao-mesa botao-principal resultado-botao" onClick={onFechar}>
                    Próxima rodada
                </button>
            </div>
        </div>
    );
}
