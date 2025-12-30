import os
import logging
from flask import Flask, jsonify, redirect, request, send_from_directory
from flask_cors import CORS
from spotipy import Spotify
from spotipy.oauth2 import SpotifyOAuth
from dotenv import load_dotenv
from spotify_scraper import get_artist_banner_sync, banner_cache
from weather_service import fetch_weather_sync, weather_cache

load_dotenv()

logging.basicConfig(
    level=os.getenv('LOG_LEVEL', 'INFO'),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

client_id = os.getenv('SPOTIFY_CLIENT_ID')
client_secret = os.getenv('SPOTIFY_CLIENT_SECRET')
redirect_uri = os.getenv('SPOTIFY_REDIRECT_URI', 'http://127.0.0.1:5000/callback')
secret_key = os.getenv('FLASK_SECRET_KEY')

if not client_id or not client_secret:
    raise ValueError("Les variables d'environnement SPOTIFY_CLIENT_ID et SPOTIFY_CLIENT_SECRET doivent être définies.")

if not secret_key:
    secret_key = 'dev-secret-key-not-used-in-this-app'

cache_path = os.path.join(os.path.dirname(__file__), '.cache')

sp_oauth = SpotifyOAuth(
    client_id=client_id,
    client_secret=client_secret,
    redirect_uri=redirect_uri,
    scope="user-read-currently-playing",
    show_dialog=True,
    cache_path=cache_path
)

app = Flask(__name__, static_folder='dist', static_url_path='/')
app.secret_key = secret_key
CORS(app)

@app.route('/')
def index():
    token_info = sp_oauth.get_cached_token()
    if not token_info:
        auth_url = sp_oauth.get_authorize_url()
        return redirect(auth_url)
    
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/callback')
def callback():
    try:
        code = request.args.get('code')
        if not code:
            logger.error("Callback appelé sans code d'autorisation")
            return jsonify({"error": "Authorization code missing"}), 400
        
        sp_oauth.get_access_token(code)
        logger.info("Token Spotify obtenu avec succès")
        return redirect('/')
    except Exception as e:
        logger.error(f"Erreur lors de l'obtention du token: {str(e)}")
        return jsonify({"error": "Failed to get access token"}), 500

@app.route('/data')
def get_data():
    try:
        token_info = sp_oauth.get_cached_token()
        if not token_info:
            logger.warning("Aucun token trouvé, authentification requise")
            return jsonify({"error": "No token found"}), 401
        
        if sp_oauth.is_token_expired(token_info):
            logger.info("Token expiré, rafraîchissement en cours...")
            try:
                if 'refresh_token' not in token_info:
                    logger.error("Pas de refresh_token disponible, nouvelle authentification requise")
                    return jsonify({"error": "Token expired, re-authentication required"}), 401
                token_info = sp_oauth.refresh_access_token(token_info['refresh_token'])
            except Exception as refresh_error:
                logger.error(f"Erreur lors du rafraîchissement du token: {str(refresh_error)}")
                return jsonify({"error": "Failed to refresh token", "details": str(refresh_error)}), 401
        
        sp = Spotify(auth=token_info['access_token'])
        
        try:
            current_track = sp.current_user_playing_track()
        except Exception as spotify_error:
            logger.error(f"Erreur lors de l'appel à l'API Spotify: {str(spotify_error)}")
            return jsonify({"error": "Spotify API error", "details": str(spotify_error)}), 500
        
        if not current_track or not current_track.get('item'):
            return jsonify({"playing": False})

        item = current_track['item']
        
        if not item.get('artists') or len(item['artists']) == 0:
            logger.warning("Aucun artiste trouvé pour la piste")
            return jsonify({"playing": False, "error": "No artist information"})
        
        artist = item['artists'][0]
        artist_id = artist.get('id')
        artist_name = artist.get('name', 'Unknown Artist')
        
        artist_image = None
        if artist_id:
            try:
                artist_info = sp.artist(artist_id)
                if artist_info.get('images') and len(artist_info['images']) > 0:
                    artist_image = artist_info['images'][0]['url']
            except Exception as e:
                logger.warning(f"Impossible de récupérer l'image de l'artiste: {str(e)}")
        
        album = item.get('album', {})
        album_images = album.get('images', [])
        album_image = None
        if album_images and len(album_images) > 0:
            album_image = album_images[0]['url']
        else:
            logger.warning("Aucune image d'album disponible")
        
        track_info = {
            "playing": True,
            "title": item.get('name', 'Unknown Title'),
            "artist": artist_name,
            "album_image": album_image,
            "artist_image": artist_image,
            "progress_ms": current_track.get('progress_ms', 0),
            "duration_ms": item.get('duration_ms', 0)
        }
        return jsonify(track_info)
    except Exception as e:
        logger.error(f"Erreur lors de la récupération des données: {str(e)}", exc_info=True)
        return jsonify({"error": "Failed to fetch track data", "details": str(e)}), 500

@app.route('/api/artist/<artist_id>/banner')
def get_artist_banner_endpoint(artist_id):
    try:
        use_cache = request.args.get('cache', 'true').lower() == 'true'
        
        logger.info(f"Récupération de la bannière pour l'artiste {artist_id} (cache={use_cache})")
        banner_url = get_artist_banner_sync(artist_id)
        
        if banner_url:
            return jsonify({
                "banner_url": banner_url,
                "artist_id": artist_id,
                "success": True
            }), 200
        else:
            return jsonify({
                "error": "Banner not found",
                "artist_id": artist_id,
                "success": False
            }), 404
    
    except Exception as e:
        logger.error(f"Erreur lors de la récupération de la bannière: {str(e)}")
        return jsonify({
            "error": str(e),
            "success": False
        }), 500

@app.route('/api/cache/stats')
def get_cache_stats():
    """Endpoint pour consulter les statistiques du cache."""
    return jsonify(banner_cache.get_stats()), 200

@app.route('/api/cache/clear', methods=['POST'])
def clear_cache():
    """Endpoint pour vider le cache."""
    try:
        banner_cache.clear()
        return jsonify({"message": "Cache cleared successfully"}), 200
    except Exception as e:
        logger.error(f"Erreur lors du vidage du cache: {str(e)}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/weather')
def get_weather():
    """
    Endpoint pour récupérer les données météo.
    
    Query parameters:
        - lat (float): Latitude
        - lon (float): Longitude
        - unit (str): "celsius" ou "fahrenheit" (default: "celsius")
        - cache (bool): Utiliser le cache (default: true)
    
    Returns:
        {
            "temperature": number,
            "temperature_unit": string,
            "weather_code": number,
            "weather_description": string,
            "wind_speed": number,
            "icon": string,
            "is_night": boolean,
            ...
        }
    """
    try:
        # Récupérer les paramètres
        lat = request.args.get('lat', type=float)
        lon = request.args.get('lon', type=float)
        temperature_unit = request.args.get('unit', 'celsius')
        use_cache = request.args.get('cache', 'true').lower() == 'true'
        
        # Valider les paramètres
        if lat is None or lon is None:
            return jsonify({
                "error": "Missing required parameters: lat and lon",
                "example": "/api/weather?lat=48.8566&lon=2.3522"
            }), 400
        
        if temperature_unit not in ["celsius", "fahrenheit"]:
            return jsonify({
                "error": "Invalid temperature unit. Use 'celsius' or 'fahrenheit'"
            }), 400
        
        logger.info(f"Récupération de la météo pour lat={lat}, lon={lon}, unit={temperature_unit}")
        
        # Appeler le service météo
        weather_data = fetch_weather_sync(lat, lon, temperature_unit, use_cache)
        
        if weather_data is None:
            return jsonify({
                "error": "Failed to fetch weather data",
                "lat": lat,
                "lon": lon
            }), 500
        
        return jsonify(weather_data), 200
    
    except ValueError:
        return jsonify({
            "error": "Invalid parameters. lat and lon must be numbers"
        }), 400
    except Exception as e:
        logger.error(f"Erreur lors de la récupération de la météo: {str(e)}")
        return jsonify({
            "error": "Internal server error",
            "details": str(e)
        }), 500

@app.route('/api/weather/cache/stats')
def get_weather_cache_stats():
    """Endpoint pour consulter les statistiques du cache météo."""
    return jsonify(weather_cache.get_stats()), 200

@app.route('/api/weather/cache/clear', methods=['POST'])
def clear_weather_cache():
    """Endpoint pour vider le cache météo."""
    try:
        weather_cache.clear()
        return jsonify({"message": "Weather cache cleared successfully"}), 200
    except Exception as e:
        logger.error(f"Erreur lors du vidage du cache météo: {str(e)}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/keys', methods=['GET'])
def get_api_keys():
    """Récupérer les clés API (masquées pour la sécurité)"""
    return jsonify({
        "spotifyClientId": client_id[:8] + "..." if client_id else None,
        "hasSpotifySecret": bool(client_secret),
        "hasWeatherKey": False
    })

@app.route('/api/keys', methods=['POST'])
def update_api_keys():
    """Mettre à jour les clés API (nécessite redémarrage du serveur)"""
    try:
        data = request.json
        logger.info("Tentative de mise à jour des clés API")
        return jsonify({
            "message": "Les clés API doivent être mises à jour dans le fichier .env et le serveur doit être redémarré.",
            "note": "Cette fonctionnalité nécessite un redémarrage du serveur pour prendre effet."
        }), 200
    except Exception as e:
        logger.error(f"Erreur lors de la mise à jour des clés API: {str(e)}")
        return jsonify({"error": str(e)}), 500

@app.route('/<path:path>')
def serve_react(path):
    """Serve React app files and fallback to index.html for client-side routing"""
    file_path = os.path.join(app.static_folder, path)
    if os.path.isfile(file_path):
        return send_from_directory(app.static_folder, path)
    return send_from_directory(app.static_folder, 'index.html')

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)