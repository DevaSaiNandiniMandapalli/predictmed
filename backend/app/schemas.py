from datetime import date
from typing import Literal

from pydantic import BaseModel, EmailStr, Field, field_validator

CreatinineUnit = Literal["umol/L", "mg/dL"]


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class PatientCreate(BaseModel):
    patient_code: str = Field(min_length=3, max_length=32, pattern=r"^[A-Za-z0-9\-]+$")
    sex: Literal["female", "male", "other", "unknown"]
    birth_year: int = Field(ge=1900, le=2026)
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("patient_code")
    @classmethod
    def upper_code(cls, v: str) -> str:
        return v.strip().upper()


class PatientUpdate(BaseModel):
    status: Literal["active", "archived"] | None = None
    notes: str | None = Field(default=None, max_length=1000)


class LabCreate(BaseModel):
    observation_date: date
    egfr: float | None = Field(default=None, gt=0, le=200)
    creatinine: float | None = Field(default=None, gt=0, le=5000)
    creatinine_unit: CreatinineUnit = "umol/L"
    source_ref: str = Field(default="manual", max_length=128)

    @field_validator("observation_date")
    @classmethod
    def not_future(cls, v: date) -> date:
        if v > date.today():
            raise ValueError("Observation date cannot be in the future")
        return v


class LabImportRequest(BaseModel):
    rows: list[LabCreate] = Field(min_length=1, max_length=5000)
    source_ref: str = Field(default="csv-import", max_length=128)
    dry_run: bool = False


class WorkflowCreate(BaseModel):
    patient_id: int
    date_from: date | None = None
    date_to: date | None = None
    run_now: bool = True


class ReviewCreate(BaseModel):
    decision: Literal["approved", "returned"]
    comments: str | None = Field(default=None, max_length=4000)


class UserCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=120)
    role: Literal["admin", "reviewer", "analyst", "viewer"]
    password: str = Field(min_length=10, max_length=128)
