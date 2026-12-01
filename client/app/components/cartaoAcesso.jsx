import Link from "next/link";

// Moldura comum das telas de login e cadastro.
export default function CartaoAcesso({ titulo, subtitulo, children }) {
    return (
        <main id="conteudo" className="bg-mesa pagina-acesso">
            <div className="container">
                <div className="card o-hidden border-0 shadow-lg">
                    <div className="card-body p-5">
                        <div className="text-center mb-4">
                            <Link href="/" className="h3 font-weight-bold text-gray-900 text-decoration-none">
                                <i className="fas fa-gem text-success mr-2" aria-hidden="true"></i>FIPP<span className="text-success">21</span>
                            </Link>
                            <h1 className="h5 text-gray-800 mt-3 mb-1">{titulo}</h1>
                            <p className="small text-gray-600 mb-0">{subtitulo}</p>
                        </div>
                        {children}
                    </div>
                </div>
            </div>
        </main>
    );
}
