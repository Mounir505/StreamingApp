const express = require('express');
const cors = require('cors');
const multer = require('multer');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcrypt'); // 👈 Import de bcrypt
const { Pool } = require('pg'); // 👈 Import de pg
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

// 1. Connexion à la Base de données (AJOUTÉ)
const pool = new Pool({
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
});

// TEST DE CONNEXION FFMPEG
const ffmpeg = require('fluent-ffmpeg');
try {
    ffmpeg.getAvailableFormats(function(err, formats) {
        if (err) {
            console.error("❌ FFmpeg n'est pas détecté correctement :", err.message);
        } else {
            console.log("✅ FFmpeg est connecté et fonctionnel !");
        }
    });
} catch (error) {
    console.error("❌ Erreur lors de l'initialisation de FFmpeg :", error.message);
}

// 2. Création automatique des dossiers de stockage
const rawDir = path.join(__dirname, '../uploads/raw');
const processedDir = path.join(__dirname, '../uploads/processed');
if (!fs.existsSync(rawDir)) fs.mkdirSync(rawDir, { recursive: true });
if (!fs.existsSync(processedDir)) fs.mkdirSync(processedDir, { recursive: true });

// 3. Configuration de Multer
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, rawDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

// 4. Middleware de Sécurité
const verifyCreator = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ erreur: "Accès refusé. Token manquant." });

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) return res.status(403).json({ erreur: "Token invalide." });
        if (user.role !== 'creator') return res.status(403).json({ erreur: "Seuls les créateurs peuvent uploader." });
        
        req.user = user;
        next();
    });
};

// --- ROUTES ---

// Route pour générer un Token de test
app.get('/api/test-token', (req, res) => {
    const testUser = { id: 1, username: 'AlphaCreator', role: 'creator' };
    const token = jwt.sign(testUser, process.env.JWT_SECRET, { expiresIn: '1h' });
    res.json({ token: token });
});

// 5. La Route d'Upload Sécurisée
app.post('/api/upload', verifyCreator, upload.single('media'), (req, res) => {
    if (!req.file) return res.status(400).json({ erreur: "Aucun fichier envoyé." });

    const inputPath = req.file.path;
    const mimeType = req.file.mimetype;
    let outputFilename, outputPath;
    
    console.log("📂 Fichier reçu :", req.file.originalname);
    console.log("📂 Chemin entrée :", inputPath);

    let ffmpegCommand = ffmpeg(inputPath);

    // --- LOGIQUE DE CODAGE ---
    if (mimeType.startsWith('video/')) {
        outputFilename = 'video_' + Date.now() + '.mp4';
        outputPath = path.join(processedDir, outputFilename);
        ffmpegCommand
            .videoCodec('libx264')
            .audioCodec('aac')
            .size('1280x720')
            .format('mp4');
    } else if (mimeType.startsWith('audio/')) {
        outputFilename = 'audio_' + Date.now() + '.aac';
        outputPath = path.join(processedDir, outputFilename);
        ffmpegCommand
            .audioCodec('aac')
            .audioBitrate('128k')
            .format('adts');
    } else if (mimeType.startsWith('image/')) {
        outputFilename = 'image_' + Date.now() + '.jpg';
        outputPath = path.join(processedDir, outputFilename);
        ffmpegCommand
            .outputOptions(['-q:v 2'])
            .size('1920x?');
    } else {
        fs.unlinkSync(inputPath);
        return res.status(400).json({ erreur: "Format non supporté." });
    }

    console.log("📂 Chemin sortie :", outputPath);

    // --- EXECUTION FFMPEG ---
    ffmpegCommand
        .on('start', () => console.log("🎬 FFmpeg a démarré..."))
        .on('end', async () => { // 👈 AJOUTE async ici
            console.log(`✅ Traitement terminé avec succès : ${outputFilename}`);
            fs.unlinkSync(inputPath);

            // 💾 NOUVEAU : Enregistrer dans la base de données
            try {
                const query = 'INSERT INTO media (title, file_path, is_private, owner_id) VALUES ($1, $2, $3, $4)';
                // req.user.id vient du middleware verifyCreator
                await pool.query(query, [req.body.title || 'Sans titre', outputPath, req.body.isPrivate || false, req.user.id]);
                console.log("💾 Succès ! Média enregistré en BDD.");
            } catch (dbError) {
                console.error("❌ Erreur BDD lors de l'insertion du média :", dbError);
            }
        })
        .on('error', (err) => {
            console.error('❌ Erreur FFmpeg détaillée :', err);
        })
        .save(outputPath);
});

