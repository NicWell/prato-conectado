from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class ComprovantePublico(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    formato: str
    enviado_em: datetime
