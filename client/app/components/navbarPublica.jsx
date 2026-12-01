'use client'
import Link from "next/link";
import { useContext } from "react";
import UsuarioContext from "../context/userContext";

export default function NavbarPublica() {

    const { usuario, carregando } = useContext(UsuarioContext);

    return (
        <nav className="salao-nav" aria-label="Principal">
            <Link className="marca" href="/">FIPP<span>21</span></Link>
            <div className="salao-nav-acoes">
                {
                    carregando ? null :
                    usuario ?
                    <Link className="botao-salao botao-salao-principal botao-salao-pequeno" href="/salas">Minhas salas</Link>
                    :
                    <>
                        <Link className="botao-salao botao-salao-secundario botao-salao-pequeno" href="/login">Entrar</Link>
                        <Link className="botao-salao botao-salao-principal botao-salao-pequeno" href="/cadastro">Criar conta</Link>
                    </>
                }
            </div>
        </nav>
    );
}
