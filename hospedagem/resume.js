// Ao voltar do modo suspenso, descarta sockets que o aparelho ainda julga abertos.
let hiddenSince = 0;
let lastSignal = Date.now(), syncBoard = false;
setInterval(() => {
  if (ws?.readyState === 1 && Date.now() - lastSignal > 50000) reconnectActive();
}, 5000);
function reconnectActive() {
  if (!ws || ws.readyState > 1) return;
  ws.onopen = ws.onmessage = ws.onclose = null;
  syncBoard = true;
  ws.close();
  conecta();
}
addEventListener('online', reconnectActive);
addEventListener('pageshow', e => { if (e.persisted) reconnectActive(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenSince = Date.now();
  else if (hiddenSince && Date.now() - hiddenSince > 20000) reconnectActive();
});
