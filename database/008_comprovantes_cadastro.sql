BEGIN;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM schema_migrations WHERE versao = '008_comprovantes_cadastro') THEN
        CREATE TABLE comprovantes_cadastro (
            id UUID PRIMARY KEY,
            organizacao_id UUID UNIQUE REFERENCES organizacoes(id),
            doador_pf_id UUID UNIQUE REFERENCES doadores_pessoa_fisica(id),
            enviado_por_id UUID NOT NULL REFERENCES usuarios(id),
            formato VARCHAR(32) NOT NULL,
            conteudo BYTEA NOT NULL,
            enviado_em TIMESTAMPTZ NOT NULL,
            CONSTRAINT chk_comprovante_perfil CHECK ((organizacao_id IS NULL) <> (doador_pf_id IS NULL)),
            CONSTRAINT chk_comprovante_tamanho CHECK (length(conteudo) BETWEEN 1 AND 5242880),
            CONSTRAINT chk_comprovante_formato CHECK (formato IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp'))
        );
        INSERT INTO schema_migrations (versao) VALUES ('008_comprovantes_cadastro');
    END IF;
END $$;
COMMIT;
