from fastapi import APIRouter
from psycopg.rows import dict_row
from waste_analytics import summariseWaste

from .database import getConnection

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/summary")
def analyticsSummary():
    with getConnection() as conn:
        with conn.cursor(row_factory=dict_row) as cursor:
            cursor.execute(
                """
                SELECT food_name, category, quantity, estimated_value_cents, discarded_on
                FROM waste_entries
                """
            )
            entries = cursor.fetchall()

    return summariseWaste(entries)
