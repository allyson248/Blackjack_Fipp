'use client'

import { ApiClient } from "@/utils/apiClient";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useContext, useRef, useState } from "react";
import toast from "react-hot-toast";
import UsuarioContext from "../context/userContext";
import CartaoAcesso from "../components/cartaoAcesso";

export default function Cadastro() {

    const nome = useRef("");
    const email = useRef("");
    const senha = useRef("");
    const confirmacao = useRef("");
    const [enviando, setEnviando] = useState(false);

    const { setUsuario } = useContext(UsuarioContext);
    const router = useRouter();

    async function cadastrar(e) {
        e.preventDefault();
        const obj = {
            nome: nome.current.value.trim(),
            email: email.current.value.trim(),
            senha: senha.current.value
        };

        // validação simples no front; o backend valida de novo
        if (!obj.nome || !obj.email || !obj.senha) {
            toast.error("Preencha todos os campos!");
            return;
        }
        if (obj.senha.length < 6) {
            toast.error("A senha deve ter pelo menos 6 caracteres!");
            return;
        }
        if (obj.senha != confirmacao.current.value) {
            toast.error("As senhas não conferem!");
            return;
        }

        setEnviando(true);
        const criado = await ApiClient.post("/usuario", obj);
        // conta criada: já faz o login para o usuário cair direto nas salas
        const login = criado ? await ApiClient.post("/login", { email: obj.email, senha: obj.senha }) : null;
        setEnviando(false);

        if (login) {
            setUsuario(login.usuario);
            toast.success("Conta criada com sucesso!");
            router.replace("/salas");
        }
        else if (criado) {
            toast.success("Conta criada! Faça o login.");
            router.replace("/login");
        }
    }

    return (
        <CartaoAcesso titulo="Criar conta" subtitulo="Todo jogador começa cada sala com 1000 fichas">
            <form onSubmit={cadastrar}>
                <div className="form-group">
                    <label>Nome</label>
                    <input ref={nome} type="text" className="form-control" maxLength={100} autoComplete="name" autoFocus />
                </div>
                <div className="form-group">
                    <label>E-mail</label>
                    <input ref={email} type="email" className="form-control" maxLength={100} autoComplete="email" />
                </div>
                <div className="form-row">
                    <div className="form-group col-md-6">
                        <label>Senha</label>
                        <input ref={senha} type="password" className="form-control" autoComplete="new-password" />
                    </div>
                    <div className="form-group col-md-6">
                        <label>Confirmar senha</label>
                        <input ref={confirmacao} type="password" className="form-control" autoComplete="new-password" />
                    </div>
                </div>
                <button type="submit" disabled={enviando} className="btn btn-success btn-block">
                    {enviando ? <i className="fas fa-spinner fa-spin"></i> : <><i className="fas fa-user-plus mr-1"></i> Criar conta</>}
                </button>
            </form>
            <hr />
            <div className="text-center small">
                Já tem conta? <Link href="/login">Entrar</Link>
            </div>
        </CartaoAcesso>
    );
}
