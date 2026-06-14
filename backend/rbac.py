"""Lightweight RBAC via X-AIVI-Role header (admin | operator | viewer)."""

from fastapi import Header, HTTPException

ROLE_HIERARCHY = {"viewer": 0, "operator": 1, "admin": 2}


def require_role(min_role: str):
    def dependency(x_aivi_role: str | None = Header(default="operator", alias="X-AIVI-Role")):
        role = (x_aivi_role or "operator").lower()
        if role not in ROLE_HIERARCHY:
            raise HTTPException(status_code=403, detail="Invalid role")
        if ROLE_HIERARCHY[role] < ROLE_HIERARCHY[min_role]:
            raise HTTPException(status_code=403, detail=f"Requires {min_role} role")
        return role

    return dependency
