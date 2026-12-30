"""Extract repository for sample freight documents, tickets & TMS statuses."""

from __future__ import annotations

from typing import Dict, List

from app.data.warehouse_data import SAMPLE_DOCUMENTS, SAMPLE_TICKETS, TMS_STATUS_LIFECYCLE


class ExtractRepository:
    def get_sample_documents(self) -> List[Dict[str, str]]:
        return SAMPLE_DOCUMENTS

    def get_sample_tickets(self) -> List[Dict[str, str]]:
        return SAMPLE_TICKETS

    def get_tms_statuses(self) -> List[str]:
        return TMS_STATUS_LIFECYCLE
