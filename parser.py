import asyncio
import csv
import html as html_lib
import json
import os
import re
from typing import Any
from urllib.parse import parse_qs, unquote, urljoin, urlparse, urlunparse

from playwright.async_api import Locator, Page, async_playwright


YANDEX_BASE_URL = "https://yandex.ru"
SEARCH_URL = (
    "https://yandex.ru/maps/9/lipetsk/"
    "?text=%D0%B2%D0%B5%D0%BB%D0%BE%D0%BF%D0%B0%D1%80%D0%BA%D0%BE%D0%B2%D0%BA%D0%B0"
)

OUTPUT_FILE = "lipetsk_bicycle_parking.csv"
MAX_SCROLLS = 180
SCROLL_PAUSE_MS = 700
SCROLL_STEP_PIXELS = 1100
NO_NEW_RESULTS_LIMIT = 14
PAGE_LOAD_TIMEOUT_MS = 60000
DEFAULT_TIMEOUT_MS = 10000
FETCH_DETAILS = os.getenv("FETCH_DETAILS", "0").lower() in {"1", "true", "yes"}
DETAIL_PAGE_TIMEOUT_SECONDS = 8
DETAIL_PAGE_PAUSE_MS = 800
COORDINATE_EXTRACT_ATTEMPTS = 2
HEADLESS = os.getenv("HEADLESS", "0").lower() in {"1", "true", "yes"}

LIPETSK_LATITUDE_RANGE = (52.45, 52.75)
LIPETSK_LONGITUDE_RANGE = (39.35, 39.85)

CARD_SELECTOR = (
    ".search-snippet-view, "
    ".search-business-snippet-view, "
    "[class*='search-snippet-view']"
)

TITLE_SELECTORS = [
    ".search-business-snippet-view__title",
    ".search-snippet-view__title",
    "[class*='snippet-view__title']",
]

ADDRESS_SELECTORS = [
    ".search-business-snippet-view__address",
    ".search-snippet-view__address",
    "[class*='snippet-view__address']",
]

LINK_SELECTORS = [
    "a.search-business-snippet-view__link-overlay",
    "a.search-snippet-view__link-overlay",
    ".search-business-snippet-view__title a",
    ".search-snippet-view__title a",
    "a[href*='/maps/org/']",
    "a[href*='/org/']",
]


def clean_text(value: str | None) -> str:
    if value is None:
        return ""

    return " ".join(value.split())


def to_float(value: Any) -> float | None:
    if value is None or isinstance(value, bool):
        return None

    if isinstance(value, int | float):
        return float(value)

    text = str(value).strip().replace(",", ".")

    if not re.fullmatch(r"-?\d+(?:\.\d+)?", text):
        return None

    return float(text)


def format_coordinate(value: float) -> str:
    return f"{value:.7f}".rstrip("0").rstrip(".")


def is_lipetsk_coordinate(latitude: float, longitude: float) -> bool:
    return (
        LIPETSK_LATITUDE_RANGE[0] <= latitude <= LIPETSK_LATITUDE_RANGE[1]
        and LIPETSK_LONGITUDE_RANGE[0]
        <= longitude
        <= LIPETSK_LONGITUDE_RANGE[1]
    )


def normalize_coordinate_pair(
    first: Any,
    second: Any,
    preferred_order: str = "lon_lat",
) -> tuple[str, str]:
    first_value = to_float(first)
    second_value = to_float(second)

    if first_value is None or second_value is None:
        return "", ""

    if (
        preferred_order == "lat_lon"
        and is_lipetsk_coordinate(first_value, second_value)
    ):
        return format_coordinate(first_value), format_coordinate(second_value)

    if (
        preferred_order == "lon_lat"
        and is_lipetsk_coordinate(second_value, first_value)
    ):
        return format_coordinate(second_value), format_coordinate(first_value)

    if is_lipetsk_coordinate(first_value, second_value):
        return format_coordinate(first_value), format_coordinate(second_value)

    if is_lipetsk_coordinate(second_value, first_value):
        return format_coordinate(second_value), format_coordinate(first_value)

    return "", ""


