"""Tests for teacher management: Klassenlehrer."""


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def test_set_and_clear_klassenlehrer(client, db, admin, admin_token, teacher, klass):
    r = client.patch(f"/api/teachers/{teacher.id}/klasse", json={"klasse_id": klass.id}, headers=_auth(admin_token))
    assert r.status_code == 200
    assert r.json()["klasse"] == "5a"
    assert r.json()["klasse_id"] == klass.id

    r = client.patch(f"/api/teachers/{teacher.id}/klasse", json={"klasse_id": None}, headers=_auth(admin_token))
    assert r.json()["klasse"] is None


def test_klassenlehrer_requires_admin(client, teacher, teacher_token, klass):
    r = client.patch(f"/api/teachers/{teacher.id}/klasse", json={"klasse_id": klass.id}, headers=_auth(teacher_token))
    assert r.status_code == 403
