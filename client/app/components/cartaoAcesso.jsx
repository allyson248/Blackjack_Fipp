import Link from "next/link";

// Moldura comum das telas de login e cadastro: um painel de feltro com trilho de couro.
export default function CartaoAcesso({ titulo, subtitulo, children }) {
    return (
        <main id="conteudo" className="salao acesso">
            <div className="acesso-painel">
                <Link href="/" className="marca acesso-marca">FIPP<span>21</span></Link>
                <h1 className="acesso-titulo">{titulo}</h1>
                <p className="acesso-subtitulo">{subtitulo}</p>
                {children}
            </div>
        </main>
    );
}
