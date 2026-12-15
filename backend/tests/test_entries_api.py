from datetime import date
from uuid import uuid4

from fastapi.testclient import TestClient

from app.database import getConnection
from app.main import app

def test_can_save_and_read_waste_entry(monkeypatch):
    # Using the test database for this test only.
    monkeypatch.setenv("DB_NAME", "foodwaste_test")
    with getConnection() as conn:
        databaseName = conn.execute("SELECT current_database()").fetchone()[0]
    assert databaseName == "foodwaste_test"

    # A unique name to let us remove only this test's row afterwards.
    entry = {
        "food_name": f"Test bread {uuid4().hex[:8]}",
        "category": "Bakery",
        "quantity": 2,
        "estimated_value_cents": 120,
        "reason": "Stale",
        "discarded_on": date.today().isoformat(),
    }

    try:
        with TestClient(app) as client:
            postResponse = client.post("/entries", json=entry)
            assert postResponse.status_code == 201, postResponse.text
            entryId = postResponse.json()["id"]

            getResponse = client.get("/entries")
            assert getResponse.status_code == 200, getResponse.text
            assert {"id": entryId, **entry} in getResponse.json()
    finally:
        # Clean up even if an assertion fails, without touching other rows.
        with getConnection() as conn:
            conn.execute(
                "DELETE FROM waste_entries WHERE food_name = %s",
                (entry["food_name"],),
            )
