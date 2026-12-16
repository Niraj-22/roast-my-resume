from fastapi import FastAPI
from fastapi.responses import HTMLResponse

app = FastAPI(title="Roast My Resume API", docs_url="/api/docs", openapi_url="/api/openapi.json")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/r/{roast_id}", response_class=HTMLResponse)
def share_page(roast_id: str) -> str:
    return "<!doctype html><title>Roast My Resume</title><p>Share page placeholder</p>"
