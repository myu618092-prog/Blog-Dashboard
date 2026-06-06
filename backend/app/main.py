import uvicorn
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app import crud, models
from app.auth import create_access_token, get_current_user
from app.config import get_settings
from app.database import Base, engine, get_db
from app.schemas import PostCreate, PostRead, PostUpdate, Token, UserCreate, UserLogin, UserRead


settings = get_settings()

app = FastAPI(title="Blog App API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/auth/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)) -> models.User:
    if crud.get_user_by_identity(db, payload.username) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Username already exists")
    if crud.get_user_by_identity(db, payload.email) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already exists")
    return crud.create_user(db, payload)


@app.post("/auth/login", response_model=Token)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> Token:
    user = crud.authenticate_user(db, payload.username_or_email, payload.password)
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    return Token(access_token=create_access_token(user))


@app.get("/auth/me", response_model=UserRead)
def me(current_user: models.User = Depends(get_current_user)) -> models.User:
    return current_user


@app.get("/posts", response_model=list[PostRead])
def list_posts(db: Session = Depends(get_db)) -> list[models.Post]:
    return crud.list_public_posts(db)


@app.get("/posts/{slug}", response_model=PostRead)
def get_post(slug: str, db: Session = Depends(get_db)) -> models.Post:
    post = crud.get_public_post_by_slug(db, slug)
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return post


@app.get("/authors/{username}/posts", response_model=list[PostRead])
def list_author_posts(username: str, db: Session = Depends(get_db)) -> list[models.Post]:
    return crud.list_public_posts_by_author(db, username)


@app.get("/me/posts", response_model=list[PostRead])
def list_my_posts(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> list[models.Post]:
    return crud.list_posts_for_author(db, current_user)


@app.post("/me/posts", response_model=PostRead, status_code=status.HTTP_201_CREATED)
def create_my_post(
    payload: PostCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> models.Post:
    return crud.create_post(db, current_user, payload)


@app.patch("/me/posts/{post_id}", response_model=PostRead)
def update_my_post(
    post_id: int,
    payload: PostUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> models.Post:
    post = crud.get_author_post(db, current_user, post_id)
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    return crud.update_post(db, post, payload)


@app.delete("/me/posts/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_post(
    post_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> None:
    post = crud.get_author_post(db, current_user, post_id)
    if post is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Post not found")
    crud.delete_post(db, post)


if __name__ == "__main__":
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000, reload=True)
