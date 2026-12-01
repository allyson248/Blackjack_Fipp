'use client'
import useContagem from "./useContagem";

// Faixa com a fase atual e a contagem regressiva.
// Fica isolada num componente próprio: a contagem atualiza 4x por segundo
// e só esta faixa renderiza de novo, não a mesa inteira.
// Só o texto da fase é anunciado por leitores de tela (aria-live); os segundos não.
export default function FaixaFase({ estado, recebidoEm }) {
    const contagem = useContagem(estado.restanteMs, recebidoEm);

    const total = { apostas: estado.tempos.apostas, jogando: estado.tempos.vez, resultado: estado.tempos.resultado }[estado.fase];
    const progresso = contagem != null && total ? Math.min(1, (contagem * 1000) / total) : 0;
    const vezDe = estado.jogadores.find((j) => j.daVez);
    const apostaram = estado.participantes.filter((p) => p.aposta != null).length;
    const podemApostar = estado.participantes.filter((p) => p.podeJogar && p.conectado).length;

    const banner = {
        aguardando: { icone: "fa-coins", texto: "Mesa aguardando a primeira aposta" },
        apostas: { icone: "fa-coins", texto: `Apostas abertas: ${apostaram} de ${podemApostar} já apostaram` },
        jogando: { icone: "fa-user-clock", texto: vezDe ? `Vez de ${vezDe.nome}` : "Rodada em andamento" },
        dealer: { icone: "fa-user-tie", texto: "Vez do dealer" },
        resultado: { icone: "fa-flag-checkered", texto: `Rodada #${estado.rodadaId} encerrada` }
    }[estado.fase];

    return (
        <div className="faixa-fase">
            <span role="status" aria-live="polite">
                <i className={`fas ${banner.icone} mr-2 text-dourado`} aria-hidden="true"></i>{banner.texto}
            </span>
            {contagem != null && <span className="faixa-tempo" aria-label={`${contagem} segundos restantes`}>{contagem}s</span>}
            {contagem != null && <div className="faixa-progresso" aria-hidden="true" style={{ transform: `scaleX(${progresso})` }}></div>}
        </div>
    );
}
