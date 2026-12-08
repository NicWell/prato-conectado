from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.auth import current_user, get_user_view, perfil_participante
from app.core.termo_pdf import gerar_termo_pdf
from app.db.session import get_db
from app.models import Usuario
from app.schemas.doacoes import AceiteTermo, PublicacaoDoacao, RecebimentoDoacao
from app.services import doacoes

router = APIRouter(prefix="/api/doacoes", tags=["Doações"])


@router.get("/catalogo")
def catalogo(usuario: Usuario = Depends(current_user), db: Session = Depends(get_db)):
    doacoes.perfil_operacional(db, usuario, get_user_view(db, usuario), ("DOADOR",))
    return doacoes.catalogo(db)


@router.get("/termo")
def termo(usuario: Usuario = Depends(current_user), db: Session = Depends(get_db)):
    modelo, cadastro_id = perfil_participante(db, usuario)
    cadastro = db.get(modelo, cadastro_id)
    dados = doacoes.termo_vigente(db, getattr(cadastro, "tipo", "DOADOR"))
    parametros = doacoes.parametros_aceite(cadastro, usuario, dados["id"])
    return {**dados, "aceito": doacoes.consultar_aceite(db, parametros) is not None}


@router.post("/termo/aceite", status_code=204)
def aceitar_termo(aceite: AceiteTermo, usuario: Usuario = Depends(current_user), db: Session = Depends(get_db)):
    modelo, cadastro_id = perfil_participante(db, usuario)
    doacoes.registrar_aceite(db, db.get(modelo, cadastro_id), usuario, aceite.termo_id)


@router.get("/termo/{termo_id}/pdf", response_class=Response)
def termo_pdf(termo_id: UUID, usuario: Usuario = Depends(current_user), db: Session = Depends(get_db)):
    modelo, cadastro_id = perfil_participante(db, usuario)
    tipo = getattr(db.get(modelo, cadastro_id), "tipo", "DOADOR")
    dados = db.execute(text("""
        SELECT titulo, versao,
               CASE WHEN :tipo = 'ONG' THEN COALESCE(conteudo_ong, conteudo) ELSE conteudo END AS conteudo
        FROM termos_responsabilidade WHERE id = :id
    """), {"id": termo_id, "tipo": tipo}).mappings().first()
    if dados is None:
        raise HTTPException(404, "Termo não encontrado.")
    return Response(gerar_termo_pdf(dados), media_type="application/pdf", headers={
        "Content-Disposition": 'attachment; filename="termo-responsabilidade.pdf"',
    })


@router.get("")
def listar(usuario: Usuario = Depends(current_user), db: Session = Depends(get_db)):
    perfil = get_user_view(db, usuario)
    cadastro = doacoes.perfil_operacional(db, usuario, perfil, ("DOADOR", "ONG"))
    return doacoes.listar(db, cadastro, perfil.tipo)


@router.post("", status_code=201)
def publicar(dados: PublicacaoDoacao, usuario: Usuario = Depends(current_user), db: Session = Depends(get_db)):
    cadastro = doacoes.perfil_operacional(db, usuario, get_user_view(db, usuario), ("DOADOR",))
    return doacoes.publicar(db, cadastro, usuario, dados)


@router.post("/{doacao_id}/reserva")
def reservar(doacao_id: UUID, usuario: Usuario = Depends(current_user), db: Session = Depends(get_db)):
    ong = doacoes.perfil_operacional(db, usuario, get_user_view(db, usuario), ("ONG",))
    return doacoes.reservar(db, ong, usuario, doacao_id)


@router.post("/{doacao_id}/cancelamento")
def cancelar(doacao_id: UUID, usuario: Usuario = Depends(current_user), db: Session = Depends(get_db)):
    cadastro = doacoes.perfil_operacional(db, usuario, get_user_view(db, usuario), ("DOADOR",))
    return doacoes.transicionar(db, cadastro, usuario, doacao_id, "CANCELADA")


@router.post("/{doacao_id}/retirada")
def retirar(doacao_id: UUID, usuario: Usuario = Depends(current_user), db: Session = Depends(get_db)):
    ong = doacoes.perfil_operacional(db, usuario, get_user_view(db, usuario), ("ONG",))
    return doacoes.transicionar(db, ong, usuario, doacao_id, "RETIRADA")


@router.post("/{doacao_id}/recebimento")
def receber(doacao_id: UUID, checklist: RecebimentoDoacao, usuario: Usuario = Depends(current_user),
            db: Session = Depends(get_db)):
    ong = doacoes.perfil_operacional(db, usuario, get_user_view(db, usuario), ("ONG",))
    return doacoes.transicionar(db, ong, usuario, doacao_id, "ENTREGUE", checklist)
