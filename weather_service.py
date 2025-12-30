import logging
import time
from typing import Optional, Dict, Any, Tuple
from datetime import datetime, timedelta
import requests

logger = logging.getLogger(__name__)

OPEN_METEO_API = "https://api.open-meteo.com/v1/forecast"
CACHE_TTL_SECONDS = 15 * 60  # 15 minutes

WMO_CODE_MAPPING = {
    # Code ciel dégagé
    0: {"icon": "sun", "description": "Ciel dégagé"},
    
    # Codes nuageux
    1: {"icon": "cloud-sun", "description": "Légèrement nuageux"},
    2: {"icon": "cloud-sun", "description": "Partiellement nuageux"},
    3: {"icon": "cloud", "description": "Nuageux"},
    45: {"icon": "cloud", "description": "Brouillard"},
    48: {"icon": "cloud", "description": "Brouillard givrant"},
    
    # Codes de pluie légère
    51: {"icon": "rain", "description": "Pluie légère"},
    53: {"icon": "rain", "description": "Pluie modérée"},
    55: {"icon": "rain", "description": "Pluie forte"},
    
    # Codes de pluie verglaçante
    61: {"icon": "rain", "description": "Pluie légère"},
    63: {"icon": "rain", "description": "Pluie modérée"},
    65: {"icon": "rain", "description": "Pluie forte"},
    
    # Codes de neige
    71: {"icon": "cloud", "description": "Neige légère"},
    73: {"icon": "cloud", "description": "Neige modérée"},
    75: {"icon": "cloud", "description": "Neige forte"},
    77: {"icon": "cloud", "description": "Grains de neige"},
    
    # Codes d'averse
    80: {"icon": "rain", "description": "Averse légère"},
    81: {"icon": "rain", "description": "Averse modérée"},
    82: {"icon": "rain", "description": "Averse forte"},
    
    # Codes d'orage
    85: {"icon": "rain", "description": "Averse de neige légère"},
    86: {"icon": "rain", "description": "Averse de neige forte"},
    
    # Codes d'orage avec pluie
    95: {"icon": "rain", "description": "Orage"},
    96: {"icon": "rain", "description": "Orage avec grêle légère"},
    99: {"icon": "rain", "description": "Orage avec grêle forte"},
}


class WeatherCache:
    """
    Système de cache simple pour les données météo.
    Stocke les coordonnées et les données avec un timestamp.
    """
    
    def __init__(self, ttl_seconds: int = CACHE_TTL_SECONDS):
        self.ttl_seconds = ttl_seconds
        self.cache: Dict[str, Dict[str, Any]] = {}
    
    def _make_key(self, lat: float, lon: float) -> str:
        """Crée une clé unique pour une paire de coordonnées."""
        return f"{lat:.4f},{lon:.4f}"
    
    def get(self, lat: float, lon: float) -> Optional[Dict[str, Any]]:
        """Récupère les données du cache si elles sont valides."""
        key = self._make_key(lat, lon)
        
        if key not in self.cache:
            return None
        
        entry = self.cache[key]
        age = time.time() - entry["timestamp"]
        
        if age > self.ttl_seconds:
            logger.debug(f"Cache expiré pour {key} (age={age:.0f}s)")
            del self.cache[key]
            return None
        
        logger.debug(f"Cache hit pour {key} (age={age:.0f}s)")
        return entry["data"]
    
    def set(self, lat: float, lon: float, data: Dict[str, Any]) -> None:
        """Stocke les données dans le cache avec un timestamp."""
        key = self._make_key(lat, lon)
        self.cache[key] = {
            "data": data,
            "timestamp": time.time()
        }
        logger.debug(f"Cache set pour {key}")
    
    def clear(self) -> None:
        """Vide le cache."""
        self.cache.clear()
        logger.info("Cache météo vidé")
    
    def get_stats(self) -> Dict[str, Any]:
        """Retourne les statistiques du cache."""
        return {
            "cached_locations": len(self.cache),
            "ttl_seconds": self.ttl_seconds,
        }


weather_cache = WeatherCache()


def wmo_code_to_icon(wmo_code: int, is_night: bool = False) -> Tuple[str, str]:
    """
    Convertit un code WMO en icône et description.
    
    Args:
        wmo_code: Code WMO (0-99)
        is_night: Si True, adapte l'icône pour la nuit
    
    Returns:
        Tuple (icon, description)
    """
    mapping = WMO_CODE_MAPPING.get(wmo_code, {"icon": "sun", "description": "Inconnu"})
    icon = mapping["icon"]
    
    if is_night and icon not in ["rain", "cloud"]:
        icon = "night"
    
    return icon, mapping["description"]


