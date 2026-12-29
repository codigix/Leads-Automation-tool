DISABLED_MESSAGE = "Hunter.io integration is disabled"


async def find_contacts(domain: str) -> dict:
    # shortcut: Hunter.io calls are disabled (account hit its plan's search
    # quota); re-enable by restoring the real lookup if/when quota is sorted.
    print(f"[hunter] skipping {domain} ({DISABLED_MESSAGE})")
    return {"emails": [], "phone_numbers": [], "error": DISABLED_MESSAGE}
