'use client'
import { useEffect, useState } from "react";

// Segundos restantes até o prazo informado pelo servidor (restanteMs).
// Usa o relógio local a partir do momento em que o estado chegou, então não depende do horário do servidor.
export default function useContagem(restanteMs, recebidoEm) {
    const [agora, setAgora] = useState(Date.now());

    useEffect(() => {
        if (restanteMs == null) return;
        const intervalo = setInterval(() => setAgora(Date.now()), 250);
        return () => clearInterval(intervalo);
    }, [restanteMs, recebidoEm]);

    if (restanteMs == null) return null;
    const restante = Math.max(0, restanteMs - (agora - recebidoEm));
    return Math.ceil(restante / 1000);
}
