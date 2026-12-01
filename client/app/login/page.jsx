'use client'

import { ApiClient } from "@/utils/apiClient";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useContext, useRef, useState } from "react";
import toast from "react-hot-toast";
import UsuarioContext from "../context/userContext";
import CartaoAcesso from "../components/cartaoAcesso";

// Página para onde voltar depois do login (?voltar=/sala/3), aceitando só caminhos internos.
function destinoAposLogin() {
    const voltar = new URLSearchParams(window.location.search).get("voltar");
    return voltar && voltar.startsWith("/") && !voltar.startsWith("//") ? voltar : "/salas";
}

export default function Login() {

    const email = useRef("");
    const senha = useRef("");
    const [enviando, setEnviando] = useState(false);

    const { setUsuario } = useContext(UsuarioContext);
    const router = useRouter();

    async function logar(e) {
        e.preventDefault();
        if (email.current.value.trim() == "" || senha.current.value == "") {
            toast.error("Preencha o e-mail e a senha!");
            return;
        }

        setEnviando(true);
        const resposta = await ApiClient.post("/login", {
            email: email.current.value,
            senha: senha.current.value
        });
        setEnviando(false);

        if (resposta) {
            setUsuario(resposta.usuario);
            toast.success(`Bem-vindo, ${resposta.usuario.nome}!`);
            router.replace(destinoAposLogin());
        }
        else {
            // 401 não gera toast no ApiClient; aqui avisamos o usuário.
            toast.error("E-mail ou senha incorretos!");
        }
    }

    return (
        <CartaoAcesso titulo="Entrar na plataforma" subtitulo="Acesse sua conta para criar ou entrar em salas">
            <form onSubmit={logar}>
                <div className="form-group">
                    <label htmlFor="login-email">E-mail</label>
                    <input ref={email} id="login-email" name="email" type="email" className="form-control" autoComplete="email" spellCheck={false} autoFocus />
                </div>
                <div className="form-group">
                    <label htmlFor="login-senha">Senha</label>
                    <input ref={senha} id="login-senha" name="senha" type="password" className="form-control" autoComplete="current-password" />
                </div>
                <button type="submit" disabled={enviando} className="botao-salao botao-salao-principal botao-salao-bloco">
                    {enviando ? <i className="fas fa-spinner fa-spin" aria-hidden="true"></i> : <><i className="fas fa-sign-in-alt mr-1" aria-hidden="true"></i> Entrar</>}
                </button>
            </form>
            <hr />
            <div className="text-center small">
                Ainda não tem conta? <Link href="/cadastro">Crie uma agora</Link>
            </div>
        </CartaoAcesso>
    );
}
