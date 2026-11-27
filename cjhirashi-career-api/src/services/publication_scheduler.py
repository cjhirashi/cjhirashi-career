"""Publicación automática de posts programados.

Un post con `status='scheduled'` y `published_at` en el pasado pasa solo a
`published`. Antes no existía ningún proceso que lo hiciera: el post quedaba
programado para siempre hasta que alguien lo publicaba a mano.

La API corre con un solo worker (ver Dockerfile). Aun así, el UPDATE es
atómico e idempotente: dos ejecuciones simultáneas no duplican nada.
"""
import asyncio
import logging

from sqlalchemy import text

from database import AsyncSessionLocal

logger = logging.getLogger(__name__)

# Cada cuántos segundos se revisa. La publicación sale con ≤ este retraso.
CHECK_INTERVAL_SECONDS = 30

_PUBLISH_DUE_SQL = text(
    """
    UPDATE publications
       SET status = 'published'
     WHERE status = 'scheduled'
       AND published_at IS NOT NULL
       AND published_at <= now()
    RETURNING id, title
    """
)


async def publish_due_publications() -> list[tuple[str, str]]:
    """Publica los posts programados cuya fecha ya llegó. Devuelve (id, título) de cada uno."""
    async with AsyncSessionLocal() as session:
        result = await session.execute(_PUBLISH_DUE_SQL)
        published = [(row.id, row.title) for row in result]
        await session.commit()
    for pub_id, title in published:
        logger.info("Publicación programada publicada: %s (%s)", pub_id, title)
    return published


async def run_scheduler(interval_seconds: float = CHECK_INTERVAL_SECONDS) -> None:
    """Bucle de fondo: revisa de inmediato (recupera lo vencido durante un reinicio) y luego cada intervalo."""
    logger.info("Planificador de publicaciones activo (cada %s s)", interval_seconds)
    while True:
        try:
            await publish_due_publications()
        except asyncio.CancelledError:
            raise
        except Exception:
            # Un fallo puntual (BD reiniciándose) no debe matar el bucle.
            logger.exception("Falló la revisión de publicaciones programadas; se reintenta")
        await asyncio.sleep(interval_seconds)
