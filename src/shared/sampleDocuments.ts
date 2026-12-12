import type { SampleDocument } from './types.ts';

export const SAMPLE_DOCUMENTS: SampleDocument[] = [
  {
    id: 'sample-01',
    code: 'INV-S01',
    title: 'Kaveri Cloud Systems — B2B GST Invoice',
    category: 'B2B GST Invoice',
    description: 'Standard Indian B2B SaaS tax invoice with 18% GST and clean line-item arithmetic.',
    documentType: 'invoice',
    expectedStatus: 'VALID',
    auditNotes: 'All line items, subtotal, 18% GST, and grand total reconcile cleanly within ₹0.01.',
    rawText: `TAX INVOICE
Kaveri Cloud Systems Pvt. Ltd.
42 Outer Ring Road, Bellandur, Bengaluru 560103
GSTIN: 29AABCK4821M1Z4 | billing@kavericloud.in

Invoice No: KCS/2026/0418
Issue Date: 2026-11-04
Due Date: 2026-11-19
PO Number: PO-8821
Currency: INR

Bill To: Horizon FinTech Solutions

Item Description | Qty | Rate (INR) | Amount (INR)
1. Managed Kubernetes Cluster (Prod) | 2 | 14,500.00 | 29,000.00
2. Automated Backup Storage (5 TB) | 1 | 6,250.00 | 6,250.00
3. 24x7 Enterprise SLA Support | 1 | 8,750.00 | 8,750.00

Subtotal: 44,000.00
IGST (18%): 7,920.00
Grand Total: 51,920.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'Kaveri Cloud Systems Pvt. Ltd.',
        address: '42 Outer Ring Road, Bellandur, Bengaluru 560103',
        taxId: '29AABCK4821M1Z4',
        email: 'billing@kavericloud.in',
        phone: null,
      },
      documentInfo: {
        documentNumber: 'KCS/2026/0418',
        issueDate: '2026-11-04',
        dueDate: '2026-11-19',
        poNumber: 'PO-8821',
        paymentMethod: 'NEFT / RTGS',
        currency: 'INR',
      },
      lineItems: [
        { id: 's1-1', description: 'Managed Kubernetes Cluster (Prod)', quantity: 2, unitPrice: 14500, amount: 29000 },
        { id: 's1-2', description: 'Automated Backup Storage (5 TB)', quantity: 1, unitPrice: 6250, amount: 6250 },
        { id: 's1-3', description: '24x7 Enterprise SLA Support', quantity: 1, unitPrice: 8750, amount: 8750 },
      ],
      financials: {
        subtotal: 44000,
        taxRate: 18,
        taxAmount: 7920,
        discountAmount: null,
        grandTotal: 51920,
      },
    },
  },
  {
    id: 'sample-02',
    code: 'INV-S02',
    title: 'Narmada Workspace Interiors — Discounted Invoice',
    category: 'B2B GST Invoice',
    description: 'Office ergonomics procurement invoice with trade discount applied before GST.',
    documentType: 'invoice',
    expectedStatus: 'VALID',
    auditNotes: 'Verifies trade discount deduction (₹5,000.00) and 18% GST on post-discount taxable value (₹75,000.00 × 18% = ₹13,500.00).',
    rawText: `TAX INVOICE
Narmada Workspace Interiors LLP
Plot 18, Hinjewadi Phase 2, Pune 411057
GSTIN: 27AADFN9912K1Z8 | accounts@narmadaworkspace.in

Invoice Number: NWI-2026-1192
Invoice Date: 2026-11-08
Due Date: 2026-11-23
PO Reference: PO-9044
Currency: INR

Line Items:
1. Ergonomic Mesh Task Chair | Qty 5 | Unit 11,000.00 | 55,000.00
2. Motorized Sit-Stand Desk Frame | Qty 2 | 12,500.00 | 25,000.00

Subtotal: 80,000.00
Corporate Trade Discount: -5,000.00
Taxable Value: 75,000.00
GST (18%): 13,500.00
Grand Total: 88,500.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'Narmada Workspace Interiors LLP',
        address: 'Plot 18, Hinjewadi Phase 2, Pune 411057',
        taxId: '27AADFN9912K1Z8',
        email: 'accounts@narmadaworkspace.in',
        phone: null,
      },
      documentInfo: {
        documentNumber: 'NWI-2026-1192',
        issueDate: '2026-11-08',
        dueDate: '2026-11-23',
        poNumber: 'PO-9044',
        paymentMethod: 'Bank Transfer',
        currency: 'INR',
      },
      lineItems: [
        { id: 's2-1', description: 'Ergonomic Mesh Task Chair', quantity: 5, unitPrice: 11000, amount: 55000 },
        { id: 's2-2', description: 'Motorized Sit-Stand Desk Frame', quantity: 2, unitPrice: 12500, amount: 25000 },
      ],
      financials: {
        subtotal: 80000,
        taxRate: 18,
        taxAmount: 13500,
        discountAmount: 5000,
        grandTotal: 88500,
      },
    },
  },
  {
    id: 'sample-03',
    code: 'RCP-S03',
    title: 'Third Wave Roasters — Retail Cafe Receipt',
    category: 'Retail Receipt',
    description: 'Point-of-sale coffee and bakery receipt without invoice-only fields such as due date or PO.',
    documentType: 'receipt',
    expectedStatus: 'VALID',
    auditNotes: 'Receipt mode does not require invoice due date or PO number. 5% GST reconciles exactly.',
    rawText: `THIRD WAVE ROASTERS — INDIRANAGAR
100 Feet Road, HAL 2nd Stage, Bengaluru
GSTIN: 29AAACT5104E1Z2

Receipt #: TWR-88419
Date: 2026-11-12
Payment: UPI (Google Pay)
Currency: INR

2 x Flat White (Regular)         240.00    480.00
1 x Sourdough Avocado Toast      340.00    340.00
2 x Almond Croissant             190.00    380.00

Subtotal:                                1,200.00
GST (5%):                                   60.00
Total Paid:                              1,260.00`,
    groundTruth: {
      documentType: 'receipt',
      vendor: {
        name: 'Third Wave Roasters',
        address: '100 Feet Road, HAL 2nd Stage, Bengaluru',
        taxId: '29AAACT5104E1Z2',
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: 'TWR-88419',
        issueDate: '2026-11-12',
        dueDate: null,
        poNumber: null,
        paymentMethod: 'UPI',
        currency: 'INR',
      },
      lineItems: [
        { id: 's3-1', description: 'Flat White (Regular)', quantity: 2, unitPrice: 240, amount: 480 },
        { id: 's3-2', description: 'Sourdough Avocado Toast', quantity: 1, unitPrice: 340, amount: 340 },
        { id: 's3-3', description: 'Almond Croissant', quantity: 2, unitPrice: 190, amount: 380 },
      ],
      financials: {
        subtotal: 1200,
        taxRate: 5,
        taxAmount: 60,
        discountAmount: null,
        grandTotal: 1260,
      },
    },
  },
  {
    id: 'sample-04',
    code: 'INV-S04',
    title: 'Northstar Analytics Inc. — Annual SaaS Subscription',
    category: 'SaaS Billing',
    description: 'International USD SaaS billing statement with multi-seat license and promo discount.',
    documentType: 'invoice',
    expectedStatus: 'VALID',
    auditNotes: 'Multi-currency (USD) verification with zero tax (export/reverse charge) and annual prepay discount.',
    rawText: `INVOICE
Northstar Analytics Inc.
548 Market St, San Francisco, CA 94104
billing@northstaranalytics.io

Invoice #: NSA-2026-7741
Issued: 2026-11-01
Due: 2026-11-16
Currency: USD

Description | Qty | Unit Price | Total
1. Team Analytics Pro Seats (Annual) | 12 | 120.00 | 1,440.00
2. Dedicated Warehouse Sync Add-on | 1 | 360.00 | 360.00

Subtotal: $1,800.00
Annual Prepay Discount: -$180.00
Tax (0%): $0.00
Amount Due: $1,620.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'Northstar Analytics Inc.',
        address: '548 Market St, San Francisco, CA 94104',
        taxId: null,
        email: 'billing@northstaranalytics.io',
        phone: null,
      },
      documentInfo: {
        documentNumber: 'NSA-2026-7741',
        issueDate: '2026-11-01',
        dueDate: '2026-11-16',
        poNumber: null,
        paymentMethod: 'Corporate Card',
        currency: 'USD',
      },
      lineItems: [
        { id: 's4-1', description: 'Team Analytics Pro Seats (Annual)', quantity: 12, unitPrice: 120, amount: 1440 },
        { id: 's4-2', description: 'Dedicated Warehouse Sync Add-on', quantity: 1, unitPrice: 360, amount: 360 },
      ],
      financials: {
        subtotal: 1800,
        taxRate: 0,
        taxAmount: 0,
        discountAmount: 180,
        grandTotal: 1620,
      },
    },
  },
  {
    id: 'sample-05',
    code: 'RCP-S05',
    title: 'SkyBridge Airways — Corporate Travel Receipt',
    category: 'Travel & Expense',
    description: 'Domestic airfare e-ticket receipt with fare components and 5% aviation GST.',
    documentType: 'receipt',
    expectedStatus: 'VALID',
    auditNotes: 'Validates multi-component travel receipt with exact decimal-safe tax reconciliation.',
    rawText: `E-TICKET PAYMENT RECEIPT
SkyBridge Airways Ltd.
Terminal 2, Kempegowda Intl Airport, Bengaluru
GSTIN: 29AABCS7741F1Z1

Receipt No: SBA-PNR-94Q2X
Booking Date: 2026-11-14
Payment: Corporate Visa ****4812
Currency: INR

1. Base Airfare BLR -> BOM (Economy Flex) | 1 | 6,400.00 | 6,400.00
2. Seat Selection & Priority Boarding | 1 | 800.00 | 800.00

Subtotal: 7,200.00
GST (5%): 360.00
Total Charged: 7,560.00`,
    groundTruth: {
      documentType: 'receipt',
      vendor: {
        name: 'SkyBridge Airways Ltd.',
        address: 'Terminal 2, Kempegowda Intl Airport, Bengaluru',
        taxId: '29AABCS7741F1Z1',
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: 'SBA-PNR-94Q2X',
        issueDate: '2026-11-14',
        dueDate: null,
        poNumber: null,
        paymentMethod: 'Corporate Visa',
        currency: 'INR',
      },
      lineItems: [
        { id: 's5-1', description: 'Base Airfare BLR -> BOM (Economy Flex)', quantity: 1, unitPrice: 6400, amount: 6400 },
        { id: 's5-2', description: 'Seat Selection & Priority Boarding', quantity: 1, unitPrice: 800, amount: 800 },
      ],
      financials: {
        subtotal: 7200,
        taxRate: 5,
        taxAmount: 360,
        discountAmount: null,
        grandTotal: 7560,
      },
    },
  },
  {
    id: 'sample-06',
    code: 'INV-S06',
    title: 'Deccan Freight Logistics — Line Item Multiplication Error',
    category: 'Logistics',
    description: 'Freight invoice where line 2 quantity × unit rate does not match the printed line amount.',
    documentType: 'invoice',
    expectedStatus: 'MISMATCH',
    auditNotes: 'Line 2 lists 4 × ₹3,250.00 = ₹13,000.00, but invoice states ₹14,200.00 (₹1,200.00 overcharge).',
    rawText: `FREIGHT TAX INVOICE
Deccan Freight & Logistics Pvt. Ltd.
NH-44 Transport Nagar, Hyderabad 500014
GSTIN: 36AABCD3190Q1Z5

Invoice No: DFL-2026-3302
Date: 2026-11-10
Due Date: 2026-11-25
Currency: INR

1. Express Pallet Linehaul BLR-HYD | Qty 3 | Rate 5,400.00 | Amount 16,200.00
2. Cold-Chain Crates Handling | Qty 4 | Rate 3,250.00 | Amount 14,200.00

Subtotal: 30,400.00
GST (12%): 3,648.00
Grand Total: 34,048.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'Deccan Freight & Logistics Pvt. Ltd.',
        address: 'NH-44 Transport Nagar, Hyderabad 500014',
        taxId: '36AABCD3190Q1Z5',
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: 'DFL-2026-3302',
        issueDate: '2026-11-10',
        dueDate: '2026-11-25',
        poNumber: null,
        paymentMethod: 'NEFT',
        currency: 'INR',
      },
      lineItems: [
        { id: 's6-1', description: 'Express Pallet Linehaul BLR-HYD', quantity: 3, unitPrice: 5400, amount: 16200 },
        { id: 's6-2', description: 'Cold-Chain Crates Handling', quantity: 4, unitPrice: 3250, amount: 14200 },
      ],
      financials: {
        subtotal: 30400,
        taxRate: 12,
        taxAmount: 3648,
        discountAmount: null,
        grandTotal: 34048,
      },
    },
  },
  {
    id: 'sample-07',
    code: 'INV-S07',
    title: 'Apex Silicon Components — Grand Total Discrepancy',
    category: 'Audit & Edge Case',
    description: 'Hardware supply invoice with accurate line items and tax, but an inflated grand total.',
    documentType: 'invoice',
    expectedStatus: 'MISMATCH',
    auditNotes: 'Subtotal (₹25,000.00) + 18% GST (₹4,500.00) = ₹29,500.00, whereas stated grand total is ₹30,100.00.',
    rawText: `TAX INVOICE
Apex Silicon Components
SP Road Electronics Hub, Bengaluru 560002
GSTIN: 29AABCA8812N1Z9

Invoice #: ASC-2026-5091
Issue Date: 2026-11-15
Due Date: 2026-11-30
Currency: INR

1. NVMe SSD 2TB Enterprise | Qty 2 | 9,500.00 | 19,000.00
2. USB-C Thunderbolt Docking Hub | Qty 2 | 3,000.00 | 6,000.00

Subtotal: 25,000.00
GST (18%): 4,500.00
Grand Total: 30,100.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'Apex Silicon Components',
        address: 'SP Road Electronics Hub, Bengaluru 560002',
        taxId: '29AABCA8812N1Z9',
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: 'ASC-2026-5091',
        issueDate: '2026-11-15',
        dueDate: '2026-11-30',
        poNumber: null,
        paymentMethod: 'Bank Transfer',
        currency: 'INR',
      },
      lineItems: [
        { id: 's7-1', description: 'NVMe SSD 2TB Enterprise', quantity: 2, unitPrice: 9500, amount: 19000 },
        { id: 's7-2', description: 'USB-C Thunderbolt Docking Hub', quantity: 2, unitPrice: 3000, amount: 6000 },
      ],
      financials: {
        subtotal: 25000,
        taxRate: 18,
        taxAmount: 4500,
        discountAmount: null,
        grandTotal: 30100,
      },
    },
  },
  {
    id: 'sample-08',
    code: 'INV-S08',
    title: 'PixelForge Creative Studio — Incorrect Tax Rate Calculation',
    category: 'Audit & Edge Case',
    description: 'Design retainer invoice stating 18% GST but charging an incorrect tax figure.',
    documentType: 'invoice',
    expectedStatus: 'MISMATCH',
    auditNotes: '18% GST on ₹60,000.00 should be ₹10,800.00, but invoice computes ₹9,000.00 (15%).',
    rawText: `INVOICE
PixelForge Creative Studio
Indiranagar 12th Main, Bengaluru 560038
GSTIN: 29AAECP6621H1Z3

Invoice Number: PF-2026-109
Issue Date: 2026-11-18
Due Date: 2026-12-03
Currency: INR

1. Product Design System Sprint | Qty 1 | 45,000.00 | 45,000.00
2. Interactive Prototype Usability Testing | Qty 1 | 15,000.00 | 15,000.00

Subtotal: 60,000.00
GST (18%): 9,000.00
Grand Total: 69,000.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'PixelForge Creative Studio',
        address: 'Indiranagar 12th Main, Bengaluru 560038',
        taxId: '29AAECP6621H1Z3',
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: 'PF-2026-109',
        issueDate: '2026-11-18',
        dueDate: '2026-12-03',
        poNumber: null,
        paymentMethod: 'NEFT',
        currency: 'INR',
      },
      lineItems: [
        { id: 's8-1', description: 'Product Design System Sprint', quantity: 1, unitPrice: 45000, amount: 45000 },
        { id: 's8-2', description: 'Interactive Prototype Usability Testing', quantity: 1, unitPrice: 15000, amount: 15000 },
      ],
      financials: {
        subtotal: 60000,
        taxRate: 18,
        taxAmount: 9000,
        discountAmount: null,
        grandTotal: 69000,
      },
    },
  },
  {
    id: 'sample-09',
    code: 'INV-S09',
    title: 'MetroFiber Commercial Broadband — Missing Tax & Due Date',
    category: 'Audit & Edge Case',
    description: 'Commercial utility invoice missing both payment due date and tax breakdown.',
    documentType: 'invoice',
    expectedStatus: 'INCOMPLETE',
    auditNotes: 'Missing fields (Due Date and Tax Breakdown) are preserved as null rather than coerced to zero.',
    rawText: `COMMERCIAL TELECOM BILL
MetroFiber Networks Ltd.
MG Road Corporate Tower, Bengaluru

Invoice No: MF-BLR-882910
Bill Date: 2026-11-20
Currency: INR

1. Dedicated 1 Gbps Leased Fiber Line (Nov 2026) | Qty 1 | 18,500.00 | 18,500.00

Subtotal: 18,500.00
Total Payable: 18,500.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'MetroFiber Networks Ltd.',
        address: 'MG Road Corporate Tower, Bengaluru',
        taxId: null,
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: 'MF-BLR-882910',
        issueDate: '2026-11-20',
        dueDate: null,
        poNumber: null,
        paymentMethod: null,
        currency: 'INR',
      },
      lineItems: [
        { id: 's9-1', description: 'Dedicated 1 Gbps Leased Fiber Line (Nov 2026)', quantity: 1, unitPrice: 18500, amount: 18500 },
      ],
      financials: {
        subtotal: 18500,
        taxRate: null,
        taxAmount: null,
        discountAmount: null,
        grandTotal: 18500,
      },
    },
  },
  {
    id: 'sample-10',
    code: 'INV-S10',
    title: 'Vindhya Lab Supplies — Missing Invoice Number & Tax Amount',
    category: 'Audit & Edge Case',
    description: 'Scanned supplier invoice with cropped header missing invoice reference and tax value despite 18% rate.',
    documentType: 'invoice',
    expectedStatus: 'INCOMPLETE',
    auditNotes: 'Demonstrates strict null preservation: 18% tax rate present but taxAmount is null, plus missing invoice number.',
    rawText: `TAX INVOICE (PARTIAL SCAN)
Vindhya Scientific Lab Supplies
Peenya Industrial Area, Bengaluru

Issue Date: 2026-11-22
Due Date: 2026-12-07
Currency: INR

1. Digital Vernier Caliper Set | Qty 3 | 2,400.00 | 7,200.00
2. ESD Safe Soldering Station | Qty 1 | 4,800.00 | 4,800.00

Subtotal: 12,000.00
GST (18%): [ILLEGIBLE]
Grand Total: 14,160.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'Vindhya Scientific Lab Supplies',
        address: 'Peenya Industrial Area, Bengaluru',
        taxId: null,
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: null,
        issueDate: '2026-11-22',
        dueDate: '2026-12-07',
        poNumber: null,
        paymentMethod: null,
        currency: 'INR',
      },
      lineItems: [
        { id: 's10-1', description: 'Digital Vernier Caliper Set', quantity: 3, unitPrice: 2400, amount: 7200 },
        { id: 's10-2', description: 'ESD Safe Soldering Station', quantity: 1, unitPrice: 4800, amount: 4800 },
      ],
      financials: {
        subtotal: 12000,
        taxRate: 18,
        taxAmount: null,
        discountAmount: null,
        grandTotal: 14160,
      },
    },
  },
  {
    id: 'sample-11',
    code: 'RCP-S11',
    title: 'Copper Kettle Bistro — Unitemized Dinner Slip',
    category: 'Retail Receipt',
    description: 'Card terminal receipt containing only total paid without itemized food lines or subtotal.',
    documentType: 'receipt',
    expectedStatus: 'NEEDS_HUMAN_REVIEW',
    auditNotes: 'Valid receipt metadata, but missing itemized lines and subtotal trigger human review for expense compliance.',
    rawText: `CARD TERMINAL RECEIPT
Copper Kettle Bistro
Koramangala 4th Block, Bengaluru

Receipt Ref: CKB-POS-4410
Date: 2026-11-24
Card: Mastercard ****9104
Currency: INR

TOTAL PAID: INR 4,850.00
(Itemized bill not attached)`,
    groundTruth: {
      documentType: 'receipt',
      vendor: {
        name: 'Copper Kettle Bistro',
        address: 'Koramangala 4th Block, Bengaluru',
        taxId: null,
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: 'CKB-POS-4410',
        issueDate: '2026-11-24',
        dueDate: null,
        poNumber: null,
        paymentMethod: 'Mastercard',
        currency: 'INR',
      },
      lineItems: [],
      financials: {
        subtotal: null,
        taxRate: null,
        taxAmount: null,
        discountAmount: null,
        grandTotal: 4850,
      },
    },
  },
  {
    id: 'sample-12',
    code: 'INV-S12',
    title: 'Meridian Advisory Partners — Ambiguous Currency & Low-Confidence OCR',
    category: 'Audit & Edge Case',
    description: 'Consulting invoice with omitted ISO currency symbol and faint scan markers requiring verification.',
    documentType: 'invoice',
    expectedStatus: 'NEEDS_HUMAN_REVIEW',
    auditNotes: 'Arithmetic passes, but omitted currency code and low OCR confidence on grandTotal flag human review.',
    rawText: `ADVISORY FEE STATEMENT
Meridian Advisory Partners
Bandra Kurla Complex, Mumbai

Invoice No: MAP-2026-088
Issue Date: 2026-11-25
Due Date: 2026-12-10

1. Financial Compliance Audit Review | Qty 1 | 35,000.00 | 35,000.00

Subtotal: 35,000.00
Tax (18%): 6,300.00
Grand Total: 41,300.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'Meridian Advisory Partners',
        address: 'Bandra Kurla Complex, Mumbai',
        taxId: null,
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: 'MAP-2026-088',
        issueDate: '2026-11-25',
        dueDate: '2026-12-10',
        poNumber: null,
        paymentMethod: null,
        currency: null,
      },
      lineItems: [
        { id: 's12-1', description: 'Financial Compliance Audit Review', quantity: 1, unitPrice: 35000, amount: 35000 },
      ],
      financials: {
        subtotal: 35000,
        taxRate: 18,
        taxAmount: 6300,
        discountAmount: null,
        grandTotal: 41300,
      },
      fieldConfidence: {
        'documentInfo.currency': 0.42,
        'financials.grandTotal': 0.71,
      },
    },
  },
  {
    id: 'sample-13',
    code: 'RCP-S13',
    title: 'Surya Print & Stationery — Cash Memo Receipt',
    category: 'Retail Receipt',
    description: 'Local office supplies cash memo with fractional decimal pricing and 12% GST.',
    documentType: 'receipt',
    expectedStatus: 'VALID',
    auditNotes: 'Tests decimal-safe paise arithmetic (3 × ₹142.50 = ₹427.50, 2 × ₹86.25 = ₹172.50, Subtotal ₹600.00 + 12% GST ₹72.00 = ₹672.00).',
    rawText: `CASH MEMO / RECEIPT
Surya Print & Stationery Mart
Jayanagar 4th Block, Bengaluru 560011
GSTIN: 29AFZPS4419R1Z6

Memo #: SPS-2026-991
Date: 2026-11-27
Payment: Cash
Currency: INR

1. A4 100 GSM Bond Ream | Qty 3 | 142.50 | 427.50
2. Spiral Project Binding | Qty 2 | 86.25 | 172.50

Subtotal: 600.00
GST (12%): 72.00
Grand Total: 672.00`,
    groundTruth: {
      documentType: 'receipt',
      vendor: {
        name: 'Surya Print & Stationery Mart',
        address: 'Jayanagar 4th Block, Bengaluru 560011',
        taxId: '29AFZPS4419R1Z6',
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: 'SPS-2026-991',
        issueDate: '2026-11-27',
        dueDate: null,
        poNumber: null,
        paymentMethod: 'Cash',
        currency: 'INR',
      },
      lineItems: [
        { id: 's13-1', description: 'A4 100 GSM Bond Ream', quantity: 3, unitPrice: 142.5, amount: 427.5 },
        { id: 's13-2', description: 'Spiral Project Binding', quantity: 2, unitPrice: 86.25, amount: 172.5 },
      ],
      financials: {
        subtotal: 600,
        taxRate: 12,
        taxAmount: 72,
        discountAmount: null,
        grandTotal: 672,
      },
    },
  },
  {
    id: 'sample-14',
    code: 'INV-S14',
    title: 'CloudPulse Observability — Monthly Usage Invoice',
    category: 'SaaS Billing',
    description: 'Usage-based observability invoice with decimal unit quantities and 18% GST.',
    documentType: 'invoice',
    expectedStatus: 'VALID',
    auditNotes: 'Verifies fractional usage quantities (14.5 units × ₹800.00 = ₹11,600.00) with zero rounding drift.',
    rawText: `TAX INVOICE
CloudPulse Observability Pvt. Ltd.
Whitefield Tech Park, Bengaluru 560066
GSTIN: 29AABCC9042P1Z1

Invoice No: CPO-2026-6620
Issue Date: 2026-11-30
Due Date: 2026-12-15
Currency: INR

1. APM Host Monitoring (Host-Months) | Qty 14.5 | 800.00 | 11,600.00
2. Log Retention Tier (GB) | Qty 40 | 60.00 | 2,400.00

Subtotal: 14,000.00
GST (18%): 2,520.00
Grand Total: 16,520.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'CloudPulse Observability Pvt. Ltd.',
        address: 'Whitefield Tech Park, Bengaluru 560066',
        taxId: '29AABCC9042P1Z1',
        email: null,
        phone: null,
      },
      documentInfo: {
        documentNumber: 'CPO-2026-6620',
        issueDate: '2026-11-30',
        dueDate: '2026-12-15',
        poNumber: null,
        paymentMethod: 'Auto-Debit',
        currency: 'INR',
      },
      lineItems: [
        { id: 's14-1', description: 'APM Host Monitoring (Host-Months)', quantity: 14.5, unitPrice: 800, amount: 11600 },
        { id: 's14-2', description: 'Log Retention Tier (GB)', quantity: 40, unitPrice: 60, amount: 2400 },
      ],
      financials: {
        subtotal: 14000,
        taxRate: 18,
        taxAmount: 2520,
        discountAmount: null,
        grandTotal: 16520,
      },
    },
  },
  {
    id: 'sample-15',
    code: 'INV-S15',
    title: 'Kaveri Cloud Systems — Duplicate Submission Audit Case',
    category: 'Audit & Edge Case',
    description: 'Duplicate submission of invoice KCS/2026/0418 to test duplicate-invoice detection controls.',
    documentType: 'invoice',
    expectedStatus: 'NEEDS_HUMAN_REVIEW',
    auditNotes: 'Mathematically valid on its own, but triggers NEEDS_HUMAN_REVIEW when KCS/2026/0418 (INV-S01) already exists in processed history.',
    rawText: `TAX INVOICE (RESUBMITTED COPY)
Kaveri Cloud Systems Pvt. Ltd.
42 Outer Ring Road, Bellandur, Bengaluru 560103
GSTIN: 29AABCK4821M1Z4

Invoice No: KCS/2026/0418
Issue Date: 2026-11-04
Due Date: 2026-11-19
PO Number: PO-8821
Currency: INR

1. Managed Kubernetes Cluster (Prod) | 2 | 14,500.00 | 29,000.00
2. Automated Backup Storage (5 TB) | 1 | 6,250.00 | 6,250.00
3. 24x7 Enterprise SLA Support | 1 | 8,750.00 | 8,750.00

Subtotal: 44,000.00
IGST (18%): 7,920.00
Grand Total: 51,920.00`,
    groundTruth: {
      documentType: 'invoice',
      vendor: {
        name: 'Kaveri Cloud Systems Pvt. Ltd.',
        address: '42 Outer Ring Road, Bellandur, Bengaluru 560103',
        taxId: '29AABCK4821M1Z4',
        email: 'billing@kavericloud.in',
        phone: null,
      },
      documentInfo: {
        documentNumber: 'KCS/2026/0418',
        issueDate: '2026-11-04',
        dueDate: '2026-11-19',
        poNumber: 'PO-8821',
        paymentMethod: 'NEFT / RTGS',
        currency: 'INR',
      },
      lineItems: [
        { id: 's15-1', description: 'Managed Kubernetes Cluster (Prod)', quantity: 2, unitPrice: 14500, amount: 29000 },
        { id: 's15-2', description: 'Automated Backup Storage (5 TB)', quantity: 1, unitPrice: 6250, amount: 6250 },
        { id: 's15-3', description: '24x7 Enterprise SLA Support', quantity: 1, unitPrice: 8750, amount: 8750 },
      ],
      financials: {
        subtotal: 44000,
        taxRate: 18,
        taxAmount: 7920,
        discountAmount: null,
        grandTotal: 51920,
      },
    },
  },
];
