from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

FUSO_BRASILIA = ZoneInfo("America/Sao_Paulo")
UM_DIA = timedelta(days=1)
FERIADOS_FIXOS = {
    (1, 1), (4, 21), (5, 1), (9, 7), (10, 12),
    (11, 2), (11, 15), (11, 20), (12, 25),
}


def sexta_feira_da_paixao(ano: int) -> date:
    # Computus gregoriano para o domingo de Páscoa.
    ciclo_lunar = ano % 19
    seculo, ano_no_seculo = divmod(ano, 100)
    correcao_solar, resto_solar = divmod(seculo, 4)
    correcao_lunar = (seculo + 8) // 25
    epacta = (19 * ciclo_lunar + seculo - correcao_solar - (seculo - correcao_lunar + 1) // 3 + 15) % 30
    quartos, resto_ano = divmod(ano_no_seculo, 4)
    ajuste_semanal = (32 + 2 * resto_solar + 2 * quartos - epacta - resto_ano) % 7
    ajuste_lunar = (ciclo_lunar + 11 * epacta + 22 * ajuste_semanal) // 451
    mes, dia = divmod(epacta + ajuste_semanal - 7 * ajuste_lunar + 114, 31)
    return date(ano, mes, dia + 1) - timedelta(days=2)


def limite_envio(agora: datetime | None = None) -> datetime:
    """Envios anteriores ao limite já passaram do fim do terceiro dia útil."""
    dia = (agora or datetime.now(timezone.utc)).astimezone(FUSO_BRASILIA).date()
    uteis = 0
    while uteis < 3:
        dia -= UM_DIA
        if dia.weekday() < 5 and (dia.month, dia.day) not in FERIADOS_FIXOS and dia != sexta_feira_da_paixao(dia.year):
            uteis += 1
    return datetime.combine(dia, time.min, FUSO_BRASILIA).astimezone(timezone.utc)
