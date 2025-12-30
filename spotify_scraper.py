import asyncio
import logging
import re
from typing import Optional, Dict
from datetime import datetime, timedelta
from functools import wraps
import json

from playwright.async_api import async_playwright, TimeoutError as PlaywrightTimeoutError

logger = logging.getLogger(__name__)

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36",
]


class SpotifyBannerCache:
    """
    Cache simple avec TTL (Time To Live) pour les bannières d'artistes.
    
    Attributs:
        ttl_seconds: Durée de vie du cache en secondes (par défaut 7 jours)
        cache: Dictionnaire stockant {artist_id: {'url': str, 'timestamp': datetime}}
    """
    
    def __init__(self, ttl_seconds: int = 7 * 24 * 3600):
        self.ttl_seconds = ttl_seconds
        self.cache: Dict[str, dict] = {}
        self.stats = {"hits": 0, "misses": 0}
    
    def get(self, artist_id: str) -> Optional[str]:
        """
        Récupère l'URL de la bannière du cache si elle est encore valide.
        
        Returns:
            L'URL de la bannière ou None si expiré/introuvable.
        """
        if artist_id not in self.cache:
            self.stats["misses"] += 1
            return None
        
        entry = self.cache[artist_id]
        age = (datetime.now() - entry["timestamp"]).total_seconds()
        
        if age > self.ttl_seconds:
            logger.debug(f"Cache expiré pour artist_id={artist_id} (age={age}s)")
            del self.cache[artist_id]
            self.stats["misses"] += 1
            return None
        
        self.stats["hits"] += 1
        logger.debug(f"Cache hit pour artist_id={artist_id}")
        return entry["url"]
    
    def set(self, artist_id: str, url: str) -> None:
        """Ajoute ou met à jour une entrée dans le cache."""
        self.cache[artist_id] = {
            "url": url,
            "timestamp": datetime.now()
        }
        logger.debug(f"Cache set pour artist_id={artist_id}")
    
    def clear(self) -> None:
        """Vide complètement le cache."""
        self.cache.clear()
        logger.info("Cache vidé")
    
    def get_stats(self) -> dict:
        """Retourne les statistiques du cache."""
        total = self.stats["hits"] + self.stats["misses"]
        hit_rate = (self.stats["hits"] / total * 100) if total > 0 else 0
        return {
            "hits": self.stats["hits"],
            "misses": self.stats["misses"],
            "hit_rate": f"{hit_rate:.1f}%",
            "cached_artists": len(self.cache)
        }

banner_cache = SpotifyBannerCache(ttl_seconds=7 * 24 * 3600)


async def get_artist_banner(
    artist_id: str,
    use_cache: bool = True,
    timeout: int = 15000 
) -> Optional[str]:
    
    if use_cache:
        cached_url = banner_cache.get(artist_id)
        if cached_url is not None:
            return cached_url
    
    if not artist_id or not isinstance(artist_id, str):
        logger.warning(f"artist_id invalide: {artist_id}")
        return None
    
    url = f"https://open.spotify.com/artist/{artist_id}"
    logger.info(f"Scraping bannière pour {url}")
    
    browser = None
    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(
                headless=True,
                args=[
                    "--no-sandbox",
                    "--disable-setuid-sandbox",
                    "--disable-gpu",
                    "--disable-dev-shm-usage",
                ]
            )
            
            context = await browser.new_context(
                user_agent=USER_AGENTS[0],
                extra_http_headers={
                    "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
                    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
                    "Referer": "https://open.spotify.com/",
                },
                viewport={"width": 1920, "height": 1080}
            )
            
            page = await context.new_page()
            
            await page.route("**/*.png", lambda route: route.abort())
            await page.route("**/*.jpg", lambda route: route.abort())
            await page.route("**/*.jpeg", lambda route: route.abort())
            await page.route("**/*.gif", lambda route: route.abort())
            await page.route("**/*.webp", lambda route: route.abort())
            await page.route("**/*.woff*", lambda route: route.abort())
            await page.route("**/*.ttf", lambda route: route.abort())
            await page.route("**/*.eot", lambda route: route.abort())
            await page.route("**/*.otf", lambda route: route.abort())
            await page.route("**/*analytics*", lambda route: route.abort())
            await page.route("**/*google*", lambda route: route.abort())
            await page.route("**/*tracking*", lambda route: route.abort())
            
            try:
                await page.goto(url, wait_until="domcontentloaded", timeout=timeout)
            except PlaywrightTimeoutError:
                logger.warning(f"Timeout lors du chargement de {url}")
                return None
            
            try:
                background_element = page.locator('[data-testid="background-image"]')
                await background_element.wait_for(timeout=timeout)
            except PlaywrightTimeoutError:
                logger.warning(f"Élément background-image non trouvé pour {artist_id}")
                await context.close()
                return None
            
            style = await background_element.get_attribute("style")
            
            if not style:
                logger.warning(f"Pas de style trouvé pour {artist_id}")
                await context.close()
                return None
            
            banner_url = extract_background_image_url(style)
            
            await context.close()
            
            if banner_url:
                if use_cache:
                    banner_cache.set(artist_id, banner_url)
                logger.info(f"Bannière trouvée pour {artist_id}: {banner_url[:60]}...")
                return banner_url
            else:
                logger.warning(f"Impossible de parser l'URL pour {artist_id}")
                return None
    
    except Exception as e:
        logger.error(f"Erreur lors du scraping de {artist_id}: {type(e).__name__} - {str(e)}")
        return None
    
    finally:
        if browser:
            try:
                await browser.close()
            except Exception as e:
                logger.error(f"Erreur lors de la fermeture du navigateur: {e}")


def extract_background_image_url(style: str) -> Optional[str]:
    """
    Extrait l'URL du background-image depuis une chaîne de style CSS.
    
    Args:
        style: Chaîne de style CSS (ex: "background-image: url('https://...');")
    
    Returns:
        L'URL extraite ou None si non trouvée.
    """
    if not style:
        return None
    
    # regex pour extraire l'url
    pattern = r"background-image\s*:\s*url\(['\"]?([^'\")\n]+)['\"]?\)"
    match = re.search(pattern, style)
    
    if match:
        return match.group(1).strip()
    
    return None


def sync_wrapper(async_func):
    """
    Décorateur pour utiliser des fonctions async de manière synchrone.
    Utile si vous voulez l'appeler depuis Flask sans asyncio.
    
    Exemple:
        @sync_wrapper
        async def ma_fonction():
            ...
        
        resultat = ma_fonction()  # Appel synchrone
    """
    @wraps(async_func)
    def wrapper(*args, **kwargs):
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                return loop.run_until_complete(async_func(*args, **kwargs))
            finally:
                loop.close()
        else:
            return asyncio.create_task(async_func(*args, **kwargs))
    
    return wrapper


@sync_wrapper
async def get_artist_banner_sync(artist_id: str) -> Optional[str]:
    return await get_artist_banner(artist_id)


if __name__ == "__main__":
    import sys
    
    logging.basicConfig(
        level=logging.DEBUG,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    
    if len(sys.argv) > 1:
        artist_id = sys.argv[1]
        print(f"\n🎵 Scraping bannière pour artist_id: {artist_id}")
        
        banner_url = asyncio.run(get_artist_banner(artist_id))
        print(f"✅ Bannière: {banner_url}\n")
        
        stats = banner_cache.get_stats()
        print(f"📊 Cache stats: {json.dumps(stats, indent=2)}\n")
    else:
        print("Usage: python spotify_scraper.py <artist_id>")
        print("Exemple: python spotify_scraper.py 4NHkGGqwCmzHTuyBPOVX7p")
