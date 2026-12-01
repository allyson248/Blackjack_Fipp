'use client'
import { ApiClient } from "@/utils/apiClient";
import { useRouter } from "next/navigation";
import { createContext, useEffect, useState } from "react";

const UsuarioContext = createContext();

// Disponibiliza o usuário logado para toda a aplicação.
// Ao carregar, pergunta ao backend quem está logado (cookie httpOnly) via /login/cookie.
export const UsuarioProvider = ({ children }) => {

    const [usuario, setUsuario] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const router = useRouter();

    async function carregarUsuario() {
        const resposta = await ApiClient.get("/login/cookie");
        setUsuario(resposta ?? null);
        setCarregando(false);
    }

    async function logout() {
        await ApiClient.post("/login/logout");
        setUsuario(null);
        router.replace("/login");
    }

    useEffect(() => {
        carregarUsuario();
    }, []);

    return (
        <UsuarioContext.Provider value={{ usuario, setUsuario, carregando, logout }}>
            {children}
        </UsuarioContext.Provider>
    );
}

export default UsuarioContext;
