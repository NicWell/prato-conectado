from uuid import UUID

from fastapi import APIRouter, Depends, Query, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.api.auth import current_user
from app.db.session import get_db
from app.models import Usuario
from app.schemas.admin import CadastroDetalhe, DecisaoPayload, ListaCadastros, Perfil, StatusCadastro
from app.services import comprovantes
from app.services.admin import consulta_perfil, decidir_cadastro, detalhar_cadastro, listar_cadastros, modelo_perfil


def administrador_atual(usuario: Usuario = Depends(current_user)):
    # Papel consultado no banco em cada chamada; não confia no frontend/JWT.
    if usuario.papel_sistema != "ADMINISTRADOR":
        raise HTTPException(403, "Acesso restrito à administração.")
    return usuario


router = APIRouter(prefix="/api/admin", tags=["Administração"], dependencies=[Depends(administrador_atual)])


@router.get("/cadastros", response_model=ListaCadastros)
def listar(status: StatusCadastro | None = "PENDENTE", perfil: Perfil | None = None,
           busca: str = Query(default="", max_length=180), pagina: int = Query(default=1, ge=1),
           tamanho: int = Query(default=20, ge=1, le=100), db: Session = Depends(get_db)):
    return listar_cadastros(db, status, perfil, busca.strip(), pagina, tamanho)


@router.get("/cadastros/{perfil}/{cadastro_id}", response_model=CadastroDetalhe)
def detalhes(perfil: Perfil, cadastro_id: UUID, db: Session = Depends(get_db)):
    return detalhar_cadastro(db, perfil, cadastro_id)


@router.get("/cadastros/{perfil}/{cadastro_id}/comprovante/{comprovante_id}")
def baixar_comprovante(perfil: Perfil, cadastro_id: UUID, comprovante_id: UUID, db: Session = Depends(get_db)):
    modelo = modelo_perfil(perfil)
    cadastro = db.scalar(consulta_perfil(modelo, (perfil, cadastro_id)))
    arquivo = comprovantes.consultar(db, modelo, cadastro_id, incluir_conteudo=True) if cadastro else None
    if arquivo is None or arquivo.id != comprovante_id:
        raise HTTPException(404, "Comprovante não encontrado. Atualize o cadastro.")
    extensao = comprovantes.EXTENSOES[arquivo.formato]
    return Response(arquivo.conteudo, media_type=arquivo.formato, headers={
        "Content-Disposition": f'attachment; filename="comprovante.{extensao}"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
    })


@router.post("/cadastros/{perfil}/{cadastro_id}/decisao", response_model=CadastroDetalhe)
def decidir(perfil: Perfil, cadastro_id: UUID, payload: DecisaoPayload,
            administrador: Usuario = Depends(administrador_atual), db: Session = Depends(get_db)):
    return decidir_cadastro(db, administrador, perfil, cadastro_id, payload)
