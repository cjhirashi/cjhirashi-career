"""
Reads the free-text `status` that interactions carried before spec 015.
Returns None when the text does not say clearly: those rows do not count and are
listed for review instead of guessed.
"""
from typing import Optional, Tuple

_APPLICATION = {
    "enviada": ("submission", "out"),
    "enviada_sin_respuesta": ("submission", "out"),
    "rechazada": ("rejection", "in"),
    "respuesta_recibida": ("human_reply", "in"),
    "entrevista_agendada": ("human_reply", "in"),
}


def contact_message_state(status: Optional[str]) -> Optional[str]:
    text = (status or "").strip().lower()
    if text in ("sent", "enviado", "replied") or "solicitud enviada" in text:
        return "sent"
    if text in ("draft", "borrador") or text.startswith("borrador") or text.startswith("⏸"):
        return "draft"
    if text in ("approved", "aprobado", "discarded", "descartado"):
        return "approved" if text in ("approved", "aprobado") else "discarded"
    return None


def application_message_kind(status: Optional[str]) -> Tuple[Optional[str], Optional[str]]:
    """(kind, direction)."""
    return _APPLICATION.get((status or "").strip().lower(), (None, None))
