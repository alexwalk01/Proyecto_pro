require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const User = require('./models/User');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'your_super_secret_key'; // In production, use .env

// Middleware
app.use(cors());
app.use(express.json()); // Parse JSON bodies
app.use(express.static('.')); // Serve static files from current directory

// Database Connection
mongoose.connect('mongodb://localhost:27017/proyecto_pro')
    .then(() => console.log('MongoDB Connected'))
    .catch(err => console.log(err));

// Authentication Middleware
const verifyToken = (req, res, next) => {
    const token = req.header('Authorization');
    if (!token) return res.status(401).json({ message: 'Access Denied' });

    try {
        const verified = jwt.verify(token, JWT_SECRET);
        req.user = verified;
        next();
    } catch (err) {
        res.status(400).json({ message: 'Invalid Token' });
    }
};

// Authorization Middleware
const requireAdmin = (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Access denied. Admins only.' });
    }
    next();
};

// Routes

// Register
app.post('/register', async (req, res) => {
    console.log('Register request received Body:', req.body); // Log request body
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
        console.log('Missing fields');
        return res.status(400).json({ message: 'Please enter all fields' });
    }

    // Server-side Validations
    const emailRegex = /^(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))$/;
    if (!emailRegex.test(email)) {
        return res.status(400).json({ message: 'Invalid email format' });
    }

    if (password.length < 8) {
        return res.status(400).json({ message: 'Password must be at least 8 characters long' });
    }

    try {
        // Check if user already exists
        const userExists = await User.findOne({ email });
        if (userExists) {
            console.log('User already exists:', email);
            return res.status(400).json({ message: 'Email already exists' });
        }

        // Create new user (role defaults to 'user')
        const user = new User({ name, email, password });
        await user.save();
        console.log('User registered successfully:', user._id);

        res.status(201).json({ message: 'User registered successfully' });
    } catch (err) {
        console.error('Registration error:', err);
        res.status(500).json({ message: 'Server error: ' + err.message });
    }
});

// Login
app.post('/login', async (req, res) => {
    const { email, password } = req.body;

    try {
        // Check if user exists
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ message: 'Invalid email or password' });

        // Validate password
        const validPass = await user.comparePassword(password);
        if (!validPass) return res.status(400).json({ message: 'Invalid email or password' });

        // Create and assign token
        const token = jwt.sign({ id: user._id, role: user.role }, JWT_SECRET, { expiresIn: '1h' });

        res.json({ token, role: user.role, message: 'Logged in successfully' });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

// Protected Route Example (Admin Dashboard Data)
app.get('/api/admin/dashboard', verifyToken, requireAdmin, (req, res) => {
    res.json({ message: 'Welcome to Admin Dashboard', user: req.user });
});

// Protected Route Example (User Home Data)
app.get('/api/user/home', verifyToken, (req, res) => {
    res.json({ message: 'Welcome Home', user: req.user });
});


app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
