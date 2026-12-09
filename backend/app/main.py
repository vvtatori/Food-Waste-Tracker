from fastapi import FastAPI

app = FastAPI(title="Food Waste Tracker API")


@app.get("/health")
def health():
    return {"status": "ok"}
