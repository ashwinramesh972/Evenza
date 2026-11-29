"""Login checks for the Evenza backend.

Access tokens are issued by auth-service and signed with its private key. We verify
them here with its public key, fetched once from the JWKS endpoint and cached —
no call to auth-service per request.

Note: a token revoked by logout stays valid here until it expires (15 min); the
blocklist lives in auth-service's Redis, which this service doesn't read.
"""

from datetime import UTC, datetime
from functools import wraps

import jwt
from flask import current_app, g, request

from app.shared.errors import ApiError

ADMIN = "__admin__"  # placeholder for the configured ADMIN_ROLE (config isn't loaded at import time)


class JWKSVerifier:
    """Finds the signing key for a token from auth-service's JWKS (cached by PyJWKClient)."""

    def __init__(self, url):
        self.client = jwt.PyJWKClient(url, cache_keys=True, lifespan=3600)

    def key_for(self, token):
        try:
            return self.client.get_signing_key_from_jwt(token).key
        except jwt.PyJWKClientError as err:
            raise ApiError("Can't verify token right now", 503) from err


class StaticKeyVerifier:
    """Used in tests: always the same public key."""

    def __init__(self, public_key):
        self.public_key = public_key

    def key_for(self, _token):
        return self.public_key


def init_auth(app):
    if "token_verifier" not in app.extensions:
        app.extensions["token_verifier"] = JWKSVerifier(app.config["AUTH_JWKS_URL"])


class CurrentUser:
    def __init__(self, claims):
        self.claims = claims
        self.id = claims["sub"]
        self.email = claims.get("email")
        self.name = claims.get("name") or ""
        self.roles = claims.get("roles") or []
        joined = claims.get("joined_at")
        self.joined_at = datetime.fromtimestamp(joined, UTC) if joined else None

    def has_role(self, *roles):
        return bool(set(roles) & set(self.roles))

    @property
    def is_admin(self):
        return current_app.config["ADMIN_ROLE"] in self.roles


def _decode(token):
    cfg = current_app.config
    key = current_app.extensions["token_verifier"].key_for(token)
    try:
        claims = jwt.decode(token, key, algorithms=["RS256"], audience=cfg["JWT_AUDIENCE"],
                            issuer=cfg["JWT_ISSUER"], options={"require": ["exp", "sub"]})
    except jwt.ExpiredSignatureError as err:
        raise ApiError("Token has expired", 401) from err
    except jwt.InvalidTokenError as err:
        raise ApiError("Invalid token", 401) from err
    if claims.get("type") != "access":
        raise ApiError("Invalid token", 401)
    return claims


def _bearer():
    header = request.headers.get("Authorization", "")
    return header[7:].strip() if header.startswith("Bearer ") else None


def load_user(required=True):
    """Puts the logged-in user on g.user (or None when optional and no token)."""
    token = _bearer()
    if not token:
        if required:
            raise ApiError("Missing access token", 401)
        g.user = None
        return None
    g.user = CurrentUser(_decode(token))
    return g.user


def require_auth(*roles):
    def decorator(view):
        @wraps(view)
        def wrapper(*args, **kwargs):
            user = load_user(required=True)
            wanted = {current_app.config["ADMIN_ROLE"] if r == ADMIN else r for r in roles}
            if wanted and not user.has_role(*wanted):
                raise ApiError("You don't have permission to do this", 403)
            return view(*args, **kwargs)

        return wrapper

    return decorator


def optional_auth(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        load_user(required=False)
        return view(*args, **kwargs)

    return wrapper


def require_host(view):
    """Roles allowed to create events (HOST_ROLES, default creator + admin)."""

    @wraps(view)
    def wrapper(*args, **kwargs):
        user = load_user(required=True)
        if not user.has_role(*current_app.config["HOST_ROLES"]):
            raise ApiError("Only hosts can do this", 403)
        return view(*args, **kwargs)

    return wrapper
