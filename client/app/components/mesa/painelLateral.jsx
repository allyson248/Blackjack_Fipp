'use client'
import { useState } from "react";
import Avatar from "./avatar";
import { fichas, STATUS } from "./rotulos";

const ABAS = [
    { id: "placar", rotulo: "Placar" },
    { id: "rodadas", rotulo: "Rodadas" },
    { id: "acontecimentos", rotulo: "Acontecimentos" }
];

// Painel ao lado da mesa (ou gaveta no modo imersivo): placar da sala, últimas rodadas e acontecimentos.
export default function PainelLateral({ participantes, usuarioId, eventos, rodadas }) {
    const [aba, setAba] = useState("placar");
    const ranking = [...participantes].sort((a, b) => b.saldo - a.saldo);

    return (
        <div className="painel-lateral">
            <div className="abas" role="tablist" aria-label="Informações da sala">
                {ABAS.map((a) => (
                    <button
                        key={a.id} type="button" role="tab" id={`aba-${a.id}`}
                        aria-selected={aba === a.id} aria-controls={`painel-${a.id}`}
                        className={`aba ${aba === a.id ? "aba-ativa" : ""}`} onClick={() => setAba(a.id)}
                    >
                        {a.rotulo}
                    </button>
                ))}
            </div>

            {aba === "placar" && (
                <ol id="painel-placar" role="tabpanel" aria-labelledby="aba-placar" className="lateral-lista placar">
                    {ranking.map((p, i) => (
                        <li key={p.id} className={p.usuarioId === usuarioId ? "placar-eu" : ""}>
                            <span className="placar-posicao numeros">{i + 1}º</span>
                            <Avatar id={p.usuarioId} titulo={p.nome} />
                            <span className="placar-nome text-truncate min-w-0" title={p.conectado ? "Na mesa" : "Fora da mesa"}>
                                <span className={`ponto-status ${p.conectado ? "ponto-online" : ""}`}></span>
                                {p.usuarioId === usuarioId ? "Você" : p.nome}
                            </span>
                            <span className="placar-saldo numeros">{fichas(p.saldo)}</span>
                        </li>
                    ))}
                </ol>
            )}

            {aba === "rodadas" && (
                <ul id="painel-rodadas" role="tabpanel" aria-labelledby="aba-rodadas" className="lateral-lista rodadas">
                    {rodadas.length === 0 && <li className="texto-vazio">Nenhuma rodada encerrada ainda.</li>}
                    {rodadas.map((r) => (
                        <li key={r.id} className="rodada">
                            <div className="rodada-cabecalho">
                                <span className="rodada-numero">Rodada {r.id}</span>
                                {r.dealer && <span className="rodada-dealer">Dealer <strong className="numeros">{r.dealer.soma}</strong>{r.dealer.status === "Estourou" ? " (estourou)" : ""}</span>}
                            </div>
                            {r.jogadores.map((j, i) => {
                                const status = STATUS[j.status];
                                return (
                                    <div key={i} className="rodada-jogador">
                                        <span className="text-truncate min-w-0">{j.usuarioId === usuarioId ? "Você" : j.nome}</span>
                                        <span className="numeros">{j.soma}</span>
                                        <span className={`selo ${status?.classe ?? ""}`}>{status?.texto ?? j.status}</span>
                                        <span className="numeros rodada-aposta">{fichas(j.aposta)}</span>
                                    </div>
                                );
                            })}
                        </li>
                    ))}
                </ul>
            )}

            {aba === "acontecimentos" && (
                <ul id="painel-acontecimentos" role="tabpanel" aria-labelledby="aba-acontecimentos" className="lateral-lista historico">
                    {eventos.length === 0 && <li className="texto-vazio">Nada por enquanto.</li>}
                    {eventos.map((e) => (
                        <li key={e.id} className="evento">
                            <span className="evento-hora numeros">{new Date(e.momento).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                            <span>{e.texto}</span>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
