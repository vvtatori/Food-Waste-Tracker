from fastapi import APIRouter, HTTPException, Response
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

@router.put("/{entryId}")
def updateEntry(entryId: int, entry: WasteEntryCreate):
    with getConnection() as conn:
        with conn.cursor(row_factory=dict_row) as cursor:
            # Update only the row identified by the URL.
            cursor.execute(
                """
                UPDATE waste_entries
                SET food_name = %s, category = %s, quantity = %s,
                    estimated_value_cents = %s, reason = %s, discarded_on = %s
                WHERE id = %s
                RETURNING id, food_name, category, quantity,
                          estimated_value_cents, reason, discarded_on
                """,
                (
                    entry.food_name, entry.category, entry.quantity,
                    entry.estimated_value_cents, entry.reason,
                    entry.discarded_on, entryId,
                ),
            )
            updatedEntry = cursor.fetchone()
            if updatedEntry is None:
                raise HTTPException(status_code=404, detail="Entry not found")
            return updatedEntry


@router.delete("/{entryId}", status_code=204)
def deleteEntry(entryId: int):
    with getConnection() as conn:
        with conn.cursor() as cursor:
            # RETURNING tells whether an entry with this ID was deleted.
            cursor.execute(
                "DELETE FROM waste_entries WHERE id = %s RETURNING id",
                (entryId,),
            )
            if cursor.fetchone() is None:
                raise HTTPException(status_code=404, detail="Entry not found")
    return Response(status_code=204)
        
        