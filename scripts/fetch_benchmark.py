#!/usr/bin/env python3
"""Fetch any new daily Poker44 benchmark releases into hands_generator/evaluation_datas/.

Pagination-safe fetch logic (mirrors the proven approach previously used in
the retired A/ production setup's poker_common.dataset), scoped to this
project directory so each hot-* instance keeps its own self-contained copy
of the benchmark corpus instead of sharing one cache across repos. Existing
per-date files are never re-fetched, so this is cheap to run daily.
"""
from __future__ import annotations

import json
import os
from pathlib import Path

import requests

API_BASE = os.getenv("POKER44_BENCHMARK_BASE_URL", "https://api.poker44.net/api/v1/benchmark").rstrip("/")
OUT_DIR = Path(os.getenv("POKER44_BENCHMARK_DIR", "hands_generator/evaluation_datas"))
RELEASE_LIMIT = int(os.getenv("POKER44_BENCHMARK_RELEASE_LIMIT", "60"))
PAGE_LIMIT = int(os.getenv("POKER44_BENCHMARK_CHUNK_PAGE_LIMIT", "24"))
TIMEOUT = float(os.getenv("POKER44_BENCHMARK_TIMEOUT", "45"))


def _get_json(url: str, params: dict | None = None) -> dict:
    response = requests.get(url, params=params, timeout=TIMEOUT)
    response.raise_for_status()
    return response.json()


def _unwrap_list(payload, keys):
    if isinstance(payload, list):
        return payload
    if not isinstance(payload, dict):
        return []
    data = payload.get("data", payload)
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        for key in keys:
            value = data.get(key)
            if isinstance(value, list):
                return value
    return []


def available_releases(limit: int = RELEASE_LIMIT) -> list[str]:
    payload = _get_json(f"{API_BASE}/releases", {"limit": limit})
    releases = _unwrap_list(payload, ("releases", "items", "data"))
    dates = [
        str(item.get("sourceDate"))
        for item in releases
        if isinstance(item, dict) and item.get("sourceDate")
    ]
    return sorted(set(dates))


def fetch_release(source_date: str) -> dict:
    chunks: list[dict] = []
    cursor: str | None = None
    while True:
        params: dict = {"sourceDate": source_date, "limit": PAGE_LIMIT}
        if cursor:
            params["cursor"] = cursor
        payload = _get_json(f"{API_BASE}/chunks", params)
        data = payload.get("data", payload) if isinstance(payload, dict) else {}
        page = _unwrap_list(payload, ("chunks", "items", "data"))
        chunks.extend(item for item in page if isinstance(item, dict))
        cursor = data.get("nextCursor") or data.get("cursor") if isinstance(data, dict) else None
        if not cursor:
            break
    return {"sourceDate": source_date, "chunks": chunks}


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    dates = available_releases()
    fetched = []
    for source_date in dates:
        target = OUT_DIR / f"training_benchmark_{source_date}.txt"
        if target.exists():
            continue
        release = fetch_release(source_date)
        if not release["chunks"]:
            continue
        target.write_text(json.dumps(release, separators=(",", ":")), encoding="utf-8")
        fetched.append(source_date)
    if fetched:
        print(f"Fetched {len(fetched)} new benchmark date(s): {fetched}")
    else:
        print("No new benchmark dates to fetch.")


if __name__ == "__main__":
    main()
