import Carta from "./carta";
import { fichas, STATUS, textoResultado } from "./rotulos";

// Lugar de um jogador na mesa: cartas, pontos, aposta, status e resultado.
export default function Assento({ jogador, souEu }) {
    const status = STATUS[jogador.status] ?? STATUS.Jogando;
    const resultado = textoResultado(jogador.resultado, jogador.aposta);

    return (
        <div className={`assento ${jogador.daVez ? "assento-vez" : ""} ${jogador.saiu ? "assento-saiu" : ""} ${souEu ? "assento-eu" : ""}`}>
            <div className="mao">
                {jogador.cartas.map((carta, i) => <Carta key={carta.ordem} carta={carta} indice={i} />)}
            </div>

            <div className="assento-info">
                <div className="assento-nome" title={jogador.nome}>
                    {jogador.nome}{souEu && <span className="assento-voce">você</span>}
                </div>
                <div className="d-flex align-items-center justify-content-center flex-wrap" style={{ gap: 6 }}>
                    <span className={`pontos ${jogador.pontuacao > 21 ? "pontos-estouro" : ""}`}>{jogador.pontuacao}</span>
                    {jogador.blackjackNatural
                        ? <span className="badge badge-dourado">Blackjack</span>
                        : <span className={`badge ${status.classe}`}>{jogador.daVez ? "Na vez" : status.texto}</span>}
                </div>
                <div className="assento-aposta"><i className="fas fa-coins" aria-hidden="true"></i> {fichas(jogador.aposta)}</div>
                {resultado && (
                    <div className={`resultado ${jogador.resultado.lucro > 0 ? "resultado-ganho" : jogador.resultado.lucro < 0 ? "resultado-perda" : "resultado-empate"}`}>
                        {resultado}
                    </div>
                )}
                {jogador.saiu && <div className="small texto-suave">saiu da sala</div>}
            </div>
        </div>
    );
}
