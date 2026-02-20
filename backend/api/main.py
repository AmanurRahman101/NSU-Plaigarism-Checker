import sys
import os

# Ensure the backend directory is on the path so that absolute imports work
# regardless of which directory the server is started from.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from db.database import engine, Base
from api.auth import router as auth_router
from api.routes.references import router as ref_router
from api.routes.check import router as check_router

# Create all SQL tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(title="NSU Plagiarism Checker", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/auth", tags=["Auth"])
app.include_router(ref_router, prefix="/api/references", tags=["References"])
app.include_router(check_router, prefix="/api/check", tags=["Check"])


@app.get("/")
def root():
    return {"message": "NSU Plagiarism Checker API is running"}


@app.get("/api/health")
def health():
    return {"status": "ok", "version": "1.0.0"}
