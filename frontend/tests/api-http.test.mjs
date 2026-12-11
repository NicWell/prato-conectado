import test from 'node:test';
import assert from 'node:assert/strict';
import { cadastrarApi, completarPerfilApi, loginApi, loginGoogleApi, logoutApi, requisicaoApi, usuarioSessaoApi, validarSessaoApi, vincularGoogleApi } from '../src/services/auth.js';
import { baixarComprovante, decidirCadastro, detalharCadastro, listarCadastros } from '../src/services/admin.js';
import { aceitarTermoApi, atualizarDoacaoApi } from '../src/services/doacoes.js';
import { destino } from '../src/utils/sessao.js';

class MemoryStorage {
  map = new Map();
  setItem(k,v){ this.map.set(k,String(v)); }
  getItem(k){ return this.map.get(k) ?? null; }
  removeItem(k){ this.map.delete(k); }
  clear(){this.map.clear();}
}
globalThis.sessionStorage = new MemoryStorage();
globalThis.window = { dispatchEvent: () => {} };
const usuario = { id: 'org-1', usuario_id: 'user-1', nome: 'ONG Exemplo', tipo: 'ONG', perfil: 'ONG', status: 'PENDENTE', cadastro_completo: true, google_vinculado: false };
function instalarFetch(retorno) {
  const chamadas=[];
  globalThis.fetch=async (url,opcoes={}) => { chamadas.push({url,opcoes}); return retorno(url,opcoes); };
  return chamadas;
}
function json(data,status=200) { return { ok: status>=200 && status<300, status, json: async()=>data }; }

test('envio e download de comprovante preservam o binário e exigem sessão', async () => {
  sessionStorage.setItem('prato_conectado_api_access_token', 'jwt-teste');
  const arquivo = new Blob(['%PDF-1.7'], { type: 'application/pdf' });
  const chamadas = instalarFetch((url) => url.includes('/api/admin/')
    ? { ok: true, blob: async () => arquivo }
    : json({ id: 'arquivo-id' }));
  const dados = await requisicaoApi('/api/auth/comprovante', { method: 'PUT', autenticada: true, arquivo });
  assert.equal(dados.id, 'arquivo-id');
  assert.equal(chamadas[0].opcoes.body, arquivo);
  assert.equal(chamadas[0].opcoes.headers['Content-Type'], 'application/pdf');
  assert.equal(await baixarComprovante('ONG', 'perfil-id', dados.id), arquivo);
  assert.ok(chamadas[1].url.endsWith('/api/admin/cadastros/ONG/perfil-id/comprovante/arquivo-id'));
  for (const chamada of chamadas) assert.equal(chamada.opcoes.headers.Authorization, 'Bearer jwt-teste');
});

test('administrador sem perfil vai ao painel e participantes mantêm seus destinos', () => {
  assert.equal(destino({ papel_sistema: 'ADMINISTRADOR', cadastro_completo: false, tipo: 'SEM_ORGANIZACAO', status: 'PENDENTE' }), '/admin/cadastros');
  assert.equal(destino({ cadastro_completo: false }), '/concluir-cadastro');
  for (const [status, rota] of [['PENDENTE', '/pendente'], ['REPROVADA', '/reprovado'], ['APROVADA', '/app/inicio']]) {
    assert.equal(destino({ ...usuario, status }), rota);
  }
});

test('painel envia filtros e decisão pelo JWT da aplicação e preserva sessão em 403/409', async () => {
  sessionStorage.setItem('prato_conectado_api_access_token', 'jwt-admin');
  const chamadas = instalarFetch(() => json({ itens: [], total: 0 }));
  await listarCadastros({ perfil: 'PESSOA_FISICA', status: 'REPROVADA', busca: 'João & Maria', pagina: 2 });
  const params = new URL(chamadas[0].url).searchParams;
  assert.equal(params.get('busca'), 'João & Maria');
  assert.equal(params.get('pagina'), '2');
  assert.equal(params.get('perfil'), 'PESSOA_FISICA');
  await detalharCadastro('PESSOA_FISICA', 'perfil-id');
  await decidirCadastro('PESSOA_FISICA', 'perfil-id', 'REPROVADA', ' Dados incompletos ');
  assert.ok(chamadas[1].url.endsWith('/api/admin/cadastros/PESSOA_FISICA/perfil-id'));
  assert.deepEqual(JSON.parse(chamadas[2].opcoes.body), { decisao: 'REPROVADA', justificativa: 'Dados incompletos' });
  assert.equal(chamadas[2].opcoes.method, 'POST');
  for (const chamada of chamadas) assert.equal(chamada.opcoes.headers.Authorization, 'Bearer jwt-admin');
  for (const status of [403, 409]) {
    instalarFetch(() => json({ detail: 'Operação recusada' }, status));
    await assert.rejects(() => decidirCadastro('ONG', 'perfil-id', 'APROVADA', ''), e => e.status === status);
    assert.equal(sessionStorage.getItem('prato_conectado_api_access_token'), 'jwt-admin');
  }
});

