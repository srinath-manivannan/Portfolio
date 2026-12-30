"""Owner-only Admin CMS API routes mounted at /api/v1/admin."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse

from app.core.client_ip import get_client_ip
from app.core.config import get_settings
from app.core.responses import error_response, success_response
from app.core.store import get_portfolio_store
from app.features.admin.auth import (
    SESSION_COOKIE_NAME,
    OwnerSession,
    constant_time_equal,
    require_csrf_header,
    require_owner_session,
    session_manager,
)
from app.features.admin.schemas import (
    AdminLoginRequest,
    ExperienceUpsertRequest,
    ProfileUpdateRequest,
    ProjectUpsertRequest,
    SkillsUpdateRequest,
)

router = APIRouter(prefix="/admin", tags=["admin"])
OwnerSessionDep = Annotated[OwnerSession, Depends(require_owner_session)]


@router.get("/session")
async def get_session_status(request: Request) -> JSONResponse:
    settings = get_settings()
    sess = session_manager.get_session(request.cookies.get(SESSION_COOKIE_NAME), settings)
    return success_response(
        request,
        {
            "authenticated": sess is not None,
            "configured": settings.admin_configured,
            "email": sess.email if sess else None,
            "expiresAt": sess.expires_iso if sess else None,
            # Where edits are kept: "file" survives restarts, "temporary" and "memory" do not.
            "storage": get_portfolio_store().storage_mode if sess else None,
        },
    )


@router.post("/login")
async def login_owner(request: Request, body: AdminLoginRequest) -> JSONResponse:
    settings = get_settings()
    if not settings.admin_configured:
        return error_response(
            request,
            code="ADMIN_NOT_CONFIGURED",
            message=(
                "Set ADMIN_PASSWORD or ADMIN_PASSWORD_HASH in backend environment "
                "variables to enable owner login."
            ),
            status_code=503,
        )

    client_ip = getattr(request.state, "client_ip", None) or get_client_ip(
        request, settings.trust_proxy_headers
    )
    locked, retry_after = session_manager.is_locked_out(client_ip)
    if locked:
        resp = error_response(
            request,
            code="LOGIN_LOCKED",
            message="Too many failed login attempts. Try again later.",
            status_code=429,
        )
        resp.headers["Retry-After"] = str(retry_after)
        return resp

    email_ok = constant_time_equal(body.email.strip().lower(), settings.admin_email)
    password_ok = session_manager.verify_password(body.password, settings)
    if not (email_ok and password_ok):
        session_manager.record_login_failure(client_ip)
        return error_response(
            request,
            code="INVALID_CREDENTIALS",
            message="Invalid owner email or password.",
            status_code=401,
        )

    session_manager.clear_login_failures(client_ip)
    signed_cookie, sess = session_manager.create_session(settings.admin_email, settings)
    store = get_portfolio_store()
    store.append_audit(sess.email, "admin.login", "session", f"ip={client_ip}")

    response = success_response(
        request,
        {
            "authenticated": True,
            "configured": True,
            "email": sess.email,
            "expiresAt": sess.expires_iso,
            "storage": store.storage_mode,
        },
    )
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=signed_cookie,
        max_age=settings.session_ttl_minutes * 60,
        httponly=True,
        samesite="strict",
        secure=settings.is_production,
        path="/",
    )
    return response


@router.post("/logout", dependencies=[Depends(require_csrf_header)])
async def logout_owner(request: Request) -> JSONResponse:
    settings = get_settings()
    cookie_value = request.cookies.get(SESSION_COOKIE_NAME)
    sess = session_manager.get_session(cookie_value, settings)
    session_manager.revoke_session(cookie_value, settings)
    if sess:
        get_portfolio_store().append_audit(sess.email, "admin.logout", "session", "Signed out")
    response = success_response(request, {"authenticated": False})
    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/",
        httponly=True,
        samesite="strict",
        secure=settings.is_production,
    )
    return response


@router.put("/profile", dependencies=[Depends(require_csrf_header)])
async def update_profile(
    request: Request,
    body: ProfileUpdateRequest,
    sess: OwnerSessionDep,
) -> JSONResponse:
    updates = body.model_dump(exclude_none=True)
    updated = get_portfolio_store().update_profile(updates, sess.email)
    return success_response(request, updated)


@router.post("/projects", dependencies=[Depends(require_csrf_header)])
async def create_project(
    request: Request,
    body: ProjectUpsertRequest,
    sess: OwnerSessionDep,
) -> JSONResponse:
    saved = get_portfolio_store().upsert_project(body.model_dump(), sess.email)
    return success_response(request, saved, status_code=201)


@router.put("/projects/{project_id}", dependencies=[Depends(require_csrf_header)])
async def update_project(
    request: Request,
    project_id: str,
    body: ProjectUpsertRequest,
    sess: OwnerSessionDep,
) -> JSONResponse:
    payload = body.model_dump()
    payload["id"] = project_id
    saved = get_portfolio_store().upsert_project(payload, sess.email)
    return success_response(request, saved)


@router.delete("/projects/{project_id}", dependencies=[Depends(require_csrf_header)])
async def delete_project(
    request: Request,
    project_id: str,
    sess: OwnerSessionDep,
) -> JSONResponse:
    deleted = get_portfolio_store().delete_project(project_id, sess.email)
    if not deleted:
        raise HTTPException(status_code=404, detail="Project not found.")
    return success_response(request, {"deleted": project_id})


@router.post("/experience", dependencies=[Depends(require_csrf_header)])
async def create_experience(
    request: Request,
    body: ExperienceUpsertRequest,
    sess: OwnerSessionDep,
) -> JSONResponse:
    saved = get_portfolio_store().upsert_experience(body.model_dump(), sess.email)
    return success_response(request, saved, status_code=201)


@router.put("/experience/{exp_id}", dependencies=[Depends(require_csrf_header)])
async def update_experience(
    request: Request,
    exp_id: str,
    body: ExperienceUpsertRequest,
    sess: OwnerSessionDep,
) -> JSONResponse:
    payload = body.model_dump()
    payload["id"] = exp_id
    saved = get_portfolio_store().upsert_experience(payload, sess.email)
    return success_response(request, saved)


@router.delete("/experience/{exp_id}", dependencies=[Depends(require_csrf_header)])
async def delete_experience(
    request: Request,
    exp_id: str,
    sess: OwnerSessionDep,
) -> JSONResponse:
    deleted = get_portfolio_store().delete_experience(exp_id, sess.email)
    if not deleted:
        raise HTTPException(status_code=404, detail="Experience entry not found.")
    return success_response(request, {"deleted": exp_id})


@router.put("/skills", dependencies=[Depends(require_csrf_header)])
async def update_skills(
    request: Request,
    body: SkillsUpdateRequest,
    sess: OwnerSessionDep,
) -> JSONResponse:
    saved = get_portfolio_store().update_skills(body.model_dump()["groups"], sess.email)
    return success_response(request, saved)


@router.get("/audit-log")
async def get_audit_log(
    request: Request,
    _sess: OwnerSessionDep,
) -> JSONResponse:
    return success_response(request, get_portfolio_store().get_audit_log())


@router.get("/export")
async def export_store(
    request: Request,
    _sess: OwnerSessionDep,
) -> JSONResponse:
    return success_response(request, get_portfolio_store().export_all())


@router.post("/reset", dependencies=[Depends(require_csrf_header)])
async def reset_store(
    request: Request,
    sess: OwnerSessionDep,
) -> JSONResponse:
    get_portfolio_store().reset_defaults(sess.email)
    return success_response(request, {"status": "reset"})
