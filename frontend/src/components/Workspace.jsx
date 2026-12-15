import { useEffect, useState } from 'react';
import NecessidadesOng from './NecessidadesOng.jsx';
import VoluntariosOng from './VoluntariosOng.jsx';
import { listarVoluntarios } from '../services/voluntarios.js';
import WorkspaceLayout from './WorkspaceLayout.jsx';
import MeusDados from './MeusDados.jsx';
import { dataLocal, dataMaisDias, filtrarOfertas, formatarData, situacaoJanelaRetirada, UNIDADES_ALIMENTO, validarDoacao } from '../utils/formularios.js';

const CHECKS = [
  ['temperatura', 'Alimento em temperatura segura'],
  ['embalagem', 'Embalagem fechada e identificada'],
  ['validade', 'Alimento dentro da validade'],
  ['conservacao', 'Sem sinais de estrago'],
];

const vazio = () => ({ descricao: '', quantidade: '1', unidade: 'porções',
  validade: dataMaisDias(3), entrega: 'RETIRADA', retiradaData: dataMaisDias(1),
  retiradaInicio: '10:00', retiradaFim: '12:00', checklist: Object.fromEntries(CHECKS.map(([key]) => [key, false])) });
function Etiqueta({ status }) {
  const map = { DISPONIVEL: 'Disponível', RESERVADA: 'Reservada', RETIRADA: 'Retirada', ENTREGUE: 'Entregue', CANCELADA: 'Cancelada', ENCERRADA: 'Encerrada' };
  return <span className={`status-tag status-tag--${status.toLowerCase()}`}>{map[status] || status}</span>;
}
function Intro({ name, subtitle, children, acao }) {
  return <header className={`workspace-heading${acao ? ' workspace-heading--with-action' : ''}`}>
    <div className="workspace-heading__text">
      <p className="eyebrow">{subtitle}</p><h1>{name}</h1><span className="gold-rule" />{children && <p className="workspace-description">{children}</p>}
    </div>
    {acao && <div className="workspace-heading__action">{acao}</div>}
  </header>;
}
function AtualizarOfertas({ recarregar, desabilitado, rotulo = 'Atualizar ofertas' }) {
  return <button type="button" className="btn btn--outline btn--refresh" disabled={desabilitado} onClick={recarregar}>
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.5 8a7 7 0 0 1 11.6-2.5L20 12M4 12l2.9 6.5A7 7 0 0 0 18.5 16"/></svg>
    {rotulo}
  </button>;
}
function CartaoDoacao({ doacao, children }) {
  return <article className="donation-card">
    <div className="donation-card__details">
      <h3>{doacao.descricao}</h3>
      <p>{doacao.quantidade} {doacao.unidade} · validade {formatarData(doacao.validade)} · {doacao.entrega === 'RETIRADA' ? 'retirada pela ONG' : 'entrega pelo doador'} {formatarData(doacao.retiradaData)}, {doacao.retiradaInicio}–{doacao.retiradaFim}</p>
      <small>{doacao.categoria} · Doador: {doacao.doadorNome}{doacao.ongNome ? ` · ONG: ${doacao.ongNome}` : ''}</small>
      {doacao.voluntarioNome && <p>Voluntário da coleta: {doacao.voluntarioNome}</p>}
    </div>
    <div className="donation-card__actions"><Etiqueta status={doacao.status}/>{children}</div>
  </article>;
}
function Kpi({ numero, titulo }) {
  return <div className="kpi"><strong>{numero}</strong><span>{titulo}</span></div>;
}
function DashboardDoador({ usuario, doacoes, navigate, acaoAtualizar }) {
  const minhas = doacoes.filter(d => d.doadorId === usuario.id);
  return <>
    <Intro subtitle="DOADOR" name={`Olá, ${usuario.responsavel}`}>Resumo das suas doações</Intro>
    <div className="kpi-grid">
      <Kpi numero={minhas.length} titulo="Doações publicadas" />
      <Kpi numero={minhas.filter(d => d.status === 'DISPONIVEL').length} titulo="Disponíveis" />
      <Kpi numero={minhas.filter(d => d.status === 'RESERVADA' || d.status === 'RETIRADA').length} titulo="Reservadas por ONGs" />
      <Kpi numero={minhas.filter(d => d.status === 'ENTREGUE').length} titulo="Entregues" />
    </div>
    <div className="action-row">
      <button className="btn btn--red" onClick={() => navigate('/app/nova-doacao')}>Nova doação</button>
      <button className="btn btn--outline" onClick={() => navigate('/app/doacoes')}>Minhas doações</button>
      {acaoAtualizar}
    </div>
    <div className="dashboard-help"><h3>Faça a diferença com seus alimentos</h3><p>Publique uma doação, informe a janela de retirada e aguarde uma ONG reservar. Você pode acompanhar cada etapa em “Minhas doações”.</p></div>
  </>;
}
function MinhasDoacoes({ usuario, doacoes, navigate, atualizar, processando, acaoAtualizar }) {
  const minhas = doacoes.filter(d => d.doadorId === usuario.id);
  const [filtro, setFiltro] = useState('TODAS');
  const filtradas = filtro === 'TODAS' ? minhas : minhas.filter(d => d.status === filtro);
  return <>
    <Intro subtitle="DOADOR" name="Minhas doações">Acompanhe as ofertas e os recebimentos</Intro>
    <div className="toolbar"><button className="btn btn--red" onClick={() => navigate('/app/nova-doacao')}>Nova doação</button>
      <select aria-label="Filtrar por status" className="toolbar-select" value={filtro} onChange={e => setFiltro(e.target.value)}>
        <option value="TODAS">Todos os status</option>{['DISPONIVEL', 'RESERVADA', 'RETIRADA', 'ENTREGUE', 'CANCELADA', 'ENCERRADA'].map(s => <option value={s} key={s}>{s}</option>)}
      </select>
      {acaoAtualizar}
    </div>
    {filtradas.length ? <div className="donations-list">{filtradas.map(d => <CartaoDoacao doacao={d} key={d.id}>
      {d.status === 'DISPONIVEL' && <button className="btn btn--outline btn--small" disabled={processando} onClick={() => {
        if (window.confirm('Deseja cancelar esta doação?')) atualizar(d.id, 'CANCELAR');
      }}>Cancelar</button>}
    </CartaoDoacao>)}</div> : <div className="empty-state"><h3>Nenhuma doação encontrada</h3><p>Quando você publicar alimentos, eles aparecerão aqui.</p><button className="btn btn--red" onClick={() => navigate('/app/nova-doacao')}>Cadastrar primeira doação</button></div>}
  </>;
}
function StepField({ id, label, erro, children }) {
  return <div className="field"><label htmlFor={id}>{label}</label>{children}{erro && <small className="field-error" role="alert">{erro}</small>}</div>;
}
function DoacaoWizard({ publicar, navigate, catalogo }) {
  const categorias = catalogo.categorias;
  const [passo, setPasso] = useState(1);
  const [form, setForm] = useState(() => ({ ...vazio(), categoria: categorias[0] ?? '' }));
  const [enviando, setEnviando] = useState(false);
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState('');
  function alterar(id, valor) { setForm(v => ({ ...v, [id]: valor })); setErros(e => ({ ...e, [id]: '' })); }
  async function proximo(e) {
    e.preventDefault();
    if (enviando) return;
    const e2 = validarDoacao(form, passo);
    setErros(e2);
    if (Object.keys(e2).length) return;
    if (passo < 3) { setPasso(passo + 1); return; }
    setEnviando(true);
    setErroGeral('');
    try {
      await publicar(form);
      navigate('/app/doacoes');
    } catch (err) {
      const erroCampo = Object.values(err.fields ?? {})[0];
      setErroGeral(erroCampo || err.message);
    } finally {
      setEnviando(false);
    }
  }
  return <>
    <Intro subtitle="DOADOR" name="Nova doação">Passo {passo} de 3</Intro>
    <div className="step-progress" aria-label={`Etapa ${passo} de 3`}>{[1,2,3].map(x => <span key={x} className={x <= passo ? 'step-progress--on' : ''} />)}</div>
    <form onSubmit={proximo} noValidate>
      <div className="wizard-card">
      {passo === 1 && <><h2>Alimento</h2><div className="form-grid form-grid--three">
        <StepField id="categoria" label="Tipo de alimento" erro={erros.categoria}><select id="categoria" value={form.categoria} onChange={e => alterar('categoria', e.target.value)}>{categorias.map(x => <option key={x}>{x}</option>)}</select></StepField>
        <StepField id="descricao" label="Descrição (ex.: arroz e feijão)" erro={erros.descricao}><input id="descricao" placeholder="Arroz e feijão" value={form.descricao} onChange={e => alterar('descricao', e.target.value)} maxLength="120" /></StepField>
        <StepField id="quantidade" label="Quantidade" erro={erros.quantidade}><input id="quantidade" type="number" min="0.01" step="any" value={form.quantidade} onChange={e => alterar('quantidade', e.target.value)} /></StepField>
        <StepField id="unidade" label="Unidade" erro={erros.unidade}><select id="unidade" value={form.unidade} onChange={e => alterar('unidade', e.target.value)}>{UNIDADES_ALIMENTO.map(x => <option key={x}>{x}</option>)}</select></StepField>
        <StepField id="validade" label="Validade" erro={erros.validade}><input id="validade" type="date" min={dataLocal()} value={form.validade} onChange={e => alterar('validade', e.target.value)} /></StepField>
      </div></>}
      {passo === 2 && <><h2>Retirada ou entrega</h2><div className="form-grid">
        <StepField id="entrega" label="Como a doação chega à ONG?"><select id="entrega" value={form.entrega} onChange={e => alterar('entrega', e.target.value)}><option value="RETIRADA">A ONG retira no meu endereço</option><option value="ENTREGA">Eu entrego para a ONG (combinar endereço)</option></select></StepField>
      </div><div className="form-grid form-grid--three">
        <StepField id="retiradaData" label="Data da retirada" erro={erros.retiradaData}><input id="retiradaData" type="date" min={dataLocal()} max={form.validade} value={form.retiradaData} onChange={e => alterar('retiradaData', e.target.value)} /></StepField>
        <StepField id="retiradaInicio" label="Horário inicial" erro={erros.retiradaInicio}><input id="retiradaInicio" type="time" value={form.retiradaInicio} onChange={e => alterar('retiradaInicio', e.target.value)} /></StepField>
        <StepField id="retiradaFim" label="Horário final" erro={erros.retiradaFim}><input id="retiradaFim" type="time" value={form.retiradaFim} onChange={e => alterar('retiradaFim', e.target.value)} /></StepField>
      </div></>}
      {passo === 3 && <><h2>Checklist do doador</h2><div className="checklist">{CHECKS.map(([key, texto]) => <label key={key} className="checklist-item"><input type="checkbox" checked={form.checklist[key]} onChange={e => setForm(o => ({...o, checklist: {...o.checklist, [key]: e.target.checked}}))} /><span>{texto}</span></label>)}</div>
        {erros.checklist && <p className="field-error" role="alert">{erros.checklist}</p>}
      </>}
      </div>
      {erroGeral && <p className="alert alert--error" role="alert">{erroGeral}</p>}
      <div className="wizard-actions"><button disabled={enviando} type="button" className="btn btn--outline" onClick={() => passo === 1 ? navigate('/app/inicio') : (setErros({}), setPasso(x => x - 1))}>Voltar</button>
        <button disabled={enviando} className="btn btn--red" type="submit">{enviando ? 'Publicando…' : passo === 3 ? 'Publicar doação' : 'Continuar'}</button>
      </div>
    </form>
  </>;
}
function DashboardOng({ usuario, doacoes, navigate, acaoAtualizar }) {
  const minhas = doacoes.filter(d => d.ongId === usuario.id);
  return <>
    <Intro subtitle="ONG" name={`Olá, ${usuario.responsavel}`}>Visão geral das oportunidades de recebimento</Intro>
    <div className="kpi-grid">
      <Kpi numero={doacoes.filter(d => d.status === 'DISPONIVEL').length} titulo="Ofertas disponíveis" />
      <Kpi numero={minhas.filter(d => d.status === 'RESERVADA').length} titulo="Minhas reservas" />
      <Kpi numero={minhas.filter(d => d.status === 'RETIRADA').length} titulo="Retiradas" />
      <Kpi numero={minhas.filter(d => d.status === 'ENTREGUE').length} titulo="Entregues" />
    </div>
    <div className="action-row"><button className="btn btn--red" onClick={() => navigate('/app/oportunidades')}>Ver doações disponíveis</button><button className="btn btn--outline" onClick={() => navigate('/app/reservas')}>Minhas reservas</button>{acaoAtualizar}</div>
    <div className="dashboard-help"><h3>Conectando quem doa a quem precisa</h3><p>Consulte ofertas de alimentos, reserve uma doação e acompanhe suas reservas.</p></div>
  </>;
}
function Oportunidades({ doacoes, atualizar, processando, acaoAtualizar }) {
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState('');
  const [quantidade, setQuantidade] = useState('');
  const [unidade, setUnidade] = useState('kg');
  const [validade, setValidade] = useState('');
  const disponiveis = doacoes.filter(d => d.status === 'DISPONIVEL');
  const categorias = [...new Set(disponiveis.map(d => d.categoria))].sort();
  const ofertas = filtrarOfertas(disponiveis, { categoria, quantidade, unidade, validade, busca });
  return <><Intro subtitle="ONG" name="Doações disponíveis" acao={acaoAtualizar}>Encontre alimentos para sua organização</Intro>
    <div className="form-grid form-grid--three">
      <label className="field">Buscar alimentos<input placeholder="Alimento ou doador" value={busca} onChange={e => setBusca(e.target.value)} /></label>
      <label className="field">Categoria<select value={categoria} onChange={e => setCategoria(e.target.value)}><option value="">Todas as categorias</option>{categorias.map(x => <option key={x}>{x}</option>)}</select></label>
      <label className="field">Validade a partir de<input type="date" value={validade} onChange={e => setValidade(e.target.value)} /></label>
      <label className="field">Quantidade mínima<input type="number" min="0.001" step="0.001" value={quantidade}
        onChange={e => setQuantidade(e.target.value === '' || Number(e.target.value) > 0 ? e.target.value : '')} /></label>
      <label className="field">Unidade<select value={unidade} onChange={e => setUnidade(e.target.value)}>
        {UNIDADES_ALIMENTO.map(x => <option key={x}>{x}</option>)}
      </select></label>
    </div>
    {ofertas.length ? <div className="donations-list">{ofertas.map(d => <CartaoDoacao key={d.id} doacao={d}><button className="btn btn--red btn--small" disabled={processando} onClick={() => atualizar(d.id, 'RESERVAR')}>Reservar</button></CartaoDoacao>)}</div> : <div className="empty-state"><h3>Nenhuma oferta encontrada</h3><p>{disponiveis.length ? 'Ajuste os filtros para ver mais ofertas.' : 'As ofertas publicadas aparecerão aqui.'}</p></div>}
  </>;
}
function FormularioRecebimento({ id, retirada, atualizar, processando, voluntarios, erroVoluntarios }) {
  const checks = CHECKS;
  function confirmar(evento) {
    evento.preventDefault();
    const respostas = new FormData(evento.currentTarget);
    const checklist = Object.fromEntries(checks.map(([chave]) => [chave, respostas.has(chave)]));
    const voluntario = respostas.get('voluntario_id');
    if (voluntario) checklist.voluntario_id = voluntario;
    atualizar(id, 'RECEBER', checklist);
  }
  return <details className="reservation-action receipt-action">
    <summary className="btn btn--red btn--small">Confirmar recebimento</summary>
    <form className="receipt-form" onSubmit={confirmar}>
      <fieldset disabled={processando}>
        <legend>Checklist de recebimento</legend>
        {checks.map(([chave, texto]) => <label key={chave} className="checklist-item">
          <input type="checkbox" name={chave} required />{texto}
        </label>)}
        {retirada && <label className="field">Voluntário da coleta (opcional)
          <select name="voluntario_id" disabled={!voluntarios}>
            <option value="">Sem voluntário</option>
            {voluntarios?.map(item => <option key={item.id} value={item.id}>{item.nome}</option>)}
          </select>
        </label>}
        {erroVoluntarios && <p role="alert">{erroVoluntarios}</p>}
        <button type="submit" className="btn btn--red btn--small" disabled={retirada && !voluntarios && !erroVoluntarios}>Registrar recebimento</button>
      </fieldset>
    </form>
  </details>;
}
function ConfirmarRetirada({ doacao, agora, atualizar, processando }) {
  const janela = situacaoJanelaRetirada(doacao, agora);
  return <div className="reservation-action pickup-action">
    <button type="button" className="btn btn--red btn--small" disabled={processando || janela !== 'aberta'}
      onClick={() => atualizar(doacao.id, 'RETIRAR')}>Confirmar retirada</button>
    {janela === 'aguardando' && <p className="field-hint">Disponível em {formatarData(doacao.retiradaData)} às {doacao.retiradaInicio}.</p>}
    {janela === 'encerrada' && <p className="field-hint">A janela de retirada terminou.</p>}
    {janela === 'indisponivel' && <p className="field-hint">Horário de retirada indisponível.</p>}
  </div>;
}

