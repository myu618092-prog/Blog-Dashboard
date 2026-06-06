import re

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app import models
from app.auth import hash_password, verify_password
from app.schemas import PostCreate, PostUpdate, UserCreate


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", value.lower()).strip("-")
    return slug or "post"


def unique_slug(db: Session, title: str, current_post_id: int | None = None) -> str:
    base = slugify(title)
    candidate = base
    suffix = 2
    while True:
        query = select(models.Post).where(models.Post.slug == candidate)
        if current_post_id is not None:
            query = query.where(models.Post.id != current_post_id)
        if db.scalar(query) is None:
            return candidate
        candidate = f"{base}-{suffix}"
        suffix += 1


def get_user(db: Session, user_id: int) -> models.User | None:
    return db.get(models.User, user_id)


def get_user_by_identity(db: Session, identity: str) -> models.User | None:
    return db.scalar(
        select(models.User).where(
            or_(models.User.username == identity, models.User.email == identity.lower())
        )
    )


def create_user(db: Session, payload: UserCreate) -> models.User:
    user = models.User(
        username=payload.username,
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def authenticate_user(db: Session, identity: str, password: str) -> models.User | None:
    user = get_user_by_identity(db, identity)
    if user is None or not verify_password(password, user.password_hash):
        return None
    return user


def list_public_posts(db: Session) -> list[models.Post]:
    return list(
        db.scalars(
            select(models.Post)
            .where(models.Post.published.is_(True))
            .order_by(models.Post.created_at.desc())
        )
    )


def list_public_posts_by_author(db: Session, username: str) -> list[models.Post]:
    return list(
        db.scalars(
            select(models.Post)
            .join(models.User)
            .where(models.User.username == username, models.Post.published.is_(True))
            .order_by(models.Post.created_at.desc())
        )
    )


def get_public_post_by_slug(db: Session, slug: str) -> models.Post | None:
    return db.scalar(select(models.Post).where(models.Post.slug == slug, models.Post.published.is_(True)))


def list_posts_for_author(db: Session, author: models.User) -> list[models.Post]:
    return list(
        db.scalars(
            select(models.Post)
            .where(models.Post.author_id == author.id)
            .order_by(models.Post.created_at.desc())
        )
    )


def get_author_post(db: Session, author: models.User, post_id: int) -> models.Post | None:
    return db.scalar(select(models.Post).where(models.Post.id == post_id, models.Post.author_id == author.id))


def create_post(db: Session, author: models.User, payload: PostCreate) -> models.Post:
    post = models.Post(**payload.model_dump(), slug=unique_slug(db, payload.title), author_id=author.id)
    db.add(post)
    db.commit()
    db.refresh(post)
    return post


def update_post(db: Session, post: models.Post, payload: PostUpdate) -> models.Post:
    data = payload.model_dump(exclude_unset=True)
    if "title" in data and data["title"] != post.title:
        data["slug"] = unique_slug(db, data["title"], current_post_id=post.id)
    for field, value in data.items():
        setattr(post, field, value)
    db.commit()
    db.refresh(post)
    return post


def delete_post(db: Session, post: models.Post) -> None:
    db.delete(post)
    db.commit()
