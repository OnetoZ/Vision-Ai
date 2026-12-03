import logging
from bs4 import BeautifulSoup
from ai_client import generate_json_with_gemini

logger = logging.getLogger(__name__)


def extract_company_intelligence(html: str, source_url: str) -> dict:
    """
    Extract structured company intelligence using Gemini from raw HTML/text.
    Returns a dictionary containing Company Profile, Services, Solutions, and Products.
    """
    if not html or not html.strip():
        return {}

    try:
        soup = BeautifulSoup(html, "lxml")
        for tag in soup(["script", "style", "noscript", "svg"]):
            tag.extract()

        text = soup.get_text(separator=" ", strip=True)
        text = text[:28000]
        if len(text) < 50:
            return {}

        prompt = f"""
You are a business intelligence analyst. Analyze the following REAL website text from {source_url}
and construct an accurate structured JSON profile. Do NOT invent fake products, fake prices, or fake details.
Only include products, services, and solutions explicitly supported by the text. If absent, use empty lists [].

Return ONLY valid JSON matching this schema:
{{
  "brand_name": "String or null",
  "legal_name": "String or null",
  "industry": "String or null",
  "business_type": "String (e.g., B2B SaaS, Agency, E-commerce) or null",
  "country": "String or null",
  "primary_market": "String or null",
  "description": "String or null",
  "tagline": "String or null",
  "value_proposition": "String or null",
  "business_model": "String or null",
  "target_customers": ["String"],
  "target_industries": ["String"],
  "primary_problems_solved": ["String"],
  "business_categories": ["String"],
  "products": [
    {{
       "name": "String",
       "category": "String",
       "description": "String",
       "price": "String or null",
       "currency": "String or null",
       "features": ["String"],
       "benefits": ["String"]
    }}
  ],
  "services": [
    {{
       "name": "String",
       "description": "String",
       "target_customer": "String",
       "features": ["String"]
    }}
  ],
  "solutions": [
    {{
       "name": "String",
       "problem_solved": "String",
       "target_industry": "String",
       "features": ["String"]
    }}
  ]
}}

TEXT TO ANALYZE:
{text}
"""
        data, model_used = generate_json_with_gemini(prompt)
        if not isinstance(data, dict):
            return {}
        data["source_url"] = source_url
        data["_model"] = model_used
        return data

    except Exception as e:
        logger.error(f"Failed to extract intelligence: {e}")
        return {}
