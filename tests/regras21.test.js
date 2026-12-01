// Testes das regras do 21. Rodar com: npm test
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import CartaEntity, { pontosDoValorApi } from '../entities/cartaEntity.js';
import MaoEntity from '../entities/maoEntity.js';
import { dealerDevePedir, podeDobrar, podeJogar, resolverMao, STATUS, validarAposta } from '../entities/regras21.js';

// Cria cartas a partir dos valores da Deck of Cards API: carta('ACE'), carta('7'), carta('KING', 'N') ...
const carta = (valor, visivel = 'S') => new CartaEntity(0, null, null, null, visivel, pontosDoValorApi(valor), null);
const mao = (...valores) => new MaoEntity(valores.map((v) => carta(v)));

describe('Valor das cartas', () => {
  it('cartas numéricas valem o próprio número', () => {
    for (let n = 2; n <= 10; n++) assert.equal(pontosDoValorApi(String(n)), n);
  });

  it('Valete, Dama e Rei valem 10', () => {
    assert.equal(pontosDoValorApi('JACK'), 10);
    assert.equal(pontosDoValorApi('QUEEN'), 10);
    assert.equal(pontosDoValorApi('KING'), 10);
  });

  it('Ás vale 11 na carta (pode virar 1 na mão)', () => {
    assert.equal(pontosDoValorApi('ACE'), 11);
    assert.equal(carta('ACE').ehAs, true);
  });

  it('valor desconhecido gera erro', () => {
    assert.throws(() => pontosDoValorApi('JOKER'));
  });

  it('converte a carta da Deck of Cards API', () => {
    const c = CartaEntity.fromApi({ code: 'KH', image: 'https://deckofcardsapi.com/static/img/KH.png', value: 'KING', suit: 'HEARTS' });
    assert.equal(c.codigo, 'KH');
    assert.equal(c.valor, 10);
    assert.equal(c.naipe, 'HEARTS');
    assert.equal(c.visivel, 'S');
  });

  it('carta oculta não revela código, imagem nem valor para os jogadores', () => {
    const oculta = CartaEntity.fromApi({ code: 'AS', image: 'x.png', value: 'ACE', suit: 'SPADES' }, 'N');
    assert.deepEqual(oculta.paraJogadores(), { ordem: null, visivel: 'N' });
  });
});

describe('Pontuação da mão (Ás como 1 ou 11)', () => {
  const casos = [
    [['2', '3'], 5],
    [['KING', 'QUEEN'], 20],
    [['ACE', 'KING'], 21],
    [['ACE', 'ACE'], 12],
    [['ACE', 'ACE', '9'], 21],
    [['ACE', '5', 'KING'], 16],
    [['ACE', 'ACE', 'ACE', 'ACE', '7'], 21],
    [['ACE', '6'], 17],
    [['KING', 'QUEEN', '5'], 25]
  ];
  for (const [cartas, esperado] of casos) {
    it(`${cartas.join(' + ')} = ${esperado}`, () => assert.equal(mao(...cartas).pontuacao, esperado));
  }

  it('estoura acima de 21', () => {
    assert.equal(mao('KING', 'QUEEN', '2').estourou, true);
    assert.equal(mao('KING', 'ACE').estourou, false);
  });

  it('blackjack natural só com as duas primeiras cartas', () => {
    assert.equal(mao('ACE', 'KING').blackjackNatural, true);
    assert.equal(mao('10', 'ACE').blackjackNatural, true);
    assert.equal(mao('7', '7', '7').blackjackNatural, false);
    assert.equal(mao('ACE', '5', '5').blackjackNatural, false);
  });

  it('pontuação visível ignora a carta oculta do dealer', () => {
    const dealer = new MaoEntity([carta('KING'), carta('ACE', 'N')]);
    assert.equal(dealer.pontuacaoVisivel, 10);
    assert.equal(dealer.pontuacao, 21);
  });
});

describe('Dealer: pede com 16 ou menos, para com 17 ou mais', () => {
  it('pede com 16', () => assert.equal(dealerDevePedir(mao('10', '6')), true));
  it('pede com 12', () => assert.equal(dealerDevePedir(mao('10', '2')), true));
  it('pede com Ás + 5 (16)', () => assert.equal(dealerDevePedir(mao('ACE', '5')), true));
  it('para com 17', () => assert.equal(dealerDevePedir(mao('10', '7')), false));
  it('para com Ás + 6 (17)', () => assert.equal(dealerDevePedir(mao('ACE', '6')), false));
  it('para com 21', () => assert.equal(dealerDevePedir(mao('ACE', 'KING')), false));

  it('simulação: compra até chegar a 17 ou mais', () => {
    const baralho = ['3', '2', 'ACE', '9'];
    const dealer = mao('10', '2');
    while (dealerDevePedir(dealer)) dealer.adicionar(carta(baralho.shift()));
    // 12 +3 = 15 +2 = 17 -> para; Ás e 9 ficam no baralho
    assert.equal(dealer.pontuacao, 17);
    assert.deepEqual(baralho, ['ACE', '9']);
  });
});

