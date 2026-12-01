'use client'
import { useEffect, useRef, useState } from "react";
import { movimentoReduzido } from "./voo";

// Número que "conta" até o novo valor (ex.: saldo subindo depois de um pagamento).
export default function NumeroAnimado({ valor, formatar = (v) => v, duracao = 700 }) {
    const [exibido, setExibido] = useState(valor);
    const anterior = useRef(valor);

    useEffect(() => {
        const de = anterior.current;
        anterior.current = valor;
        if (de === valor || de == null || valor == null || movimentoReduzido()) {
            setExibido(valor);
            return;
        }
        let quadro;
        const inicio = performance.now();
        const passo = (agora) => {
            const t = Math.min(1, (agora - inicio) / duracao);
            const suave = 1 - Math.pow(1 - t, 3); // ease-out
            setExibido(de + (valor - de) * suave);
            if (t < 1) quadro = requestAnimationFrame(passo);
        };
        quadro = requestAnimationFrame(passo);
        return () => cancelAnimationFrame(quadro);
    }, [valor]);

    return <>{formatar(Math.round(exibido))}</>;
}
