'use client'
import { criarSocket, emitir } from "@/utils/socket";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import Assento from "./assento";
import Avatar from "./avatar";
import Carta from "./carta";
import ContextoMesa from "./contextoMesa";
import FaixaFase from "./faixaFase";
import { Ficha } from "./fichas";
import ImpressaoFeltro from "./impressaoFeltro";
import PainelAcoes from "./painelAcoes";
import { fichas, STATUS } from "./rotulos";
import { voarFichas } from "./voo";

const INTERVALO_DISTRIBUICAO = 200; // ms entre uma carta e outra na distribuição
const CHAVE_IMERSIVA = "fipp21:mesa-imersiva";

// Posição de cada lugar no arco da mesa: os das pontas ficam mais altos e levemente girados para o centro.
function estiloDoArco(i, n) {
    if (n <= 1) return undefined;
    const t = (i / (n - 1)) * 2 - 1; // -1 (esquerda) .. 1 (direita)
    return { "--arco-y": `${-(t * t) * 44}px`, "--arco-r": `${t * 6}deg` };
}

// Mesa do jogo em tempo real. Todo o estado vem do servidor pelo WebSocket (evento mesa:estado);
// a página só envia as ações do jogador e encena as mudanças (fichas e cartas em movimento).
export default function Mesa({ salaId, usuarioId, titulo }) {
    const router = useRouter();
    const socketRef = useRef(null);
    const ultimaRodadaNotificada = useRef(null);
    const shoeRef = useRef(null);
    const dealerRef = useRef(null);
    const elementos = useRef({ aposta: new Map(), avatar: new Map() });
    const anteriorRef = useRef(null);
    const cartasConhecidas = useRef(null);

    const [estado, setEstado] = useState(null);
    const [recebidoEm, setRecebidoEm] = useState(0);
    const [eventos, setEventos] = useState([]);
    const [conectado, setConectado] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [pendentes, setPendentes] = useState([]);           // fichas da minha aposta ainda não confirmada
    const [ocultas, setOcultas] = useState(() => new Set());  // apostas de outros ainda "voando" até a mesa
    const [pagamentos, setPagamentos] = useState(() => new Map()); // participanteId -> 'pagando' | 'pago' | 'perdeu'
    const [imersiva, setImersiva] = useState(false);
    const [historicoAberto, setHistoricoAberto] = useState(false);

    // ---------------- WebSocket ----------------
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

    // ---------------- Modo imersivo (mesa ocupando a janela) ----------------
    useEffect(() => {
        setImersiva(localStorage.getItem(CHAVE_IMERSIVA) === "1");
    }, []);

    useEffect(() => {
        localStorage.setItem(CHAVE_IMERSIVA, imersiva ? "1" : "0");
        document.body.classList.toggle("com-mesa-imersiva", imersiva);
        if (!imersiva) setHistoricoAberto(false);
        const aoTeclar = (e) => { if (e.key === "Escape") setImersiva(false); };
        if (imersiva) window.addEventListener("keydown", aoTeclar);
        return () => {
            window.removeEventListener("keydown", aoTeclar);
            document.body.classList.remove("com-mesa-imersiva");
        };
    }, [imersiva]);

    const registrar = useCallback((tipo, id, el) => {
        if (el) elementos.current[tipo].set(id, el);
        else elementos.current[tipo].delete(id);
    }, []);

    const eu = estado?.participantes.find((p) => p.usuarioId === usuarioId) ?? null;
    const meuJogador = estado?.jogadores.find((j) => j.usuarioId === usuarioId) ?? null;
    const valorPendente = pendentes.reduce((soma, f) => soma + f.valor, 0);
    const valorPendenteNaMesa = pendentes.filter((f) => f.pousou).reduce((soma, f) => soma + f.valor, 0);

    // ---------------- Cartas: quais acabaram de ser distribuídas (e em que ordem) ----------------
    // Na primeira vez (entrou/recarregou) nenhuma carta anima: elas já estão na mesa.
    const animacoesCartas = useMemo(() => {
        const mapa = new Map();
        const conhecidas = cartasConhecidas.current;
        if (!estado || !conhecidas) return mapa;

        const novas = [];
        estado.jogadores.forEach((j, posicao) => j.cartas.forEach((c) => {
            if (!conhecidas.has(`${estado.rodadaId}:${j.participanteId}:${c.ordem}`)) novas.push({ chave: `${j.participanteId}:${c.ordem}`, ordem: c.ordem, posicao });
        }));
        estado.dealer?.cartas.forEach((c) => {
            if (!conhecidas.has(`${estado.rodadaId}:d:${c.ordem}`)) novas.push({ chave: `d:${c.ordem}`, ordem: c.ordem, posicao: Infinity });
        });
        // Ordem real da distribuição: 1ª carta de cada jogador, dealer, 2ª carta de cada jogador, dealer...
        novas.sort((a, b) => a.ordem - b.ordem || a.posicao - b.posicao);
        novas.forEach((c, i) => mapa.set(c.chave, { atraso: i * INTERVALO_DISTRIBUICAO }));
        return mapa;
    }, [estado]);

    useEffect(() => {
        if (!estado) return;
        const conhecidas = new Set();
        estado.jogadores.forEach((j) => j.cartas.forEach((c) => conhecidas.add(`${estado.rodadaId}:${j.participanteId}:${c.ordem}`)));
        estado.dealer?.cartas.forEach((c) => conhecidas.add(`${estado.rodadaId}:d:${c.ordem}`));
        cartasConhecidas.current = conhecidas;
    }, [estado]);

    // ---------------- Fichas: apostas dos outros e pagamentos ----------------
    // useLayoutEffect: esconde a pilha e lança o voo antes do navegador pintar (sem "piscar").
    useLayoutEffect(() => {
        const anterior = anteriorRef.current;
        anteriorRef.current = estado;
        if (!estado || !anterior) return;
        const { aposta: circulos, avatar: avatares } = elementos.current;

        if (estado.rodadaId !== anterior.rodadaId || (estado.fase === "apostas" && anterior.fase !== "apostas")) {
            setPagamentos(new Map());
        }

        // Aposta de outro jogador confirmada: as fichas saem do avatar dele até o círculo.
        if (estado.fase === "apostas" || estado.fase === "aguardando") {
            for (const p of estado.participantes) {
                const antes = anterior.participantes.find((x) => x.id === p.id)?.aposta ?? null;
                if (antes != null || p.aposta == null || p.usuarioId === usuarioId) continue;
                setOcultas((atual) => new Set(atual).add(p.id));
                voarFichas({
                    valor: p.aposta, de: avatares.get(p.id), para: circulos.get(p.id),
                    onFim: () => setOcultas((atual) => { const novo = new Set(atual); novo.delete(p.id); return novo; })
                });
            }
        }

        // Resultado: o dealer paga quem ganhou e recolhe as fichas de quem perdeu.
        if (estado.fase === "resultado" && anterior.fase !== "resultado") {
            const novos = new Map();
            for (const j of estado.jogadores) {
                if (!j.resultado) continue;
                const circulo = circulos.get(j.participanteId);
                if (j.resultado.lucro > 0) {
                    novos.set(j.participanteId, "pagando");
                    voarFichas({
                        valor: j.resultado.lucro, de: dealerRef.current, para: circulo,
                        onFim: () => setPagamentos((atual) => new Map(atual).set(j.participanteId, "pago"))
                    });
                } else if (j.resultado.lucro < 0) {
                    novos.set(j.participanteId, "perdeu");
                    voarFichas({ valor: j.aposta, de: circulo, para: dealerRef.current });
                }
            }
            setPagamentos(novos);
        }
    }, [estado]);

    // A aposta pendente só vale na fase de apostas e enquanto não foi confirmada.
    useEffect(() => {
        if (!estado) return;
        if (!["aguardando", "apostas"].includes(estado.fase) || eu?.aposta != null) setPendentes([]);
    }, [estado?.fase, eu?.aposta]);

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

    // ---------------- Ações ----------------
    async function enviar(evento, dados) {
        setEnviando(true);
        const resposta = await emitir(socketRef.current, evento, dados);
        setEnviando(false);
        if (!resposta.ok) toast.error(resposta.msg);
        return resposta;
    }

    // Cada ficha clicada soma à aposta e voa da bandeja até o meu círculo de aposta.
    function adicionarFicha(valor, origem, maximoFichas = 1) {
        const id = `${Date.now()}-${Math.random()}`;
        setPendentes((lista) => [...lista, { id, valor, pousou: false }]);
        voarFichas({
            valor, de: origem, para: elementos.current.aposta.get(eu?.id), maximo: maximoFichas,
            onFim: () => setPendentes((lista) => lista.map((f) => (f.id === id ? { ...f, pousou: true } : f)))
        });
    }

    async function apostar() {
        const resposta = await enviar("rodada:apostar", { valor: valorPendente });
        if (resposta.ok) setPendentes([]);
    }

    if (!estado) {
        return (
            <div className="mesa mesa-carregando">
                <span><i className="fas fa-spinner fa-spin mr-2" aria-hidden="true"></i>{conectado ? "Carregando a mesa…" : "Conectando à mesa…"}</span>
            </div>
        );
    }

    // ---------------- Lugares da mesa ----------------
    const porId = new Map(estado.participantes.map((p) => [p.id, p]));
    const emRodada = estado.jogadores.length > 0;
    const lugares = emRodada
        ? estado.jogadores.map((j) => {
            const situacao = pagamentos.get(j.participanteId);
            let valorPilha = j.aposta;
            if (estado.fase === "resultado" && situacao === "perdeu") valorPilha = 0;
            if (estado.fase === "resultado" && situacao === "pago") valorPilha = j.resultado.pagamento;
            return { ...j, saldo: porId.get(j.participanteId)?.saldo ?? null, souEu: j.usuarioId === usuarioId, valorPilha, pendente: false };
        })
        : estado.participantes
            .filter((p) => p.conectado || p.aposta != null || p.usuarioId === usuarioId)
            .map((p) => {
                const souEu = p.usuarioId === usuarioId;
                const valorPilha = p.aposta != null ? (ocultas.has(p.id) ? 0 : p.aposta) : souEu ? valorPendenteNaMesa : 0;
                return {
                    participanteId: p.id, usuarioId: p.usuarioId, nome: p.nome, saldo: p.saldo, aposta: p.aposta,
                    cartas: [], souEu, valorPilha, pendente: souEu && p.aposta == null && pendentes.length > 0,
                    legenda: !p.conectado ? "fora da mesa" : !p.podeJogar ? "sem saldo" : p.aposta == null ? "apostando…" : ""
                };
            });
    const assistindo = emRodada ? estado.participantes.filter((p) => !estado.jogadores.some((j) => j.participanteId === p.id)) : [];
    const dealerStatus = estado.dealer?.status && estado.dealer.status !== "Jogando" ? STATUS[estado.dealer.status] : null;

    const painelLateral = (
        <>
            <div className="lateral-bloco">
                <h2 className="lateral-titulo">Na sala ({estado.participantes.length})</h2>
                <ul className="lateral-lista">
                    {estado.participantes.map((p) => (
                        <li key={p.id}>
                            <span className="text-truncate min-w-0" title={p.conectado ? "Na mesa" : "Fora da mesa"}>
                                <span className={`ponto-status ${p.conectado ? "ponto-online" : ""}`}></span>
                                {p.usuarioId === usuarioId ? "Você" : p.nome}
                            </span>
                            <span className="numeros text-nowrap">{fichas(p.saldo)}</span>
                        </li>
                    ))}
                </ul>
            </div>
            <div className="lateral-bloco">
                <h2 className="lateral-titulo">Acontecimentos</h2>
                <ul className="lateral-lista historico">
                    {eventos.length === 0 && <li className="texto-suave">Nada por enquanto.</li>}
                    {eventos.map((e) => (
                        <li key={e.id} className="evento">
                            <span className="evento-hora numeros">{new Date(e.momento).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
                            <span>{e.texto}</span>
                        </li>
                    ))}
                </ul>
            </div>
        </>
    );

    return (
        <ContextoMesa.Provider value={{ shoeRef }}>
            <div className={`mesa-area ${imersiva ? "mesa-imersiva" : ""}`}>
                <div className="mesa-principal">
                    <div className="mesa-barra">
                        {imersiva && <span className="mesa-titulo">{titulo}</span>}
                        <div className="mesa-barra-botoes">
                            {imersiva && (
                                <button type="button" className="botao-mesa botao-secundario botao-pequeno" onClick={() => setHistoricoAberto((v) => !v)} aria-expanded={historicoAberto}>
                                    <i className="fas fa-history mr-1" aria-hidden="true"></i>{historicoAberto ? "Fechar painel" : "Sala e histórico"}
                                </button>
                            )}
                            <button type="button" className="botao-mesa botao-secundario botao-pequeno" onClick={() => setImersiva((v) => !v)} aria-pressed={imersiva}>
                                <i className={`fas ${imersiva ? "fa-compress" : "fa-expand"} mr-1`} aria-hidden="true"></i>{imersiva ? "Sair da mesa cheia" : "Maximizar mesa"}
                            </button>
                        </div>
                    </div>

                    <div className="mesa">
                        {!conectado && <div className="mesa-aviso"><i className="fas fa-wifi mr-1" aria-hidden="true"></i> Reconectando…</div>}

                        <div className="mesa-topo">
                            <div className="bandeja-dealer" ref={dealerRef} aria-hidden="true">
                                {[250, 100, 50, 25, 10].map((v) => (
                                    <span key={v} className="bandeja-dealer-coluna"><Ficha valor={v} tamanho={30} /></span>
                                ))}
                            </div>
                            <div className="shoe" ref={shoeRef} role="img" aria-label="Baralho da rodada">
                                <span className="shoe-carta"></span>
                                <span className="shoe-carta"></span>
                                <span className="shoe-carta"></span>
                            </div>
                        </div>

                        <section className="area-dealer" aria-label="Dealer">
                            <div className="mao mao-dealer">
                                {estado.dealer?.cartas.map((carta) => <Carta key={carta.ordem} carta={carta} animacao={animacoesCartas.get(`d:${carta.ordem}`)} />)}
                            </div>
                            <div className="dealer-identidade">
                                <Avatar dealer titulo="Dealer" />
                                <span className="dealer-nome">Dealer</span>
                                {estado.dealer && (
                                    <span className={`pontos ${estado.dealer.pontuacao > 21 ? "pontos-estouro" : ""}`}>
                                        {estado.dealer.pontuacao}{!estado.dealer.revelado && "+?"}
                                    </span>
                                )}
                                {dealerStatus && <span className={`selo ${dealerStatus.classe}`}>{dealerStatus.texto}</span>}
                            </div>
                        </section>

                        <ImpressaoFeltro />
                        <FaixaFase estado={estado} recebidoEm={recebidoEm} />

                        <section className="assentos" aria-label="Jogadores">
                            {lugares.map((lugar, i) => (
                                <Assento
                                    key={lugar.participanteId}
                                    lugar={lugar}
                                    estiloArco={estiloDoArco(i, lugares.length)}
                                    registrar={registrar}
                                    animacoesCartas={animacoesCartas}
                                    onRemoverFicha={lugar.souEu ? () => setPendentes((lista) => lista.slice(0, -1)) : undefined}
                                />
                            ))}
                        </section>
                        {assistindo.length > 0 && (
                            <p className="assistindo">Assistindo esta rodada: {assistindo.map((p) => (p.usuarioId === usuarioId ? "você" : p.nome)).join(", ")}</p>
                        )}
                    </div>

                    <PainelAcoes
                        estado={estado} eu={eu} meuJogador={meuJogador} enviando={enviando} valorPendente={valorPendente}
                        onAdicionarFicha={(valor, origem) => adicionarFicha(valor, origem)}
                        onTudo={(maximo, origem) => { const resto = maximo - valorPendente; if (resto > 0) adicionarFicha(resto, origem, 4); }}
                        onLimpar={() => setPendentes([])}
                        onApostar={apostar}
                        onPedir={() => enviar("turno:pedir")}
                        onParar={() => enviar("turno:parar")}
                    />
                </div>

                {(!imersiva || historicoAberto) && (
                    <aside className={imersiva ? "mesa-gaveta" : "mesa-lateral"} aria-label="Sala e histórico">
                        {painelLateral}
                    </aside>
                )}
            </div>
        </ContextoMesa.Provider>
    );
}
