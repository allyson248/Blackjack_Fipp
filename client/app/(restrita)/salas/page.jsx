'use client'
import { ApiClient } from "@/utils/apiClient";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useContext, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import UsuarioContext from "../../context/userContext";
import BotaoConfirmar from "../../components/botaoConfirmar";

export default function MinhasSalas() {

    const { usuario } = useContext(UsuarioContext);
    const router = useRouter();

    const nomeSala = useRef("");
    const codigoSala = useRef("");
    const [salas, setSalas] = useState(null);
    const [processando, setProcessando] = useState(false);

    async function carregarSalas() {
        const resposta = await ApiClient.get("/sala");
        setSalas(resposta ?? []);
    }

    async function criarSala(e) {
        e.preventDefault();
        const nome = nomeSala.current.value.trim();
        if (nome.length < 2) {
            toast.error("Dê um nome à sala (mínimo 2 caracteres)!");
            return;
        }
        setProcessando(true);
        const resposta = await ApiClient.post("/sala", { nome });
        setProcessando(false);
        if (resposta) {
            toast.success(`Sala criada! Código: ${resposta.sala.codigo}`);
            router.push(`/sala/${resposta.sala.id}`);
        }
    }

    async function entrarNaSala(codigo) {
        const id = String(codigo).trim().replace(/^#/, "");
        if (!/^\d+$/.test(id)) {
            toast.error("Informe o código numérico da sala!");
            return;
        }
        setProcessando(true);
        const resposta = await ApiClient.post(`/sala/${id}/entrar`);
        setProcessando(false);
        if (resposta) router.push(`/sala/${resposta.sala.id}`);
    }

    async function sairDaSala(sala) {
        const resposta = await ApiClient.post(`/sala/${sala.id}/sair`);
        if (resposta) {
            toast.success(`Você saiu da sala "${sala.nome}".`);
            carregarSalas();
        }
    }

    useEffect(() => {
        carregarSalas();
    }, []);

    return (
        <div>
            <h1 className="h3 mb-4 text-gray-800">Minhas salas</h1>

            <div className="row">
                <div className="col-lg-6 mb-4">
                    <div className="card shadow h-100">
                        <div className="card-header py-3">
                            <h6 className="m-0 font-weight-bold text-success"><i className="fas fa-plus mr-1" aria-hidden="true"></i> Criar nova sala</h6>
                        </div>
                        <div className="card-body">
                            <form onSubmit={criarSala}>
                                <div className="input-group">
                                    <input ref={nomeSala} name="nomeSala" type="text" className="form-control" placeholder="Ex.: Mesa dos amigos…" aria-label="Nome da nova sala" autoComplete="off" maxLength={200} />
                                    <div className="input-group-append">
                                        <button type="submit" disabled={processando} className="btn btn-success">Criar</button>
                                    </div>
                                </div>
                                <small className="text-gray-600">Você entra na sala automaticamente, com 1000 fichas.</small>
                            </form>
                        </div>
                    </div>
                </div>

                <div className="col-lg-6 mb-4">
                    <div className="card shadow h-100">
                        <div className="card-header py-3">
                            <h6 className="m-0 font-weight-bold text-success"><i className="fas fa-hashtag mr-1" aria-hidden="true"></i> Entrar por código</h6>
                        </div>
                        <div className="card-body">
                            <form onSubmit={(e) => { e.preventDefault(); entrarNaSala(codigoSala.current.value); }}>
                                <div className="input-group">
                                    <input ref={codigoSala} name="codigoSala" type="text" inputMode="numeric" className="form-control" placeholder="Ex.: 12…" aria-label="Código da sala" autoComplete="off" spellCheck={false} />
                                    <div className="input-group-append">
                                        <button type="submit" disabled={processando} className="btn btn-dourado">Entrar</button>
                                    </div>
                                </div>
                                <small className="text-gray-600">Peça o código para quem criou a sala.</small>
                            </form>
                        </div>
                    </div>
                </div>
            </div>

            <div className="card shadow mb-4">
                <div className="card-header py-3">
                    <h6 className="m-0 font-weight-bold text-success"><i className="fas fa-door-open mr-1" aria-hidden="true"></i> Salas que criei ou participei</h6>
                </div>
                <div className="card-body">
                    {
                        salas == null ?
                        <p className="text-center text-gray-600 my-3"><i className="fas fa-spinner fa-spin" aria-hidden="true"></i> Carregando…</p>
                        :
                        salas.length == 0 ?
                        <p className="text-center text-gray-600 my-3">Você ainda não tem salas. Crie uma ou entre pelo código!</p>
                        :
                        <div className="table-responsive">
                            <table className="table table-hover mb-0">
                                <thead>
                                    <tr>
                                        <th>Código</th>
                                        <th>Sala</th>
                                        <th>Criada por</th>
                                        <th className="text-center">Jogadores na sala</th>
                                        <th>Situação</th>
                                        <th className="text-right">Ações</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {
                                        salas.map((sala) => (
                                            <tr key={sala.id}>
                                                <td className="align-middle"><span className="badge badge-dark">#{sala.codigo}</span></td>
                                                <td className="align-middle font-weight-bold text-break">{sala.nome}</td>
                                                <td className="align-middle">{sala.dono.id == usuario.id ? "Você" : sala.dono.nome}</td>
                                                <td className="align-middle text-center">{sala.jogadores}</td>
                                                <td className="align-middle">
                                                    {
                                                        sala.estouNaSala ?
                                                        <span className="badge badge-success">Você está na sala</span>
                                                        :
                                                        <span className="badge badge-secondary">Fora da sala</span>
                                                    }
                                                </td>
                                                <td className="align-middle text-right text-nowrap">
                                                    {
                                                        sala.estouNaSala ?
                                                        <>
                                                            <Link href={`/sala/${sala.id}`} className="btn btn-sm btn-success mr-1">
                                                                <i className="fas fa-play" aria-hidden="true"></i> Abrir
                                                            </Link>
                                                            <BotaoConfirmar onConfirmar={() => sairDaSala(sala)} textoConfirmar="Confirmar saída?" className="btn btn-sm btn-outline-danger">
                                                                <i className="fas fa-sign-out-alt" aria-hidden="true"></i> Sair
                                                            </BotaoConfirmar>
                                                        </>
                                                        :
                                                        <button disabled={processando} onClick={() => entrarNaSala(sala.id)} className="btn btn-sm btn-dourado">
                                                            <i className="fas fa-sign-in-alt" aria-hidden="true"></i> Entrar
                                                        </button>
                                                    }
                                                </td>
                                            </tr>
                                        ))
                                    }
                                </tbody>
                            </table>
                        </div>
                    }
                </div>
            </div>
        </div>
    );
}