def extract_coordinates(url_or_text: str) -> tuple[str, str]:
    if not url_or_text:
        return "", ""

    text = html_lib.unescape(unquote(url_or_text))
    parsed = urlparse(text)
    sources = [
        parsed.query,
        parsed.fragment.lstrip("?"),
        text,
    ]

    for source in sources:
        query = parse_qs(source)

        for latitude_key in ("lat", "latitude"):
            for longitude_key in ("lon", "lng", "longitude"):
                latitudes = query.get(latitude_key)
                longitudes = query.get(longitude_key)

                if latitudes and longitudes:
                    coordinates = normalize_coordinate_pair(
                        latitudes[0],
                        longitudes[0],
                        preferred_order="lat_lon",
                    )

                    if coordinates != ("", ""):
                        return coordinates

        for parameter in ("ll", "sll", "coordinates"):
            values = query.get(parameter)

            if not values:
                continue

            parts = values[0].split(",")

            if len(parts) == 2:
                coordinates = normalize_coordinate_pair(
                    parts[0],
                    parts[1],
                    preferred_order="lon_lat",
                )

                if coordinates != ("", ""):
                    return coordinates

    for match in re.finditer(
        r"(?:ll|sll|coordinates)=(-?\d+(?:[\.,]\d+)?),(-?\d+(?:[\.,]\d+)?)",
        text,
    ):
        coordinates = normalize_coordinate_pair(
            match.group(1),
            match.group(2),
            preferred_order="lon_lat",
        )

        if coordinates != ("", ""):
            return coordinates

    return "", ""


def extract_coordinates_from_json_pair(value: Any) -> tuple[str, str]:
    if isinstance(value, str):
        parts = [part.strip() for part in value.split(",")]

        if len(parts) == 2:
            return normalize_coordinate_pair(
                parts[0],
                parts[1],
                preferred_order="lon_lat",
            )

        return extract_coordinates(value)

    if isinstance(value, list | tuple) and len(value) >= 2:
        return normalize_coordinate_pair(
            value[0],
            value[1],
            preferred_order="lon_lat",
        )

    if isinstance(value, dict):
        return extract_coordinates_from_json_value(value)

    return "", ""


def extract_coordinates_from_json_value(value: Any) -> tuple[str, str]:
    if isinstance(value, dict):
        for latitude_key in ("latitude", "lat"):
            for longitude_key in ("longitude", "lon", "lng"):
                if latitude_key in value and longitude_key in value:
                    coordinates = normalize_coordinate_pair(
                        value[latitude_key],
                        value[longitude_key],
                        preferred_order="lat_lon",
                    )

                    if coordinates != ("", ""):
                        return coordinates

        for key in ("coordinates", "coord", "coords", "point", "center", "ll"):
            if key not in value:
                continue

            coordinates = extract_coordinates_from_json_pair(value[key])

            if coordinates != ("", ""):
                return coordinates

        for child in value.values():
            coordinates = extract_coordinates_from_json_value(child)

            if coordinates != ("", ""):
                return coordinates

    if isinstance(value, list | tuple):
        coordinates = extract_coordinates_from_json_pair(value)

        if coordinates != ("", ""):
            return coordinates

        for child in value:
            coordinates = extract_coordinates_from_json_value(child)

            if coordinates != ("", ""):
                return coordinates

    if isinstance(value, str):
        return extract_coordinates(value)

    return "", ""


