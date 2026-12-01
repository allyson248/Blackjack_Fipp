'use client'
import { useContext } from "react";
import UsuarioContext from "../../context/userContext";

// Lista/criação de salas e entrada por código serão implementadas na etapa 4.
export default function MinhasSalas() {

    const { usuario } = useContext(UsuarioContext);

    return (
        <div>
            <h1 className="h3 mb-4 text-gray-800">Minhas salas</h1>
            <div className="card shadow mb-4">
                <div className="card-body">
                    Olá, <strong>{usuario.nome}</strong>! Em breve você poderá criar salas e entrar nelas pelo código.
                </div>
            </div>
        </div>
    );
}
