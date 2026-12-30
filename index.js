
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const http = require("http");
const { Server } = require("socket.io");

// Routes
const UserRouter = require("./Routes/UserRouter");
const ClubRouter = require("./Routes/ClubRouter");
const PostRouter = require("./Routes/PostRouter");

// Models
const Club = require("./Models/ClubModel");

// Event status job
const { startEventStatusJob } = require("./jobs/eventStatusJob");

const app = express();
const server = http.createServer(app);

// Render port
const PORT = process.env.PORT || 400;

// Allowed frontend origins
const allowedOrigins = [
    "http://localhost:5173",
    "https://campus-hub-frontend-neon.vercel.app",
    "https://campus-hub-frontend-mh2l5m9cc-kaushik-mm.vercel.app",
    "https://campus-hub-frontend-git-main-kaushik-mm.vercel.app",
    "https://campus-hub-frontend-7e0ojd1rl-kaushik-mm.vercel.app"
];

// CORS configuration
const corsOptions = {
    origin: function (origin, callback) {
        // Allow requests without an Origin header
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            console.log("Blocked CORS Origin:", origin);
            callback(new Error("Not allowed by CORS"));
        }
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true
};

// CORS must be before API routes
app.use(cors(corsOptions));

// Body parsers
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Static folders
app.use("/events", express.static(path.join(__dirname, "events")));
app.use("/clubs", express.static(path.join(__dirname, "clubs")));
app.use("/posts", express.static(path.join(__dirname, "posts")));

// API routes
app.use("/api", UserRouter);
app.use("/club", ClubRouter);
app.use("/post", PostRouter);

// Health check
app.get("/", (req, res) => {
    res.send("Campus Connect Backend is running");
});

// Create Socket.IO server
const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ["GET", "POST"],
        credentials: true
    }
});

// Make io available in Express routes
app.set("io", io);

console.log("Socket.IO is ready");

// Socket.IO club chat
io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    // Join a club chat room
    socket.on("joinClub", async ({ clubId, userId }) => {
        try {
            if (
                !mongoose.Types.ObjectId.isValid(clubId) ||
                !mongoose.Types.ObjectId.isValid(userId)
            ) {
                socket.emit("chatError", {
                    message: "Invalid club or user ID"
                });
                return;
            }

            const club = await Club.findById(clubId);

            if (!club || club.status !== "active") {
                socket.emit("chatError", {
                    message: "Club not found or inactive"
                });
                return;
            }

            const isMember = club.members.some(
                (member) => member.toString() === userId.toString()
            );

            if (!isMember) {
                socket.emit("chatError", {
                    message: "You are not a member of this club"
                });
                return;
            }

            const roomName = `club:${clubId}`;

            socket.join(roomName);

            socket.emit("joinedClub", {
                clubId,
                message: "Joined club chat successfully"
            });

            console.log(`${userId} joined ${roomName}`);

        } catch (error) {
            console.error("Join club error:", error);

            socket.emit("chatError", {
                message: "Unable to join club chat"
            });
        }
    });

    // Leave a club chat room
    socket.on("leaveClub", ({ clubId }) => {
        if (clubId) {
            socket.leave(`club:${clubId}`);
            console.log(`Socket ${socket.id} left club:${clubId}`);
        }
    });

    // Disconnect
    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.id);
    });
});

// MongoDB connection
mongoose
    .connect(process.env.MONGO_URI)
    .then(() => {
        console.log("MongoDB Connected");
    })
    .catch((error) => {
        console.error("MongoDB Connection Error:", error.message);
    });

// Start server
server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);

    // Start event status update job
    startEventStatusJob();
});
