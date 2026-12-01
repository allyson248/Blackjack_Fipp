import { tocar } from "@/utils/sons";
import { decompor, htmlFicha } from "./fichas";

// Animações de "voo" pela mesa (fichas e cartas), com a Web Animations API.
// Só animam transform e opacity: o navegador faz isso fora da thread principal, sem recalcular o layout.
export const CURVA_SAIDA = "cubic-bezier(0.23, 1, 0.32, 1)";       // ease-out forte
export const CURVA_MOVIMENTO = "cubic-bezier(0.77, 0, 0.175, 1)";  // ease-in-out forte

export function movimentoReduzido() {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function centro(el) {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

// Faz fichas voarem de um elemento até outro (ex.: bandeja -> círculo de aposta).
// As fichas são clones temporários no <body>; ao chegar, somem e onFim é chamado.
export function voarFichas({ valor, de, para, maximo = 4, onFim }) {
    const fichas = decompor(valor).slice(0, maximo);
    if (fichas.length > 0) tocar("ficha", movimentoReduzido() ? 0 : 380);
    if (!de || !para || fichas.length === 0 || movimentoReduzido()) {
        onFim?.();
        return;
    }
    const a = centro(de);
    const b = centro(para);
    let restantes = fichas.length;

    fichas.forEach((v, i) => {
        const el = document.createElement("span");
        el.className = `ficha ficha-v${v} ficha-voando`;
        el.innerHTML = htmlFicha(v);
        el.style.left = `${a.x}px`;
        el.style.top = `${a.y}px`;
        document.body.appendChild(el);

        const dx = b.x - a.x;
        const dy = b.y - a.y - i * 3;
        const animacao = el.animate(
            [
                { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
                { transform: `translate(calc(${dx}px - 50%), calc(${dy}px - 50%)) scale(0.86)`, opacity: 1 }
            ],
            { duration: 420, delay: i * 70, easing: CURVA_SAIDA, fill: "both" }
        );
        animacao.onfinish = () => {
            el.remove();
            restantes -= 1;
            if (restantes === 0) onFim?.();
        };
    });
}

// Carta saindo do baralho (shoe) até a posição final do elemento, virada para baixo,
// e depois virando para cima (se for visível).
export function animarCartaSaindoDoShoe({ carta, interior, shoe, atraso = 0, virar = true }) {
    if (!carta) return;
    tocar("carta", atraso);
    if (virar) tocar("virar", atraso + 420);
    if (movimentoReduzido() || !shoe) {
        carta.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: atraso, fill: "backwards" });
        return;
    }
    const a = centro(carta);
    const b = centro(shoe);
    carta.animate(
        [
            { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) rotate(-14deg) scale(0.82)` },
            { transform: "none" }
        ],
        { duration: 460, delay: atraso, easing: CURVA_SAIDA, fill: "backwards" }
    );
    if (virar && interior) {
        interior.animate(
            [{ transform: "rotateY(180deg)" }, { transform: "rotateY(0deg)" }],
            { duration: 340, delay: atraso + 400, easing: CURVA_MOVIMENTO, fill: "backwards" }
        );
    }
}
