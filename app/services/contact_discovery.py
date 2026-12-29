from app.integrations.hunter import find_contacts

__all__ = ["find_contacts", "no_contacts"]


async def no_contacts() -> dict:
    return {"emails": [], "phone_numbers": []}
