import os
import logging
from flask import Flask, jsonify, redirect, request, send_from_directory
from flask_cors import CORS
from spotipy import Spotify
from spotipy.oauth2 import SpotifyOAuth
from dotenv import load_dotenv

# Charger les variables d'environnement depuis .env
load_dotenv()

# Configuration du logging
logging.basicConfig(
    level=os.getenv('LOG_LEVEL', 'INFO'),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Variables d'environnement
client_id = os.getenv('SPOTIFY_CLIENT_ID')
client_secret = os.getenv('SPOTIFY_CLIENT_SECRET')
redirect_uri = os.getenv('SPOTIFY_REDIRECT_URI', 'http://127.0.0.1:5000/callback')
secret_key = os.getenv('FLASK_SECRET_KEY')

if not client_id or not client_secret:
    raise ValueError("Les variables d'environnement SPOTIFY_CLIENT_ID et SPOTIFY_CLIENT_SECRET doivent être définies.")

if not secret_key:
    # La secret_key n'est pas strictement nécessaire car nous n'utilisons pas de sessions Flask
    # Le token Spotify est stocké dans un fichier .cache par spotipy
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
        
        # Vérifier et rafraîchir le token si nécessaire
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
        
        # Vérifications de sécurité pour éviter les IndexError
        if not item.get('artists') or len(item['artists']) == 0:
            logger.warning("Aucun artiste trouvé pour la piste")
            return jsonify({"playing": False, "error": "No artist information"})
        
        artist = item['artists'][0]
        artist_id = artist.get('id')
        artist_name = artist.get('name', 'Unknown Artist')
        
        # Récupération de l'image de l'artiste (optionnel)
        artist_image = None
        if artist_id:
            try:
                artist_info = sp.artist(artist_id)
                if artist_info.get('images') and len(artist_info['images']) > 0:
                    artist_image = artist_info['images'][0]['url']
            except Exception as e:
                logger.warning(f"Impossible de récupérer l'image de l'artiste: {str(e)}")
        
        # Récupération de l'image de l'album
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

@app.route('/api/keys', methods=['GET'])
def get_api_keys():
    """Récupérer les clés API (masquées pour la sécurité)"""
    return jsonify({
        "spotifyClientId": client_id[:8] + "..." if client_id else None,
        "hasSpotifySecret": bool(client_secret),
        "hasWeatherKey": False  # À implémenter si nécessaire
    })

@app.route('/api/keys', methods=['POST'])
def update_api_keys():
    """Mettre à jour les clés API (nécessite redémarrage du serveur)"""
    try:
        data = request.json
        # Note: En production, il faudrait sauvegarder dans un fichier .env
        # et redémarrer le serveur. Pour l'instant, on retourne juste un message.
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