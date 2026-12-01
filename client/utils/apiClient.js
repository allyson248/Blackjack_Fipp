import toast from "react-hot-toast";

// Endereço do backend: o mesmo host pelo qual o frontend foi aberto (localhost ou IP da rede), porta 5000.
// Pode ser sobrescrito com NEXT_PUBLIC_API_URL.
export function urlBackend() {
    if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
    if (typeof window === "undefined") return "http://localhost:5000";
    return `${window.location.protocol}//${window.location.hostname}:5000`;
}

export class ApiClient {

    static headers = {
        "Content-Type": "application/json"
    };

    static async requisitar(metodo, endpoint, body) {
        try {
            const response = await fetch(urlBackend() + endpoint, {
                method: metodo,
                headers: this.headers,
                credentials: "include",
                body: body === undefined ? undefined : JSON.stringify(body)
            });
            return await this.checarResposta(response);
        }
        catch (ex) {
            console.log(ex);
            toast.error("Não foi possível conectar ao servidor!");
            return null;
        }
    }

    static get(endpoint) { return this.requisitar("GET", endpoint); }
    static post(endpoint, body) { return this.requisitar("POST", endpoint, body ?? {}); }
    static put(endpoint, body) { return this.requisitar("PUT", endpoint, body ?? {}); }
    static patch(endpoint, body) { return this.requisitar("PATCH", endpoint, body ?? {}); }
    static delete(endpoint) { return this.requisitar("DELETE", endpoint); }

    // Retorna o corpo em caso de sucesso; em erro mostra o toast com a msg do backend e retorna null.
    // 401 não mostra toast (é o caso normal de "não logado" ao consultar /login/cookie).
    static async checarResposta(response) {
        const json = await response.json().catch(() => ({}));
        if (response.ok) return json;

        console.log(`Erro ao realizar requisição! HTTP Status: ${response.status}`);
        if (response.status != 401)
            toast.error(json.msg ?? `Erro ao realizar requisição! HTTP Status: ${response.status}`);
        return null;
    }
}
