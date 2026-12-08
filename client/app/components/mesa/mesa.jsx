'use client'
import { ApiClient } from "@/utils/apiClient";
import { criarSocket, emitir } from "@/utils/socket";
import { definirSomMudo, somMudo, tocar } from "@/utils/sons";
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
import PainelLateral from "./painelLateral";
import ResultadoRodada from "./resultadoRodada";
import { fichas, STATUS } from "./rotulos";
import { voarFichas } from "./voo";

const INTERVALO_DISTRIBUICAO = 200; // ms entre uma carta e outra na distribuição
const CHAVE_IMERSIVA = "fipp21:mesa-imersiva";
export const REACOES = ["👏", "😮", "😂", "😬", "🔥", "🍀"];
const PASSO_ARCO_GRAUS = 13; // abertura do arco entre um lugar e o próximo
const RAIO_ARCO = 520;       // px: raio do arco dos lugares

// Distribui os lugares no arco, de frente para o dealer. Cada jogador se vê no CENTRO da mesa
// (assim os botões da vez ficam sempre no mesmo lugar da tela); os outros alternam à volta dele,
// pela ordem de entrada, começando pela direita: direita, esquerda, direita...
// Quem só está assistindo vê o 1º a entrar no centro.
// Devolve as posições da esquerda para a direita, com "vazios" para manter o centro no centro.
function montarArco(lugares) {
    const porOrdem = [...lugares].sort((a, b) => a.ordem - b.ordem);
    const eu = porOrdem.find((l) => l.souEu);
    const ordenados = eu ? [eu, ...porOrdem.filter((l) => l !== eu)] : porOrdem;
    const posicoes = ordenados.map((lugar, k) => ({ lugar, passo: k === 0 ? 0 : k % 2 === 1 ? (k + 1) / 2 : -(k / 2) }));
    const maior = Math.max(0, ...posicoes.map((p) => Math.abs(p.passo)));
    const porPasso = new Map(posicoes.map((p) => [p.passo, p.lugar]));
    const resultado = [];
    for (let passo = -maior; passo <= maior; passo++) {
        const angulo = passo * PASSO_ARCO_GRAUS;
        const rad = (angulo * Math.PI) / 180;
        resultado.push({
            passo,
            lugar: porPasso.get(passo) ?? null,
            // os das pontas sobem (acompanham a borda curva) e giram para ficar de frente para o dealer
            estilo: { "--arco-y": `${-RAIO_ARCO * (1 - Math.cos(rad))}px`, "--arco-r": `${-angulo * 0.5}deg` }
        });
    }
    return resultado;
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
    const acoesTeclado = useRef({});

    const [estado, setEstado] = useState(null);
    const [recebidoEm, setRecebidoEm] = useState(0);
    const [eventos, setEventos] = useState([]);
    const [conectado, setConectado] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [pendentes, setPendentes] = useState([]);           // fichas da minha aposta ainda não confirmada
    const [ocultas, setOcultas] = useState(() => new Set());  // apostas de outros ainda "voando" até a mesa
    const [pagamentos, setPagamentos] = useState(() => new Map()); // participanteId -> 'pagando' | 'pago' | 'perdeu'
    const [imersiva, setImersiva] = useState(false);
    const [painelAberto, setPainelAberto] = useState(false);
    const [mudo, setMudo] = useState(false);
    const [ultimaAposta, setUltimaAposta] = useState(null);
    const [reacoes, setReacoes] = useState(() => new Map()); // usuarioId -> { emoji, id }
    const [historicoRodadas, setHistoricoRodadas] = useState([]);
    const [avisoResultado, setAvisoResultado] = useState(null); // resultado da rodada no meio da tela

    const chaveUltimaAposta = `fipp21:ultima-aposta:${salaId}`;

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
        socket.on("mesa:reacao", ({ usuarioId: autor, emoji, id }) => {
            setReacoes((atual) => new Map(atual).set(autor, { emoji, id }));
            setTimeout(() => setReacoes((atual) => {
                if (atual.get(autor)?.id !== id) return atual;
                const novo = new Map(atual);
                novo.delete(autor);
                return novo;
            }), 2600);
        });
        socket.on("erro", ({ msg }) => toast.error(msg));

        return () => socket.disconnect();
    }, [salaId]);

    // ---------------- Preferências salvas no navegador ----------------
    useEffect(() => {
        setImersiva(localStorage.getItem(CHAVE_IMERSIVA) === "1");
        setMudo(somMudo());
        const salva = Number(localStorage.getItem(chaveUltimaAposta));
        if (salva > 0) setUltimaAposta(salva);
    }, [salaId]);

    // Modo imersivo: a mesa ocupa a janela; Esc volta.
    useEffect(() => {
        localStorage.setItem(CHAVE_IMERSIVA, imersiva ? "1" : "0");
        document.body.classList.toggle("com-mesa-imersiva", imersiva);
        if (!imersiva) setPainelAberto(false);
        const aoTeclar = (e) => { if (e.key === "Escape") setImersiva(false); };
        if (imersiva) window.addEventListener("keydown", aoTeclar);
        return () => {
            window.removeEventListener("keydown", aoTeclar);
            document.body.classList.remove("com-mesa-imersiva");
        };
    }, [imersiva]);

    // Histórico de rodadas (placar): carrega ao entrar e sempre que uma rodada termina.
    const carregarRodadas = useCallback(async () => {
        const lista = await ApiClient.get(`/sala/${salaId}/rodadas`);
        if (lista) setHistoricoRodadas(lista);
    }, [salaId]);
    useEffect(() => { carregarRodadas(); }, [carregarRodadas]);
    useEffect(() => { if (estado?.fase === "resultado") carregarRodadas(); }, [estado?.fase, estado?.rodadaId]);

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

    // ---------------- Fichas e sons das mudanças de estado ----------------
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

        // Alguém dobrou: a segunda aposta sai do avatar até o círculo.
        if (estado.fase === "jogando" || estado.fase === "dealer") {
            for (const j of estado.jogadores) {
                const antes = anterior.jogadores.find((x) => x.participanteId === j.participanteId)?.aposta;
                if (antes != null && j.aposta > antes) {
                    voarFichas({ valor: j.aposta - antes, de: avatares.get(j.participanteId), para: circulos.get(j.participanteId) });
                }
            }
        }

        // A carta oculta do dealer virou.
        if (estado.dealer?.revelado && !anterior.dealer?.revelado) tocar("virar");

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

    // Aviso e som do resultado da rodada para o jogador.
    useEffect(() => {
        if (estado?.fase !== "resultado" || !meuJogador?.resultado) return;
        if (ultimaRodadaNotificada.current === estado.rodadaId) return;
        ultimaRodadaNotificada.current = estado.rodadaId;
        const { lucro, pagamento, status } = meuJogador.resultado;
        setAvisoResultado({
            rodadaId: estado.rodadaId, status, lucro, pagamento,
            aposta: meuJogador.aposta,
            pontos: meuJogador.pontuacao,
            blackjack: meuJogador.blackjackNatural,
            dealerPontos: estado.dealer?.pontuacao,
            dealerEstourou: estado.dealer?.status === "Estourou",
            saldo: eu?.saldo ?? null
        });
        if (lucro > 0) tocar("vitoria", 450);
        else if (lucro < 0) tocar("derrota", 300);
    }, [estado?.fase, estado?.rodadaId]);

    // O aviso some sozinho quando a fase de resultado acaba.
    useEffect(() => {
        if (estado && estado.fase !== "resultado") setAvisoResultado(null);
    }, [estado?.fase]);

    const fecharResultado = useCallback(() => {
        setAvisoResultado(null);
        if (socketRef.current) emitir(socketRef.current, "rodada:proxima");
    }, []);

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
        const valor = valorPendente;
        const resposta = await enviar("rodada:apostar", { valor });
        if (resposta.ok) {
            setPendentes([]);
            setUltimaAposta(valor);
            localStorage.setItem(chaveUltimaAposta, String(valor));
        }
    }

    // All In: as fichas que faltam voam até o círculo e a aposta do saldo inteiro é enviada na hora.
    async function allIn(maximo, origem) {
        const resto = maximo - valorPendente;
        if (resto > 0) adicionarFicha(resto, origem, 6);
        const resposta = await enviar("rodada:apostar", { valor: maximo });
        if (resposta.ok) {
            setPendentes([]);
            setUltimaAposta(maximo);
            localStorage.setItem(chaveUltimaAposta, String(maximo));
        }
    }

    function repetir(origem) {
        if (!ultimaAposta || valorPendente > 0) return;
        adicionarFicha(ultimaAposta, origem, 4);
    }

    function alternarSom() {
        const novo = !mudo;
        setMudo(novo);
        definirSomMudo(novo);
        if (!novo) tocar("ficha");
    }

    function reagir(emoji) {
        emitir(socketRef.current, "mesa:reagir", { emoji });
    }

    // ---------------- Atalhos de teclado ----------------
    // C = pedir carta, P = parar, D = dobrar, R = repetir aposta, Enter = apostar.
    // guardado num ref a cada render: o listener (registrado uma vez) sempre usa os valores e funções atuais
    acoesTeclado.current = { estado, eu, meuJogador, valorPendente, enviando, ultimaAposta, apostar, repetir };
    useEffect(() => {
        function aoTeclar(e) {
            if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
            if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
            const { estado: est, eu: euAtual, meuJogador: mj, valorPendente: pend, enviando: env, ultimaAposta: ult, apostar: apostarAgora, repetir: repetirAgora } = acoesTeclado.current;
            if (!est || env) return;
            const tecla = e.key.toLowerCase();
            const minhaVez = est.fase === "jogando" && mj?.daVez;
            const apostando = ["aguardando", "apostas"].includes(est.fase) && euAtual?.podeJogar && euAtual?.aposta == null;

            if (minhaVez && tecla === "c") { e.preventDefault(); enviar("turno:pedir"); }
            else if (minhaVez && tecla === "p") { e.preventDefault(); enviar("turno:parar"); }
            else if (minhaVez && tecla === "d" && mj.podeDobrar) { e.preventDefault(); enviar("turno:dobrar"); }
            else if (apostando && tecla === "r" && ult && pend === 0) { e.preventDefault(); repetirAgora(elementos.current.avatar.get(euAtual.id)); }
            else if (apostando && e.key === "Enter" && pend >= 10 && !e.target.closest?.("button")) { e.preventDefault(); apostarAgora(); }
        }
        window.addEventListener("keydown", aoTeclar);
        return () => window.removeEventListener("keydown", aoTeclar);
    }, []);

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
        ? estado.jogadores.map((j, i) => {
            const situacao = pagamentos.get(j.participanteId);
            let valorPilha = j.aposta;
            if (estado.fase === "resultado" && situacao === "perdeu") valorPilha = 0;
            if (estado.fase === "resultado" && situacao === "pago") valorPilha = j.resultado.pagamento;
            const participante = porId.get(j.participanteId);
            return { ...j, ordem: participante?.ordem ?? 1000 + i, saldo: participante?.saldo ?? null, souEu: j.usuarioId === usuarioId, valorPilha, pendente: false };
        })
        : estado.participantes
            .filter((p) => p.conectado || p.aposta != null || p.usuarioId === usuarioId)
            .map((p) => {
                const souEu = p.usuarioId === usuarioId;
                const valorPilha = p.aposta != null ? (ocultas.has(p.id) ? 0 : p.aposta) : souEu ? valorPendenteNaMesa : 0;
                return {
                    participanteId: p.id, usuarioId: p.usuarioId, nome: p.nome, saldo: p.saldo, aposta: p.aposta, ordem: p.ordem,
                    cartas: [], souEu, valorPilha, pendente: souEu && p.aposta == null && pendentes.length > 0,
                    legenda: !p.conectado ? "fora da mesa" : !p.podeJogar ? "sem saldo" : p.aposta == null ? "apostando…" : ""
                };
            });
    const arco = montarArco(lugares);
    const assistindo = emRodada ? estado.participantes.filter((p) => !estado.jogadores.some((j) => j.participanteId === p.id)) : [];
    const dealerStatus = estado.dealer?.status && estado.dealer.status !== "Jogando" ? STATUS[estado.dealer.status] : null;

    const lateral = (
        <PainelLateral
            participantes={estado.participantes} usuarioId={usuarioId}
            eventos={eventos} rodadas={historicoRodadas}
        />
    );

    return (
        <ContextoMesa.Provider value={{ shoeRef }}>
            <div className={`mesa-area ${imersiva ? "mesa-imersiva" : ""}`}>
                <div className="mesa-principal">
                    <div className="mesa-barra">
                        {imersiva && <span className="mesa-titulo">{titulo}</span>}
                        {/* fora do feltro: assim não fica por cima dos botões Pedir/Parar */}
                        {assistindo.length > 0 && (
                            <p className="assistindo"><i className="fas fa-eye mr-1" aria-hidden="true"></i>Assistindo esta rodada: {assistindo.map((p) => (p.usuarioId === usuarioId ? "você" : p.nome)).join(", ")}</p>
                        )}
                        <div className="reacoes" role="group" aria-label="Reações rápidas">
                            {REACOES.map((emoji) => (
                                <button key={emoji} type="button" className="botao-reacao" onClick={() => reagir(emoji)} aria-label={`Reagir com ${emoji}`}>{emoji}</button>
                            ))}
                        </div>
                        <div className="mesa-barra-botoes">
                            <button type="button" className="botao-mesa botao-secundario botao-pequeno" onClick={alternarSom} aria-pressed={!mudo}>
                                <i className={`fas ${mudo ? "fa-volume-mute" : "fa-volume-up"} mr-1`} aria-hidden="true"></i>{mudo ? "Som desligado" : "Som ligado"}
                            </button>
                            {imersiva && (
                                <button type="button" className="botao-mesa botao-secundario botao-pequeno" onClick={() => setPainelAberto((v) => !v)} aria-expanded={painelAberto}>
                                    <i className="fas fa-trophy mr-1" aria-hidden="true"></i>{painelAberto ? "Fechar painel" : "Placar e histórico"}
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
                            {arco.map(({ passo, lugar, estilo }) => lugar ? (
                                <Assento
                                    key={lugar.participanteId}
                                    lugar={lugar}
                                    estiloArco={estilo}
                                    registrar={registrar}
                                    animacoesCartas={animacoesCartas}
                                    reacao={reacoes.get(lugar.usuarioId)}
                                    acoes={lugar.souEu && lugar.daVez && estado.fase === "jogando" ? {
                                        enviando, podeDobrar: lugar.podeDobrar, aposta: lugar.aposta,
                                        onPedir: () => enviar("turno:pedir"),
                                        onParar: () => enviar("turno:parar"),
                                        onDobrar: () => enviar("turno:dobrar")
                                    } : undefined}
                                    onRemoverFicha={lugar.souEu ? () => setPendentes((lista) => lista.slice(0, -1)) : undefined}
                                />
                            ) : <div key={`vazio${passo}`} className="assento assento-livre" style={estilo} aria-hidden="true"></div>)}
                        </section>
                    </div>

                    <PainelAcoes
                        estado={estado} recebidoEm={recebidoEm} eu={eu} meuJogador={meuJogador} enviando={enviando}
                        valorPendente={valorPendente} ultimaAposta={ultimaAposta}
                        onAdicionarFicha={(valor, origem) => adicionarFicha(valor, origem)}
                        onRepetir={repetir}
                        onAllIn={allIn}
                        onLimpar={() => setPendentes([])}
                        onApostar={apostar}
                    />
                </div>

                {(!imersiva || painelAberto) && (
                    <aside className={imersiva ? "mesa-gaveta" : "mesa-lateral"} aria-label="Placar e histórico">
                        {lateral}
                    </aside>
                )}
            </div>
            {avisoResultado && <ResultadoRodada key={avisoResultado.rodadaId} resultado={avisoResultado} onFechar={fecharResultado} />}
        </ContextoMesa.Provider>
    );
}
