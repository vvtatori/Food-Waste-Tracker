from fastapi import FastAPI

from .entries import router as entriesRouter

app = FastAPI(title="Food Waste Tracker API")

# Register the routes defined in entries.py
app.include_router(entriesRouter)

@app.get("/health")
def health():
    return {"status": "ok"}