describe('Resolução e pagamentos (aposta de 50)', () => {
  const APOSTA = 50;
  const casos = [
    ['jogador maior que o dealer vence 1:1', mao('KING', 'QUEEN'), mao('10', '9'), STATUS.GANHOU, 100],
    ['jogador menor que o dealer perde', mao('10', '7'), mao('10', '9'), STATUS.PERDEU, 0],
    ['mesma pontuação é empate (push)', mao('10', '8'), mao('9', '9'), STATUS.EMPATOU, 50],
    ['jogador estourou perde, mesmo com o dealer estourando', mao('KING', 'QUEEN', '5'), mao('10', '6', '9'), STATUS.ESTOUROU, 0],
    ['dealer estourou: quem não estourou vence', mao('10', '2'), mao('10', '6', '9'), STATUS.GANHOU, 100],
    ['blackjack natural paga 3:2 (50 -> 125)', mao('ACE', 'KING'), mao('10', '9'), STATUS.GANHOU, 125],
    ['blackjack natural vence 21 de três cartas do dealer', mao('ACE', 'QUEEN'), mao('7', '7', '7'), STATUS.GANHOU, 125],
    ['natural contra natural do dealer é empate', mao('ACE', 'KING'), mao('ACE', 'JACK'), STATUS.EMPATOU, 50],
    ['natural do dealer vence 20 do jogador', mao('KING', 'QUEEN'), mao('ACE', 'KING'), STATUS.PERDEU, 0],
    ['21 de três cartas contra natural do dealer: mesma pontuação, empate', mao('7', '7', '7'), mao('ACE', 'KING'), STATUS.EMPATOU, 50]
  ];
  for (const [nome, jogador, dealer, status, pagamento] of casos) {
    it(nome, () => assert.deepEqual(resolverMao(jogador, dealer, APOSTA), { status, pagamento }));
  }

  it('3:2 com aposta ímpar mantém os centavos (15 -> 37,50)', () => {
    assert.deepEqual(resolverMao(mao('ACE', 'KING'), mao('10', '9'), 15), { status: STATUS.GANHOU, pagamento: 37.5 });
  });

  it('jogadores diferentes são resolvidos de forma independente contra o mesmo dealer', () => {
    const dealer = mao('10', '8');
    assert.equal(resolverMao(mao('10', '10'), dealer, 50).status, STATUS.GANHOU);
    assert.equal(resolverMao(mao('10', '7'), dealer, 50).status, STATUS.PERDEU);
    assert.equal(resolverMao(mao('9', '9'), dealer, 50).status, STATUS.EMPATOU);
  });
});

describe('Saldo e apostas', () => {
  it('só joga com saldo maior que 10', () => {
    assert.equal(podeJogar(10), false);
    assert.equal(podeJogar(10.5), true);
    assert.equal(podeJogar(1000), true);
  });

  it('aposta válida', () => assert.equal(validarAposta(50, 1000), null));
  it('aposta igual ao saldo é válida', () => assert.equal(validarAposta(37, 37), null));
  it('aposta abaixo do mínimo', () => assert.match(validarAposta(5, 1000), /mínima/));
  it('aposta maior que o saldo', () => assert.match(validarAposta(500, 100), /saldo/));
  it('aposta não inteira', () => assert.match(validarAposta(12.5, 100), /inteiro/));
  it('saldo de 10 não pode apostar', () => assert.match(validarAposta(10, 10), /maior que 10/));
});

describe('Dobrar (regra extra)', () => {
  it('pode dobrar com 2 cartas e saldo suficiente', () => assert.equal(podeDobrar(mao('5', '6'), 50, 950), true));
  it('saldo igual à aposta ainda permite dobrar', () => assert.equal(podeDobrar(mao('5', '6'), 50, 50), true));
  it('não pode dobrar sem saldo para a segunda aposta', () => assert.equal(podeDobrar(mao('5', '6'), 50, 49), false));
  it('não pode dobrar depois de pedir carta', () => assert.equal(podeDobrar(mao('2', '3', '4'), 50, 950), false));
  it('não pode dobrar com blackjack natural', () => assert.equal(podeDobrar(mao('ACE', 'KING'), 50, 950), false));
  it('aposta dobrada vence 1:1 sobre o valor dobrado', () => {
    assert.deepEqual(resolverMao(mao('5', '6', '10'), mao('10', '8'), 100), { status: STATUS.GANHOU, pagamento: 200 });
  });
});
