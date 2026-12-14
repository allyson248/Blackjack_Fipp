// Fichas no padrão de cassino: a cor indica o valor.
export const FICHAS_DA_BANDEJA = [10, 25, 50, 100, 250];
const DENOMINACOES = [250, 100, 50, 25, 10, 5, 1];
const MAX_FICHAS_NA_PILHA = 8;

// Decompõe um valor nas fichas que o representam (125 -> [100, 25]).
export function decompor(valor) {
    let resto = Math.floor(Number(valor) || 0);
    const fichas = [];
    for (const d of DENOMINACOES) {
        while (resto >= d) {
            fichas.push(d);
            resto -= d;
        }
    }
    return fichas;
}

export function Ficha({ valor, tamanho }) {
    return (
        <span className={`ficha ficha-v${valor}`} style={tamanho ? { "--tam": `${tamanho}px` } : undefined} aria-hidden="true">
            <span className="ficha-valor">{valor}</span>
        </span>
    );
}

// HTML da ficha para os "clones" que voam pela tela (criados fora do React).
export function htmlFicha(valor) {
    return `<span class="ficha-valor">${Number(valor)}</span>`;
}

// Pilha de fichas no círculo de aposta. Fichas maiores embaixo.
export function PilhaFichas({ valor, pendente = false }) {
    const fichas = decompor(valor).slice(0, MAX_FICHAS_NA_PILHA).reverse();
    if (fichas.length === 0) return null;
    return (
        <span className={`pilha ${pendente ? "pilha-pendente" : ""}`} aria-hidden="true">
            {fichas.map((v, i) => (
                <span key={i} className={`ficha ficha-v${v}`} style={{ "--i": i }}>
                    <span className="ficha-valor">{v}</span>
                </span>
            ))}
        </span>
    );
}
