import { useEffect, useState } from 'react';
import { requisicaoApi } from '../services/auth.js';
import './MeusDados.css';

const ROTA = '/api/auth/meus-dados';
const CAMPOS = [
  ['email_contato', 'E-mail de contato', 'email', 255],
  ['telefone', 'Telefone com DDD', 'tel', 25],
  ['cep', 'CEP', 'text', 9],
  ['logradouro', 'Logradouro', 'text', 180],
  ['numero', 'Número', 'text', 15],
  ['complemento', 'Complemento', 'text', 120],
  ['bairro', 'Bairro', 'text', 100],
  ['cidade', 'Cidade', 'text', 120],
  ['uf', 'UF', 'text', 2],
];
const PERFIS = { ONG: 'ONG', EMPRESA: 'Doador empresa', PESSOA_FISICA: 'Doador pessoa física' };
const SITUACOES = { PENDENTE: 'Pendente de aprovação', APROVADA: 'Aprovado', REPROVADA: 'Reprovado' };
const EMAIL_PRIVACIDADE = (import.meta.env.VITE_PRIVACY_CONTACT_EMAIL || '').trim();

function Senha({ temSenha, googleVinculado, onSalvar }) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  async function salvar(evento) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const campos = new FormData(formulario);
    const novaSenha = campos.get('nova_senha');
    setAviso('');
    if (novaSenha !== campos.get('confirmacao')) {
      setErro('As senhas precisam ser iguais.');
      return;
    }
    setErro('');
    setOcupado(true);
    try {
      await requisicaoApi('/api/auth/senha', {
        autenticada: true,
        method: 'PUT',
        payload: { nova_senha: novaSenha, ...(temSenha ? { senha_atual: campos.get('senha_atual') } : {}) },
      });
      formulario.reset();
      onSalvar();
      setAviso('Senha salva.');
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setOcupado(false);
    }
  }

  return <section className="meus-dados__section meus-dados__senha">
    <h2>{temSenha ? 'Alterar senha' : 'Definir senha'}</h2>
    {!temSenha && googleVinculado && <p>Você pode recuperar o acesso entrando com o Google e definir sua primeira senha aqui.</p>}
    {(temSenha || googleVinculado) && <form onSubmit={salvar}>
      <fieldset className="meus-dados__password-fields" disabled={ocupado}>
        {temSenha && <label className="field">Senha atual<input name="senha_atual" type="password" autoComplete="current-password" maxLength={256} required /></label>}
        <label className="field">Nova senha<input name="nova_senha" type="password" autoComplete="new-password" minLength={8} maxLength={256} required /></label>
        <label className="field">Confirme a nova senha<input name="confirmacao" type="password" autoComplete="new-password" minLength={8} maxLength={256} required /></label>
        {erro && <p className="alert alert--error" role="alert">{erro}</p>}
        {aviso && <p className="alert alert--success" role="status">{aviso}</p>}
        <button className="btn btn--red" type="submit">{ocupado ? 'Salvando…' : 'Salvar senha'}</button>
      </fieldset>
    </form>}
  </section>;
}

export default function MeusDados() {
  const [dados, setDados] = useState(null);
  const [consulta, setConsulta] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [camposInvalidos, setCamposInvalidos] = useState({});
  const [aviso, setAviso] = useState('');

  useEffect(() => {
    let ativo = true;
    requisicaoApi(ROTA, { autenticada: true })
      .then(perfil => { if (ativo) setDados(perfil); })
      .catch(falha => { if (ativo) setErro(falha.message); });
    return () => { ativo = false; };
  }, [consulta]);

  async function salvar(evento) {
    evento.preventDefault();
    const formulario = evento.currentTarget;
    const payload = Object.fromEntries(new FormData(formulario));
    payload.complemento = payload.complemento.trim() || null;
    setErro('');
    setCamposInvalidos({});
    setAviso('');
    setOcupado(true);
    try {
      setDados(await requisicaoApi(ROTA, { autenticada: true, method: 'PUT', payload }));
      setAviso('Dados atualizados.');
    } catch (falha) {
      setErro(falha.message);
      setCamposInvalidos(falha.fields || {});
    } finally {
      setOcupado(false);
    }
  }

  return <div className="meus-dados">
    <h1>Meus dados</h1>
    {erro && <p className="alert alert--error" role="alert">{erro}</p>}
    {!dados ? (erro
      ? <button className="btn btn--outline" type="button" onClick={() => { setErro(''); setConsulta(valor => valor + 1); }}>Tentar novamente</button>
      : <p role="status">Carregando dados…</p>) : <>
      <section className="meus-dados__section" aria-labelledby="dados-cadastrais">
        <h2 id="dados-cadastrais">Dados cadastrais</h2>
        <dl className="meus-dados__summary">
          {[
            ['Perfil', PERFIS[dados.perfil]],
            ['Nome cadastrado', dados.nome],
            ['Responsável', dados.responsavel],
            ['E-mail de acesso', dados.email],
            [dados.perfil === 'PESSOA_FISICA' ? 'CPF' : 'CNPJ', dados.documento],
          ].map(([rotulo, valor]) => <div key={rotulo}><dt>{rotulo}</dt><dd>{valor || '—'}</dd></div>)}
          <div><dt>Situação</dt><dd><span className={`meus-dados__status meus-dados__status--${dados.status?.toLowerCase()}`}>{SITUACOES[dados.status] || dados.status}</span></dd></div>
        </dl>
      </section>
      <section className="meus-dados__section">
        <h2>Contato e endereço</h2>
        <form onSubmit={salvar}>
          <fieldset disabled={ocupado} className="form-grid form-grid--three">
            {CAMPOS.map(([campo, rotulo, tipo, limite]) => <label key={campo} className="field">
              {rotulo}
              <input name={campo} type={tipo} value={dados[campo] ?? ''} required={campo !== 'complemento'}
                maxLength={limite} aria-invalid={Boolean(camposInvalidos[campo])}
                onChange={evento => setDados(atual => ({ ...atual, [campo]: evento.target.value }))} />
              {camposInvalidos[campo] && <small className="field-error">{camposInvalidos[campo]}</small>}
            </label>)}
          </fieldset>
          {aviso && <p className="alert alert--success" role="status">{aviso}</p>}
          <button className="btn btn--red" disabled={ocupado} type="submit">{ocupado ? 'Salvando…' : 'Salvar dados'}</button>
        </form>
      </section>
      <Senha temSenha={dados.tem_senha} googleVinculado={dados.google_vinculado}
        onSalvar={() => setDados(atual => ({ ...atual, tem_senha: true }))} />
      <section className="meus-dados__section meus-dados__privacy">
        <h2>Privacidade</h2>
        <p>O Prato Conectado usa seus dados para gerenciar a conta, conferir o cadastro e viabilizar as doações. Se você enviar um comprovante, a administração usa o arquivo na análise e o sistema o descarta após a decisão ou o vencimento.</p>
        <p>Prato Conectado Tecnologia Ltda. é a controladora fictícia deste piloto acadêmico.</p>
        {EMAIL_PRIVACIDADE
          ? <p>Para solicitar acesso, correção ou atendimento sobre seus dados, escreva para <a href={`mailto:${EMAIL_PRIVACIDADE}`}>{EMAIL_PRIVACIDADE}</a>.</p>
          : <p>O canal de privacidade ainda não foi configurado neste ambiente.</p>}
      </section>
    </>}
  </div>;
}
