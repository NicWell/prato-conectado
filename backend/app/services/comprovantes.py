from datetime import datetime, timezone
from uuid import uuid4

from fastapi import HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import undefer

from app.models.entities import ComprovanteCadastro, DoadorPessoaFisica

LIMITE_BYTES = 5 * 1024 * 1024
EXTENSOES = {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}


async def ler_arquivo(request: Request):
    conteudo = bytearray()
    async for bloco in request.stream():
        if len(conteudo) + len(bloco) > LIMITE_BYTES:
            raise HTTPException(413, "O comprovante deve ter até 5 MB.")
        conteudo.extend(bloco)

    tipo = request.headers.get("content-type", "").split(";", 1)[0].strip().lower()
    assinatura_valida = {
        "application/pdf": conteudo.startswith(b"%PDF-"),
        "image/jpeg": conteudo.startswith(b"\xff\xd8\xff"),
        "image/png": conteudo.startswith(b"\x89PNG\r\n\x1a\n"),
        "image/webp": conteudo.startswith(b"RIFF") and conteudo[8:12] == b"WEBP",
    }
    if not assinatura_valida.get(tipo):
        raise HTTPException(415, "Envie um PDF ou uma foto JPEG, PNG ou WebP.")
    return tipo, bytes(conteudo)


def chave_perfil(modelo):
    return "doador_pf_id" if modelo is DoadorPessoaFisica else "organizacao_id"


def consultar(db, modelo, cadastro_id, *, incluir_conteudo=False):
    campo = getattr(ComprovanteCadastro, chave_perfil(modelo))
    consulta = select(ComprovanteCadastro).where(campo == cadastro_id)
    if incluir_conteudo:
        consulta = consulta.options(undefer(ComprovanteCadastro.conteudo))
    return db.scalar(consulta)


def enviar(db, modelo, cadastro_id, usuario, arquivo):
    cadastro = db.scalar(select(modelo).where(
        modelo.id == cadastro_id, modelo.usuario_responsavel_id == usuario.id,
    ).with_for_update())
    if cadastro is None or cadastro.status_verificacao not in ("PENDENTE", "REPROVADA"):
        raise HTTPException(409, "O envio exige um cadastro pendente ou reprovado.")

    tipo, conteudo = arquivo
    comprovante = consultar(db, modelo, cadastro.id)
    if comprovante is None:
        comprovante = ComprovanteCadastro(**{chave_perfil(modelo): cadastro.id})
        db.add(comprovante)
    comprovante.id = uuid4()
    comprovante.enviado_por_id = usuario.id
    comprovante.formato = tipo
    comprovante.conteudo = conteudo
    comprovante.enviado_em = datetime.now(timezone.utc)
    cadastro.status_verificacao = "PENDENTE"
    db.commit()
    return comprovante