def extract_coordinates_from_html(content: str) -> tuple[str, str]:
    texts = [
        html_lib.unescape(content),
        unquote(html_lib.unescape(content)),
    ]

    coordinate_pair_pattern = (
        r'"coordinates"\s*:\s*\[\s*'
        r'(-?\d+(?:[\.,]\d+)?)\s*,\s*'
        r'(-?\d+(?:[\.,]\d+)?)'
    )
    longitude_first_pattern = (
        r'"(?:longitude|lon|lng)"\s*:\s*"?(-?\d+(?:[\.,]\d+)?)"?'
        r'[^{}\[\]]{0,240}'
        r'"(?:latitude|lat)"\s*:\s*"?(-?\d+(?:[\.,]\d+)?)"?'
    )
    latitude_first_pattern = (
        r'"(?:latitude|lat)"\s*:\s*"?(-?\d+(?:[\.,]\d+)?)"?'
        r'[^{}\[\]]{0,240}'
        r'"(?:longitude|lon|lng)"\s*:\s*"?(-?\d+(?:[\.,]\d+)?)"?'
    )

    for text in texts:
        for match in re.finditer(coordinate_pair_pattern, text):
            coordinates = normalize_coordinate_pair(
                match.group(1),
                match.group(2),
                preferred_order="lon_lat",
            )

            if coordinates != ("", ""):
                return coordinates

        for match in re.finditer(longitude_first_pattern, text):
            coordinates = normalize_coordinate_pair(
                match.group(1),
                match.group(2),
                preferred_order="lon_lat",
            )

            if coordinates != ("", ""):
                return coordinates

        for match in re.finditer(latitude_first_pattern, text):
            coordinates = normalize_coordinate_pair(
                match.group(1),
                match.group(2),
                preferred_order="lat_lon",
            )

            if coordinates != ("", ""):
                return coordinates

    return "", ""


async def first_text(card: Locator, selectors: list[str]) -> str:
    for selector in selectors:
        element = card.locator(selector).first

        try:
            if await element.count() > 0:
                text = clean_text(await element.inner_text(timeout=1500))

                if text:
                    return text
        except Exception:
            continue

    return ""


async def first_attribute(
    card: Locator,
    selectors: list[str],
    attribute: str,
) -> str:
    for selector in selectors:
        element = card.locator(selector).first

        try:
            if await element.count() > 0:
                value = await element.get_attribute(attribute, timeout=1500)

                if value:
                    return value
        except Exception:
            continue

    return ""


def normalize_org_url(url: str) -> tuple[str, str]:
    if not url:
        return "", ""

    absolute = urljoin(YANDEX_BASE_URL, html_lib.unescape(url))
    parsed = urlparse(absolute)

    if "/maps/org/" not in parsed.path:
        return "", ""

    path = re.sub(
        r"/(?:gallery|photos|reviews|features|inside|menu|prices)/?$",
        "/",
        parsed.path,
    )
    source_url = urlunparse(
        (parsed.scheme, parsed.netloc, path, "", parsed.query, parsed.fragment)
    )
    canonical_url = urlunparse((parsed.scheme, parsed.netloc, path, "", "", ""))

    return source_url, canonical_url


async def find_results_container(page: Page) -> Locator:
    selectors = [
        ".search-list-view__list",
        ".scroll__container",
        "[class*='search-list-view'] [class*='scroll']",
        "[class*='search-list-view']",
    ]

    for selector in selectors:
        container = page.locator(selector).first

        try:
            if await container.count() > 0:
                return container
        except Exception:
            continue

    raise RuntimeError("Could not find the search results panel.")


async def scroll_results(page: Page, container: Locator) -> list[dict[str, str]]:
    results: list[dict[str, str]] = []
    seen_urls: set[str] = set()
    no_new_results_count = 0

    for scroll_index in range(MAX_SCROLLS):
        added_count = await collect_visible_search_results(page, results, seen_urls)

        if added_count > 0:
            no_new_results_count = 0
            print(
                f"Scroll {scroll_index + 1}: +{added_count}, total {len(results)}",
                flush=True,
            )
        else:
            no_new_results_count += 1

        await scroll_results_once(page, container)

        if no_new_results_count >= NO_NEW_RESULTS_LIMIT:
            print(
                "No new organizations after several scrolls, stopping.",
                flush=True,
            )
            break

        await page.wait_for_timeout(SCROLL_PAUSE_MS)

    await collect_visible_search_results(page, results, seen_urls)

    return results


