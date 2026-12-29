from fastapi import FastAPI

from app.api.routes.businesses import router as businesses_router
from app.api.routes.emails import router as emails_router

app = FastAPI()
app.include_router(emails_router)
app.include_router(businesses_router)
