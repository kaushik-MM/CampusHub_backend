
const express = require('express');
const mongoose = require('mongoose');
const path = require('path');
const cors = require('cors');

const port = 400;

const UserModel = require('./Models/UserModel');
const UserController = require('./Controllers/UserController');

const UserRouter = require('./Routes/UserRouter');
const ClubRouter = require('./Routes/ClubRouter');
const PostRouter = require('./Routes/PostRouter');

const Club = require('./Models/ClubModel');

const app = express();
const http = require('http');
const { Server } = require('socket.io');

// MongoDB Connection
mongoose.connect('mongodb+srv://kaushikmaharana124_db_user:Vnm8mJepQgz1TKAq@cluster0.4mxp9fx.mongodb.net/Campushub')
    .then(() => console.log('MongoDB Connected'))
    .catch((err) => console.log('MongoDB Connection Error:', err));

// Event Status Job
const {
    startEventStatusJob
} = require('./jobs/eventStatusJob');

startEventStatusJob();

// CORS Configuration
app.use(cors({
    origin: ["http://localhost:5173","https://campus-hub-frontend-git-main-kaushik-mm.vercel.app/"],
    methods: ['POST', 'PUT', 'GET', 'PATCH', 'DELETE'],
    credentials: true
}));

// Static Folders
app.use('/events', express.static(path.join(__dirname, 'events')));
app.use('/clubs', express.static(path.join(__dirname, 'clubs')));
app.use('/posts', express.static(path.join(__dirname, 'posts')));

// Body Parsers
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// API Routes
app.use('/club', ClubRouter);
app.use('/api', UserRouter);
app.use('/post', PostRouter);

// Create HTTP Server
const server = http.createServer(app);

// Setup Socket.IO
const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173",
        methods: ['GET', 'POST', 'PUT', 'DELETE'],
        credentials: true
    }
});

// Make Socket.IO accessible inside controllers
app.set('io', io);

// Socket.IO Connection
io.on('connection', (socket) => {

    console.log('User connected:', socket.id);

    // Join Club Chat Room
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

            // Check whether student is a club member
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

            // Join specific club room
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

    // Leave Club Chat Room
    socket.on('leaveClub', (clubId) => {

        socket.leave(`club:${clubId}`);

        console.log(`Socket ${socket.id} left club ${clubId}`);

    });

    // Disconnect
    socket.on('disconnect', () => {

        console.log('User disconnected:', socket.id);

    });

});

// Start Server
server.listen(port, () => {
    console.log(`Server is running on port ${port}`);
    console.log('Socket.IO is ready');
});
