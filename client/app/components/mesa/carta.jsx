'use client'
import { useContext, useLayoutEffect, useRef } from "react";
import ContextoMesa from "./contextoMesa";
import { animarCartaSaindoDoShoe } from "./voo";

// Uma carta da mesa. A carta oculta do dealer chega sem imagem (o servidor não envia);
// quando é revelada, a mesma carta gira e mostra a frente.
const VERSO = "https://deckofcardsapi.com/static/img/back.png";

const VALORES = { A: "Ás", J: "Valete", Q: "Dama", K: "Rei", "0": "10" };
const NAIPES = { S: "espadas", H: "copas", D: "ouros", C: "paus" };

// "QH" -> "Dama de copas", "0S" -> "10 de espadas" (códigos da Deck of Cards API)
export function nomeDaCarta(codigo) {
    if (!codigo) return "Carta";
    const valor = VALORES[codigo[0]] ?? codigo[0];
    return `${valor} de ${NAIPES[codigo[1]] ?? ""}`.trim();
}

// animacao: { atraso } quando a carta acabou de ser distribuída (sai do shoe e vira);
// sem animacao (ex.: recarregou a página), a carta já aparece no lugar.
export default function Carta({ carta, animacao }) {
    const oculta = carta.visivel === "N";
    const { shoeRef } = useContext(ContextoMesa);
    const ref = useRef(null);
    const interiorRef = useRef(null);

    // Roda só na montagem: é quando a carta "chega" na mesa.
    useLayoutEffect(() => {
        if (!animacao) return;
        animarCartaSaindoDoShoe({
            carta: ref.current,
            interior: interiorRef.current,
            shoe: shoeRef.current,
            atraso: animacao.atraso,
            virar: !oculta
        });
    }, []);

    return (
        <div ref={ref} className={`carta ${oculta ? "carta-oculta" : ""}`}>
            <div ref={interiorRef} className="carta-interior">
                <img
                    className="carta-face carta-verso" src={VERSO} width={226} height={314} draggable={false}
                    alt={oculta ? "Carta virada para baixo" : ""} aria-hidden={!oculta}
                />
                {!oculta && <img className="carta-face carta-frente" src={carta.imagem} alt={nomeDaCarta(carta.codigo)} width={226} height={314} draggable={false} />}
            </div>
        </div>
    );
}
