// Sons da mesa, sintetizados com a Web Audio API (sem arquivos de áudio).
// O navegador só libera áudio depois de um clique/tecla do usuário: o contexto é criado sob demanda.
const CHAVE_MUDO = "fipp21:sons-mudo";
let contexto = null;

export function somMudo() {
    return typeof window !== "undefined" && localStorage.getItem(CHAVE_MUDO) === "1";
}

export function definirSomMudo(mudo) {
    localStorage.setItem(CHAVE_MUDO, mudo ? "1" : "0");
}

function ctx() {
    if (typeof window === "undefined") return null;
    if (!contexto) {
        const Classe = window.AudioContext || window.webkitAudioContext;
        if (!Classe) return null;
        contexto = new Classe();
    }
    if (contexto.state === "suspended") contexto.resume();
    return contexto;
}

// Ruído curto filtrado: "deslizar" de carta no feltro.
function ruido(c, { inicio, duracao, frequencia, volume }) {
    const amostras = Math.floor(c.sampleRate * duracao);
    const buffer = c.createBuffer(1, amostras, c.sampleRate);
    const dados = buffer.getChannelData(0);
    for (let i = 0; i < amostras; i++) dados[i] = (Math.random() * 2 - 1) * (1 - i / amostras);
    const fonte = c.createBufferSource();
    fonte.buffer = buffer;
    const filtro = c.createBiquadFilter();
    filtro.type = "bandpass";
    filtro.frequency.value = frequencia;
    const ganho = c.createGain();
    ganho.gain.value = volume;
    fonte.connect(filtro).connect(ganho).connect(c.destination);
    fonte.start(inicio);
}

// Tom simples com envelope rápido: fichas, alerta, vitória, derrota.
function tom(c, { inicio, duracao, frequencia, ate, volume, tipo = "sine" }) {
    const osc = c.createOscillator();
    osc.type = tipo;
    osc.frequency.setValueAtTime(frequencia, inicio);
    if (ate) osc.frequency.exponentialRampToValueAtTime(ate, inicio + duracao);
    const ganho = c.createGain();
    ganho.gain.setValueAtTime(0.0001, inicio);
    ganho.gain.exponentialRampToValueAtTime(volume, inicio + 0.01);
    ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);
    osc.connect(ganho).connect(c.destination);
    osc.start(inicio);
    osc.stop(inicio + duracao + 0.02);
}

const SONS = {
    carta: (c, t) => ruido(c, { inicio: t, duracao: 0.09, frequencia: 2400, volume: 0.25 }),
    virar: (c, t) => ruido(c, { inicio: t, duracao: 0.06, frequencia: 3600, volume: 0.18 }),
    ficha: (c, t) => {
        tom(c, { inicio: t, duracao: 0.05, frequencia: 2600, volume: 0.12, tipo: "triangle" });
        tom(c, { inicio: t + 0.045, duracao: 0.06, frequencia: 3100, volume: 0.09, tipo: "triangle" });
    },
    alerta: (c, t) => tom(c, { inicio: t, duracao: 0.12, frequencia: 880, volume: 0.08 }),
    vitoria: (c, t) => [523, 659, 784].forEach((f, i) => tom(c, { inicio: t + i * 0.09, duracao: 0.22, frequencia: f, volume: 0.1 })),
    derrota: (c, t) => tom(c, { inicio: t, duracao: 0.35, frequencia: 330, ate: 196, volume: 0.09 })
};

// Toca um som agora ou depois de "atraso" ms (agendado no relógio de áudio, sem setTimeout).
export function tocar(nome, atraso = 0) {
    if (somMudo() || !SONS[nome]) return;
    const c = ctx();
    if (!c) return;
    try {
        SONS[nome](c, c.currentTime + atraso / 1000);
    } catch {
        // áudio é opcional: qualquer falha é ignorada
    }
}
