import pytest

from test_admin import admin, cadastrar, headers  # noqa: F401


@pytest.mark.parametrize(("perfil", "tipo", "arquivo"), [
    ("PESSOA_FISICA", "application/pdf", b"%PDF-1.7\n"),
    ("EMPRESA", "image/jpeg", b"\xff\xd8\xff"),
    ("ONG", "image/png", b"\x89PNG\r\n\x1a\n"),
])
def test_envio_privado_e_reenvio(client, admin, perfil, tipo, arquivo):
    conta = cadastrar(client, perfil)
    dono = {"Authorization": f"Bearer {conta['access_token']}"}
    upload = {**dono, "Content-Type": tipo}
    administrador = headers(admin)
    rota = "/api/auth/comprovante"
    cadastro = f"/api/admin/cadastros/{perfil}/{conta['usuario']['id']}"
    assert client.put(rota, content=arquivo, headers={"Content-Type": tipo}).status_code == 401
    assert client.get(rota, headers=dono).json() is None
    assert client.put(rota, content=b"invalido", headers=upload).status_code == 415
    assert client.put(rota, content=arquivo + bytes(5 * 1024 * 1024), headers=upload).status_code == 413
    enviado = client.put(rota, content=arquivo, headers=upload)
    assert enviado.status_code == 200, enviado.text
    metadata = enviado.json()
    assert set(metadata) == {"id", "formato", "enviado_em"}
    assert client.get(rota, headers=dono).json() == metadata
    assert client.get(cadastro, headers=administrador).json()["comprovante"] == metadata

    download = f"{cadastro}/comprovante/{metadata['id']}"
    assert client.get(download, headers=dono).status_code == 403
    baixado = client.get(download, headers=administrador)
    assert baixado.content == arquivo
    assert baixado.headers["cache-control"] == "no-store"
    assert baixado.headers["content-disposition"].startswith("attachment;")

    rejeicao = {"decisao": "REPROVADA", "justificativa": "Envie outra cópia."}
    assert client.post(f"{cadastro}/decisao", headers=administrador, json=rejeicao).status_code == 409
    rejeicao["comprovante_conferido_id"] = metadata["id"]
    assert client.post(f"{cadastro}/decisao", headers=administrador, json=rejeicao).status_code == 200
    assert client.get(download, headers=administrador).status_code == 404
    assert client.get(rota, headers=dono).json() is None
    assert client.put(rota, content=b"invalido", headers=upload).status_code == 415
    assert client.get("/api/auth/me", headers=dono).json()["status"] == "REPROVADA"
    novo = client.put(rota, content=arquivo, headers=upload).json()
    assert novo["id"] != metadata["id"]
    assert client.get(download, headers=administrador).status_code == 404
    detalhe = client.get(cadastro, headers=administrador).json()
    assert detalhe["status"] == "PENDENTE"
    assert detalhe["historico"][0]["decisao"] == "REPROVADA"
    assert detalhe["comprovante"] == novo
    decisao = {"decisao": "APROVADA", "comprovante_conferido_id": metadata["id"]}
    assert client.post(f"{cadastro}/decisao", headers=administrador, json=decisao).status_code == 409
    decisao["comprovante_conferido_id"] = novo["id"]
    aprovado = client.post(f"{cadastro}/decisao", headers=administrador, json=decisao)
    assert aprovado.status_code == 200
    assert aprovado.json()["comprovante"] is None
    assert aprovado.json()["documento"]
    assert client.get(rota, headers=dono).json() is None
    assert client.put(rota, content=arquivo, headers=upload).status_code == 409
