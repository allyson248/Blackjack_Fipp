import { io } from "socket.io-client";
import { urlBackend } from "./apiClient";

// Cria a conexão WebSocket com o backend (mesmo host/porta da API).
// withCredentials envia o cookie httpOnly do login, usado pelo servidor para autenticar o socket.
export function criarSocket() {
    return io(urlBackend(), {
        withCredentials: true,
        transports: ["websocket", "polling"]
    });
}

// Envia um evento e espera a confirmação do servidor ({ ok, msg }).
export function emitir(socket, evento, dados) {
    return new Promise((resolve) => {
        socket.timeout(8000).emit(evento, dados ?? {}, (erro, resposta) => {
            resolve(erro ? { ok: false, msg: "O servidor não respondeu. Tente novamente." } : resposta);
        });
    });
}
