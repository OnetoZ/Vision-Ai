"""sitemap.xml parser with sensible depth and index limits for fast route discovery."""
import httpx
from bs4 import BeautifulSoup
from crawler.url_utils import normalize_url


class SitemapParser:
    """Discover and parse sitemap.xml files."""

    def __init__(self, max_urls: int = 100, max_sitemaps: int = 4):
        self.urls: list[str] = []
        self.found: bool = False
        self.max_urls = max_urls
        self.max_sitemaps = max_sitemaps
        self._sitemaps_fetched = 0

    async def fetch(self, sitemap_urls: list[str], client: httpx.AsyncClient) -> None:
        """Fetch and parse sitemap(s)."""
        for url in sitemap_urls:
            if len(self.urls) >= self.max_urls or self._sitemaps_fetched >= self.max_sitemaps:
                break
            await self._fetch_single(url, client, depth=0)

    async def _fetch_single(self, url: str, client: httpx.AsyncClient, depth: int) -> None:
        """Fetch a single sitemap, handling sitemap indexes recursively with caps."""
        if depth > 2 or len(self.urls) >= self.max_urls or self._sitemaps_fetched >= self.max_sitemaps:
            return
        self._sitemaps_fetched += 1
        try:
            resp = await client.get(url, timeout=6.0, follow_redirects=True)
            if resp.status_code != 200:
                return
            self.found = True
            soup = BeautifulSoup(resp.text, "lxml-xml")

            sitemap_tags = soup.find_all("sitemap")
            if sitemap_tags:
                # Prioritize pricing/product sub-sitemaps if present
                locs = []
                for st in sitemap_tags:
                    loc = st.find("loc")
                    if loc and loc.text:
                        locs.append(loc.text.strip())
                locs.sort(key=lambda u: 0 if any(k in u.lower() for k in ("pricing", "product", "page", "main", "core")) else 1)
                for sub_url in locs:
                    if len(self.urls) >= self.max_urls or self._sitemaps_fetched >= self.max_sitemaps:
                        break
                    await self._fetch_single(sub_url, client, depth + 1)
                return

            url_tags = soup.find_all("url")
            for url_tag in url_tags:
                if len(self.urls) >= self.max_urls:
                    break
                loc = url_tag.find("loc")
                if loc and loc.text:
                    normalized = normalize_url(loc.text.strip())
                    if normalized not in self.urls:
                        self.urls.append(normalized)

        except Exception:
            pass
