from fastapi import APIRouter
from psycopg.rows import dict_row

from .database import getConnection
from .schemas import WasteEntryCreate

# Both routes share the /entries URL.
router = APIRouter(prefix="/entries", tags=["Waste entries"])


@router.post("", status_code=201)
def createEntry(entry: WasteEntryCreate):
    # Commit the insert if it succeeds, then close the connection.
    with getConnection() as conn:
        with conn.cursor(row_factory=dict_row) as cursor:
            # Keep form values separate from the SQL and return the new row with its ID.
            cursor.execute(
                """
                INSERT INTO waste_entries (
                    food_name, category, quantity,
                    estimated_value_cents, reason, discarded_on
                )
                VALUES (%s, %s, %s, %s, %s, %s)
                RETURNING id, food_name, category, quantity,
                          estimated_value_cents, reason, discarded_on
                """,
                (
                    entry.food_name,
                    entry.category,
                    entry.quantity,
                    entry.estimated_value_cents,
                    entry.reason,
                    entry.discarded_on,
                ),
            )
            return cursor.fetchone()


@router.get("")
def listEntries():
    with getConnection() as conn:
        with conn.cursor(row_factory=dict_row) as cursor:
            # Show the most recently added entries first, regardless of disposal date.
            cursor.execute(
                """
                SELECT id, food_name, category, quantity,
                       estimated_value_cents, reason, discarded_on
                FROM waste_entries
                ORDER BY id DESC
                """
            )
            return cursor.fetchall()
        