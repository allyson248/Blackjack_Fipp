'use client'
import { criarSocket, emitir } from "@/utils/socket";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import Assento from "./assento";
import Carta from "./carta";
import PainelAcoes from "./painelAcoes";
import { fichas, STATUS } from "./rotulos";
import FaixaFase from "./faixaFase";

// Mesa do jogo em tempo real. Todo o estado vem do servidor pelo WebSocket (evento mesa:estado);
// a página só envia as ações do jogador (apostar, pedir, parar).
export default function Mesa({ salaId, usuarioId }) {
    const router = useRouter();
    const socketRef = useRef(null);
    const ultimaRodadaNotificada = useRef(null);

    const [estado, setEstado] = useState(null);
    const [recebidoEm, setRecebidoEm] = useState(0);
    const [eventos, setEventos] = useState([]);
    const [conectado, setConectado] = useState(false);
    const [enviando, setEnviando] = useState(false);

    useEffect(() => {
        const socket = criarSocket();
        socketRef.current = socket;

        socket.on("connect", async () => {
            setConectado(true);
            const resposta = await emitir(socket, "sala:entrar", { salaId: Number(salaId) });
            if (!resposta.ok) toast.error(resposta.msg);
        });
        socket.on("disconnect", () => setConectado(false));
        socket.on("connect_error", (erro) => {
            setConectado(false);
            if (erro.message === "nao-autenticado") router.replace("/login");
        });
        socket.on("mesa:estado", (novo) => {
            setEstado(novo);
            setRecebidoEm(Date.now());
        });
        socket.on("mesa:evento", (evento) => {
            setEventos((lista) => [{ ...evento, id: `${evento.momento}-${Math.random()}` }, ...lista].slice(0, 40));
        });
        socket.on("mesa:historico", (lista) => {
            setEventos(lista.map((e, i) => ({ ...e, id: `h-${e.momento}-${i}` })).reverse());
        });
        socket.on("erro", ({ msg }) => toast.error(msg));

        return () => socket.disconnect();
    }, [salaId]);

    const eu = estado?.participantes.find((p) => p.usuarioId === usuarioId) ?? null;
    const meuJogador = estado?.jogadores.find((j) => j.usuarioId === usuarioId) ?? null;

    // Aviso do resultado da rodada para o jogador.
    useEffect(() => {
        if (estado?.fase !== "resultado" || !meuJogador?.resultado) return;
        if (ultimaRodadaNotificada.current === estado.rodadaId) return;
        ultimaRodadaNotificada.current = estado.rodadaId;
        const { lucro } = meuJogador.resultado;
        if (lucro > 0) toast.success(`Você ganhou +${fichas(lucro)} fichas!`);
        else if (lucro === 0) toast("Empate: aposta devolvida.", { icon: "🤝" });
        else toast(`Você perdeu ${fichas(meuJogador.aposta)} fichas.`, { icon: "🃏" });
    }, [estado?.fase, estado?.rodadaId]);

    async function enviar(evento, dados) {
        setEnviando(true);
        const resposta = await emitir(socketRef.current, evento, dados);
        setEnviando(false);
        if (!resposta.ok) toast.error(resposta.msg);
    }

    if (!estado) {
        return (
            <div className="mesa-feltro d-flex align-items-center justify-content-center">
                <span className="text-white"><i className="fas fa-spinner fa-spin mr-2" aria-hidden="true"></i>{conectado ? "Carregando a mesa…" : "Conectando à mesa…"}</span>
            </div>
        );
    }

    const dealerStatus = estado.dealer?.status && estado.dealer.status !== "Jogando" ? STATUS[estado.dealer.status] : null;

    return (
        <div className="row">
            <div className="col-xl-9 mb-4">
                <div className="mesa-feltro">
                    {!conectado && <div className="mesa-aviso"><i className="fas fa-wifi mr-1" aria-hidden="true"></i> Reconectando…</div>}

                    <section className="area-dealer" aria-label="Dealer">
                        <div className="rotulo-mesa">Dealer</div>
                        <div className="mao mao-dealer">
                            {estado.dealer
                                ? estado.dealer.cartas.map((carta, i) => <Carta key={carta.ordem} carta={carta} indice={i} />)
                                : <div className="mao-vazia">As cartas aparecem quando a rodada começar</div>}
                        </div>
                        {estado.dealer && (
                            <div className="d-flex align-items-center justify-content-center" style={{ gap: 6 }}>
                                <span className={`pontos ${estado.dealer.pontuacao > 21 ? "pontos-estouro" : ""}`}>
                                    {estado.dealer.pontuacao}{!estado.dealer.revelado && "+?"}
                                </span>
                                {dealerStatus && <span className={`badge ${dealerStatus.classe}`}>{dealerStatus.texto}</span>}
                            </div>
                        )}
                    </section>

                    <FaixaFase estado={estado} recebidoEm={recebidoEm} />

                    <section className="assentos" aria-label="Jogadores da rodada">
                        {estado.jogadores.length > 0
                            ? estado.jogadores.map((j) => <Assento key={j.participanteId} jogador={j} souEu={j.usuarioId === usuarioId} />)
                            : estado.participantes.map((p) => (
                                <div key={p.id} className={`assento assento-espera ${p.usuarioId === usuarioId ? "assento-eu" : ""}`}>
                                    <div className="assento-nome">{p.nome}{p.usuarioId === usuarioId && <span className="assento-voce">você</span>}</div>
                                    {p.aposta != null
                                        ? <div className="assento-aposta"><i className="fas fa-coins" aria-hidden="true"></i> {fichas(p.aposta)}</div>
                                        : <div className="small texto-suave">{!p.conectado ? "fora da mesa" : p.podeJogar ? "apostando…" : "sem saldo"}</div>}
                                </div>
                            ))}
                    </section>
                </div>

                <PainelAcoes
                    estado={estado} eu={eu} meuJogador={meuJogador} enviando={enviando}
                    onApostar={(valor) => enviar("rodada:apostar", { valor })}
                    onPedir={() => enviar("turno:pedir")}
                    onParar={() => enviar("turno:parar")}
                />
            </div>

            <div className="col-xl-3">
                <div className="card shadow mb-4">
                    <div className="card-header py-3">
                        <h6 className="m-0 font-weight-bold text-success"><i className="fas fa-users mr-1" aria-hidden="true"></i> Na sala ({estado.participantes.length})</h6>
                    </div>
                    <ul className="list-group list-group-flush">
                        {estado.participantes.map((p) => (
                            <li key={p.id} className="list-group-item d-flex justify-content-between align-items-center py-2">
                                <span className="text-truncate min-w-0" title={p.conectado ? "Na mesa" : "Fora da mesa"}>
                                    <span className={`ponto-status ${p.conectado ? "ponto-online" : ""}`}></span>
                                    {p.nome}
                                    {p.usuarioId === usuarioId && <span className="badge badge-success ml-1">você</span>}
                                </span>
                                <span className="font-weight-bold text-gray-800 text-nowrap numeros"><i className="fas fa-coins text-dourado mr-1" aria-hidden="true"></i>{fichas(p.saldo)}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="card shadow mb-4">
                    <div className="card-header py-3">
                        <h6 className="m-0 font-weight-bold text-success"><i className="fas fa-history mr-1" aria-hidden="true"></i> Acontecimentos</h6>
                    </div>
                    <ul className="list-group list-group-flush historico">
                        {eventos.length === 0 && <li className="list-group-item small text-gray-600">Nada por enquanto.</li>}
                        {eventos.map((e) => (
                            <li key={e.id} className="list-group-item small py-2 evento">
                                <span className="text-gray-500 mr-2">{new Date(e.momento).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                                {e.texto}
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
        </div>
    );
}
