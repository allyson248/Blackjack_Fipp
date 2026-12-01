'use client'
import { ApiClient } from "@/utils/apiClient";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import toast from "react-hot-toast";

// Página da sala. A mesa do jogo (WebSocket) será implementada na etapa 7;
// por enquanto mostra os dados da sala, os participantes e permite entrar/sair.
export default function PaginaSala({ params }) {

    const { id } = use(params);
    const router = useRouter();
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
            <div className="d-sm-flex align-items-center justify-content-between mb-4">
                <div>
                    <h1 className="h3 mb-0 text-gray-800">{sala.nome}</h1>
                    <span className="text-gray-600">
                        Código <button onClick={copiarCodigo} className="btn btn-sm btn-dark py-0" title="Copiar código">#{sala.codigo} <i className="far fa-copy ml-1"></i></button>
                        <span className="ml-2">&middot; criada por {sala.dono.nome}</span>
                    </span>
                </div>
                <div className="mt-3 mt-sm-0">
                    <Link href="/salas" className="btn btn-outline-secondary mr-2"><i className="fas fa-arrow-left"></i> Minhas salas</Link>
                    {
                        meuParticipante ?
                        <button disabled={processando} onClick={sair} className="btn btn-danger"><i className="fas fa-sign-out-alt"></i> Sair da sala</button>
                        :
                        <button disabled={processando} onClick={entrar} className="btn btn-dourado"><i className="fas fa-sign-in-alt"></i> Entrar na sala</button>
                    }
                </div>
            </div>

            <div className="row">
                <div className="col-lg-8 mb-4">
                    <div className="card shadow h-100">
                        <div className="card-body bg-mesa rounded d-flex align-items-center justify-content-center text-white" style={{ minHeight: 320 }}>
                            <div className="text-center">
                                <i className="fas fa-layer-group fa-3x text-dourado mb-3"></i>
                                <h5 className="font-weight-bold">Mesa de jogo</h5>
                                <p className="mb-0 text-white-50">
                                    {meuParticipante ? "A mesa em tempo real chega na próxima etapa." : "Entre na sala para participar das rodadas."}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="col-lg-4 mb-4">
                    <div className="card shadow h-100">
                        <div className="card-header py-3">
                            <h6 className="m-0 font-weight-bold text-success">
                                <i className="fas fa-users mr-1"></i> Jogadores na sala ({sala.participantes.length})
                            </h6>
                        </div>
                        <ul className="list-group list-group-flush">
                            {
                                sala.participantes.map((p) => (
                                    <li key={p.id} className="list-group-item d-flex justify-content-between align-items-center">
                                        <span>
                                            <span className="text-gray-500 mr-2">{p.ordem}º</span>
                                            {p.usuario.nome}
                                            {meuParticipante?.id == p.id && <span className="badge badge-success ml-2">você</span>}
                                        </span>
                                        <span className="font-weight-bold text-gray-800">
                                            <i className="fas fa-coins text-dourado mr-1"></i>{p.saldo.toLocaleString("pt-BR")}
                                        </span>
                                    </li>
                                ))
                            }
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}
