import logging
from bs4 import BeautifulSoup
from ai_client import generate_json_with_gemini

logger = logging.getLogger(__name__)


def extract_pricing_data(html: str) -> list[dict]:
    """Extract REAL pricing plans from raw HTML/text using Gemini. Never invents fake prices."""
    if not html or not html.strip():
        return []

    try:
        soup = BeautifulSoup(html, "lxml")
        for tag in soup(["script", "style", "noscript", "svg"]):
            tag.extract()
        text = soup.get_text(separator=" ", strip=True)[:15000]
        if len(text) < 40:
            return []

        prompt = f"""
Extract ONLY actual pricing plans explicitly mentioned in the website text below.
Do NOT guess or invent prices. If there are NO pricing plans mentioned in the text, return an empty JSON array: [].

Respond ONLY with a valid JSON array of objects. Each object must have:
- "plan_name": string
- "price": number or null (numeric value only; null if Contact Sales / Custom)
- "currency": string (e.g. "₹", "$", "€", "USD", "INR", or "")
- "billing_period": string (e.g. "monthly", "annual", "one-time", "custom")
- "features": ["string"]
- "limits": ["string"]
- "target_customer": string or null
- "cta": string or null
- "pricing_type": string ("public", "contact_sales", or "not_public")

Text to analyze:
{text}
"""
        prices, _ = generate_json_with_gemini(prompt)
        if isinstance(prices, dict):
            prices = prices.get("plans", [prices]) if "plans" in prices else [prices]
        if not isinstance(prices, list):
            return []
        return [p for p in prices if isinstance(p, dict) and p.get("plan_name")]
    except Exception as e:
        logger.error(f"Gemini pricing extraction failed: {e}")
        return []
