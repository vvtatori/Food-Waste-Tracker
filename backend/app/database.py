import os

import psycopg

def getConnection():
    return psycopg.connect(
        host=os.getenv("DB_HOST", "127.0.0.1"),
        port=int(os.getenv("DB_PORT", "5432")),
        dbname=os.environ["DB_NAME"],
        user=os.getenv("DB_USER", "foodwaste"),
        password=os.environ["DB_PASSWORD"],
        connect_timeout=5,
    )