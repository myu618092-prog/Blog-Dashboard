from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50, pattern=r"^[a-zA-Z0-9_-]+$")
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserLogin(BaseModel):
    username_or_email: str = Field(min_length=1, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class UserRead(BaseModel):
    id: int
    username: str
    email: EmailStr
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class PostBase(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    summary: str | None = Field(default=None, max_length=400)
    content: str = Field(min_length=1, max_length=50000)
    published: bool = False


class PostCreate(PostBase):
    pass


class PostUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    summary: str | None = Field(default=None, max_length=400)
    content: str | None = Field(default=None, min_length=1, max_length=50000)
    published: bool | None = None


class PublicAuthor(BaseModel):
    id: int
    username: str

    model_config = ConfigDict(from_attributes=True)


class PostRead(PostBase):
    id: int
    slug: str
    created_at: datetime
    updated_at: datetime
    author: PublicAuthor

    model_config = ConfigDict(from_attributes=True)
