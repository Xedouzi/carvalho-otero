// Controla o Chrome instalado no computador, sem pacote.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LUGARES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
];

export async function abrirChrome() {
  const exe = LUGARES.find((c) => c && existsSync(c));
  if (!exe) throw new Error('Não encontrei o Google Chrome. Informe o caminho na variável CHROME.');
  const perfil = mkdtempSync(join(tmpdir(), 'co-chrome-'));
  const p = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--hide-scrollbars', 'about:blank']);
  const endereco = await new Promise((ok, erro) => {
    let t = '';
    p.stderr.on('data', (d) => { t += d; const m = t.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
    p.on('exit', () => erro(new Error('O Chrome fechou antes de responder.')));
  });
  const ws = new WebSocket(endereco);
  await new Promise((ok) => { ws.onopen = ok; });
  let n = 0;
  const espera = new Map(), ouvintes = new Set();
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (!m.id) return ouvintes.forEach((f) => f(m));
    const { ok, erro } = espera.get(m.id);
    espera.delete(m.id);
    if (m.error) erro(new Error(m.error.message)); else ok(m.result);
  };
  const mandar = (method, params = {}, sessionId) => new Promise((ok, erro) => {
    espera.set(++n, { ok, erro });
    ws.send(JSON.stringify({ id: n, method, params, sessionId }));
  });
  return {
    async pagina() {
      const { targetId } = await mandar('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await mandar('Target.attachToTarget', { targetId, flatten: true });
      const cdp = (m, a) => mandar(m, a, sessionId);
      await cdp('Page.enable');
      await cdp('Runtime.enable');
      return {
        cdp,
        ouvir: (f) => ouvintes.add((m) => m.sessionId === sessionId && f(m)),
        tela: (width, height, escala = 1, mobile = false) => cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: escala, mobile }),
        async ir(url) {
          const carregou = new Promise((ok) => { const f = (m) => { if (m.sessionId === sessionId && m.method === 'Page.loadEventFired') { ouvintes.delete(f); ok(); } }; ouvintes.add(f); });
          await cdp('Page.navigate', { url });
          await carregou;
          await this.js('document.fonts.ready.then(()=>1)');
        },
        async js(expression) {
          const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
          if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
          return r.result.value;
        },
        foto: async (opcoes) => Buffer.from((await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 86, ...opcoes })).data, 'base64'),
      };
    },
    async fechar() {
      const saiu = new Promise((ok) => p.on('exit', ok));
      await mandar('Browser.close').catch(() => {});
      await saiu;
      try { rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* o Windows ainda segura algum arquivo */ }
    },
  };
}
