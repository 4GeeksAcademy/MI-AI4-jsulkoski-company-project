from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm

from api.database import AuthDatabase, get_database
from api.schemas import AuthMeResponse, ProfileRead, TokenResponse
from api.security import authenticate_user, create_access_token, get_current_user
from api.services import get_profile_by_user_id

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(
    form: OAuth2PasswordRequestForm = Depends(), database: AuthDatabase = Depends(get_database)
) -> TokenResponse:
    user = authenticate_user(database, form.username, form.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return TokenResponse(access_token=create_access_token(user["id"]))


@router.get("/me", response_model=AuthMeResponse)
def auth_me(
    current_user: dict = Depends(get_current_user), database: AuthDatabase = Depends(get_database)
) -> AuthMeResponse:
    profile = get_profile_by_user_id(database, current_user["id"])
    return AuthMeResponse(
        email=current_user["email"],
        role=current_user["role"],
        profile=ProfileRead.model_validate(profile) if profile else None,
    )
