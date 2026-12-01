import Avatar from "./avatar";
import Carta from "./carta";
import { PilhaFichas } from "./fichas";
import { fichas, STATUS, textoResultado } from "./rotulos";

// Lugar de um jogador na mesa, de cima para baixo (de frente para o dealer):
// cartas e pontos, círculo de aposta com a pilha de fichas, avatar com nome e saldo.
export default function Assento({ lugar, estiloArco, registrar, animacoesCartas, onRemoverFicha }) {
    const status = lugar.status ? STATUS[lugar.status] ?? STATUS.Jogando : null;
    const resultado = textoResultado(lugar.resultado, lugar.aposta);
    const podeRemover = lugar.pendente && onRemoverFicha;

    return (
        <div
            className={`assento ${lugar.daVez ? "assento-vez" : ""} ${lugar.saiu ? "assento-saiu" : ""} ${lugar.souEu ? "assento-eu" : ""}`}
            style={estiloArco}
        >
            <div className="assento-cartas">
                <div className="mao">
                    {lugar.cartas.map((carta) => (
                        <Carta key={carta.ordem} carta={carta} animacao={animacoesCartas.get(`${lugar.participanteId}:${carta.ordem}`)} />
                    ))}
                </div>
                {lugar.cartas.length > 0 && (
                    <div className="assento-placar">
                        <span className={`pontos ${lugar.pontuacao > 21 ? "pontos-estouro" : ""}`}>{lugar.pontuacao}</span>
                        {lugar.blackjackNatural
                            ? <span className="selo selo-blackjack">Blackjack</span>
                            : status && <span className={`selo ${status.classe}`}>{lugar.daVez ? "Na vez" : status.texto}</span>}
                    </div>
                )}
            </div>

            <button
                type="button"
                ref={(el) => registrar("aposta", lugar.participanteId, el)}
                className={`circulo-aposta ${podeRemover ? "circulo-removivel" : ""}`}
                onClick={podeRemover ? onRemoverFicha : undefined}
                disabled={!podeRemover}
                aria-label={podeRemover ? "Tirar a última ficha da aposta" : `Aposta de ${lugar.nome}: ${fichas(lugar.valorPilha)}`}
            >
                <PilhaFichas valor={lugar.valorPilha} pendente={lugar.pendente} />
            </button>
            {(lugar.valorPilha > 0 || lugar.legenda) && (
                <div className={`aposta-total numeros ${lugar.valorPilha > 0 ? "" : "aposta-vazia"}`}>
                    {lugar.valorPilha > 0 ? fichas(lugar.valorPilha) : lugar.legenda}
                </div>
            )}
            {resultado && (
                <div className={`resultado ${lugar.resultado.lucro > 0 ? "resultado-ganho" : lugar.resultado.lucro < 0 ? "resultado-perda" : "resultado-empate"}`}>
                    {resultado}
                </div>
            )}

            <div className="assento-jogador">
                <Avatar id={lugar.usuarioId} destaque={lugar.daVez} titulo={lugar.nome} refEl={(el) => registrar("avatar", lugar.participanteId, el)} />
                <div className="assento-identidade">
                    <span className="assento-nome" title={lugar.nome}>{lugar.souEu ? "Você" : lugar.nome}</span>
                    <span className="assento-saldo numeros">
                        {lugar.saiu ? "saiu da sala" : lugar.saldo != null ? `${fichas(lugar.saldo)} fichas` : ""}
                    </span>
                </div>
            </div>
        </div>
    );
}
