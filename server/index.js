require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

// Database Connection
let pool;

async function initDB() {
    try {
        // Create connection without database first to ensure database exists
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
        });

        await connection.query('CREATE DATABASE IF NOT EXISTS smart_login_db');
        await connection.end();

        // Now connect to the database
        pool = mysql.createPool({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: 'smart_login_db',
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0
        });

        // Create Tables
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(255) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                flagged BOOLEAN DEFAULT FALSE
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS login_attempts (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT,
                username VARCHAR(255) NOT NULL,
                success BOOLEAN NOT NULL,
                ip_address VARCHAR(45),
                device VARCHAR(255),
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
                is_anomalous BOOLEAN DEFAULT FALSE,
                anomaly_reason VARCHAR(255) DEFAULT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        `);

        console.log("Database initialized successfully!");
    } catch (error) {
        console.error("Database connection failed. Please check your MySQL credentials in .env");
        console.error(error);
    }
}

initDB();

// Helper to check anomalies
async function checkAnomalies(username, success, ip_address, device) {
    let isAnomalous = false;
    let reason = null;

    // Check Odd Time (e.g., between 2 AM and 5 AM)
    const currentHour = new Date().getHours();
    if (currentHour >= 2 && currentHour <= 5) {
        isAnomalous = true;
        reason = "Login attempt at unusual hour (2AM-5AM)";
    }

    if (!success) {
        // Check for 5 consecutive failed logins
        try {
            const [rows] = await pool.query(
                `SELECT success FROM login_attempts WHERE username = ? ORDER BY timestamp DESC LIMIT 5`,
                [username]
            );
            
            if (rows.length === 5 && rows.every(r => r.success === 0)) {
                isAnomalous = true;
                reason = "5 consecutive failed login attempts detected";
                
                // Flag the user
                await pool.query('UPDATE users SET flagged = TRUE WHERE username = ?', [username]);
            }
        } catch (e) {
            console.error("Error checking consecutive failures", e);
        }
    }

    return { isAnomalous, reason };
}

// Routes
app.post('/api/register', async (req, res) => {
    const { username, password } = req.body;
    try {
        await pool.query('INSERT INTO users (username, password) VALUES (?, ?)', [username, password]);
        res.status(201).json({ message: "User registered successfully" });
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: "Username already exists" });
        }
        res.status(500).json({ error: "Registration failed" });
    }
});

app.post('/api/login', async (req, res) => {
    const { username, password, ip_address, device } = req.body;
    
    try {
        const [users] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
        const user = users[0];
        
        const success = user && user.password === password;
        
        const anomalyCheck = await checkAnomalies(username, success, ip_address, device);

        // Record the attempt
        await pool.query(
            'INSERT INTO login_attempts (user_id, username, success, ip_address, device, is_anomalous, anomaly_reason) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [user ? user.id : null, username, success, ip_address, device, anomalyCheck.isAnomalous, anomalyCheck.reason]
        );

        if (user && user.flagged) {
            return res.status(403).json({ error: "Account flagged for suspicious activity. Contact support.", flagged: true });
        }

        if (anomalyCheck.isAnomalous) {
            // Still allow login if passwords match but it's an odd time, just alert
            if (success) {
                return res.json({ message: "Login successful", alert: "Suspicious login detected: " + anomalyCheck.reason });
            }
        }

        if (success) {
            res.json({ message: "Login successful" });
        } else {
            res.status(401).json({ error: "Invalid credentials" });
        }

    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Server error during login" });
    }
});

app.get('/api/dashboard', async (req, res) => {
    try {
        const [attempts] = await pool.query('SELECT * FROM login_attempts ORDER BY timestamp DESC');
        res.json(attempts);
    } catch (error) {
        res.status(500).json({ error: "Failed to fetch dashboard data" });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
