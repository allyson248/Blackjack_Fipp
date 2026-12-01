import { Nunito } from "next/font/google";
import "../public/template/css/sb-admin-2.min.css";
import "../public/template/css/fontawesome-free/css/all.min.css";
import "./globals.css";
import "./mesa.css";
import { Toaster } from "react-hot-toast";
import { UsuarioProvider } from "./context/userContext";

const nunito = Nunito({ subsets: ["latin"] });

export const viewport = {
  themeColor: "#136f4b",
};

export const metadata = {
  title: "FIPP21 - Blackjack multiplayer",
  description: "Plataforma multiplayer do jogo 21 (Blackjack) - Programação Fullstack 2",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <head>
        {/* imagens das cartas vêm da Deck of Cards API */}
        <link rel="preconnect" href="https://deckofcardsapi.com" />
        <script src="/template/js/jquery.min.js"></script>
        <script src="/template/js/bootstrap.bundle.min.js"></script>
        <script src="/template/js/sb-admin-2.min.js"></script>
      </head>
      <body className={nunito.className} id="page-top">
        <a href="#conteudo" className="pular-conteudo">Pular para o conteúdo</a>
        <Toaster position="top-right"></Toaster>
        <UsuarioProvider>
          {children}
        </UsuarioProvider>
      </body>
    </html>
  );
}
