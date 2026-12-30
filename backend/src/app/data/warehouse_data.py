"""Spatial warehouse racks, sample freight documents & multilingual support tickets."""

from __future__ import annotations

from typing import Any, Dict, List

WAREHOUSE_RACKS: List[Dict[str, Any]] = [
    {"id": "R-A1", "zone": "Zone A · Mobiles", "x": -6.0, "z": -3.0, "width": 2.6, "depth": 1.4, "height": 3.2, "levels": 4, "maxVolumeL": 1800, "usedVolumeL": 1320, "maxWeightKg": 420, "usedWeightKg": 260, "skuSample": "Samsung / Redmi 5G Boxes"},
    {"id": "R-A2", "zone": "Zone A · Mobiles", "x": -2.4, "z": -3.0, "width": 2.6, "depth": 1.4, "height": 3.2, "levels": 4, "maxVolumeL": 1800, "usedVolumeL": 790, "maxWeightKg": 420, "usedWeightKg": 150, "skuSample": "OnePlus / iQOO 5G Stock"},
    {"id": "R-A3", "zone": "Zone A · Flagships", "x": 1.2, "z": -3.0, "width": 2.6, "depth": 1.4, "height": 3.2, "levels": 4, "maxVolumeL": 1600, "usedVolumeL": 1180, "maxWeightKg": 360, "usedWeightKg": 240, "skuSample": "iPhone / Pixel Vault Bin"},
    {"id": "R-B1", "zone": "Zone B · Laptops", "x": -6.0, "z": 1.2, "width": 3.2, "depth": 1.6, "height": 3.6, "levels": 3, "maxVolumeL": 2600, "usedVolumeL": 1540, "maxWeightKg": 550, "usedWeightKg": 295, "skuSample": "Lenovo / HP 15-inch Cartons"},
    {"id": "R-B2", "zone": "Zone B · Laptops", "x": -1.8, "z": 1.2, "width": 3.2, "depth": 1.6, "height": 3.6, "levels": 3, "maxVolumeL": 2600, "usedVolumeL": 980, "maxWeightKg": 550, "usedWeightKg": 170, "skuSample": "ASUS / MacBook Bulk Bays"},
    {"id": "R-C1", "zone": "Zone C · Accessories", "x": 2.6, "z": 1.2, "width": 2.4, "depth": 1.4, "height": 2.8, "levels": 4, "maxVolumeL": 1400, "usedVolumeL": 520, "maxWeightKg": 260, "usedWeightKg": 85, "skuSample": "Audio & Smartwatch Bins"},
    {"id": "R-C2", "zone": "Zone C · Dispatch", "x": 5.8, "z": -1.0, "width": 2.2, "depth": 2.2, "height": 2.4, "levels": 2, "maxVolumeL": 2200, "usedVolumeL": 1710, "maxWeightKg": 600, "usedWeightKg": 465, "skuSample": "Ready-to-Ship Pallets"},
]

TMS_STATUS_LIFECYCLE: List[str] = [
    "Quote Requested", "Booked", "Pending Dispatch", "Dispatched", "En Route to Pickup",
    "Arrived at Pickup", "Loading", "Loaded", "In Transit", "Check Call Verified",
    "Arrived at Delivery", "Unloading", "Delivered", "POD Uploaded", "Invoiced", "Settled",
]

SAMPLE_DOCUMENTS: List[Dict[str, str]] = [
    {
        "id": "rate-conf",
        "title": "Rate Confirmation #RC-88412",
        "docType": "rate_confirmation",
        "content": (
            "RATE CONFIRMATION\nLoad #: HX-2026-88412\nCarrier: Lone Star Freight LLC\n"
            "MC #: MC-904312\nOrigin: Dallas, TX 75201\nDestination: Atlanta, GA 30301\n"
            "Pickup Date: 2026-12-31 08:00 CST\nDelivery Date: 2027-01-02 14:00 EST\n"
            "Equipment: 53' Dry Van\nWeight: 38,400 lbs\nLinehaul Rate: $2,850.00\n"
            "Commodity: Consumer Electronics (Palletized)"
        ),
    },
    {
        "id": "bol",
        "title": "Bill of Lading #BOL-44901",
        "docType": "bill_of_lading",
        "content": (
            "STRAIGHT BILL OF LADING\nLoad #: HX-2026-44901\nCarrier: Horizon Express Inc.\n"
            "MC #: MC-771204\nOrigin: Chicago, IL 60607\nDestination: Newark, NJ 07102\n"
            "Pickup Date: 2027-01-03 07:30 CST\nDelivery Date: 2027-01-04 18:00 EST\n"
            "Equipment: 53' Reefer\nWeight: 41,200 lbs\nLinehaul Rate: $3,120.00\n"
            "Commodity: Cold-Chain Medical Supplies"
        ),
    },
    {
        "id": "invoice",
        "title": "Carrier Invoice #INV-10938",
        "docType": "invoice",
        "content": (
            "CARRIER INVOICE\nLoad #: HX-2026-10938\nCarrier: Pacific Ridge Carriers\n"
            "MC #: MC-552190\nOrigin: Los Angeles, CA 90012\nDestination: Phoenix, AZ 85004\n"
            "Pickup Date: 2026-12-27 09:00 PST\nDelivery Date: 2026-12-28 11:00 MST\n"
            "Equipment: 53' Dry Van\nWeight: 26,500 lbs\nLinehaul Rate: $1,420.00\n"
            "Commodity: Retail Display Fixtures"
        ),
    },
]

SAMPLE_TICKETS: List[Dict[str, str]] = [
    {"id": "t1", "label": "EN · Payment", "text": "Payment deducted via UPI but order confirmation page shows failed transaction."},
    {"id": "t2", "label": "Tanglish · Delivery", "text": "Ennoda 5G phone order dispatch aagala, tracking link work aagala, eppo delivery varum?"},
    {"id": "t3", "label": "Tamil · Warranty", "text": "நான் வாங்கிய போனின் பேட்டரி சார்ஜ் நிற்கவில்லை, வாரண்டி மாற்றித் தர முடியுமா?"},
    {"id": "t4", "label": "EN · Ambiguous", "text": "App crashed right after switching stores and I think a promo code applied twice on my cart."},
]
