from fastapi import APIRouter

router = APIRouter()


@router.get("/health", summary="Service health")
def health_check() -> dict[str, str]:
    """Return process health only; dependency readiness will be added later."""
    return {"status": "ok"}
