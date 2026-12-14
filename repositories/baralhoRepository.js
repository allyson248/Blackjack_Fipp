import CartaEntity from '../entities/cartaEntity.js';

// Pode ser trocado por DECK_API_URL (ex.: para testar a mesa com a API fora do ar).
const API_BARALHO = process.env.DECK_API_URL || 'https://deckofcardsapi.com/api/deck';
const TENTATIVAS = 3;
const TEMPO_LIMITE_MS = 6000;

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Chama a Deck of Cards API com tempo limite e até 3 tentativas.
// A API às vezes fica lenta ou devolve uma página HTML de erro (ex.: 502) no lugar do JSON:
// nesses casos tenta de novo, em vez de quebrar a rodada na primeira falha.
async function buscarNaApi(url, mensagemErro) {
  let ultimoErro;
  for (let tentativa = 1; tentativa <= TENTATIVAS; tentativa++) {
    try {
      const resposta = await fetch(url, { signal: AbortSignal.timeout(TEMPO_LIMITE_MS) });
      const texto = await resposta.text();
      let dados;
      try {
        dados = JSON.parse(texto);
      } catch {
        throw new Error(`a API respondeu HTTP ${resposta.status} sem JSON`);
      }
      if (!resposta.ok || !dados.success) throw new Error(dados.error ?? `a API respondeu HTTP ${resposta.status}`);
      return dados;
    } catch (erro) {
      ultimoErro = erro;
      console.log(`Deck of Cards API, tentativa ${tentativa}/${TENTATIVAS}: ${erro.message}`);
      if (tentativa < TENTATIVAS) await esperar(400 * tentativa);
    }
  }
  throw new Error(`${mensagemErro} (${ultimoErro?.message})`);
}

export default class BaralhoRepository {
  async criarBaralho() {
    const dados = await buscarNaApi(`${API_BARALHO}/new/shuffle/?deck_count=1`, 'Não foi possível criar o baralho.');
    return { codigo: dados.deck_id, restante: dados.remaining };
  }

  async comprarCartas(codigo, quantidade) {
    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 52) {
      throw new Error('A quantidade deve ser um número inteiro entre 1 e 52.');
    }
    const dados = await buscarNaApi(
      `${API_BARALHO}/${encodeURIComponent(codigo)}/draw/?count=${quantidade}`,
      'Não foi possível comprar cartas desse baralho.'
    );
    return {
      codigo: dados.deck_id,
      restante: dados.remaining,
      cartas: dados.cards.map((carta) => CartaEntity.fromApi(carta))
    };
  }
}
