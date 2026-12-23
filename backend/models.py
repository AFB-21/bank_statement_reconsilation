from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from backend.database import Base

class Job(Base):
    __tablename__ = "jobs"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), default="كشف حساب جديد")
    created_at = Column(DateTime, default=datetime.utcnow)
    status = Column(String(50), default="pending")  # pending, processing, completed, failed
    error_message = Column(Text, nullable=True)
    total_files = Column(Integer, default=0)
    total_transactions = Column(Integer, default=0)
    total_credit = Column(Float, default=0.0)
    excel_file = Column(String(500), nullable=True)
    files_list = Column(Text, default="[]")  # JSON encoded list of filenames

    transactions = relationship("Transaction", back_populates="job", cascade="all, delete-orphan")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id"), nullable=False, index=True)
    source_file = Column(String(255), default="")
    page = Column(Integer, default=1)
    date = Column(String(50), default="")
    gp = Column(String(100), default="")
    credit = Column(Float, default=0.0)
    sender_pdf = Column(String(500), default="")
    excel_name = Column(String(500), default="")
    moasase_no = Column(String(50), default="")
    moasase_no_main = Column(String(50), default="")
    note = Column(String(500), default="")
    match_type = Column(String(50), default="ai")  # exact, substring, ai, manual
    is_overridden = Column(Boolean, default=False)

    job = relationship("Job", back_populates="transactions")


class CachedAlias(Base):
    __tablename__ = "cached_aliases"

    id = Column(Integer, primary_key=True, index=True)
    raw_sender = Column(String(500), unique=True, index=True)
    matched_name = Column(String(500))
    moasase_no = Column(String(50))
    moasase_no_main = Column(String(50))
    note = Column(String(500))
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

