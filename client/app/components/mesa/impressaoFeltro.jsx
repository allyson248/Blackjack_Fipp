// Texto impresso no feltro, em arco, como nas mesas de cassino.
export default function ImpressaoFeltro() {
    return (
        <div className="impressao-feltro" aria-hidden="true">
            <svg viewBox="0 0 600 120" preserveAspectRatio="xMidYMid meet">
                <defs>
                    <path id="arco-impressao" d="M 40 30 Q 300 125 560 30" />
                </defs>
                <path className="impressao-linha" d="M 70 46 Q 300 138 530 46" />
                <text className="impressao-titulo">
                    <textPath href="#arco-impressao" startOffset="50%" textAnchor="middle">Blackjack paga 3 para 2</textPath>
                </text>
            </svg>
            <p className="impressao-regra">O dealer pede até 16 e para no 17</p>
        </div>
    );
}
