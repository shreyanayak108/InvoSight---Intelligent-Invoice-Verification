"""
InvoSight — Fixed JSON Schema Definition (Pydantic v2)

Mirrors the exact runtime contract enforced by `src/shared/schemaValidator.ts`
in the active Node.js / Express deployment.

Note: The current Node.js container does not have the `pydantic` Python package
installed, so live requests validate against `src/shared/schemaValidator.ts`.
When deploying a Python sidecar or FastAPI/Streamlit service, install
`python_schema/requirements.txt` and import `InvoiceDocumentSchema` directly.
"""

from __future__ import annotations

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, model_validator


class VendorSchema(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: Optional[str] = None
    address: Optional[str] = None
    taxId: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None


class DocumentInfoSchema(BaseModel):
    model_config = ConfigDict(extra="forbid")

    documentNumber: Optional[str] = None
    issueDate: Optional[str] = None
    dueDate: Optional[str] = None
    poNumber: Optional[str] = None
    paymentMethod: Optional[str] = None
    currency: Optional[str] = None


class LineItemSchema(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: Optional[str] = None
    description: str
    quantity: Optional[float] = None
    unitPrice: Optional[float] = None
    amount: Optional[float] = None


class FinancialSummarySchema(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subtotal: Optional[float] = None
    taxRate: Optional[float] = None
    taxAmount: Optional[float] = None
    discountAmount: Optional[float] = None
    grandTotal: Optional[float] = None


class InvoiceDocumentSchema(BaseModel):
    model_config = ConfigDict(extra="forbid")

    documentType: Literal["invoice", "receipt"]
    vendor: VendorSchema
    documentInfo: DocumentInfoSchema
    lineItems: List[LineItemSchema] = Field(default_factory=list)
    financials: FinancialSummarySchema
    fieldConfidence: Optional[Dict[str, float]] = None
    notes: Optional[str] = None

    @model_validator(mode="after")
    def validate_receipt_boundaries(self) -> "InvoiceDocumentSchema":
        if self.documentType == "receipt":
            if self.documentInfo.dueDate is not None or self.documentInfo.poNumber is not None:
                raise ValueError(
                    "Receipts must keep invoice-only fields (dueDate, poNumber) as None."
                )
        if self.fieldConfidence:
            for field_name, score in self.fieldConfidence.items():
                if not (0.0 <= score <= 1.0):
                    raise ValueError(
                        f"fieldConfidence['{field_name}'] must be between 0.0 and 1.0."
                    )
        return self
