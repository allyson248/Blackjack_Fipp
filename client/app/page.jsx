import Link from "next/link";
import NavbarPublica from "./components/navbarPublica";

const passos = [
    { icone: "fa-user-plus", titulo: "Crie sua conta", texto: "Cadastro rápido com nome, e-mail e senha." },
    { icone: "fa-door-open", titulo: "Crie ou entre em uma sala", texto: "Abra sua própria mesa ou entre na de um amigo pelo código da sala." },
    { icone: "fa-coins", titulo: "Aposte e jogue", texto: "Todos começam com 1000 fichas. Cada rodada usa um baralho novo, embaralhado na hora." },
];

const regras = [
    ["Objetivo", "Fazer mais pontos que o dealer sem passar de 21. Você joga contra o dealer, não contra os outros jogadores."],
    ["Valor das cartas", "2 a 10 valem o número; Valete, Dama e Rei valem 10; o Ás vale 1 ou 11, o que for melhor para você."],
    ["Sua vez", "Peça carta (Hit) quantas vezes quiser ou pare (Stand). Passou de 21, estourou e perdeu a aposta."],
    ["Dealer", "Revela a carta oculta e compra obrigatoriamente até ter 17 pontos ou mais."],
    ["Pagamentos", "Vitória paga 1:1, empate devolve a aposta e Blackjack natural (Ás + carta de 10 nas duas primeiras) paga 3:2."],
];

export default function Home() {
    return (
        <div className="bg-white">
            <NavbarPublica></NavbarPublica>

            <section id="conteudo" className="hero bg-mesa">
                <div className="container">
                    <div className="row align-items-center">
                        <div className="col-lg-7">
                            <h1>Blackjack multiplayer<br />com os amigos.</h1>
                            <p className="lead my-4">
                                A FIPP21 é uma plataforma para jogar 21 em tempo real: cada jogador aposta,
                                decide suas jogadas e enfrenta o dealer na mesma mesa, rodada após rodada.
                            </p>
                            <Link href="/cadastro" className="btn btn-dourado btn-lg mr-2">Começar a jogar</Link>
                            <Link href="/login" className="btn btn-outline-light btn-lg">Já tenho conta</Link>
                        </div>
                        <div className="col-lg-5">
                            <div className="hero-cartas">
                                <img src="https://deckofcardsapi.com/static/img/AS.png" alt="Ás de espadas" width={140} height={194} fetchPriority="high" />
                                <img src="https://deckofcardsapi.com/static/img/KH.png" alt="Rei de copas" width={140} height={194} fetchPriority="high" />
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="container py-5">
                <h2 className="text-center text-gray-800 font-weight-bold mb-5">Como funciona</h2>
                <div className="row text-center">
                    {passos.map((passo) => (
                        <div key={passo.titulo} className="col-md-4 mb-4">
                            <div className="icone-passo mb-3"><i className={`fas ${passo.icone}`}></i></div>
                            <h5 className="font-weight-bold text-gray-800">{passo.titulo}</h5>
                            <p className="text-gray-600">{passo.texto}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className="bg-gray-100 py-5">
                <div className="container">
                    <h2 className="text-center text-gray-800 font-weight-bold mb-4">Regras do 21</h2>
                    <div className="row justify-content-center">
                        <div className="col-lg-9">
                            {regras.map(([titulo, texto]) => (
                                <div key={titulo} className="card shadow-sm mb-3">
                                    <div className="card-body py-3">
                                        <h6 className="font-weight-bold text-success mb-1">{titulo}</h6>
                                        <span className="text-gray-700">{texto}</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            <footer className="py-4 text-center text-gray-600 small">
                FIPP21 &middot; Projeto de Programação Fullstack 2 &middot; Cartas fornecidas pela Deck of Cards API
            </footer>
        </div>
    );
}
