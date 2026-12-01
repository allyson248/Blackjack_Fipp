'use client'
import { ApiClient } from "@/utils/apiClient";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useContext, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import UsuarioContext from "../../context/userContext";
import BotaoConfirmar from "../../components/botaoConfirmar";
import Avatar from "../../components/mesa/avatar";

const MAX_AVATARES = 5;

// Saguão: criar sala, entrar por código e as salas do usuário, cada uma como uma mesinha
// mostrando quem está sentado nela agora.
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
        <div className="saguao">
            <header className="saguao-cabecalho">
                <h1 className="saguao-titulo">Minhas salas</h1>
                <p className="saguao-subtitulo">Abra uma mesa nova ou entre na de um amigo pelo código.</p>
            </header>

            <div className="saguao-acoes">
                <form className="saguao-cartao" onSubmit={criarSala}>
                    <label htmlFor="nome-sala" className="saguao-rotulo">Abrir uma mesa nova</label>
                    <div className="saguao-linha">
                        <input id="nome-sala" ref={nomeSala} name="nomeSala" type="text" className="saguao-campo"
                            placeholder="Ex.: Mesa dos amigos…" autoComplete="off" maxLength={200} />
                        <button type="submit" disabled={processando} className="botao-salao botao-salao-principal">Criar</button>
                    </div>
                    <small className="saguao-dica">Você senta na mesa na hora, com 1000 fichas.</small>
                </form>

                <form className="saguao-cartao" onSubmit={(e) => { e.preventDefault(); entrarNaSala(codigoSala.current.value); }}>
                    <label htmlFor="codigo-sala" className="saguao-rotulo">Entrar pelo código</label>
                    <div className="saguao-linha">
                        <input id="codigo-sala" ref={codigoSala} name="codigoSala" type="text" inputMode="numeric" className="saguao-campo"
                            placeholder="Ex.: 12…" autoComplete="off" spellCheck={false} />
                        <button type="submit" disabled={processando} className="botao-salao botao-salao-secundario">Entrar</button>
                    </div>
                    <small className="saguao-dica">Peça o código para quem criou a sala.</small>
                </form>
            </div>

            <h2 className="saguao-secao">Suas mesas</h2>
            {
                salas == null ?
                <p className="saguao-vazio"><i className="fas fa-spinner fa-spin mr-2" aria-hidden="true"></i>Carregando…</p>
                :
                salas.length == 0 ?
                <p className="saguao-vazio">Você ainda não tem salas. Abra uma mesa acima ou entre pelo código.</p>
                :
                <ul className="mesinhas">
                    {salas.map((sala) => (
                        <li key={sala.id} className={`mesinha ${sala.estouNaSala ? "mesinha-minha" : ""}`}>
                            <div className="mesinha-feltro">
                                <span className="mesinha-codigo">Sala {sala.codigo}</span>
                                <h3 className="mesinha-nome" title={sala.nome}>{sala.nome}</h3>
                                <div className="mesinha-lugares" aria-label={`${sala.naMesa.length} na mesa`}>
                                    {sala.naMesa.slice(0, MAX_AVATARES).map((p) => (
                                        <Avatar key={p.usuarioId} id={p.usuarioId} titulo={p.usuarioId == usuario.id ? "Você" : p.nome} />
                                    ))}
                                    {sala.naMesa.length > MAX_AVATARES && <span className="mesinha-mais">+{sala.naMesa.length - MAX_AVATARES}</span>}
                                    {sala.naMesa.length === 0 && <span className="mesinha-livre">mesa vazia</span>}
                                </div>
                            </div>
                            <div className="mesinha-rodape">
                                <span className="mesinha-info">
                                    {sala.dono.id == usuario.id ? "Criada por você" : `Criada por ${sala.dono.nome}`}
                                    <br />
                                    {sala.estouNaSala ? <strong>Você está nesta mesa</strong> : "Você está fora"}
                                </span>
                                <span className="mesinha-botoes">
                                    {
                                        sala.estouNaSala ?
                                        <>
                                            <Link href={`/sala/${sala.id}`} className="botao-salao botao-salao-principal botao-salao-pequeno">Abrir</Link>
                                            <BotaoConfirmar onConfirmar={() => sairDaSala(sala)} textoConfirmar="Confirmar saída?" className="botao-salao botao-salao-perigo botao-salao-pequeno">
                                                Sair
                                            </BotaoConfirmar>
                                        </>
                                        :
                                        <button disabled={processando} onClick={() => entrarNaSala(sala.id)} className="botao-salao botao-salao-principal botao-salao-pequeno">
                                            Sentar
                                        </button>
                                    }
                                </span>
                            </div>
                        </li>
                    ))}
                </ul>
            }
        </div>
    );
}
