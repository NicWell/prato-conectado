BEGIN;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE versao = '009_termo_doacao_coleta') THEN
        ALTER TABLE solicitacoes_doacao ADD COLUMN aceite_termo_id UUID REFERENCES aceites_termo(id);
        ALTER TABLE termos_responsabilidade ADD COLUMN conteudo_ong TEXT;

        UPDATE termos_responsabilidade SET ativo = FALSE WHERE ativo;
        INSERT INTO termos_responsabilidade (versao, titulo, conteudo, conteudo_ong, ativo)
        VALUES ('academico-2', 'Termo de responsabilidade',
            $termo$Este termo integra o piloto acadêmico do Prato Conectado. Prato Conectado Tecnologia Ltda. é a razão social fictícia da operadora e controladora para fins de demonstração.

O doador declara que os dados da oferta são verdadeiros e deve informar a validade, as condições de conservação e a janela combinada. Cabe ao doador avaliar as condições do alimento antes da entrega, preencher a triagem e transportar o alimento quando a modalidade for entrega pelo doador.

A plataforma registra ofertas, reservas, triagens e aceites e facilita o contato entre os participantes. Aplicam-se os deveres e responsabilidades previstos na legislação, inclusive a Lei nº 15.224/2025 e, quanto ao tratamento de dados pessoais, a Lei nº 13.709/2018.

O aceite é registrado na conta autenticada, com a identificação do participante, a versão do termo e a data e hora. Esta minuta destina-se ao piloto acadêmico e depende de revisão jurídica antes de uso operacional.$termo$,
            $termo$Este termo integra o piloto acadêmico do Prato Conectado. Prato Conectado Tecnologia Ltda. é a razão social fictícia da operadora e controladora para fins de demonstração.

A ONG receptora deve organizar a coleta e o transporte quando a modalidade for retirada. Ao receber, deve conferir as condições do alimento, registrar a triagem e observar os requisitos sanitários aplicáveis à conservação, ao armazenamento e à distribuição. Se o alimento não estiver adequado, a ONG não deve confirmar o recebimento como apto.

A plataforma registra ofertas, reservas, triagens e aceites e facilita o contato entre os participantes. Aplicam-se os deveres e responsabilidades previstos na legislação, inclusive a Lei nº 15.224/2025 e, quanto ao tratamento de dados pessoais, a Lei nº 13.709/2018.

O aceite é registrado na conta autenticada, com a identificação do representante, a versão do termo e a data e hora. Esta minuta destina-se ao piloto acadêmico e depende de revisão jurídica antes de uso operacional.$termo$,
            TRUE);
        INSERT INTO schema_migrations (versao) VALUES ('009_termo_doacao_coleta');
    END IF;
END $$;
COMMIT;
