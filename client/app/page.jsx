import Link from "next/link";
import NavbarPublica from "./components/navbarPublica";

const passos = [
    { titulo: "Crie sua conta", texto: "Nome, e-mail e senha. Leva menos de um minuto." },
    { titulo: "Abra uma mesa ou entre pelo código", texto: "Crie sua sala e passe o código para os amigos, ou entre na sala de alguém." },
    { titulo: "Aposte e enfrente o dealer", texto: "Cada um começa com 1000 fichas. Toda rodada usa um baralho novo, embaralhado na hora." },
];

const regras = [
    ["Objetivo", "Fazer mais pontos que o dealer sem passar de 21. Você joga contra o dealer, não contra os outros jogadores."],
    ["Cartas", "De 2 a 10 valem o número; Valete, Dama e Rei valem 10; o Ás vale 1 ou 11, o que for melhor para você."],
    ["Sua vez", "Peça carta quantas vezes quiser, pare quando estiver satisfeito ou dobre a aposta na primeira decisão. Passou de 21, estourou."],
    ["Dealer", "Revela a carta escondida e compra até ter 17 pontos ou mais."],
    ["Pagamentos", "Vitória paga 1 para 1, empate devolve a aposta e o Blackjack (Ás + carta de 10 nas duas primeiras) paga 3 para 2."],
];

export default function Home() {
    return (
        <div className="salao">
            <NavbarPublica />

            <main id="conteudo">
                <section className="vitrine">
                    <div className="vitrine-texto">
                        <h1 className="vitrine-titulo">Puxe uma cadeira. A mesa está aberta.</h1>
                        <p className="vitrine-lead">
                            Blackjack em tempo real com os seus amigos: cada um aposta, decide a própria jogada
                            e enfrenta o dealer na mesma mesa, rodada após rodada.
                        </p>
                        <div className="vitrine-acoes">
                            <Link href="/cadastro" className="botao-salao botao-salao-principal">Criar conta e jogar</Link>
                            <Link href="/login" className="botao-salao botao-salao-secundario">Já tenho conta</Link>
                        </div>
                    </div>

                    {/* mesinha de demonstração: as cartas saem do baralho e viram (uma vez, ao abrir a página) */}
                    <div className="vitrine-mesa" aria-hidden="true">
                        <div className="mini-shoe"></div>
                        <div className="mini-carta mini-carta-1">
                            <img src="https://deckofcardsapi.com/static/img/back.png" alt="" width={226} height={314} className="mini-verso" />
                            <img src="https://deckofcardsapi.com/static/img/AS.png" alt="" width={226} height={314} className="mini-frente" fetchPriority="high" />
                        </div>
                        <div className="mini-carta mini-carta-2">
                            <img src="https://deckofcardsapi.com/static/img/back.png" alt="" width={226} height={314} className="mini-verso" />
                            <img src="https://deckofcardsapi.com/static/img/KH.png" alt="" width={226} height={314} className="mini-frente" fetchPriority="high" />
                        </div>
                        <div className="mini-placar">21</div>
                        <div className="mini-fichas">
                            <span className="ficha ficha-v100"><span className="ficha-valor">100</span></span>
                            <span className="ficha ficha-v25"><span className="ficha-valor">25</span></span>
                        </div>
                        <p className="mini-impressao">Blackjack paga 3 para 2</p>
                    </div>
                </section>

                <section className="salao-secao">
                    <h2 className="salao-titulo">Como funciona</h2>
                    <ol className="passos">
                        {passos.map((passo, i) => (
                            <li key={passo.titulo} className="passo">
                                <span className="passo-numero">{i + 1}</span>
                                <h3 className="passo-titulo">{passo.titulo}</h3>
                                <p className="passo-texto">{passo.texto}</p>
                            </li>
                        ))}
                    </ol>
                </section>

                <section className="salao-secao">
                    <h2 className="salao-titulo">Como se joga</h2>
                    <dl className="regras-feltro">
                        {regras.map(([titulo, texto]) => (
                            <div key={titulo} className="regra">
                                <dt>{titulo}</dt>
                                <dd>{texto}</dd>
                            </div>
                        ))}
                    </dl>
                </section>
            </main>

            <footer className="salao-rodape">
                FIPP21, projeto de Programação Fullstack 2. Cartas fornecidas pela Deck of Cards API.
            </footer>
        </div>
    );
}
