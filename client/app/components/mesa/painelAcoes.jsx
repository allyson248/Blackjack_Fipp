'use client'
import { Ficha, FICHAS_DA_BANDEJA } from "./fichas";
import { fichas } from "./rotulos";

// Bandeja de fichas e ações do jogador logado, de acordo com a fase da mesa.
// Cada clique numa ficha SOMA o valor dela à aposta (50 + 50 = 100).
export default function PainelAcoes({
    estado, eu, meuJogador, enviando, valorPendente,
    onAdicionarFicha, onTudo, onLimpar, onApostar, onPedir, onParar
}) {
    if (!eu) return null;

    const { fase } = estado;
    const vezDe = estado.jogadores.find((j) => j.daVez);

    const aviso = (conteudo) => <div className="painel-acoes painel-aviso">{conteudo}</div>;

    if (fase === "aguardando" || fase === "apostas") {
        if (!eu.podeJogar) {
            return aviso(<>
                Seu saldo ({fichas(eu.saldo)}) não é suficiente: é preciso ter mais de 10 fichas para jogar.
                <span className="texto-suave ml-1">Saia da sala e entre de novo para recomeçar com 1000 fichas.</span>
            </>);
        }
        if (eu.aposta != null) {
            return aviso(<>Aposta de <strong className="mx-1 text-dourado">{fichas(eu.aposta)}</strong> na mesa. Aguardando os outros jogadores…</>);
        }

        const maximo = Math.floor(eu.saldo);
        const valido = valorPendente >= 10 && valorPendente <= maximo;
        return (
            <div className="painel-acoes bandeja">
                <div className="bandeja-fichas" role="group" aria-label="Fichas: cada clique soma à aposta">
                    {FICHAS_DA_BANDEJA.map((f) => (
                        <button
                            type="button" key={f} className="botao-ficha"
                            disabled={valorPendente + f > maximo || enviando}
                            onClick={(e) => onAdicionarFicha(f, e.currentTarget)}
                            aria-label={`Somar ficha de ${f}`}
                        >
                            <Ficha valor={f} />
                        </button>
                    ))}
                </div>
                <div className="bandeja-total">
                    <span className="bandeja-rotulo">{fase === "aguardando" ? "Aposte para começar a rodada" : "Sua aposta"}</span>
                    <span className="bandeja-valor numeros">{fichas(valorPendente)}</span>
                    <span className="bandeja-dica">mínimo 10, máximo {fichas(maximo)}</span>
                </div>
                <div className="bandeja-acoes">
                    <button type="button" className="botao-mesa botao-secundario" onClick={(e) => onTudo(maximo, e.currentTarget)} disabled={enviando || valorPendente === maximo}>Tudo</button>
                    <button type="button" className="botao-mesa botao-secundario" onClick={onLimpar} disabled={enviando || valorPendente === 0}>Limpar</button>
                    <button type="button" className="botao-mesa botao-principal" onClick={onApostar} disabled={!valido || enviando}>
                        {enviando ? <i className="fas fa-spinner fa-spin" aria-hidden="true"></i> : "Apostar"}
                    </button>
                </div>
            </div>
        );
    }

    if (fase === "jogando") {
        if (!meuJogador) return aviso("Rodada em andamento. Você entra na próxima rodada.");
        if (meuJogador.daVez) {
            return (
                <div className="painel-acoes painel-vez">
                    <span className="painel-vez-texto">Sua vez: você tem <strong className="numeros">{meuJogador.pontuacao}</strong> pontos</span>
                    <div className="d-flex" style={{ gap: 12 }}>
                        <button disabled={enviando} onClick={onPedir} className="botao-mesa botao-principal botao-grande">Pedir carta</button>
                        <button disabled={enviando} onClick={onParar} className="botao-mesa botao-secundario botao-grande">Parar</button>
                    </div>
                </div>
            );
        }
        if (meuJogador.status !== "Jogando") {
            return aviso(<>Você parou com <strong className="mx-1 numeros">{meuJogador.pontuacao}</strong>. Aguardando {vezDe ? vezDe.nome : "os outros jogadores"}…</>);
        }
        return aviso(`Aguardando a vez de ${vezDe?.nome ?? "outro jogador"}…`);
    }

    if (fase === "dealer") return aviso("O dealer está jogando…");

    if (fase === "resultado") {
        if (!meuJogador?.resultado) return aviso("Rodada encerrada. A próxima começa em instantes.");
        const { lucro } = meuJogador.resultado;
        return aviso(<>
            {lucro > 0 ? <>Você ganhou <strong className="text-dourado mx-1 numeros">+{fichas(lucro)}</strong> fichas.</>
                : lucro === 0 ? <>Empate: sua aposta voltou para você.</>
                : <>Você perdeu <strong className="mx-1 numeros">{fichas(meuJogador.aposta)}</strong> fichas.</>}
            <span className="texto-suave ml-2">A próxima rodada começa em instantes.</span>
        </>);
    }
    return null;
}
