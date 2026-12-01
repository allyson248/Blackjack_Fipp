'use client'
import Mesa from "@/app/components/mesa/mesa";
import UsuarioContext from "@/app/context/userContext";
import { ApiClient } from "@/utils/apiClient";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";

// Página da sala: cabeçalho (nome, código, sair) e a mesa em tempo real.
// Quem ainda não é participante vê o convite para entrar.
export default function PaginaSala({ params }) {

    const { id } = use(params);
    const router = useRouter();
    const { usuario } = useContext(UsuarioContext);
    const [dados, setDados] = useState(null);
    const [naoEncontrada, setNaoEncontrada] = useState(false);
    const [processando, setProcessando] = useState(false);

    async function carregarSala() {
        const resposta = await ApiClient.get(`/sala/${id}`);
        if (resposta) setDados(resposta);
        else setNaoEncontrada(true);
    }

    async function entrar() {
        setProcessando(true);
        const resposta = await ApiClient.post(`/sala/${id}/entrar`);
        setProcessando(false);
        if (resposta) carregarSala();
    }

    async function sair() {
        setProcessando(true);
        const resposta = await ApiClient.post(`/sala/${id}/sair`);
        setProcessando(false);
        if (resposta) {
            toast.success("Você saiu da sala.");
            router.push("/salas");
        }
    }

    async function copiarCodigo() {
        try {
            await navigator.clipboard.writeText(String(dados.sala.codigo));
            toast.success("Código copiado!");
        }
        catch {
            toast(`Código da sala: ${dados.sala.codigo}`);
        }
    }

    useEffect(() => {
        carregarSala();
    }, [id]);

    if (naoEncontrada) {
        return (
            <div className="text-center mt-5">
                <h1 className="h4 text-gray-800">Sala não encontrada</h1>
                <Link href="/salas" className="btn btn-success mt-3">Voltar para minhas salas</Link>
            </div>
        );
    }

    if (!dados) {
        return <p className="text-center text-gray-600 mt-5"><i className="fas fa-spinner fa-spin"></i> Carregando sala...</p>;
    }

    const { sala, meuParticipante } = dados;

    return (
        <div>
            <div className="d-sm-flex align-items-center justify-content-between mb-3">
                <div>
                    <h1 className="h3 mb-1 text-gray-800">{sala.nome}</h1>
                    <span className="text-gray-600">
                        Código <button onClick={copiarCodigo} className="btn btn-sm btn-dark py-0" title="Copiar código">#{sala.codigo} <i className="far fa-copy ml-1"></i></button>
                        <span className="ml-2">criada por {sala.dono.nome}</span>
                    </span>
                </div>
                <div className="mt-3 mt-sm-0">
                    <Link href="/salas" className="btn btn-outline-secondary mr-2"><i className="fas fa-arrow-left"></i> Minhas salas</Link>
                    {meuParticipante && (
                        <button disabled={processando} onClick={sair} className="btn btn-danger"><i className="fas fa-sign-out-alt"></i> Sair da sala</button>
                    )}
                </div>
            </div>

            {
                meuParticipante ?
                <Mesa salaId={sala.id} usuarioId={usuario.id} />
                :
                <div className="mesa-feltro d-flex align-items-center justify-content-center">
                    <div className="text-center text-white">
                        <h2 className="h5 font-weight-bold mb-2">Você não está nesta sala</h2>
                        <p className="text-white-50">Há {sala.jogadores} jogador(es) na mesa. Entre para jogar a partir da próxima rodada, com 1000 fichas.</p>
                        <button disabled={processando} onClick={entrar} className="btn btn-dourado btn-lg"><i className="fas fa-sign-in-alt mr-2"></i>Entrar na sala</button>
                    </div>
                </div>
            }
        </div>
    );
}
