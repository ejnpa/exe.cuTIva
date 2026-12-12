from typing import Protocol
from executiva.artifacts.schemas import SummaryOptions

class AIProvider(Protocol):
    provider_id: str
    model: str


    def summarize(self,text: str, options: SummaryOptions) -> str:
        ...