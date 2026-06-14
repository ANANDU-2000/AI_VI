import os
import shutil

from fastapi import APIRouter

router = APIRouter(prefix="/api/system", tags=["system"])


@router.get("/health")
def system_health():
    try:
        import psutil

        cpu = psutil.cpu_percent(interval=0.1)
        mem = psutil.virtual_memory()
        disk = shutil.disk_usage(os.getcwd())
        return {
            "cpu_percent": cpu,
            "ram_percent": mem.percent,
            "ram_used_mb": round(mem.used / (1024 * 1024)),
            "ram_total_mb": round(mem.total / (1024 * 1024)),
            "disk_percent": round(disk.used / disk.total * 100, 1),
            "gpu_available": False,
            "queue_depth": 0,
        }
    except ImportError:
        return {
            "cpu_percent": None,
            "ram_percent": None,
            "disk_percent": None,
            "gpu_available": False,
            "queue_depth": 0,
            "note": "Install psutil for system metrics",
        }
