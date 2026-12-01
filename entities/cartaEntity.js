import Entity from './entity.js';

// Valor em pontos de cada carta da Deck of Cards API ("value"): figuras 10, Ás 11 (pode cair para 1 na mão).
const PONTOS_POR_VALOR_API = { ACE: 11, KING: 10, QUEEN: 10, JACK: 10 };

export const VALOR_AS = 11;

export function pontosDoValorApi(valorApi) {
  const valor = String(valorApi ?? '').toUpperCase();
  if (PONTOS_POR_VALOR_API[valor]) return PONTOS_POR_VALOR_API[valor];
  const numero = Number(valor);
  if (Number.isInteger(numero) && numero >= 2 && numero <= 10) return numero;
  throw new Error(`Valor de carta inválido: ${valorApi}`);
}

// Mapeia tb_carta. car_valor (INT) guarda os pontos da carta: 2..10, figuras = 10, Ás = 11.
export default class CartaEntity extends Entity {
  #id;
  #codigo;
  #imagem;
  #ordem;
  #visivel;
  #valor;
  #naipe;
  #participanteId;
  #rodadaId;

  get id() { return this.#id; }
  set id(value) { this.#id = value; }

  get codigo() { return this.#codigo; }
  set codigo(value) { this.#codigo = value; }

  get imagem() { return this.#imagem; }
  set imagem(value) { this.#imagem = value; }

  get ordem() { return this.#ordem; }
  set ordem(value) { this.#ordem = value; }

  // 'S' visível para todos, 'N' oculta (2ª carta do dealer até a revelação).
  get visivel() { return this.#visivel; }
  set visivel(value) { this.#visivel = value; }

  get valor() { return this.#valor; }
  set valor(value) { this.#valor = value; }

  get naipe() { return this.#naipe; }
  set naipe(value) { this.#naipe = value; }

  // null = carta do dealer.
  get participanteId() { return this.#participanteId; }
  set participanteId(value) { this.#participanteId = value; }

  get rodadaId() { return this.#rodadaId; }
  set rodadaId(value) { this.#rodadaId = value; }

  get ehAs() { return this.#valor === VALOR_AS; }

  constructor(id, codigo, imagem, ordem, visivel, valor, naipe, participanteId = null, rodadaId = null) {
    super();
    this.#id = id;
    this.#codigo = codigo;
    this.#imagem = imagem;
    this.#ordem = ordem;
    this.#visivel = visivel;
    this.#valor = valor;
    this.#naipe = naipe;
    this.#participanteId = participanteId;
    this.#rodadaId = rodadaId;
  }

  // Carta vinda da Deck of Cards API: { code, image, value, suit }.
  static fromApi(carta, visivel = 'S') {
    return new CartaEntity(0, carta.code, carta.image, null, visivel, pontosDoValorApi(carta.value), carta.suit);
  }

  static toMap(row) {
    return new CartaEntity(row['car_id'], row['car_codigo'], row['car_imagem'], row['car_ordem'], row['car_visivel'],
      row['car_valor'], row['car_naipe'], row['par_id'], row['rod_id']);
  }

  // Versão segura para enviar aos jogadores: carta oculta não revela código, imagem, valor nem naipe.
  paraJogadores() {
    if (this.#visivel === 'N') return { ordem: this.#ordem, visivel: 'N' };
    return { codigo: this.#codigo, imagem: this.#imagem, ordem: this.#ordem, visivel: 'S', valor: this.#valor, naipe: this.#naipe };
  }
}
