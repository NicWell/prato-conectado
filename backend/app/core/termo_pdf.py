from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate


def gerar_termo_pdf(termo):
    arquivo = BytesIO()
    estilos = getSampleStyleSheet()
    documento = SimpleDocTemplate(arquivo, pagesize=A4, title=termo["titulo"], author="Prato Conectado")
    conteudo = [
        Paragraph(escape(termo["titulo"]), estilos["Title"]),
        Paragraph(escape(f'Versão {termo["versao"]}'), estilos["Heading2"]),
    ]
    conteudo.extend(Paragraph(escape(paragrafo), estilos["BodyText"])
                    for paragrafo in termo["conteudo"].split("\n\n"))
    documento.build(conteudo)
    return arquivo.getvalue()
