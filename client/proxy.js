import { NextResponse } from "next/server";

const NOME_COOKIE = "token-fipp21";

// Middleware de navegação (Next 16: proxy.js).
// - Área restrita sem cookie de login -> /login
// - Já logado tentando abrir /login ou /cadastro -> /salas
export function proxy(request) {
    const logado = request.cookies.has(NOME_COOKIE);
    const { pathname } = request.nextUrl;
    const areaPublicaDeAcesso = pathname === "/login" || pathname === "/cadastro";

    if (!logado && !areaPublicaDeAcesso) {
        const url = new URL("/login", request.url);
        url.searchParams.set("voltar", pathname);
        return NextResponse.redirect(url);
    }

    if (logado && areaPublicaDeAcesso) {
        return NextResponse.redirect(new URL("/salas", request.url));
    }
}

export const config = {
    matcher: ["/salas/:path*", "/sala/:path*", "/login", "/cadastro"]
};
