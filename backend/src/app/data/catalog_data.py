"""Retail catalog sample powering the English / Tamil / Tanglish AI Search Lab."""

from __future__ import annotations

from typing import Any, Dict, List

CATALOG_ITEMS: List[Dict[str, Any]] = [
    {"id": "p01", "name": "Samsung Galaxy A35 5G", "brand": "Samsung", "category": "phone", "priceInr": 27999, "rating": 4.4, "tags": ["5g", "amoled", "camera", "battery", "waterproof", "samsung", "போன்", "மொபைல்"]},
    {"id": "p02", "name": "Samsung Galaxy M35 5G", "brand": "Samsung", "category": "phone", "priceInr": 16999, "rating": 4.3, "tags": ["5g", "amoled", "battery", "budget", "6000mah", "samsung", "போன்", "குறைந்த விலை"]},
    {"id": "p03", "name": "Redmi Note 13 5G", "brand": "Redmi", "category": "phone", "priceInr": 17999, "rating": 4.2, "tags": ["5g", "amoled", "budget", "camera", "redmi", "xiaomi", "போன்", "மொபைல்"]},
    {"id": "p04", "name": "iQOO Z9 5G", "brand": "iQOO", "category": "phone", "priceInr": 19499, "rating": 4.5, "tags": ["5g", "gaming", "amoled", "fast charging", "budget", "iqoo", "கேமிங்", "போன்"]},
    {"id": "p05", "name": "Realme Narzo 70 Pro 5G", "brand": "Realme", "category": "phone", "priceInr": 18999, "rating": 4.3, "tags": ["5g", "camera", "amoled", "fast charging", "budget", "realme", "கேமரா", "போன்"]},
    {"id": "p06", "name": "Motorola Edge 50 Fusion", "brand": "Motorola", "category": "phone", "priceInr": 22999, "rating": 4.5, "tags": ["5g", "oled", "camera", "battery", "motorola", "போன்"]},
    {"id": "p07", "name": "Nothing Phone (2a)", "brand": "Nothing", "category": "phone", "priceInr": 23999, "rating": 4.4, "tags": ["5g", "amoled", "design", "battery", "nothing", "போன்"]},
    {"id": "p08", "name": "OnePlus Nord CE4 5G", "brand": "OnePlus", "category": "phone", "priceInr": 24999, "rating": 4.5, "tags": ["5g", "fast charging", "amoled", "battery", "oneplus", "போன்"]},
    {"id": "p09", "name": "Apple iPhone 15 (128GB)", "brand": "Apple", "category": "phone", "priceInr": 59999, "rating": 4.8, "tags": ["5g", "oled", "camera", "apple", "iphone", "கேமரா", "போன்"]},
    {"id": "p10", "name": "Google Pixel 8a", "brand": "Google", "category": "phone", "priceInr": 42999, "rating": 4.6, "tags": ["5g", "camera", "oled", "ai", "pixel", "google", "கேமரா", "போன்"]},
    {"id": "p11", "name": "Vivo T3 5G", "brand": "Vivo", "category": "phone", "priceInr": 19999, "rating": 4.3, "tags": ["5g", "amoled", "camera", "budget", "vivo", "போன்"]},
    {"id": "p12", "name": "Redmi 13C 5G", "brand": "Redmi", "category": "phone", "priceInr": 10999, "rating": 4.0, "tags": ["5g", "budget", "battery", "redmi", "xiaomi", "குறைந்த விலை", "போன்"]},
    {"id": "p13", "name": "Lenovo IdeaPad Slim 3 (i5/16GB)", "brand": "Lenovo", "category": "laptop", "priceInr": 48990, "rating": 4.4, "tags": ["laptop", "ssd", "office", "student", "lenovo", "லேப்டாப்"]},
    {"id": "p14", "name": "HP 15s Ryzen 5 (16GB/512GB)", "brand": "HP", "category": "laptop", "priceInr": 44990, "rating": 4.3, "tags": ["laptop", "ssd", "battery", "budget", "hp", "லேப்டாப்"]},
    {"id": "p15", "name": "ASUS Vivobook 15 (i3/8GB)", "brand": "ASUS", "category": "laptop", "priceInr": 33990, "rating": 4.2, "tags": ["laptop", "ssd", "budget", "student", "asus", "லேப்டாப்", "குறைந்த விலை"]},
    {"id": "p16", "name": "Acer Aspire Lite (Ryzen 3)", "brand": "Acer", "category": "laptop", "priceInr": 29990, "rating": 4.1, "tags": ["laptop", "ssd", "budget", "acer", "லேப்டாப்"]},
    {"id": "p17", "name": "Apple MacBook Air M2 (16GB)", "brand": "Apple", "category": "laptop", "priceInr": 89900, "rating": 4.9, "tags": ["laptop", "macbook", "apple", "battery", "ssd", "லேப்டாப்"]},
    {"id": "p18", "name": "Dell Inspiron 14 (i5/16GB)", "brand": "Dell", "category": "laptop", "priceInr": 54990, "rating": 4.4, "tags": ["laptop", "ssd", "office", "dell", "லேப்டாப்"]},
    {"id": "p19", "name": "ASUS TUF Gaming A15 (RTX 3050)", "brand": "ASUS", "category": "laptop", "priceInr": 62990, "rating": 4.6, "tags": ["laptop", "gaming", "ssd", "asus", "கேமிங்", "லேப்டாப்"]},
    {"id": "p20", "name": "OnePlus Nord Buds 3 Pro", "brand": "OnePlus", "category": "audio", "priceInr": 3299, "rating": 4.4, "tags": ["audio", "earbuds", "anc", "battery", "budget", "oneplus"]},
    {"id": "p21", "name": "Sony WH-CH720N ANC", "brand": "Sony", "category": "audio", "priceInr": 9490, "rating": 4.6, "tags": ["audio", "headphones", "anc", "battery", "sony"]},
    {"id": "p22", "name": "boAt Airdopes 141 ANC", "brand": "boAt", "category": "audio", "priceInr": 1499, "rating": 4.1, "tags": ["audio", "earbuds", "budget", "battery", "boat", "குறைந்த விலை"]},
    {"id": "p23", "name": "Samsung Galaxy Watch 6", "brand": "Samsung", "category": "smartwatch", "priceInr": 19999, "rating": 4.5, "tags": ["smartwatch", "amoled", "fitness", "samsung", "வாட்ச்"]},
    {"id": "p24", "name": "Apple Watch SE (2nd Gen)", "brand": "Apple", "category": "smartwatch", "priceInr": 24900, "rating": 4.7, "tags": ["smartwatch", "fitness", "apple", "வாட்ச்"]},
]
