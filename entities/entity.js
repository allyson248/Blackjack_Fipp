// Base das entidades (mesmo padrão do projeto de referência): o JSON é montado a partir dos getters da classe filha.
export default class Entity {
  toJSON() {
    const props = Object.getOwnPropertyNames(Object.getPrototypeOf(this));
    const json = {};
    for (const prop of props) {
      if (prop !== 'constructor' && typeof this[prop] !== 'function') json[prop] = this[prop];
    }
    return json;
  }
}
