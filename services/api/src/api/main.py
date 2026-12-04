from fastapi import Depends, FastAPI

from api.routers import auth, profiles, system, users
from api.security import get_current_user

app = FastAPI(title="Nexova API", version="0.1.0")
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(profiles.router)
app.include_router(system.router)


@app.get("/health", tags=["system"])
def health(current_user: dict = Depends(get_current_user)) -> dict[str, str]:
    return {"status": "ok", "user_uuid": current_user["id"]}
