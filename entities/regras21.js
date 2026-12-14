// Regras do 21 (Blackjack) conforme o enunciado. Funções puras: não acessam banco nem API,
// por isso são testadas isoladamente em tests/regras21.test.js.

export const SALDO_MINIMO_PARA_JOGAR = 10; // "Apenas participantes com saldo maior que 10 podem jogar"
export const APOSTA_MINIMA = 10;
export const DEALER_PARA_EM = 17;

export const STATUS = Object.freeze({
  JOGANDO: 'Jogando',
  PAROU: 'Parou',
  ESTOUROU: 'Estourou',
  GANHOU: 'Ganhou',
  PERDEU: 'Perdeu',
  EMPATOU: 'Empatou'
});

const arredondar = (valor) => Math.round(valor * 100) / 100;

export function podeJogar(saldo) {
  return Number(saldo) > SALDO_MINIMO_PARA_JOGAR;
}

// Retorna a mensagem de erro, ou null se a aposta é válida.
export function validarAposta(valor, saldo) {
  if (!podeJogar(saldo)) return `É preciso ter saldo maior que ${SALDO_MINIMO_PARA_JOGAR} para jogar.`;
  if (!Number.isInteger(valor)) return 'A aposta deve ser um número inteiro de fichas.';
  if (valor < APOSTA_MINIMA) return `A aposta mínima é ${APOSTA_MINIMA}.`;
  if (valor > saldo) return 'A aposta não pode ser maior que o seu saldo.';
  return null;
}

// Dobrar (regra extra, fora do enunciado): só na primeira decisão (2 cartas, sem blackjack natural)
// e com saldo para cobrir uma segunda aposta igual à primeira. O jogador recebe exatamente 1 carta e para.
export function podeDobrar(mao, aposta, saldo) {
  return mao.cartas.length === 2 && !mao.blackjackNatural && Number(saldo) >= Number(aposta);
}

// Dealer pede carta com 16 ou menos e para com 17 ou mais (inclusive 17 com Ás valendo 11).
export function dealerDevePedir(maoDealer) {
  return maoDealer.pontuacao < DEALER_PARA_EM;
}

// Compara a mão do jogador com a do dealer e calcula quanto o jogador RECEBE de volta
// (a aposta já foi descontada do saldo quando ele apostou):
//   - estourou ............................ perde (0), mesmo que o dealer estoure depois
//   - blackjack natural ................... 3:2 -> recebe 2,5x a aposta (empata se o dealer também tiver natural)
//   - dealer estourou ..................... vence 1:1 -> recebe 2x
//   - maior que o dealer .................. vence 1:1 -> recebe 2x
//   - igual ao dealer ..................... empate (push) -> recebe a aposta de volta
//   - menor que o dealer .................. perde (0)
export function resolverMao(maoJogador, maoDealer, aposta) {
  if (maoJogador.estourou) return { status: STATUS.ESTOUROU, pagamento: 0 };

  if (maoJogador.blackjackNatural) {
    if (maoDealer.blackjackNatural) return { status: STATUS.EMPATOU, pagamento: arredondar(aposta) };
    return { status: STATUS.GANHOU, pagamento: arredondar(aposta * 2.5) };
  }

  if (maoDealer.estourou) return { status: STATUS.GANHOU, pagamento: arredondar(aposta * 2) };

  const jogador = maoJogador.pontuacao;
  const dealer = maoDealer.pontuacao;
  if (jogador > dealer) return { status: STATUS.GANHOU, pagamento: arredondar(aposta * 2) };
  if (jogador === dealer) return { status: STATUS.EMPATOU, pagamento: arredondar(aposta) };
  return { status: STATUS.PERDEU, pagamento: 0 };
}
