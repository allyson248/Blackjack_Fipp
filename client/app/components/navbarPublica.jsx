'use client'
import Link from "next/link";
import { useContext } from "react";
import UsuarioContext from "../context/userContext";

export default function NavbarPublica() {

    const { usuario, carregando } = useContext(UsuarioContext);

    return (
        <nav className="navbar navbar-expand navbar-dark bg-mesa shadow">
            <div className="container">
                <Link className="navbar-brand font-weight-bold" href="/">
                    <i className="fas fa-gem text-dourado mr-2" aria-hidden="true"></i>FIPP<span className="text-dourado">21</span>
                </Link>
                <div className="ml-auto">
                    {
                        carregando ? null :
                        usuario ?
                        <Link className="btn btn-dourado" href="/salas"><i className="fas fa-door-open mr-1" aria-hidden="true"></i> Minhas salas</Link>
                        :
                        <>
                            <Link className="btn btn-outline-light mr-2" href="/login">Entrar</Link>
                            <Link className="btn btn-dourado" href="/cadastro">Criar conta</Link>
                        </>
                    }
                </div>
            </div>
        </nav>
    );
}
