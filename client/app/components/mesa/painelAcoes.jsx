'use client'
import { useState } from "react";
import { fichas } from "./rotulos";

const FICHAS_RAPIDAS = [10, 25, 50, 100, 250];

// Ações do jogador logado, de acordo com a fase da mesa.
export default function PainelAcoes({ estado, eu, meuJogador, enviando, onApostar, onPedir, onParar }) {
    const [valor, setValor] = useState(50);

    if (!eu) return null;

    const { fase } = estado;
    const vezDe = estado.jogadores.find((j) => j.daVez);

    // Fase de apostas (ou mesa aguardando a primeira aposta)
    if (fase === "aguardando" || fase === "apostas") {
        if (!eu.podeJogar) {
            return (
                <div className="painel-acoes painel-info">
                    <i className="fas fa-ban mr-2" aria-hidden="true"></i>Seu saldo ({fichas(eu.saldo)}) não é suficiente: é preciso ter mais de 10 fichas para jogar.
                    <span className="ml-1 texto-suave">Saia da sala e entre de novo para recomeçar com 1000 fichas.</span>
                </div>
            );
        }
        if (eu.aposta != null) {
            return (
                <div className="painel-acoes painel-info">
                    <i className="fas fa-check-circle text-dourado mr-2" aria-hidden="true"></i>
                    Aposta de <strong className="mx-1">{fichas(eu.aposta)}</strong> confirmada. Aguardando os outros jogadores…
                </div>
            );
        }
        const maximo = Math.floor(eu.saldo);
        const valido = Number.isInteger(valor) && valor >= 10 && valor <= maximo;
        return (
            <form className="painel-acoes" onSubmit={(e) => { e.preventDefault(); if (valido) onApostar(valor); }}>
                <div className="painel-titulo">{fase === "aguardando" ? "Faça uma aposta para começar a rodada" : "Faça sua aposta"}</div>
                <div className="d-flex flex-wrap align-items-center justify-content-center" style={{ gap: 8 }}>
                    {FICHAS_RAPIDAS.filter((f) => f <= maximo).map((f) => (
                        <button type="button" key={f} className={`ficha ${valor === f ? "ficha-ativa" : ""}`} onClick={() => setValor(f)}>{f}</button>
                    ))}
                    <button type="button" className={`ficha ficha-tudo ${valor === maximo ? "ficha-ativa" : ""}`} onClick={() => setValor(maximo)}>Tudo</button>
                    <input
                        type="number" min={10} max={maximo} step={1} value={Number.isNaN(valor) ? "" : valor}
                        onChange={(e) => setValor(parseInt(e.target.value, 10))}
                        className="form-control input-aposta" name="aposta" autoComplete="off" aria-label="Valor da aposta"
                    />
                    <button type="submit" disabled={!valido || enviando} className="btn btn-dourado btn-acao">
                        {enviando ? <i className="fas fa-spinner fa-spin" aria-hidden="true"></i> : "Apostar"}
                    </button>
                </div>
                <div className="painel-dica">Mínimo 10, máximo {fichas(maximo)} (seu saldo)</div>
            </form>
        );
    }

    if (fase === "jogando") {
        if (!meuJogador) return <div className="painel-acoes painel-info"><i className="fas fa-hourglass-half mr-2" aria-hidden="true"></i>Rodada em andamento. Você entra na próxima rodada.</div>;
        if (meuJogador.daVez) {
            return (
                <div className="painel-acoes">
                    <div className="painel-titulo">Sua vez! Você tem <strong>{meuJogador.pontuacao}</strong> pontos.</div>
                    <div className="d-flex justify-content-center" style={{ gap: 12 }}>
                        <button disabled={enviando} onClick={onPedir} className="btn btn-dourado btn-acao btn-lg"><i className="fas fa-plus mr-2" aria-hidden="true"></i>Pedir carta</button>
                        <button disabled={enviando} onClick={onParar} className="btn btn-light btn-acao btn-lg"><i className="fas fa-hand-paper mr-2" aria-hidden="true"></i>Parar</button>
                    </div>
                </div>
            );
        }
        if (meuJogador.status !== "Jogando") {
            return <div className="painel-acoes painel-info">Você terminou com <strong className="mx-1">{meuJogador.pontuacao}</strong> pontos. Aguardando {vezDe ? vezDe.nome : "os outros jogadores"}...</div>;
        }
        return <div className="painel-acoes painel-info"><i className="fas fa-hourglass-half mr-2" aria-hidden="true"></i>Aguardando a vez de {vezDe?.nome ?? "outro jogador"}...</div>;
    }

    if (fase === "dealer") return <div className="painel-acoes painel-info"><i className="fas fa-user-tie mr-2" aria-hidden="true"></i>O dealer está jogando…</div>;

    if (fase === "resultado") {
        if (!meuJogador?.resultado) return <div className="painel-acoes painel-info">Rodada encerrada. A próxima começa em instantes.</div>;
        const { lucro } = meuJogador.resultado;
        return (
            <div className="painel-acoes painel-info">
                {lucro > 0 ? <>Você ganhou <strong className="text-dourado mx-1">+{fichas(lucro)}</strong> fichas!</>
                    : lucro === 0 ? <>Empate: sua aposta foi devolvida.</>
                    : <>Você perdeu <strong className="mx-1">{fichas(meuJogador.aposta)}</strong> fichas.</>}
                <span className="ml-2 texto-suave">Próxima rodada em instantes.</span>
            </div>
        );
    }
    return null;
}
