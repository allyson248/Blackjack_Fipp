import { createContext } from "react";

// Compartilha com as cartas a referência do baralho (shoe), de onde elas saem na animação.
const ContextoMesa = createContext({ shoeRef: { current: null } });
export default ContextoMesa;
