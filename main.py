import json
import os
from pathlib import Path
from typing import Any

import modal
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent
TOOLS_FILE = Path(
    os.environ.get("UTILITYHUB_TOOLS_FILE", str(BASE_DIR / "config" / "tools.json"))
)
STATIC_DIR = Path(os.environ.get("UTILITYHUB_STATIC_DIR", str(BASE_DIR / "static")))
TEMPLATE_FILE = Path(
    os.environ.get("UTILITYHUB_TEMPLATE_FILE", str(BASE_DIR / "templates" / "index.html"))
)

api = FastAPI(title="UtilityHub", version="1.0.0")
allowed_origins = os.environ.get("FRONTEND_ORIGINS", "*")
api.add_middleware(
    CORSMiddleware,
    allow_origins=[origin.strip() for origin in allowed_origins.split(",") if origin.strip()],
    allow_methods=["GET"],
    allow_headers=["*"],
)
api.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


def load_tools() -> list[dict[str, Any]]:
    try:
        with TOOLS_FILE.open("r", encoding="utf-8") as file:
            tools = json.load(file)
    except (OSError, json.JSONDecodeError) as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to load tools configuration: {exc}",
        ) from exc

    if not isinstance(tools, list) or not all(isinstance(tool, dict) for tool in tools):
        raise HTTPException(
            status_code=500,
            detail="Tools configuration must be a JSON array of tool objects.",
        )

    return [tool for tool in tools if tool.get("enabled", True)]


@api.get("/", response_class=HTMLResponse)
def home() -> str:
    return TEMPLATE_FILE.read_text(encoding="utf-8")


@api.get("/api/tools")
def get_tools() -> dict[str, list[dict[str, Any]]]:
    return {"tools": load_tools()}


@api.get("/health")
def health() -> dict[str, str]:
    return {"status": "healthy", "service": "utility-hub"}


app = modal.App("utilityhub-api")
modal_image = (
    modal.Image.debian_slim(python_version="3.12")
    .pip_install_from_requirements(str(BASE_DIR / "requirements.txt"))
    .env(
        {
            "UTILITYHUB_TOOLS_FILE": "/root/config/tools.json",
            "UTILITYHUB_STATIC_DIR": "/root/static",
            "UTILITYHUB_TEMPLATE_FILE": "/root/templates/index.html",
        }
    )
    .add_local_dir(str(BASE_DIR / "config"), remote_path="/root/config")
    .add_local_dir(str(BASE_DIR / "static"), remote_path="/root/static")
    .add_local_dir(str(BASE_DIR / "templates"), remote_path="/root/templates")
)


@app.function(image=modal_image)
@modal.asgi_app()
def fastapi_app() -> FastAPI:
    return api
