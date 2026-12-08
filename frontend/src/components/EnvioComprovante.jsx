import { useEffect, useState } from 'react';
import { requisicaoApi } from '../services/auth.js';

const ROTA = '/api/auth/comprovante';
const FORMATOS = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const LIMITE = 5 * 1024 * 1024;

export default function EnvioComprovante({ pessoaFisica, reprovado = false, atualizar }) {
  const [comprovante, setComprovante] = useState(null);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let ativo = true;
    requisicaoApi(ROTA, { autenticada: true })
      .then(dados => { if (ativo) setComprovante(dados); })
      .catch(falha => { if (ativo) setErro(falha.message); });
    return () => { ativo = false; };
  }, []);

  async function enviar(evento) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const arquivo = new FormData(form).get('comprovante');
    setErro('');
    if (!arquivo?.size || !FORMATOS.includes(arquivo.type) || arquivo.size > LIMITE) {
      setErro('Selecione um PDF ou uma foto JPEG, PNG ou WebP de até 5 MB.');
      return;
    }
    setEnviando(true);
    try {
      setComprovante(await requisicaoApi(ROTA, { autenticada: true, method: 'PUT', arquivo }));
      form.reset();
      if (reprovado) await atualizar();
    } catch (falha) {
      setErro(falha.message);
    } finally {
      setEnviando(false);
    }
  }

  return <form onSubmit={enviar}>
    <label className="field">
      {pessoaFisica ? 'Comprovante do CPF' : 'Comprovante de situação cadastral do CNPJ'}
      <input type="file" name="comprovante" required accept={FORMATOS.join(',')} disabled={enviando} />
    </label>
    <p className="field-hint">PDF ou foto JPEG, PNG ou WebP de até 5 MB.</p>
    <p className="field-hint">O envio é opcional. A administração usa o arquivo para conferir seu cadastro. Ele é descartado ao registrar a decisão ou ao fim de três dias úteis se o cadastro continuar pendente. Após o prazo, você pode enviar outro comprovante.</p>
    {!pessoaFisica && <p><a href="https://solucoes.receita.fazenda.gov.br/Servicos/cnpjreva/" target="_blank" rel="noreferrer">Emitir comprovante na Receita Federal</a></p>}
    {comprovante && <p role="status">Comprovante enviado em {new Date(comprovante.enviado_em).toLocaleString('pt-BR')}.</p>}
    {erro && <p className="alert alert--error" role="alert">{erro}</p>}
    <button className="btn btn--outline btn--wide" disabled={enviando}>
      {enviando ? 'Enviando…' : reprovado ? 'Reenviar comprovante' : comprovante ? 'Substituir comprovante' : 'Enviar comprovante'}
    </button>
  </form>;
}
