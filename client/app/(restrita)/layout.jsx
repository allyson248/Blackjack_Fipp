'use client'
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useContext, useEffect, useRef } from "react";
import UsuarioContext from "../context/userContext";

// Layout da área restrita (/salas, /sala/[id]). O proxy.js já barra quem não tem o cookie;
// aqui tratamos o cookie que existe mas não é mais válido (expirado ou usuário removido).
export default function LayoutRestrito({ children }) {

    const { usuario, carregando, logout } = useContext(UsuarioContext);
    const pathname = usePathname();
    const saindo = useRef(false);

    function sair() {
        if (saindo.current) return;
        saindo.current = true;
        logout();
    }

    useEffect(() => {
        if (!carregando && !usuario) sair();
    }, [carregando, usuario]);

    if (carregando || !usuario) {
        return (
            <div className="bg-mesa d-flex align-items-center justify-content-center" style={{ minHeight: "100vh" }}>
                <i className="fas fa-spinner fa-spin fa-2x text-white" aria-hidden="true"></i>
            </div>
        );
    }

    return (
        <div id="wrapper">
            <ul className="navbar-nav bg-mesa sidebar sidebar-dark accordion" id="accordionSidebar">
                <Link className="sidebar-brand d-flex align-items-center justify-content-center" href="/salas">
                    <div className="sidebar-brand-icon"><i className="fas fa-gem text-dourado" aria-hidden="true"></i></div>
                    <div className="sidebar-brand-text mx-3">FIPP<sup className="text-dourado">21</sup></div>
                </Link>

                <hr className="sidebar-divider my-0" />

                <li className={`nav-item ${pathname.startsWith("/sala") ? "active" : ""}`}>
                    <Link className="nav-link" href="/salas">
                        <i className="fas fa-fw fa-door-open" aria-hidden="true"></i>
                        <span>Minhas salas</span>
                    </Link>
                </li>

                <hr className="sidebar-divider" />

                <li className="nav-item">
                    <Link className="nav-link" href="/">
                        <i className="fas fa-fw fa-info-circle" aria-hidden="true"></i>
                        <span>Sobre a FIPP21</span>
                    </Link>
                </li>
            </ul>

            <div id="content-wrapper" className="d-flex flex-column">
                <div id="content">
                    <nav className="navbar navbar-expand navbar-light bg-white topbar mb-4 static-top shadow">
                        <ul className="navbar-nav ml-auto align-items-center">
                            <li className="nav-item mr-3">
                                <span className="text-gray-700">
                                    <i className="fas fa-user-circle mr-1 text-success" aria-hidden="true"></i>{usuario.nome}
                                </span>
                            </li>
                            <div className="topbar-divider d-none d-sm-block"></div>
                            <li className="nav-item">
                                <button className="btn btn-sm btn-outline-secondary" onClick={sair}>
                                    <i className="fas fa-sign-out-alt mr-1" aria-hidden="true"></i> Sair
                                </button>
                            </li>
                        </ul>
                    </nav>

                    <main id="conteudo" className="container-fluid">
                        {children}
                    </main>
                </div>

                <footer className="sticky-footer bg-white">
                    <div className="container my-auto">
                        <div className="copyright text-center my-auto">
                            <span>FIPP21 &copy; Programação Fullstack 2</span>
                        </div>
                    </div>
                </footer>
            </div>
        </div>
    );
}
