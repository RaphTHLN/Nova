# ![Nova](./assets/github.png)

**Nova est un écran d'accueil pour Android TV**, tout en verre : tes applis dans un dock, l'heure, la météo et ta musique, sans publicités ni recommandations.

> Nova était à l'origine un smart display web (Flask + Spotify). Cette version reste disponible dans la [release v1.0.0](https://github.com/RaphTHLN/Nova/releases/tag/v1.0.0).

## Fonctionnalités

- **Dock et grille d'applis** : les premières applis dans le dock, les autres en dessous
- **Appui long sur OK** : déplacer, masquer ou désinstaller une appli
- **Musique** : morceau en cours sur la télé (Spotify, etc.), contrôles, et fond aux couleurs de la pochette
- **Météo** : partout dans le monde, sans clé d'API
- **Personnalisation** : fond d'écran, taille des applis, nom affiché
- **Raccourcis vers les réglages Android** : réseau, clavier, applications…

Tout se pilote à la télécommande. Aucun compte ni serveur n'est nécessaire.

## Installation

Il faut Android 8 ou plus récent, et le débogage ADB activé sur la télé (Paramètres > Options pour les développeurs).

### 1. Compiler

Prérequis : Node.js, un JDK (`JAVA_HOME`, sinon celui d'IntelliJ IDEA) et le SDK Android avec `build-tools;34.0.0` et `platforms;android-29` (`ANDROID_HOME`, sinon `~/Android/Sdk`).

```bash
npm install
npm run apk
```

### 2. Installer

```bash
adb connect <ip-de-la-tv>:5555
adb install -r android/build/nova.apk
```

### 3. Définir comme écran d'accueil

```bash
adb shell cmd package set-home-activity com.nova.launcher/.MainActivity
```

Sur certaines télés, notamment sous Google TV, le launcher d'origine peut reprendre la main sur le bouton Accueil.

### 4. Afficher la musique (facultatif)

Android réserve la lecture du morceau en cours aux applis ayant accès aux notifications. Nova n'en lit aucune.

```bash
adb shell cmd notification allow_listener com.nova.launcher/com.nova.launcher.MediaAccess
```

## Télécommande

| Touche | Action |
|---|---|
| OK | Ouvrir l'appli |
| OK (appui long) | Déplacer, masquer, infos |
| Bas / Haut | Grille d'applis / lecteur de musique |
| Retour | Revenir au dock ou au menu précédent |
| Accueil | Fermer les paramètres, revenir au dock |

## Développement

L'interface est en React et TypeScript, affichée dans une WebView. `MainActivity.java` lui donne accès aux applis, à la musique et aux réglages, via le pont décrit dans `src/tv.ts`.

```
android/     Appli Android et script de compilation
public/      Police, logo et fonds d'écran (blur/ : versions floues)
src/         Interface React
```

```bash
npm run dev   # interface dans un navigateur, sans applis ni musique
npm test
```

Pour ajouter un fond, place-le dans `public/backgrounds/`, crée sa version floue dans `blur/` et déclare-le dans `src/utils/backgrounds.ts`.

## Crédits

Design et interface : [RaphTHLN](https://github.com/RaphTHLN). Météo : [Open-Meteo](https://open-meteo.com). Images : Pixabay et RaphTHLN.