// --- ROUTES AUTHENTIFICATION ---

// 6. Route pour Inscrire un utilisateur (CORRIGÉ : UNE SEULE FOIS)
app.post('/api/register', async (req, res) => {
    const { username, password, role } = req.body;
    console.log("📝 Tentative d'inscription pour :", username);

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const query = 'INSERT INTO users (username, password, role) VALUES ($1, $2, $3) RETURNING id';
        const result = await pool.query(query, [username, hashedPassword, role || 'user']);
        
        console.log("✅ Utilisateur inséré avec ID :", result.rows[0].id);
        res.status(201).json({ message: "Utilisateur créé !", userId: result.rows[0].id });
    } catch (error) {
        console.error("❌ Erreur SQL inscription :", error);
        res.status(500).json({ erreur: "Erreur lors de l'inscription : " + error.message });
    }
});

// 7. Route pour se Connecter
app.post('/api/login', async (req, res) => {
    const { username, password } = req.body;
    
    try {
        const query = 'SELECT * FROM users WHERE username = $1';
        const result = await pool.query(query, [username]);
        const user = result.rows[0];
        
        if (!user) return res.status(401).json({ erreur: "Utilisateur non trouvé." });
        
        const match = await bcrypt.compare(password, user.password);
        
        if (match) {
            const token = jwt.sign(
                { id: user.id, username: user.username, role: user.role },
                process.env.JWT_SECRET,
                { expiresIn: '2h' }
            );
            res.json({ token, role: user.role });
        } else {
            res.status(401).json({ erreur: "Mot de passe incorrect." });
        }
    } catch (error) {
        res.status(500).json({ erreur: "Erreur lors de la connexion." });
    }
});



// 1. Route pour lister les vidéos disponibles (depuis la BDD)
app.get('/api/videos', async (req, res) => {
    try {
        const search = req.query.search || ''; // Récupère le texte de recherche
        const query = `
            SELECT id, title, file_path 
            FROM media 
            WHERE is_private = false 
            AND title ILIKE $1 
            ORDER BY created_at DESC`;
        
        const result = await pool.query(query, [`%${search}%`]);
        res.json(result.rows);
    } catch (error) {
        console.error("❌ Erreur BDD :", error);
        res.status(500).json({ erreur: "Erreur lors de la récupération des médias." });
    }
});

// 2. Route pour streamer une vidéo spécifique
app.get('/api/stream/:id', async (req, res) => {
    try {
        const videoId = req.params.id;
        const query = 'SELECT file_path FROM media WHERE id = $1';
        const result = await pool.query(query, [videoId]);
        
        if (result.rows.length === 0) return res.status(404).json({ erreur: "Vidéo non trouvée." });
        
        const filePath = result.rows[0].file_path;
        
        // Vérifier si le fichier existe physiquement
        if (!fs.existsSync(filePath)) return res.status(404).json({ erreur: "Fichier vidéo manquant." });
        
        // Envoi du fichier en streaming
        res.sendFile(filePath);
    } catch (error) {
        console.error("❌ Erreur streaming :", error);
        res.status(500).json({ erreur: "Erreur lors de la diffusion." });
    }
});



// 8. Lancement du serveur
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
    console.log(`🚀 Serveur lancé sur http://localhost:${PORT}`);
});