function ReservasOng({ usuario, doacoes, atualizar, navigate, processando, acaoAtualizar }) {
  const minhas = doacoes.filter(d => d.ongId === usuario.id);
  const temColeta = minhas.some(doacao => doacao.status === 'RETIRADA' && doacao.entrega === 'RETIRADA');
  const temRetiradaPendente = minhas.some(doacao => doacao.status === 'RESERVADA' && doacao.entrega === 'RETIRADA');
  const [agora, setAgora] = useState(Date.now);
  const [voluntarios, setVoluntarios] = useState(null);
  const [erroVoluntarios, setErroVoluntarios] = useState('');
  useEffect(() => {
    if (!temRetiradaPendente) return;
    const atualizarHora = () => setAgora(Date.now());
    const intervalo = window.setInterval(atualizarHora, 1000);
    document.addEventListener('visibilitychange', atualizarHora);
    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener('visibilitychange', atualizarHora);
    };
  }, [temRetiradaPendente]);
  useEffect(() => {
    if (!temColeta) return;
    let ativo = true;
    listarVoluntarios()
      .then(itens => { if (ativo) setVoluntarios(itens.filter(item => item.ativo)); })
      .catch(erro => { if (ativo) setErroVoluntarios(erro.message); });
    return () => { ativo = false; };
  }, [temColeta]);
  return <><Intro subtitle="ONG" name="Minhas reservas" acao={acaoAtualizar}>Consulte as doações reservadas pela sua organização</Intro>
    {minhas.length ? <div className="donations-list">{minhas.map(d => <CartaoDoacao key={d.id} doacao={d}>
      {d.status === 'RESERVADA' && d.entrega === 'RETIRADA' &&
        <ConfirmarRetirada doacao={d} agora={agora} atualizar={atualizar} processando={processando} />}
      {(d.status === 'RETIRADA' || (d.status === 'RESERVADA' && d.entrega === 'ENTREGA')) &&
        <FormularioRecebimento id={d.id} retirada={d.entrega === 'RETIRADA'} voluntarios={voluntarios} erroVoluntarios={erroVoluntarios} atualizar={atualizar} processando={processando} />}
    </CartaoDoacao>)}</div> : <div className="empty-state"><h3>Você ainda não reservou doações</h3><p>Acesse as oportunidades e escolha uma oferta disponível.</p><button className="btn btn--red" onClick={() => navigate('/app/oportunidades')}>Ver oportunidades</button></div>}
  </>;
}
export default function Workspace({ usuario, tema, alternarTema, rota, navegar, sair, doacoes, necessidades, voluntarios, cadastrarVoluntario, salvarNecessidade, desativarNecessidade, publicar, atualizar, vincularGoogle, catalogo, processando, carregando, erro, recarregar }) {
  const ong = usuario.tipo === 'ONG';
  const acaoAtualizar = <AtualizarOfertas recarregar={recarregar} desabilitado={carregando || processando}
    rotulo={ong && rota === '/app/reservas' ? 'Atualizar reservas' : 'Atualizar ofertas'} />;
  const links = ong ? [['/app/inicio', 'Início'], ['/app/oportunidades', 'Doações disponíveis'], ['/app/reservas', 'Minhas reservas'], ['/app/necessidades', 'Necessidades'], ['/app/voluntarios', 'Voluntários']] : [['/app/inicio', 'Início'], ['/app/doacoes', 'Minhas doações'], ['/app/nova-doacao', 'Nova doação']];
  return <WorkspaceLayout
    tema={tema} alternarTema={alternarTema} sair={sair}
    perfil={`${ong ? 'ONG' : 'DOADOR'} · ${usuario.nome}`}
    rotuloSair={`Sair (${ong ? 'ONG' : 'Doador'})`}
    menu={links.map(([path, label]) => <button key={path} type="button" className={`sidebar-link ${rota === path ? 'sidebar-link--active' : ''}`} onClick={() => navegar(path)}>{label}</button>)}
    acoes={<>
      <button type="button" aria-current={rota === '/app/meus-dados' ? 'page' : undefined}
        className={`sidebar-logout sidebar-data ${rota === '/app/meus-dados' ? 'sidebar-data--active' : ''}`}
        onClick={() => navegar('/app/meus-dados')}><span aria-hidden="true">⚙</span> Meus dados</button>
      {vincularGoogle && <button type="button" className="sidebar-logout" onClick={vincularGoogle}>Vincular Google</button>}
    </>}
  >
      {rota === '/app/meus-dados' ? <MeusDados /> : <>
        {erro && <p className="alert alert--error" role="alert">{erro}</p>}
        {carregando ? <p role="status">Carregando…</p> : ong ? (
          rota === '/app/voluntarios' ? (voluntarios
            ? <VoluntariosOng voluntarios={voluntarios} cadastrar={cadastrarVoluntario} />
            : <button type="button" className="btn btn--outline" onClick={recarregar}>Tentar novamente</button>) :
          rota === '/app/necessidades' ? (necessidades
            ? <NecessidadesOng dados={necessidades} salvar={salvarNecessidade} desativar={desativarNecessidade} />
            : <button type="button" className="btn btn--outline" onClick={recarregar}>Tentar novamente</button>) :
          rota === '/app/oportunidades' ? <Oportunidades acaoAtualizar={acaoAtualizar} doacoes={doacoes} atualizar={atualizar} processando={processando} /> :
          rota === '/app/reservas' ? <ReservasOng acaoAtualizar={acaoAtualizar} usuario={usuario} doacoes={doacoes} atualizar={atualizar} navigate={navegar} processando={processando} /> :
          <DashboardOng acaoAtualizar={acaoAtualizar} usuario={usuario} doacoes={doacoes} navigate={navegar} />
        ) : (
          rota === '/app/doacoes' ? <MinhasDoacoes acaoAtualizar={acaoAtualizar} usuario={usuario} doacoes={doacoes} atualizar={atualizar} navigate={navegar} processando={processando} /> :
          rota === '/app/nova-doacao' ? (!catalogo ? <button type="button" className="btn btn--outline" onClick={recarregar}>Carregar formulário</button> : <DoacaoWizard key={usuario.id} publicar={publicar} navigate={navegar} catalogo={catalogo} />) :
          <DashboardDoador acaoAtualizar={acaoAtualizar} usuario={usuario} doacoes={doacoes} navigate={navegar} />
        )}
      </>}
  </WorkspaceLayout>;
}