test('login e /me enviam Bearer do JWT da aplicação', async () => {
  logoutApi();
  const chamadas=instalarFetch((url)=>url.includes('/login') ? json({ access_token:'jwt-local',usuario }) : json({ ...usuario, google_vinculado: true }));
  assert.equal((await loginApi('  teste@exemplo.com  ','Senha123')).id,'org-1');
  assert.equal((await validarSessaoApi()).google_vinculado,true);
  assert.equal(JSON.parse(chamadas[0].opcoes.body).email,'teste@exemplo.com');
  assert.equal(chamadas[1].opcoes.headers.Authorization,'Bearer jwt-local');
});
test('401 autenticado apaga sessão e não mantém usuário no frontend', async () => {
  const eventos = [];
  window.dispatchEvent = evento => eventos.push(evento.type);
  instalarFetch(() => json({ detail:'Sessão expirada' },401));
  assert.equal(await validarSessaoApi(), null);
  assert.equal(usuarioSessaoApi(),null);
  assert.equal(sessionStorage.getItem('prato_conectado_api_access_token'), null);
  assert.ok(eventos.includes('prato:sessao-expirada'));
});
test('cadastro real retorna e guarda sessão sem confirmação da senha', async () => {
  const chamadas=instalarFetch(() => json({ access_token:'jwt-2',usuario },201));
  const form={ tipo:'DOADOR', perfil:'PESSOA_FISICA',nome:'Joana',cpf:'529.982.247-25',email_contato:'joana@teste.com',telefone:'82999999999',logradouro:'Rua X',numero:'10',complemento:'',bairro:'Centro',cidade:'Arapiraca',uf:'AL',cep:'57300000',responsavel:'Joana',email:'joana@teste.com',senha:'Senha@123',confirmacao:'Senha@123' };
  assert.equal((await cadastrarApi(form)).status, 'PENDENTE');
  assert.ok(chamadas[0].url.endsWith('/api/auth/cadastro'));
  assert.ok(!('confirmacao' in JSON.parse(chamadas[0].opcoes.body)));
});
test('conclusão de perfil usa JWT existente e recebe objeto usuário diretamente', async () => {
  const chamadas=instalarFetch(() => json(usuario,201));
  const perfil={ tipo:'DOADOR',perfil:'PESSOA_FISICA',nome:'Joana',cpf:'529.982.247-25',email_contato:'joana@teste.com',telefone:'82999999999',logradouro:'Rua X',numero:'10',complemento:'',bairro:'Centro',cidade:'Arapiraca',uf:'AL',cep:'57300000' };
  await completarPerfilApi(perfil);
  assert.ok(chamadas[0].url.endsWith('/api/auth/perfil'));
  assert.equal(chamadas[0].opcoes.headers.Authorization,'Bearer jwt-2');
});
test('login Google envia desafio e ID token, mas usa somente JWT local nas chamadas',async()=>{
  const chamadas=instalarFetch(() => json({ access_token:'jwt-google',usuario }));
  await loginGoogleApi('uuid', 'google-token');
  const payload=JSON.parse(chamadas[0].opcoes.body);
  assert.deepEqual(payload,{desafio_id:'uuid',id_token:'google-token'});
  assert.equal(usuarioSessaoApi().usuario_id,'user-1');
  assert.ok(!JSON.stringify(usuarioSessaoApi()).includes('google-token'));
});
test('vinculação exige senha e JWT local, não faz merge automático',async()=>{
  const chamadas=instalarFetch(() => json({access_token:'jwt-google',usuario:{...usuario,google_vinculado:true}}));
  await vincularGoogleApi('uuid2','google-token','SenhaLocal');
  assert.ok(chamadas[0].url.endsWith('/api/auth/google/vincular'));
  assert.equal(chamadas[0].opcoes.headers.Authorization,'Bearer jwt-google');
  assert.equal(JSON.parse(chamadas[0].opcoes.body).senha_atual,'SenhaLocal');
});
test('requisição autenticada em falha de conexão não apaga sessão válida',async()=>{
  globalThis.fetch=async()=>{ throw new TypeError('network'); };
  await assert.rejects(() => requisicaoApi('/api/auth/me',{autenticada:true}),/Não foi possível conectar/);
  assert.ok(usuarioSessaoApi());
  await assert.rejects(() => validarSessaoApi(), /Não foi possível conectar/);
  assert.ok(usuarioSessaoApi());
});

