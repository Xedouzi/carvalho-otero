// html`...` escapa tudo o que entra em ${}. Só passa direto o que já é html`...` ou cru(...).
class Cru { constructor(t) { this.t = t; } toString() { return this.t; } }
export const cru = (t) => new Cru(t);
export const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const valor = (v) =>
  v instanceof Cru ? v.t : Array.isArray(v) ? v.map(valor).join('') : v === false || v == null ? '' : escapar(v);
export const html = (partes, ...vs) => new Cru(partes.reduce((s, p, n) => s + valor(vs[n - 1]) + p));
/** JSON seguro para ficar dentro de <script>. */
export const json = (o) => cru(JSON.stringify(o).replace(/</g, '\\u003c'));
