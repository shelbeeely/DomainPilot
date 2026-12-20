"""Offline provider adapters. Never retain account metadata or credentials."""

import re
from datetime import date


def canonical(value):
    name = value.strip().removesuffix(".").lower()
    if (
        len(name) > 253
        or "." not in name
        or not all(
            re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", label)
            for label in name.split(".")
        )
    ):
        raise ValueError("Invalid ASCII domain")
    return name


def zones(pages):
    if not pages:
        raise ValueError("Missing Cloudflare pages")
    found = {}
    for index, page in enumerate(pages, 1):
        info = page["result_info"]
        if (
            page["success"] is not True
            or page.get("errors")
            or info["page"] != index
            or info["total_pages"] != len(pages)
            or info["count"] != len(page["result"])
            or info["total_count"] != pages[0]["result_info"]["total_count"]
        ):
            raise ValueError("Incomplete Cloudflare inventory")
        for zone in page["result"]:
            name = canonical(zone["name"])
            if name in found:
                raise ValueError("Duplicate zone. Review account scopes.")
            if not isinstance(zone["status"], str) or not re.fullmatch(
                r"[a-z_]{1,40}", zone["status"]
            ):
                raise ValueError("Invalid zone status")
            found[name] = zone["status"]
    if len(found) != info["total_count"]:
        raise ValueError("Unexpected zone count")
    return found


def registrar(rows):
    result = {
        canonical(r["name"]): date.fromisoformat(r["expires"]).isoformat() for r in rows
    }
    if len(result) != len(rows):
        raise ValueError("Duplicate registration")
    return result