test('senha Google incorreta não derruba JWT de sessão local',async()=>{
  const antes=usuarioSessaoApi();
  const eventos=[];
  window.dispatchEvent=evento=>eventos.push(evento.type);
  instalarFetch(()=>json({detail:{codigo:'SENHA_INVALIDA',mensagem:'Senha atual inválida.'}},401));
  await assert.rejects(()=>vincularGoogleApi('uuid3','google-token','errada'),e=>e.status===401&&e.codigo==='SENHA_INVALIDA');
  assert.equal(usuarioSessaoApi().usuario_id,antes.usuario_id);
  assert.ok(!eventos.includes('prato:sessao-expirada'));
});

test('erro 503 ao restaurar sessão preserva JWT e permite tentar novamente', async () => {
  const antes=usuarioSessaoApi();
  instalarFetch(()=>json({detail:'Serviço indisponível'},503));
  await assert.rejects(()=>validarSessaoApi(), e=>e.status===503);
  assert.equal(usuarioSessaoApi().usuario_id,antes.usuario_id);
  assert.equal(sessionStorage.getItem('prato_conectado_api_access_token'),'jwt-google');
});

test('usuário em cache sem JWT não restaura uma sessão autenticada', async () => {
  sessionStorage.removeItem('prato_conectado_api_access_token');
  const chamadas=instalarFetch(()=>{ throw new Error('Não deve consultar API sem JWT'); });
  assert.equal(await validarSessaoApi(),null);
  assert.equal(usuarioSessaoApi(),null);
  assert.equal(chamadas.length,0);
});

test('operação protegida sem JWT encerra sessão e avisa expiração', async () => {
  sessionStorage.setItem('prato_conectado_api_user',JSON.stringify(usuario));
  const eventos=[];
  window.dispatchEvent=evento=>eventos.push(evento.type);
  await assert.rejects(()=>requisicaoApi('/api/auth/perfil',{method:'POST',autenticada:true}),e=>e.status===401);
  assert.equal(usuarioSessaoApi(),null);
  assert.ok(eventos.includes('prato:sessao-expirada'));
});

test('aceite ocorre no cadastro e ações da doação usam a sessão', async () => {
  sessionStorage.setItem('prato_conectado_api_access_token', 'jwt-doacao');
  const chamadas = instalarFetch(() => json({ id: 'doacao-id' }));
  const checklist = { temperatura: true, embalagem: true, validade: true, conservacao: true };
  const aceite = { termo_id: 'termo-id', aceita_termo: true };
  await aceitarTermoApi('termo-id');
  for (const acao of ['RESERVAR', 'CANCELAR', 'RETIRAR']) {
    await atualizarDoacaoApi('doacao-id', acao);
  }
  await atualizarDoacaoApi('doacao-id', 'RECEBER', checklist);
  assert.deepEqual(chamadas.map(({ url }) => new URL(url).pathname), [
    '/api/doacoes/termo/aceite',
    '/api/doacoes/doacao-id/reserva',
    '/api/doacoes/doacao-id/cancelamento',
    '/api/doacoes/doacao-id/retirada',
    '/api/doacoes/doacao-id/recebimento',
  ]);
  for (const { opcoes } of chamadas) {
    assert.equal(opcoes.method, 'POST');
    assert.equal(opcoes.headers.Authorization, 'Bearer jwt-doacao');
  }
  assert.deepEqual(JSON.parse(chamadas[0].opcoes.body), aceite);
  assert.ok(chamadas.slice(1, 4).every(({ opcoes }) => opcoes.body === undefined));
  assert.deepEqual(JSON.parse(chamadas[4].opcoes.body), checklist);
  sessionStorage.clear();
});
