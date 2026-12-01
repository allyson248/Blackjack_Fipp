import Entity from './entity.js';

export const LIMITE = 21;

// Mão de cartas (jogador ou dealer) e sua pontuação pelas regras do 21.
export default class MaoEntity extends Entity {
  #cartas;

  constructor(cartas = []) {
    super();
    this.#cartas = [...cartas];
  }

  get cartas() { return this.#cartas; }

  adicionar(carta) {
    this.#cartas.push(carta);
  }

  // Cada Ás vale 11; enquanto a soma passa de 21, um Ás passa a valer 1 (-10).
  static somar(cartas) {
    let total = 0;
    let ases = 0;
    for (const carta of cartas) {
      total += carta.valor;
      if (carta.ehAs) ases++;
    }
    while (total > LIMITE && ases > 0) {
      total -= 10;
      ases--;
    }
    return total;
  }

  get pontuacao() { return MaoEntity.somar(this.#cartas); }

  // Pontuação só das cartas visíveis (o que os jogadores enxergam do dealer antes da revelação).
  get pontuacaoVisivel() { return MaoEntity.somar(this.#cartas.filter((c) => c.visivel !== 'N')); }

  get estourou() { return this.pontuacao > LIMITE; }

  // Blackjack natural: exatamente 21 com as duas cartas iniciais (Ás + carta de valor 10).
  get blackjackNatural() { return this.#cartas.length === 2 && this.pontuacao === LIMITE; }
}
