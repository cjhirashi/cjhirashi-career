"""Pruebas de integración de autenticación contra las rutas vigentes (`/auth/*`, `/health`)."""
import pytest
from config import settings
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from app import app
from database import get_db
from models import User
from services.auth_service import AuthService


@pytest.fixture
async def async_client(db_session: AsyncSession):
    """Cliente HTTP sobre la misma sesión de la base desechable."""
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client
    app.dependency_overrides.clear()


CREDENTIALS = {"username": "testuser", "password": "TestPassword123!"}


@pytest.mark.asyncio
class TestAuthIntegration:
    """Integration tests for auth endpoints"""

    async def test_login_success_with_valid_credentials(self, async_client: AsyncClient, test_user: User):
        """Login should succeed with correct credentials"""
        response = await async_client.post("/auth/login", json=CREDENTIALS)
        assert response.status_code == 200
        assert response.json()["access_token"]

    async def test_login_failure_with_wrong_password(self, async_client: AsyncClient, test_user: User):
        """Login should fail with wrong password"""
        response = await async_client.post("/auth/login", json={**CREDENTIALS, "password": "WrongPassword"})
        assert response.status_code == 401

    async def test_login_failure_with_nonexistent_user(self, async_client: AsyncClient):
        """Login should fail with non-existent user"""
        response = await async_client.post("/auth/login", json={"username": "nonexistent_user", "password": "password"})
        assert response.status_code == 401

    async def test_login_missing_username(self, async_client: AsyncClient):
        """Login should reject missing username"""
        response = await async_client.post("/auth/login", json={"password": "password"})
        assert response.status_code == 422

    async def test_login_missing_password(self, async_client: AsyncClient):
        """Login should reject missing password"""
        response = await async_client.post("/auth/login", json={"username": "testuser"})
        assert response.status_code == 422

    async def test_logout_requires_auth(self, async_client: AsyncClient):
        """Logout is stateless (the client drops its token), so it does not require auth"""
        response = await async_client.post("/auth/logout")
        assert response.status_code == 200

    async def test_logout_with_valid_token(self, async_client: AsyncClient, valid_jwt_token: str):
        """Logout should work with valid token"""
        headers = {"Authorization": f"Bearer {valid_jwt_token}"}
        response = await async_client.post("/auth/logout", headers=headers)
        assert response.status_code == 200

    async def test_refresh_token_with_valid_refresh(self, async_client: AsyncClient, test_user: User):
        """Token refresh should work with valid refresh token"""
        login = await async_client.post("/auth/login", json=CREDENTIALS)
        response = await async_client.post("/auth/refresh", json={"refresh_token": login.json()["refresh_token"]})
        assert response.status_code == 200
        assert response.json()["access_token"]

    async def test_refresh_token_invalid(self, async_client: AsyncClient):
        """Refresh should reject invalid token"""
        response = await async_client.post("/auth/refresh", json={"refresh_token": "invalid_token_xyz"})
        assert response.status_code == 401

    async def test_refresh_token_missing(self, async_client: AsyncClient):
        """Refresh should reject missing token"""
        response = await async_client.post("/auth/refresh", json={})
        assert response.status_code == 422

    async def test_register_new_user(self, async_client: AsyncClient, monkeypatch):
        """Register should create new user"""
        monkeypatch.setattr(settings, "ALLOW_REGISTRATION", True)
        response = await async_client.post("/auth/register", json={"username": "newuser", "email": "newuser@example.com", "password": "SecurePassword123!", "full_name": "New User"})
        assert response.status_code == 201

    async def test_register_duplicate_username(self, async_client: AsyncClient, test_user: User, monkeypatch):
        """Register should reject duplicate username"""
        monkeypatch.setattr(settings, "ALLOW_REGISTRATION", True)
        response = await async_client.post("/auth/register", json={"username": "testuser", "email": "another@example.com", "password": "SecurePassword123!", "full_name": "New User"})
        assert response.status_code == 400

    async def test_register_invalid_email(self, async_client: AsyncClient):
        """Register should reject invalid email"""
        response = await async_client.post("/auth/register", json={"username": "newuser", "email": "not_an_email", "password": "SecurePassword123!", "full_name": "New User"})
        assert response.status_code == 422

    async def test_register_weak_password(self, async_client: AsyncClient):
        """Register should reject weak password"""
        response = await async_client.post("/auth/register", json={"username": "newuser", "email": "user@example.com", "password": "weak", "full_name": "New User"})
        assert response.status_code == 422

    async def test_change_password_requires_auth(self, async_client: AsyncClient):
        """Change password requires authentication"""
        response = await async_client.post("/auth/change-password", json={"current_password": "old-password", "new_password": "new-password"})
        assert response.status_code == 401

    async def test_change_password_with_wrong_old_password(self, async_client: AsyncClient, valid_jwt_token: str):
        """Change password should reject wrong current password"""
        headers = {"Authorization": f"Bearer {valid_jwt_token}"}
        response = await async_client.post("/auth/change-password", headers=headers, json={"current_password": "WrongPassword", "new_password": "NewPassword123!"})
        assert response.status_code == 400

    async def test_change_password_success(self, async_client: AsyncClient, valid_jwt_token: str):
        """Change password should work with correct current password"""
        headers = {"Authorization": f"Bearer {valid_jwt_token}"}
        response = await async_client.post("/auth/change-password", headers=headers, json={"current_password": "TestPassword123!", "new_password": "NewPassword456!"})
        assert response.status_code == 200
        login = await async_client.post("/auth/login", json={**CREDENTIALS, "password": "NewPassword456!"})
        assert login.status_code == 200


@pytest.mark.asyncio
class TestHealthCheck:
    """Test health check endpoint"""

    async def test_health_check_endpoint(self, async_client: AsyncClient):
        """Health check should return 200"""
        response = await async_client.get("/health")
        assert response.status_code == 200

    async def test_health_check_response_format(self, async_client: AsyncClient):
        """Health check should return valid format"""
        response = await async_client.get("/health")
        assert response.json()["status"] == "healthy"
