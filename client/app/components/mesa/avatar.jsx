// Avatar padrão ("bonequinho"). A cor do fundo vem do id do jogador, para diferenciar quem é quem.
const CORES = ["#7a3b2e", "#2f5d8a", "#6b4c8a", "#2e6b5a", "#8a6a2f", "#5a6b2e", "#8a3b5e", "#3b5e6b"];

export default function Avatar({ id = 0, dealer = false, destaque = false, titulo, refEl }) {
    const cor = dealer ? "#1b1b1b" : CORES[Math.abs(Number(id)) % CORES.length];
    return (
        <span ref={refEl} className={`avatar ${destaque ? "avatar-destaque" : ""} ${dealer ? "avatar-dealer" : ""}`} style={{ "--cor-avatar": cor }} title={titulo}>
            <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
                <circle cx="20" cy="15" r="7.5" />
                <path d="M5.5 37c0-8.6 6.5-14 14.5-14s14.5 5.4 14.5 14z" />
                {dealer && <path className="avatar-gravata" d="M15.5 24.5 20 27l4.5-2.5v5L20 27l-4.5 2.5z" />}
            </svg>
        </span>
    );
}
