'use client'
import { useEffect, useRef, useState } from "react";

// Botão para ações destrutivas: o primeiro clique pede confirmação ("Confirmar saída?")
// e só o segundo clique, em até 4 segundos, executa a ação. Sem janelas de diálogo do navegador.
export default function BotaoConfirmar({ onConfirmar, children, textoConfirmar = "Confirmar?", className = "", disabled = false }) {
    const [confirmando, setConfirmando] = useState(false);
    const timer = useRef(null);

    useEffect(() => () => clearTimeout(timer.current), []);

    function clicar() {
        if (confirmando) {
            clearTimeout(timer.current);
            setConfirmando(false);
            onConfirmar();
            return;
        }
        setConfirmando(true);
        timer.current = setTimeout(() => setConfirmando(false), 4000);
    }

    return (
        <button type="button" disabled={disabled} onClick={clicar} className={`${className} ${confirmando ? "botao-confirmando" : ""}`} aria-live="polite">
            {confirmando ? <><i className="fas fa-exclamation-triangle mr-1" aria-hidden="true"></i>{textoConfirmar}</> : children}
        </button>
    );
}
