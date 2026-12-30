const backend = 'https://worker.example.org';
export default {
  async fetch(request) {
    const url = new URL(request.url);
    const target = backend + url.pathname + url.search;
    const headers = new Headers();
    // Encaminha apenas o contrato do jogo, sem os dados de identidade do Sites.
    for (const name of ['accept','content-type','x-chave','origin','upgrade','sec-websocket-protocol']) {
      const value = request.headers.get(name);
      if (value) headers.set(name,value);
    }
    const session = request.headers.get('cookie')?.split(/;\s*/).find(c => c.startsWith('__Host-cartas='));
    if (session) headers.set('Cookie',session);
    return fetch(target, {method:request.method,headers,body:request.body,redirect:'manual'});
  }
};
