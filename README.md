# Tic-Tac-Toe Game Backend

A real-time multiplayer Tic-Tac-Toe game backend built with Node.js, Express, and Socket.io. This backend powers the multiplayer functionality of the Tic-Tac-Toe game, handling real-time game state synchronization, room management, and user communication.

## 🌐 Links

- **Live Demo**: [https://tic-tac-toe-game-fe.onrender.com](https://tic-tac-toe-game-fe.onrender.com)
- **Frontend Repository**: [https://github.com/JRanjan-Biswal/tic-tac-toe-game-fe](https://github.com/JRanjan-Biswal/tic-tac-toe-game-fe)
- **Backend Repository**: [https://github.com/JRanjan-Biswal/tic-tac-toe-game-be](https://github.com/JRanjan-Biswal/tic-tac-toe-game-be)

## ✨ Features

- 🎮 **Real-time Multiplayer Gameplay** - Play Tic-Tac-Toe with friends in real-time using Socket.io
- 👥 **Room System** - Create and join game rooms with unique room codes
- 💬 **Real-time Chat** - Communicate with your opponent during gameplay
- 📐 **Customizable Board Sizes** - Support for board sizes from 3x3 to 10x10
- 🎯 **Adaptive Win Conditions** - Dynamic win conditions based on board size:
  - 3-5 boards: Win by getting 3 in a row
  - 6-7 boards: Win by getting 4 in a row
  - 8-10 boards: Win by getting 6 in a row
- 🔄 **Game State Management** - Server-side game logic with MongoDB persistence
- 🔒 **User Management** - Secure user registration and session management
- ⚡ **Turn-based Validation** - Server-side validation ensures fair gameplay

## 🛠️ Tech Stack

- **Node.js** - JavaScript runtime environment
- **Express** - Web application framework
- **Socket.io** - Real-time bidirectional communication
- **MongoDB** - NoSQL database for persistent storage
- **Mongoose** - MongoDB object modeling
- **CORS** - Cross-Origin Resource Sharing support

## 📦 Installation

### Prerequisites

- Node.js 18+ installed
- MongoDB Atlas account (or local MongoDB instance)
- npm or yarn package manager

### Setup Instructions

1. **Clone the repository**:

```bash
git clone https://github.com/JRanjan-Biswal/tic-tac-toe-game-be.git
cd tic-tac-toe-game-be
```

2. **Install dependencies**:

```bash
npm install
```

3. **Set up MongoDB Connection**:

   - Create a MongoDB Atlas account at [https://www.mongodb.com/atlas](https://www.mongodb.com/atlas)
   - Create a new cluster and get your connection string
   - Update the connection URI in `server.js` (line 77)

   Or create a `.env` file:

```env
MONGODB_URI=your_mongodb_connection_string
PORT=4000
```

4. **Run the server**:

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

The server will start on port 4000 (or the port specified in your environment variables).

## 🏗️ Project Structure

```
backend/
├── models/
│   ├── room.model.js    # Room schema and model
│   └── user.model.js    # User schema and model
├── server.js             # Main server file with Socket.io handlers
├── package.json          # Dependencies and scripts
└── README.md             # This file
```

## 📡 Socket.io Events

### Client → Server Events

#### User Management

- **`setUsername`** - Register or update username
  - Payload: `{ username: string }`

#### Room Management

- **`createRoom`** - Create a new game room
  - Payload: `{ gameType: string, gameSize?: number }`
- **`joinRoom`** - Join an existing room
  - Payload: `{ roomId: string }`
- **`joinTicTacToeRoom`** - Join Tic-Tac-Toe game room
  - Payload: `{ roomId: string, gameSize?: number }`

#### Game Play

- **`startGame`** - Start a new game in a room
  - Payload: `{ roomId: string, gameSize?: number }`
- **`makeMove`** - Make a move on the board
  - Payload: `{ roomId: string, row: number, col: number }`
- **`resetGame`** - Reset the current game
  - Payload: `{ roomId: string, gameSize?: number }`

#### Chat

- **`chatMessage`** - Send a chat message
  - Payload: `{ roomId: string, message: string }`

### Server → Client Events

#### User Management

- **`usernameSet`** - Confirmation of username registration
  - Payload: `{ username: string, userId: ObjectId }`
- **`usernameSetError`** - Error setting username

#### Room Management

- **`roomCreated`** - Confirmation of room creation
  - Payload: `{ roomId: string }`
- **`roomCreatedError`** - Error creating room
- **`roomJoined`** - Confirmation of room join
  - Payload: `{ roomId: string, players: Array }`
- **`joinFailed`** - Failed to join room
- **`playerJoined`** - Another player joined the room
  - Payload: `{ players: Array }`
- **`playerLeft`** - A player left the room
  - Payload: `{ players: Array }`

#### Game Events

- **`ticTacToeRoomJoined`** - Successfully joined Tic-Tac-Toe room
  - Payload: `{ roomId, players, gameState, playerSymbol, playerSymbols }`
- **`gameReady`** - Game is ready to start (both players joined)
  - Payload: `{ gameState, players }`
- **`gameStarted`** - Game has started
  - Payload: `{ gameState }`
- **`gameReset`** - Game has been reset
  - Payload: `{ gameState }`
- **`moveMade`** - A move has been made
  - Payload: `{ row, col, symbol, gameState, currentPlayer }`
- **`invalidMove`** - Invalid move attempt

#### Chat Events

- **`message`** - New chat message received
  - Payload: `{ username: string, text: string, timestamp: string }`

## 🎮 Game Logic

### Win Detection

The backend implements adaptive win conditions based on board size:

```javascript
function getWinLength(size) {
  if (size <= 5) return 3;   // Small boards: 3 in a row
  if (size <= 7) return 4;   // Medium boards: 4 in a row
  return 6;                   // Large boards: 6 in a row
}
```

### Winner Detection Algorithm

The backend checks for winners in four directions:

1. **Horizontal** - Check each row for consecutive marks
2. **Vertical** - Check each column for consecutive marks
3. **Main Diagonal** - Check top-left to bottom-right diagonals
4. **Anti-Diagonal** - Check top-right to bottom-left diagonals

### Draw Detection

A draw is detected when all cells are filled and no winner has been determined.

## 💾 Database Models

### User Model

```javascript
{
  username: String (unique, required),
  socketId: String (unique)
}
```

### Room Model

```javascript
{
  roomId: String (unique, required),
  gameType: String (required),
  players: [ObjectId] (references User),
  isFull: Boolean (default: false),
  gameState: {
    board: [[String]],
    currentPlayer: String (default: 'X'),
    gameSize: Number (default: 3),
    winner: String (default: null),
    isGameOver: Boolean (default: false),
    isDraw: Boolean (default: false)
  },
  playerSymbols: Map (userId → 'X' or 'O'),
  timestamps: true
}
```

## 🔒 Security Features

- Server-side game logic validation
- Turn-based validation to prevent cheating
- Cell occupancy checks
- User authentication via socket IDs
- Room capacity management (max 2 players)

## 🚀 Deployment

### Environment Variables

```env
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/database
PORT=4000
```

### Deploy to Render

1. Create a new Web Service on [Render](https://render.com)
2. Connect your GitHub repository
3. Set environment variables
4. Deploy!

### Deploy to Heroku

1. Install Heroku CLI
2. Login: `heroku login`
3. Create app: `heroku create your-app-name`
4. Set config: `heroku config:set MONGODB_URI=your_connection_string`
5. Deploy: `git push heroku master`

## 🤝 API Integration with Frontend

This backend is designed to work with the [Next.js frontend](https://github.com/JRanjan-Biswal/tic-tac-toe-game-fe). 

**Frontend Configuration:**

```javascript
// .env.local
NEXT_PUBLIC_SOCKET_URL=https://your-backend-url.onrender.com
```

## 📝 Development

### Available Scripts

```bash
# Start development server with auto-reload
npm run dev

# Start production server
npm start
```

### Development Tools

- **Nodemon** - Auto-restart on file changes (development only)
- **Express** - Web server framework
- **CORS** - Cross-origin resource sharing

## 🐛 Troubleshooting

### MongoDB Connection Issues

If you encounter MongoDB connection errors:

1. Check your connection string
2. Verify your IP is whitelisted in MongoDB Atlas
3. Ensure your database user has proper permissions
4. Check network connectivity

### Socket.io Connection Issues

1. Verify CORS settings in `server.js`
2. Check that the frontend is connecting to the correct URL
3. Ensure both frontend and backend are running

## 📄 License

This project is open source and available under the MIT License.

## 👨‍💻 Author

**JRanjan Biswal**

## 🔗 Related Links

- **Live Demo**: [https://tic-tac-toe-game-fe.onrender.com](https://tic-tac-toe-game-fe.onrender.com)
- **Frontend Repository**: [https://github.com/JRanjan-Biswal/tic-tac-toe-game-fe](https://github.com/JRanjan-Biswal/tic-tac-toe-game-fe)
- **Backend Repository**: [https://github.com/JRanjan-Biswal/tic-tac-toe-game-be](https://github.com/JRanjan-Biswal/tic-tac-toe-game-be)

## 🌟 Contributing

Contributions are welcome! Feel free to fork the repository and submit pull requests.

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

---

Built with ❤️ using Node.js, Express, Socket.io, and MongoDB

