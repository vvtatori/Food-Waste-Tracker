from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .entries import router as entriesRouter
from .analytics import router as analyticsRouter

app = FastAPI(title="Food Waste Tracker API")
# Allow the local React screen to call this API from a different port.
app.add_middleware(
    CORSMiddleware, #CORS tells the browser that the React page on port 5173 is allowed to call the API on port 8000.
    allow_origins=["http://127.0.0.1:5173"],
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type"],
)

# Register the routes defined in entries.py
app.include_router(entriesRouter)
app.include_router(analyticsRouter)

@app.get("/health")
def health():
    return {"status": "ok"}
