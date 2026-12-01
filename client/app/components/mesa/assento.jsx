import Avatar from "./avatar";
import Carta from "./carta";
import { PilhaFichas } from "./fichas";
import NumeroAnimado from "./numeroAnimado";
import { fichas, STATUS, textoResultado } from "./rotulos";

// Lugar de um jogador na mesa, de cima para baixo (de frente para o dealer):
// cartas e pontos, círculo de aposta com a pilha de fichas, avatar com nome e saldo.
export default function Assento({ lugar, estiloArco, registrar, animacoesCartas, onRemoverFicha, reacao, acoes }) {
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
                        {lugar.dobrou && <span className="selo selo-dobrou">Dobrou</span>}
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
                <span className="avatar-ancora">
                    <Avatar id={lugar.usuarioId} destaque={lugar.daVez} titulo={lugar.nome} refEl={(el) => registrar("avatar", lugar.participanteId, el)} />
                    {reacao && <span key={reacao.id} className="balao-reacao" role="img" aria-label={`${lugar.nome} reagiu ${reacao.emoji}`}>{reacao.emoji}</span>}
                </span>
                <div className="assento-identidade">
                    <span className="assento-nome" title={lugar.nome}>{lugar.souEu ? "Você" : lugar.nome}</span>
                    <span className="assento-saldo numeros">
                        {lugar.saiu ? "saiu da sala" : lugar.saldo != null ? <><NumeroAnimado valor={lugar.saldo} formatar={fichas} /> fichas</> : ""}
                    </span>
                </div>
            </div>

            {acoes && (
                <div className="acoes-no-lugar" role="group" aria-label="Sua jogada">
                    <button type="button" className="acao-lugar acao-pedir" disabled={acoes.enviando} onClick={acoes.onPedir}>
                        <span className="acao-icone" aria-hidden="true">+</span>
                        <span className="acao-texto"><strong>Pedir carta</strong><small>mais uma carta (tecla C)</small></span>
                    </button>
                    {acoes.podeDobrar && (
                        <button type="button" className="acao-lugar acao-dobrar" disabled={acoes.enviando} onClick={acoes.onDobrar}>
                            <span className="acao-icone" aria-hidden="true">×2</span>
                            <span className="acao-texto"><strong>Dobrar</strong><small>+{fichas(acoes.aposta)}, 1 carta e para (D)</small></span>
                        </button>
                    )}
                    <button type="button" className="acao-lugar acao-parar" disabled={acoes.enviando} onClick={acoes.onParar}>
                        <span className="acao-icone" aria-hidden="true"><i className="fas fa-hand-paper"></i></span>
                        <span className="acao-texto"><strong>Parar</strong><small>fica com {lugar.pontuacao} (tecla P)</small></span>
                    </button>
                </div>
            )}
        </div>
    );
}
