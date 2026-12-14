'use client'
import { tocar } from "@/utils/sons";
import { useEffect, useRef } from "react";
import BotaoConfirmar from "../botaoConfirmar";
import { Ficha, FICHAS_DA_BANDEJA } from "./fichas";
import { fichas } from "./rotulos";
import useContagem from "./useContagem";

const SEGUNDOS_DE_ALERTA = 5;

const Tecla = ({ children }) => <kbd className="tecla" aria-hidden="true">{children}</kbd>;

// Barra de ações do jogador logado (continuação do trilho da mesa), conforme a fase:
// apostas: informações à esquerda, fichas no centro, botões à direita.
// Cada clique numa ficha SOMA o valor dela à aposta (50 + 50 = 100).
export default function PainelAcoes({
    estado, recebidoEm, eu, meuJogador, enviando, valorPendente, ultimaAposta,
    onAdicionarFicha, onRepetir, onAllIn, onLimpar, onApostar
}) {
    const contagem = useContagem(estado.restanteMs, recebidoEm);
    const avisou = useRef(null);
    const refAllIn = useRef(null);

    const apostando = (estado.fase === "aguardando" || estado.fase === "apostas") && eu?.podeJogar && eu?.aposta == null;
    const minhaVez = estado.fase === "jogando" && meuJogador?.daVez;
    const urgente = (apostando || minhaVez) && contagem != null && contagem <= SEGUNDOS_DE_ALERTA;

    // Um bipe quando entra nos últimos segundos da aposta ou da sua vez.
    useEffect(() => {
        const chave = `${estado.fase}-${estado.rodadaId}-${estado.vez}`;
        if (urgente && avisou.current !== chave) {
            avisou.current = chave;
            tocar("alerta");
        }
    }, [urgente]);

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
        const podeRepetir = ultimaAposta && ultimaAposta >= 10 && ultimaAposta <= maximo && valorPendente === 0;
        return (
            <div className={`painel-acoes bandeja ${urgente ? "bandeja-urgente" : ""}`}>
                <div className="bandeja-total">
                    <span className="bandeja-rotulo">{fase === "aguardando" ? "Aposte para começar a rodada" : "Sua aposta"}</span>
                    <span className="bandeja-valor numeros">{fichas(valorPendente)}</span>
                    <span className="bandeja-dica" aria-live="polite">
                        {urgente ? <strong className="texto-alerta">Faltam {contagem}s para apostar</strong> : <>mínimo 10, máximo {fichas(maximo)}</>}
                    </span>
                </div>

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

                <div className="bandeja-acoes">
                    {podeRepetir && (
                        <button type="button" className="botao-mesa botao-secundario" onClick={(e) => onRepetir(e.currentTarget)} disabled={enviando}
                            title="Atalho: R">
                            Repetir {fichas(ultimaAposta)} <Tecla>R</Tecla>
                        </button>
                    )}
                    {/* All In: todas as fichas vão para a mesa e a aposta é confirmada (pede um segundo clique) */}
                    <span ref={refAllIn} className="d-inline-flex">
                        <BotaoConfirmar className="botao-mesa botao-all-in" disabled={enviando}
                            onConfirmar={() => onAllIn(maximo, refAllIn.current)} textoConfirmar={`Apostar ${fichas(maximo)}?`}>
                            All In
                        </BotaoConfirmar>
                    </span>
                    <button type="button" className="botao-mesa botao-secundario" onClick={onLimpar} disabled={enviando || valorPendente === 0}>Limpar</button>
                    <button type="button" className="botao-mesa botao-principal" onClick={onApostar} disabled={!valido || enviando} title="Atalho: Enter">
                        {enviando ? <i className="fas fa-spinner fa-spin" aria-hidden="true"></i> : <>Apostar <Tecla>Enter</Tecla></>}
                    </button>
                </div>
            </div>
        );
    }

    if (fase === "jogando") {
        if (!meuJogador) return aviso("Rodada em andamento. Você entra na próxima rodada.");
        if (meuJogador.daVez) {
            return (
                <div className={`painel-acoes painel-aviso ${urgente ? "bandeja-urgente" : ""}`}>
                    Sua vez: você tem <strong className="mx-1 text-dourado numeros">{meuJogador.pontuacao}</strong> pontos.
                    <span className="texto-suave ml-1">Escolha sua jogada nos botões ao lado do seu lugar na mesa.</span>
                    {urgente && <strong className="texto-alerta ml-2" aria-live="polite">Faltam {contagem}s</strong>}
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
