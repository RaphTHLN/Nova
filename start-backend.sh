#!/bin/bash

# Script de démarrage du serveur Flask pour Nova

echo "🚀 Démarrage du serveur Flask Nova..."
echo ""

# Vérifier si le fichier .env existe
if [ ! -f .env ]; then
    echo "⚠️  Le fichier .env n'existe pas."
    echo "   Créez-le à partir de env.example et ajoutez vos clés Spotify."
    echo ""
    read -p "Voulez-vous continuer quand même ? (y/n) " -n 1 -r
    echo ""
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        exit 1
    fi
fi

# Vérifier si les dépendances Python sont installées
if ! python3 -c "import flask" 2>/dev/null; then
    echo "📦 Installation des dépendances Python..."
    pip install -r requirements.txt
    echo ""
fi

# Démarrer le serveur Flask
echo "✅ Démarrage du serveur sur http://127.0.0.1:5000"
echo "   Appuyez sur Ctrl+C pour arrêter le serveur"
echo ""
python3 app.py

