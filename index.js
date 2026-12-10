
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const port = process.env.PORT || 400;

const UserRouter = require('./Routes/UserRouter');
const ClubRouter = require('./Routes/ClubRouter');
const PostRouter = require('./Routes/PostRouter');

const Club = require('./Models/ClubModel');

const app = express();

// ===============================
// MongoDB Connection
// ===============================

mongoose.connect(process.env.MONGO_URI)
    .then(() => {
        console.log('MongoDB Connected');
    })
    .catch((err) => {
        console.log('MongoDB Connection Error:', err);
    });

// ===============================
// Event Status Job
// ===============================

const { startEventStatusJob } = require('./jobs/eventStatusJob');

// ===============================
// CORS Configuration
// ===============================

const allowedOrigins = [
    'http://localhost:5173',
    'https://campus-hub-frontend-mh2l5m9cc-kaushik-mm.vercel.app',
    'https://campus-hub-frontend-git-main-kaushik-mm.vercel.app'
];

const corsOptions = {
    origin: function (origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            console.log('Blocked CORS Origin:', origin);
            callback(new Error('Not allowed by CORS'));
        }
    },

    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 204
};

app.use(cors(corsOptions));

// ===============================
// Body Parsers
// ===============================

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// ===============================
// Static Folders
// ===============================

app.use('/events', express.static(path.join(__dirname, 'events')));
app.use('/clubs', express.static(path.join(__dirname, 'clubs')));
app.use('/posts', express.static(path.join(__dirname, 'posts')));

// ===============================
// API Routes
// ===============================

app.use('/club', ClubRouter);
app.use('/api', UserRouter);
app.use('/post', PostRouter);

// ===============================
// HTTP Server
// ===============================

const server = http.createServer(app);

// ===============================
// Socket.IO Configuration
// ===============================

const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
        credentials: true
    }
});

app.set('io', io);

// ===============================
// Socket.IO Connection
// ===============================

io.on('connection', (socket) => {

    console.log('User connected:', socket.id);

    socket.on('joinClub', async ({ clubId, userId }) => {

        try {

            if (
                !mongoose.Types.ObjectId.isValid(clubId) ||
                !mongoose.Types.ObjectId.isValid(userId)
            ) {
                return socket.emit('chatError', {
                    message: 'Invalid club ID or user ID'
                });
            }

            const club = await Club.findOne({
                _id: clubId,
                members: userId,
                status: 'active'
            });

            if (!club) {
                return socket.emit('chatError', {
                    message: 'You are not authorized to join this club chat'
                });
            }

            socket.join(`club:${clubId}`);

            console.log(`User ${userId} joined club chat ${clubId}`);

            socket.emit('joinedClub', {
                clubId,
                message: 'Successfully joined club chat'
            });

        } catch (error) {

            console.log('Socket Join Error:', error);

            socket.emit('chatError', {
                message: 'Unable to join club chat'
            });

        }

    });

    socket.on('leaveClub', (clubId) => {

        socket.leave(`club:${clubId}`);

        console.log(`Socket ${socket.id} left club ${clubId}`);

    });

    socket.on('disconnect', () => {

        console.log('User disconnected:', socket.id);

    });

});

// ===============================
// Start Server
// ===============================

server.listen(port, () => {

    console.log(`Server is running on port ${port}`);
    console.log('Socket.IO is ready');

    // Start event job after server starts
    startEventStatusJob();

});
