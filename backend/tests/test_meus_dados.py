import pytest

from app.core.security import issue_access_token
from app.models import CredencialLocal
from app.schemas.meus_dados import DadosEditaveis
from test_auth import create_user
from test_cadastro import payload


@pytest.mark.parametrize("perfil", ["ONG", "EMPRESA", "PESSOA_FISICA"])
def test_edita_apenas_contato_do_proprio_perfil(client, perfil):
    cadastro = client.post("/api/auth/cadastro", json=payload(perfil))
    assert cadastro.status_code == 201
    auth = {"Authorization": f"Bearer {cadastro.json()['access_token']}"}
    rota = "/api/auth/meus-dados"
    assert client.get(rota).status_code == 401
    resposta = client.get(rota, headers=auth)
    assert resposta.headers["cache-control"] == "no-store"
    original = resposta.json()
    assert original["perfil"] == perfil
    dados = {campo: original[campo] for campo in DadosEditaveis.model_fields}
    dados["email_contato"] = "contato-novo@example.org"
    assert client.put(rota, headers=auth, json={**dados, "status": "APROVADA"}).status_code == 422
    assert client.put(rota, headers=auth, json=dados).status_code == 200
    atualizado = client.get(rota, headers=auth).json()
    assert atualizado == {**original, "email_contato": dados["email_contato"]}


def test_trocar_senha_exige_credencial_atual(client, db):
    usuario = create_user(db)
    auth = {"Authorization": f"Bearer {issue_access_token(usuario.id)}"}
    dados = {"nova_senha": "UmaNovaSenhaForte123"}
    assert client.put("/api/auth/senha", headers=auth, json=dados).status_code == 403
    dados["senha_atual"] = "SenhaForte@123"
    assert client.put("/api/auth/senha", headers=auth, json=dados).status_code == 204
    assert client.post("/api/auth/login", json={"email": usuario.email, "senha": dados["senha_atual"]}).status_code == 401
    assert client.post("/api/auth/login", json={"email": usuario.email, "senha": dados["nova_senha"]}).status_code == 200


def test_definir_primeira_senha_para_conta_google(client, db):
    usuario = create_user(db)
    usuario.google_sub = "identidade-google-teste"
    db.delete(db.get(CredencialLocal, usuario.id))
    db.commit()
    auth = {"Authorization": f"Bearer {issue_access_token(usuario.id)}"}
    rota = "/api/auth/senha"
    dados = {"nova_senha": "UmaNovaSenhaForte123"}
    assert client.get("/api/auth/meus-dados", headers=auth).json()["tem_senha"] is False
    assert client.put(rota, headers=auth, json=dados).status_code == 204
    assert client.put(rota, headers=auth, json=dados).status_code == 403
    assert client.get("/api/auth/meus-dados", headers=auth).json()["tem_senha"] is True
    assert client.post("/api/auth/login", json={"email": usuario.email, "senha": dados["nova_senha"]}).status_code == 200