async def scroll_results_once(page: Page, container: Locator) -> dict[str, Any]:
    try:
        await container.hover(timeout=DEFAULT_TIMEOUT_MS)
    except Exception:
        pass

    try:
        state = await container.evaluate(
            """
            (element, step) => {
                const candidates = [
                    element,
                    ...Array.from(element.querySelectorAll("*")),
                    document.scrollingElement,
                ].filter(Boolean);
                const scrollables = candidates
                    .filter(node => node.scrollHeight > node.clientHeight + 20)
                    .sort((a, b) => {
                        const aRange = a.scrollHeight - a.clientHeight;
                        const bRange = b.scrollHeight - b.clientHeight;
                        return bRange - aRange;
                    });
                const target = scrollables[0] || element;
                const before = target.scrollTop;
                const max = Math.max(0, target.scrollHeight - target.clientHeight);
                target.scrollTop = Math.min(max, before + step);
                const after = target.scrollTop;

                return {
                    before,
                    after,
                    max,
                    moved: after !== before,
                    at_bottom: max === 0 || after >= max - 5,
                };
            }
            """,
            SCROLL_STEP_PIXELS,
        )
    except Exception:
        state = {"moved": False, "at_bottom": False}

    await page.mouse.wheel(0, SCROLL_STEP_PIXELS)

    return state


async def extract_coordinates_from_page(page: Page) -> tuple[str, str]:
    for attempt in range(COORDINATE_EXTRACT_ATTEMPTS):
        coordinates = extract_coordinates(page.url)

        if coordinates != ("", ""):
            return coordinates

        attributes = await page.locator(
            "link[rel='canonical'], "
            "meta[property='og:url'], "
            "meta[property='og:image'], "
            "meta[name='twitter:image'], "
            "a[href*='ll='], "
            "a[href*='coordinates=']"
        ).evaluate_all(
            """
            nodes => nodes
                .map(node => node.href || node.content ||
                    node.getAttribute('href') || node.getAttribute('content'))
                .filter(Boolean)
            """
        )

        for attribute in attributes:
            coordinates = extract_coordinates(str(attribute))

            if coordinates != ("", ""):
                return coordinates

        json_scripts = await page.locator(
            "script[type='application/ld+json']"
        ).evaluate_all("nodes => nodes.map(node => node.textContent || '')")

        for script in json_scripts:
            try:
                data = json.loads(script)
            except json.JSONDecodeError:
                continue

            coordinates = extract_coordinates_from_json_value(data)

            if coordinates != ("", ""):
                return coordinates

        if attempt == COORDINATE_EXTRACT_ATTEMPTS - 1:
            coordinates = extract_coordinates_from_html(await page.content())

            if coordinates != ("", ""):
                return coordinates

        await page.wait_for_timeout(500)

    return "", ""


async def collect_visible_search_results(
    page: Page,
    results: list[dict[str, str]],
    seen_urls: set[str],
) -> int:
    added_count = 0
    cards = page.locator(CARD_SELECTOR)
    cards_count = await cards.count()

    for index in range(cards_count):
        cards = page.locator(CARD_SELECTOR)

        if index >= await cards.count():
            break

        card = cards.nth(index)

        try:
            await card.scroll_into_view_if_needed(timeout=DEFAULT_TIMEOUT_MS)
            await page.wait_for_timeout(100)

            raw_url = await first_attribute(card, LINK_SELECTORS, "href")
            source_url, canonical_url = normalize_org_url(raw_url)

            if not canonical_url or canonical_url in seen_urls:
                continue

            name = await first_text(card, TITLE_SELECTORS) or "Bicycle parking"
            address = await first_text(card, ADDRESS_SELECTORS)
            card_html = await card.evaluate(
                "node => node.outerHTML",
                timeout=DEFAULT_TIMEOUT_MS,
            )
            latitude, longitude = extract_coordinates(raw_url)

            if not latitude or not longitude:
                latitude, longitude = extract_coordinates_from_html(card_html)

            seen_urls.add(canonical_url)
            results.append(
                {
                    "name": name,
                    "address": address,
                    "latitude": latitude,
                    "longitude": longitude,
                    "url": source_url,
                    "_canonical_url": canonical_url,
                }
            )
            added_count += 1

        except Exception as error:
            print(f"Skip card {index + 1}: {error}")

    return added_count


