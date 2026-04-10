# Projet Streaming App 🎬

Une application full-stack de streaming multimédia permettant aux utilisateurs de télécharger, traiter et visionner des contenus vidéo/audio.

## 📋 Table des matières
* [Architecture du Projet](#architecture-du-projet)
* [Technologies Utilisées](#technologies-utilisées)
* [Prérequis](#prérequis)
* [Installation et Configuration](#installation-et-configuration)
* [Variables d'Environnement](#variables-denvironnement)
* [Utilisation](#utilisation)

## 🏗 Architecture du Projet

Le projet est divisé en deux parties principales (Client et Serveur) avec un système de gestion de fichiers locaux pour le traitement des médias.

```text
ProjetStreaming/
├── client/          # Frontend de l'application (Interface utilisateur)
├── server/          # Backend de l'application (API, Base de données, Traitement)
└── uploads/         # Stockage des fichiers multimédias
    ├── raw/         # Fichiers bruts uploadés par les utilisateurs
    └── processed/   # Fichiers traités et encodés (prêts pour le streaming)
💻 Technologies Utilisées
Back-end (Dossier /server)
Node.js & Express : Serveur et API REST.

PostgreSQL (pg) : Base de données relationnelle.

Multer : Gestion des uploads de fichiers (multipart/form-data).

Fluent-FFmpeg : Traitement, encodage et conversion des vidéos/audios.

JSON Web Token (jsonwebtoken) & Bcrypt : Authentification et sécurisation des mots de passe.

Cors & Dotenv : Gestion des requêtes cross-origin et des variables d'environnement.

Front-end (Dossier /client)
(Ajoutez ici le framework utilisé : React, Vue, Angular, ou Vanilla JS)

⚙️ Prérequis
Avant de lancer le projet, assurez-vous d'avoir installé les éléments suivants sur votre machine :

Node.js (version 14 ou supérieure)

PostgreSQL (serveur de base de données actif)

FFmpeg : Indispensable pour que fluent-ffmpeg fonctionne.

Windows: Téléchargez les binaires sur le site officiel et ajoutez-les à votre variable d'environnement PATH.

Mac: brew install ffmpeg

Linux: sudo apt install ffmpeg

🚀 Installation et Configuration
1. Cloner ou initialiser le projet

Bash
# Placez-vous dans le dossier racine
cd ProjetStreaming
2. Installer les dépendances du Serveur

Bash
cd server
npm install
3. Installer les dépendances du Client

Bash
cd ../client
npm install
🔐 Variables d'Environnement
Créez un fichier .env dans le dossier server/ et configurez vos variables. Voici un exemple basé sur les dépendances de votre projet :

Extrait de code
# Configuration du serveur
PORT=5000

# Base de données PostgreSQL
DB_USER=votre_utilisateur
DB_PASSWORD=votre_mot_de_passe
DB_HOST=localhost
DB_PORT=5432
DB_NAME=streaming_app_db

# Sécurité
JWT_SECRET=votre_cle_secrete_super_robuste

# Dossiers d'upload
UPLOAD_RAW_DIR=../uploads/raw
UPLOAD_PROCESSED_DIR=../uploads/processed
🏃‍♂️ Utilisation
Il est recommandé d'ouvrir deux terminaux pour lancer simultanément le client et le serveur.

Lancer le Back-end (API & Traitement Vidéo) :

Bash
cd server
npm start
# ou 'npm run dev' si vous utilisez nodemon
Lancer le Front-end :

Bash
cd client
npm start
# ou 'npm run dev' selon votre bundler (Vite, Webpack, etc.)
Créé par Mounir Merghich.