def is_night(weather_data: Dict[str, Any]) -> bool:
    """
    Détermine si c'est la nuit en fonction de l'heure du coucher de soleil.
    
    Args:
        weather_data: Données météo contenant les infos de sunset/sunrise
    
    Returns:
        True si c'est la nuit, False sinon
    """
    try:
        if "daily" not in weather_data:
            return False
        
        daily = weather_data["daily"]
        sunset = daily.get("sunset", [])[0]
        sunrise = daily.get("sunrise", [])[0]
        
        if not sunset or not sunrise:
            return False
        
        sunset_time = datetime.fromisoformat(sunset.replace("Z", "+00:00")).time()
        sunrise_time = datetime.fromisoformat(sunrise.replace("Z", "+00:00")).time()
        current_time = datetime.now().time()
        
        return current_time > sunset_time or current_time < sunrise_time
    except Exception as e:
        logger.warning(f"Erreur lors de la détermination du cycle jour/nuit: {e}")
        hour = datetime.now().hour
        return hour >= 20 or hour < 6


async def fetch_weather(
    lat: float,
    lon: float,
    temperature_unit: str = "celsius",
    use_cache: bool = True
) -> Optional[Dict[str, Any]]:
    """
    Récupère les données météo pour des coordonnées données.
    
    Args:
        lat: Latitude
        lon: Longitude
        temperature_unit: "celsius" ou "fahrenheit"
        use_cache: Si True, utilise le cache
    
    Returns:
        Dictionnaire avec temperature, weather_code, wind_speed, icon, description
        ou None en cas d'erreur
    """
    
    if not (-90 <= lat <= 90):
        logger.warning(f"Latitude invalide: {lat}")
        return None
    
    if not (-180 <= lon <= 180):
        logger.warning(f"Longitude invalide: {lon}")
        return None
    
    if use_cache:
        cached_data = weather_cache.get(lat, lon)
        if cached_data is not None:
            return cached_data
    
    try:
        params = {
            "latitude": lat,
            "longitude": lon,
            "current_weather": True,
            "daily": "sunrise,sunset",
            "temperature_2m_max": True,
            "temperature_2m_min": True,
            "temperature_unit": temperature_unit,
            "wind_speed_unit": "kmh",
            "timezone": "auto",
        }
        
        logger.info(f"Récupération de la météo pour ({lat}, {lon})")
        
        response = requests.get(
            OPEN_METEO_API,
            params=params,
            timeout=5
        )
        response.raise_for_status()
        
        data = response.json()
        
        current = data.get("current_weather", {})
        daily = data.get("daily", {})
        
        if not current:
            logger.warning(f"Aucune donnée météo pour ({lat}, {lon})")
            return None
        
        is_night_now = is_night(data)
        
        wmo_code = int(current.get("weather_code", 0))
        icon, description = wmo_code_to_icon(wmo_code, is_night_now)
        
        weather_result = {
            "temperature": round(current.get("temperature", 0), 1),
            "temperature_unit": data.get("current_weather_units", {}).get("temperature", "°C"),
            "weather_code": wmo_code,
            "weather_description": description,
            "wind_speed": round(current.get("wind_speed", 0), 1),
            "wind_direction": current.get("wind_direction", 0),
            "icon": icon,
            "is_night": is_night_now,
            "timestamp": datetime.now().isoformat(),
        }
        
        if daily and "temperature_2m_max" in daily and daily["temperature_2m_max"]:
            weather_result["temperature_max"] = round(daily["temperature_2m_max"][0], 1)
        if daily and "temperature_2m_min" in daily and daily["temperature_2m_min"]:
            weather_result["temperature_min"] = round(daily["temperature_2m_min"][0], 1)
        
        if use_cache:
            weather_cache.set(lat, lon, weather_result)
        
        logger.info(f"Météo récupérée pour ({lat}, {lon}): {description}, {weather_result['temperature']}°")
        return weather_result
    
    except requests.Timeout:
        logger.error(f"Timeout lors de l'appel API Open-Meteo pour ({lat}, {lon})")
        return None
    except requests.ConnectionError as e:
        logger.error(f"Erreur de connexion avec Open-Meteo: {e}")
        return None
    except requests.HTTPError as e:
        logger.error(f"Erreur HTTP lors de l'appel Open-Meteo: {e}")
        return None
    except Exception as e:
        logger.error(f"Erreur inattendue lors de la récupération de la météo: {e}")
        return None


def fetch_weather_sync(
    lat: float,
    lon: float,
    temperature_unit: str = "celsius",
    use_cache: bool = True
) -> Optional[Dict[str, Any]]:
    """
    Version synchrone de fetch_weather pour Flask.
    """
    import asyncio
    
    try:
        loop = asyncio.get_event_loop()
    except RuntimeError:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
    
    return loop.run_until_complete(
        fetch_weather(lat, lon, temperature_unit, use_cache)
    )


if __name__ == "__main__":
    import asyncio
    import json
    
    logging.basicConfig(level=logging.INFO)
    
    result = asyncio.run(fetch_weather(48.8566, 2.3522))
    if result:
        print(json.dumps(result, indent=2, ensure_ascii=False))
    else:
        print("Erreur lors de la récupération de la météo")