async def parse_cards(
    page: Page,
    collected_results: list[dict[str, str]],
) -> list[dict[str, str]]:
    parsed_results = []
    total = len(collected_results)

    print(f"Collected organization links: {total}")

    for index, parking in enumerate(collected_results, start=1):
        try:
            coordinates = (parking["latitude"], parking["longitude"])

            if coordinates == ("", "") and FETCH_DETAILS:
                coordinates = await asyncio.wait_for(
                    fetch_detail_coordinates(page, parking["url"]),
                    timeout=DETAIL_PAGE_TIMEOUT_SECONDS,
                )

            latitude, longitude = coordinates
            result = {
                "name": parking["name"],
                "address": parking["address"],
                "latitude": latitude,
                "longitude": longitude,
                "url": parking["_canonical_url"],
            }
            parsed_results.append(result)

            if coordinates == ("", ""):
                print(
                    f"[{index}/{total}] No coordinates: "
                    f"{parking['name']} | {parking['_canonical_url']}",
                    flush=True,
                )
            else:
                print(
                    f"[{index}/{total}] {parking['name']}: "
                    f"{latitude}, {longitude}",
                    flush=True,
                )

        except Exception as error:
            parsed_results.append(
                {
                    "name": parking["name"],
                    "address": parking["address"],
                    "latitude": "",
                    "longitude": "",
                    "url": parking["_canonical_url"],
                }
            )
            print(
                f"[{index}/{total}] Error: {parking['name']} | "
                f"{parking['_canonical_url']} | {error}",
                flush=True,
            )

    return parsed_results


async def fetch_detail_coordinates(
    page: Page,
    url: str,
) -> tuple[str, str]:
    await page.goto(
        url,
        wait_until="domcontentloaded",
        timeout=PAGE_LOAD_TIMEOUT_MS,
    )
    await page.wait_for_timeout(DETAIL_PAGE_PAUSE_MS)

    if "showcaptcha" in page.url.lower():
        raise RuntimeError("Yandex returned CAPTCHA.")

    return await extract_coordinates_from_page(page)


def save_to_csv(results: list[dict[str, str]]) -> None:
    columns = [
        "name",
        "address",
        "latitude",
        "longitude",
        "url",
    ]

    with open(
        OUTPUT_FILE,
        "w",
        newline="",
        encoding="utf-8-sig",
    ) as file:
        writer = csv.DictWriter(file, fieldnames=columns, delimiter=";")
        writer.writeheader()
        writer.writerows(results)


async def main() -> None:
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=HEADLESS)
        context = await browser.new_context(
            locale="ru-RU",
            viewport={
                "width": 1400,
                "height": 900,
            },
        )
        page = await context.new_page()
        page.set_default_timeout(DEFAULT_TIMEOUT_MS)

        try:
            print("Opening Yandex Maps...")
            await page.goto(
                SEARCH_URL,
                wait_until="domcontentloaded",
                timeout=PAGE_LOAD_TIMEOUT_MS,
            )
            await page.wait_for_timeout(5000)

            if "showcaptcha" in page.url.lower():
                raise RuntimeError(
                    "Yandex returned CAPTCHA. Complete it manually and "
                    "restart the script."
                )

            await page.wait_for_selector(CARD_SELECTOR, timeout=DEFAULT_TIMEOUT_MS)
            container = await find_results_container(page)

            print("Scrolling and collecting search results...")
            collected_results = await scroll_results(page, container)

            print("Parsing organizations...")
            results = await parse_cards(page, collected_results)
            save_to_csv(results)

            found_coordinates = sum(
                1 for result in results if result["latitude"] and result["longitude"]
            )

            print(f"Rows saved: {len(results)}")
            print(f"Rows with coordinates: {found_coordinates}")
            print(f"Saved to: {OUTPUT_FILE}")

        finally:
            await context.close()
            await browser.close()


if __name__ == "__main__":
    asyncio.run(main())
