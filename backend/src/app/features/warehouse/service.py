"""Warehouse layout & volumetric SKU fit-check service."""

from __future__ import annotations

from typing import Any, Dict, List

from app.data.warehouse_data import WAREHOUSE_RACKS
from app.features.warehouse.schemas import FitCheckRequest


class WarehouseService:
    """Computes rack utilization and optimal volumetric bin placement."""

    def get_layout(self) -> Dict[str, Any]:
        racks: List[Dict[str, Any]] = []
        total_vol = 0.0
        used_vol = 0.0
        for rack in WAREHOUSE_RACKS:
            vol_pct = round((rack["usedVolumeL"] / rack["maxVolumeL"]) * 100.0, 1)
            wt_pct = round((rack["usedWeightKg"] / rack["maxWeightKg"]) * 100.0, 1)
            total_vol += rack["maxVolumeL"]
            used_vol += rack["usedVolumeL"]
            racks.append({
                **rack,
                "volumeUtilizationPct": vol_pct,
                "weightUtilizationPct": wt_pct,
                "availableVolumeL": round(rack["maxVolumeL"] - rack["usedVolumeL"], 1),
                "availableWeightKg": round(rack["maxWeightKg"] - rack["usedWeightKg"], 1),
                "qrPayload": f"WH-CHN|{rack['id']}|{rack['zone']}|VOL:{rack['maxVolumeL']}L",
            })
        return {
            "facility": "Chennai Central Electronics Hub",
            "dimensionsM": {"length": 18, "width": 10, "height": 5},
            "totalCapacityL": total_vol,
            "totalUsedL": used_vol,
            "overallUtilizationPct": round((used_vol / total_vol) * 100.0, 1),
            "racks": racks,
        }

    def check_fit(self, req: FitCheckRequest) -> Dict[str, Any]:
        unit_volume_l = (req.lengthCm * req.widthCm * req.heightCm) / 1000.0
        required_volume_l = round(unit_volume_l * req.quantity, 2)
        required_weight_kg = round(req.weightKg * req.quantity, 2)

        evaluations: List[Dict[str, Any]] = []
        for rack in WAREHOUSE_RACKS:
            avail_vol = rack["maxVolumeL"] - rack["usedVolumeL"]
            avail_wt = rack["maxWeightKg"] - rack["usedWeightKg"]
            fits = avail_vol >= required_volume_l and avail_wt >= required_weight_kg
            projected_pct = round(((rack["usedVolumeL"] + required_volume_l) / rack["maxVolumeL"]) * 100.0, 1)
            evaluations.append({
                "rackId": rack["id"],
                "zone": rack["zone"],
                "fits": fits,
                "availableVolumeL": round(avail_vol, 1),
                "availableWeightKg": round(avail_wt, 1),
                "projectedUtilizationPct": min(projected_pct, 100.0),
                "headroomL": round(avail_vol - required_volume_l, 1),
            })

        fitting = [e for e in evaluations if e["fits"]]
        fitting.sort(key=lambda item: item["projectedUtilizationPct"])
        recommended = fitting[0]["rackId"] if fitting else None

        return {
            "skuName": req.skuName,
            "quantity": req.quantity,
            "requiredVolumeL": required_volume_l,
            "requiredWeightKg": required_weight_kg,
            "recommendedRackId": recommended,
            "fitsAnywhere": recommended is not None,
            "qrPayload": (
                f"WH-CHN|{recommended}|{req.skuName}|QTY:{req.quantity}|VOL:{required_volume_l}L"
                if recommended
                else None
            ),
            "evaluations": evaluations,
        }
