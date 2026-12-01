'use client'
import useContagem from "./useContagem";

// Fase atual e contagem regressiva, numa placa discreta sobre o feltro.
// Fica isolada num componente próprio: a contagem atualiza 4x por segundo
// e só esta placa renderiza de novo, não a mesa inteira.
// Só o texto da fase é anunciado por leitores de tela (aria-live); os segundos não.
export default function FaixaFase({ estado, recebidoEm }) {
    const contagem = useContagem(estado.restanteMs, recebidoEm);

    const total = { apostas: estado.tempos.apostas, jogando: estado.tempos.vez, resultado: estado.tempos.resultado }[estado.fase];
    const progresso = contagem != null && total ? Math.min(1, (contagem * 1000) / total) : 0;
    const vezDe = estado.jogadores.find((j) => j.daVez);
    const apostaram = estado.participantes.filter((p) => p.aposta != null).length;
    const podemApostar = estado.participantes.filter((p) => p.podeJogar && p.conectado).length;

    const texto = {
        aguardando: "Façam suas apostas",
        apostas: `Apostas abertas: ${apostaram} de ${podemApostar}`,
        jogando: vezDe ? `Vez de ${vezDe.nome}` : "Rodada em andamento",
        dealer: "Vez do dealer",
        resultado: `Rodada ${estado.rodadaId} encerrada`
    }[estado.fase];

    return (
        <div className={`placa-fase ${contagem != null && contagem <= 5 ? "placa-urgente" : ""}`}>
            <span role="status" aria-live="polite">{texto}</span>
            {contagem != null && <span className="placa-tempo numeros" aria-label={`${contagem} segundos restantes`}>{contagem}s</span>}
            {contagem != null && <span className="placa-progresso" aria-hidden="true" style={{ transform: `scaleX(${progresso})` }}></span>}
        </div>
    );
}
