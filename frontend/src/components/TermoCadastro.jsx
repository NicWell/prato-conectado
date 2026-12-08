import { useEffect, useState } from 'react';
import { aceitarTermoApi, baixarTermoApi, consultarTermoApi } from '../services/doacoes.js';
import { AuthShell } from './AuthScreens.jsx';

export default function TermoCadastro({ children, usuario, theme, toggleTheme, sair }) {
  const [termo, setTermo] = useState(null);
  const [aceite, setAceite] = useState(false);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [consulta, setConsulta] = useState(0);

  useEffect(() => {
    let ativo = true;
    consultarTermoApi()
      .then(dados => { if (ativo) setTermo(dados); })
      .catch(falha => { if (ativo) setErro(falha.message); });
    return () => { ativo = false; };
  }, [consulta]);

  async function baixar() {
    setErro('');
    try { await baixarTermoApi(termo.id); }
    catch (falha) { setErro(falha.message); }
  }

  async function confirmar(evento) {
    evento.preventDefault();
    if (!aceite) return;
    setEnviando(true);
    setErro('');
    try {
      await aceitarTermoApi(termo.id);
      setTermo(atual => ({ ...atual, aceito: true }));
    } catch (falha) {
      setErro(falha.message);
      if (falha.status === 409) {
        setTermo(null);
        setAceite(false);
        setConsulta(atual => atual + 1);
      }
    } finally {
      setEnviando(false);
    }
  }

  if (termo?.aceito) return children;
  return <AuthShell theme={theme} toggleTheme={toggleTheme} tipo="REGISTER">
    <h2 className="auth-title">Termo de responsabilidade</h2>
    {erro && <p className="alert alert--error" role="alert">{erro}</p>}
    {!termo && (erro
      ? <button type="button" className="btn btn--outline btn--wide" onClick={() => { setErro(''); setConsulta(atual => atual + 1); }}>Tentar novamente</button>
      : <p role="status">Carregando termo…</p>)}
    {termo && <form onSubmit={confirmar}>
      <p>Leia e aceite a versão {termo.versao} para continuar.</p>
      <div className="term-panel">
        {termo.conteudo.split('\n\n').map(paragrafo => <p key={paragrafo}>{paragrafo}</p>)}
      </div>
      <button type="button" className="link-button term-link" onClick={baixar}>Baixar termo em PDF</button>
      <label className="checklist-item">
        <input type="checkbox" required checked={aceite} disabled={enviando} onChange={evento => setAceite(evento.target.checked)} />
        {usuario.perfil === 'PESSOA_FISICA' ? 'Li e aceito o termo de responsabilidade.' : `Li e aceito o termo de responsabilidade em nome de ${usuario.nome}.`}
      </label>
      <button type="submit" className="btn btn--yellow btn--wide" disabled={!aceite || enviando}>
        {enviando ? 'Registrando…' : 'Registrar aceite e continuar'}
      </button>
    </form>}
    <button type="button" className="btn btn--outline btn--wide" onClick={sair}>Sair</button>
  </AuthShell>;
}
