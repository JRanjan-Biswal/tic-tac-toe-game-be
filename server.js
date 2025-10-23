const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

// Import your Mongoose models
const User = require('./models/user.model');
const Room = require('./models/room.model');

// TicTacToe Game Logic Functions
const getWinLength = (size) => {
  if (size <= 5) return 3;
  if (size <= 7) return 4;
  return 6; // for size 8-10
};

const checkWinner = (board, size) => {
  // Safety check: ensure board exists and has correct dimensions
  if (!board || !Array.isArray(board) || board.length !== size) {
    return null;
  }
  
  const winLength = getWinLength(size);
  
  // Check rows
  for (let i = 0; i < size; i++) {
    if (!board[i] || !Array.isArray(board[i])) continue;
    for (let j = 0; j <= size - winLength; j++) {
      const first = board[i][j];
      if (first && board[i].slice(j, j + winLength).every((cell) => cell === first)) {
        return first;
      }
    }
  }

  // Check columns
  for (let j = 0; j < size; j++) {
    for (let i = 0; i <= size - winLength; i++) {
      if (!board[i] || !board[i + winLength - 1]) continue;
      const first = board[i][j];
      if (first && board.slice(i, i + winLength).every((row) => row && row[j] === first)) {
        return first;
      }
    }
  }

  // Check main diagonal
  for (let i = 0; i <= size - winLength; i++) {
    for (let j = 0; j <= size - winLength; j++) {
      if (!board[i] || !board[i + winLength - 1]) continue;
      const first = board[i][j];
      if (first && Array.from({ length: winLength }, (_, k) => board[i + k] && board[i + k][j + k]).every((cell) => cell === first)) {
        return first;
      }
    }
  }

  // Check anti-diagonal
  for (let i = 0; i <= size - winLength; i++) {
    for (let j = winLength - 1; j < size; j++) {
      if (!board[i] || !board[i + winLength - 1]) continue;
      const first = board[i][j];
      if (first && Array.from({ length: winLength }, (_, k) => board[i + k] && board[i + k][j - k]).every((cell) => cell === first)) {
        return first;
      }
    }
  }

  return null;
};

const checkDraw = (board) =>
  board.every((row) => row.every((cell) => cell !== null));

// Connect to MongoDB
const uri = 'mongodb+srv://jranjan:%3Aae%40ig%3B!3A%5D-qU5@cluster0.rs4svvq.mongodb.net/tic-tac-toe?retryWrites=true&w=majority';

mongoose.connect(uri, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
  serverSelectionTimeoutMS: 5000, // Keep trying to send operations for 5 seconds
  socketTimeoutMS: 45000, // Close sockets after 45 seconds of inactivity
  // bufferMaxEntries: 0, // Disable mongoose buffering
  bufferCommands: false, // Disable mongoose buffering
})
  .then(() => console.log('MongoDB connected successfully'))
  .catch(err => {
    console.error('MongoDB connection error:', err);
    console.error('Connection URI:', uri.replace(/\/\/.*@/, '//***:***@')); // Hide credentials in logs
  });

// Monitor connection status
mongoose.connection.on('connected', () => {
  console.log('Mongoose connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
  console.error('Mongoose connection error:', err);
});

mongoose.connection.on('disconnected', () => {
  console.log('Mongoose disconnected from MongoDB');
});

// Handle process termination
process.on('SIGINT', async () => {
  await mongoose.connection.close();
  console.log('MongoDB connection closed through app termination');
  process.exit(0);
});

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // This allows all origins
    methods: ['GET', 'POST'],
  },
});

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.id}`);

  // A user needs a username to interact
  socket.on('setUsername', async (username) => {
    try {
      // Check if MongoDB is connected
      if (mongoose.connection.readyState !== 1) {
        console.error('MongoDB not connected. ReadyState:', mongoose.connection.readyState);
        return io.to(socket.id).emit('usernameSetError', 'Database connection not available');
      }

      let user = await User.findOne({ username });
      if (!user) {
        user = new User({ username, socketId: socket.id });
        await user.save();
      } else {
        user.socketId = socket.id;
        await user.save();
      }
      socket.userId = user._id; // Store userId on the socket object
      console.log(`User ${username} registered with ID ${user._id}`);
      // Emit confirmation that username is set
      io.to(socket.id).emit('usernameSet', { username, userId: user._id });
    } catch (err) {
      console.error('Error setting username:', err);
      io.to(socket.id).emit('usernameSetError', 'Failed to set username. Please try again.');
    }
  });

  // Create a new room
  socket.on('createRoom', async ({ gameType, gameSize = 3 }) => {
    try {
      // Check if MongoDB is connected
      if (mongoose.connection.readyState !== 1) {
        console.error('MongoDB not connected. ReadyState:', mongoose.connection.readyState);
        return io.to(socket.id).emit('roomCreatedError', 'Database connection not available');
      }

      const roomId = Math.random().toString(36).substring(2, 7).toUpperCase();
      const newRoom = new Room({
        roomId,
        gameType,
        players: [socket.userId], // Use the stored user ID
        gameState: {
          board: Array(gameSize).fill().map(() => Array(gameSize).fill(null)),
          currentPlayer: 'X',
          gameSize: gameSize,
          winner: null,
          isGameOver: false,
          isDraw: false
        }
      });
      await newRoom.save();

      socket.join(roomId);
      io.to(socket.id).emit('roomCreated', { roomId });
      console.log(`Room ${roomId} created by user ${socket.userId} with game size ${gameSize}`);
    } catch (err) {
      console.error('Error creating room:', err);
      io.to(socket.id).emit('roomCreatedError', 'Failed to create room. Please try again.');
    }
  });

  // Join an existing room
  socket.on('joinRoom', async ({ roomId }) => {
    try {
      const room = await Room.findOne({ roomId }).populate('players');
      if (!room) {
        return io.to(socket.id).emit('joinFailed', 'Room not found.');
      }

      if (room.players.some(p => p._id.toString() === socket.userId.toString())) {
        return io.to(socket.id).emit('joinFailed', 'You are already in this room.');
      }

      room.players.push(socket.userId);
      await room.save();

      socket.join(roomId);
      io.to(socket.id).emit('roomJoined', { roomId, players: room.players });
      io.to(roomId).emit('playerJoined', { players: room.players });
      console.log(`User ${socket.userId} joined room ${roomId}`);
    } catch (err) {
      console.error('Error joining room:', err);
    }
  });

  // Handle disconnection
  socket.on('disconnect', async () => {
    console.log(`User disconnected: ${socket.id}`);
    try {
      // Find the user by socketId and remove them from all rooms
      const user = await User.findOne({ socketId: socket.id });
      if (user) {
        const rooms = await Room.find({ players: user._id });
        for (const room of rooms) {
          room.players = room.players.filter(pId => pId.toString() !== user._id.toString());
          if (room.players.length === 0) {
            await Room.findByIdAndDelete(room._id);
            console.log(`Room ${room.roomId} is now empty and has been deleted.`);
          } else {
            await room.save();
            io.to(room.roomId).emit('playerLeft', { players: room.players });
            console.log(`User ${user._id} left room ${room.roomId}`);
          }
        }
        await User.findByIdAndDelete(user._id);
      }
    } catch (err) {
      console.error('Error on disconnect:', err);
    }
  });

  // Event to handle chat messages
  socket.on('chatMessage', async({ roomId, message }) => {
    // const user = activeRooms[roomId]?.find(player => player.id === socket.id);
    const user = await User.findOne({ socketId: socket.id });

    if (user) {
      // Broadcast the message to all clients in the same room
      io.to(roomId).emit('message', {
        username: user.username,
        text: message,
        timestamp: new Date().toISOString()
      });
    }
  });

  // TicTacToe Game Events
  socket.on('joinTicTacToeRoom', async ({ roomId, gameSize = 3 }) => {
    try {
      // Check if user has set username
      if (!socket.userId) {
        return io.to(socket.id).emit('joinFailed', 'Please set your username first.');
      }

      const room = await Room.findOne({ roomId }).populate('players');
      if (!room) {
        return io.to(socket.id).emit('joinFailed', 'Room not found.');
      }

      if (room.players.length >= 2) {
        return io.to(socket.id).emit('joinFailed', 'Room is full.');
      }

      // Add player to room
      if (!room.players.some(p => p._id.toString() === socket.userId.toString())) {
        room.players.push(socket.userId);
        
        // Ensure playerSymbols Map is initialized
        if (!room.playerSymbols) {
          room.playerSymbols = new Map();
        }
        
        // Assign symbols to players
        if (room.players.length === 1) {
          room.playerSymbols.set(socket.userId.toString(), 'X');
          console.log(`Assigned X to first player: ${socket.userId}`);
        } else if (room.players.length === 2) {
          room.playerSymbols.set(socket.userId.toString(), 'O');
          room.isFull = true;
          console.log(`Assigned O to second player: ${socket.userId}`);
        }
        
        // Initialize game state if it doesn't exist or if joining with different size
        if (!room.gameState || room.gameState.gameSize !== gameSize) {
          room.gameState = {
            board: Array(gameSize).fill().map(() => Array(gameSize).fill(null)),
            currentPlayer: 'X',
            gameSize: gameSize,
            winner: null,
            isGameOver: false,
            isDraw: false
          };
        }
        
        await room.save();
        console.log(`Room saved. Player symbols:`, Object.fromEntries(room.playerSymbols));
      }

      socket.join(roomId);
      
      // Convert playerSymbols Map to object for JSON serialization
      const playerSymbolsObj = {};
      room.playerSymbols.forEach((value, key) => {
        playerSymbolsObj[key] = value;
      });
      
      const playerSymbol = room.playerSymbols.get(socket.userId.toString());
      console.log(`Player ${socket.userId} joined room ${roomId}, assigned symbol: ${playerSymbol}`);
      console.log('Player symbols:', playerSymbolsObj);
      
      // Fallback: if no symbol is assigned, assign one based on player count
      let finalPlayerSymbol = playerSymbol;
      if (!finalPlayerSymbol) {
        if (room.players.length === 1) {
          finalPlayerSymbol = 'X';
          room.playerSymbols.set(socket.userId.toString(), 'X');
        } else if (room.players.length === 2) {
          finalPlayerSymbol = 'O';
          room.playerSymbols.set(socket.userId.toString(), 'O');
        }
        await room.save();
        console.log(`Fallback: Assigned symbol ${finalPlayerSymbol} to player ${socket.userId}`);
      }
      
      io.to(socket.id).emit('ticTacToeRoomJoined', { 
        roomId, 
        players: room.players,
        gameState: room.gameState,
        playerSymbol: finalPlayerSymbol,
        playerSymbols: playerSymbolsObj
      });
      
      if (room.players.length === 2) {
        // Send gameReady to all players in the room
        io.to(roomId).emit('gameReady', { 
          gameState: room.gameState,
          players: room.players 
        });
        console.log(`Game ready in room ${roomId} with ${room.players.length} players`);
      }
      
      console.log(`User ${socket.userId} joined TicTacToe room ${roomId}`);
    } catch (err) {
      console.error('Error joining TicTacToe room:', err);
    }
  });

  socket.on('makeMove', async ({ roomId, row, col }) => {
    try {
      // Check if user has set username
      if (!socket.userId) {
        return io.to(socket.id).emit('invalidMove', 'Please set your username first.');
      }

      const room = await Room.findOne({ roomId }).populate('players');
      if (!room) return;

      const user = await User.findOne({ socketId: socket.id });
      if (!user) return;

      const playerSymbol = room.playerSymbols.get(user._id.toString());
      if (!playerSymbol) return;

      // Check if it's the player's turn
      if (room.gameState.currentPlayer !== playerSymbol) {
        return io.to(socket.id).emit('invalidMove', 'Not your turn');
      }

      // Check if the cell is empty
      if (room.gameState.board[row][col] !== null) {
        return io.to(socket.id).emit('invalidMove', 'Cell already occupied');
      }

      // Check if game is over
      if (room.gameState.isGameOver) {
        return io.to(socket.id).emit('invalidMove', 'Game is over');
      }

      // Make the move
      room.gameState.board[row][col] = playerSymbol;

      // Check for winner
      const winner = checkWinner(room.gameState.board, room.gameState.gameSize);
      if (winner) {
        room.gameState.winner = winner;
        room.gameState.isGameOver = true;
      } else if (checkDraw(room.gameState.board)) {
        room.gameState.isDraw = true;
        room.gameState.isGameOver = true;
      } else {
        // Switch turns
        room.gameState.currentPlayer = room.gameState.currentPlayer === 'X' ? 'O' : 'X';
      }

      await room.save();

      // Broadcast the move to all players in the room
      io.to(roomId).emit('moveMade', {
        row,
        col,
        symbol: playerSymbol,
        gameState: room.gameState,
        currentPlayer: room.gameState.currentPlayer
      });

    } catch (err) {
      console.error('Error making move:', err);
    }
  });

  socket.on('startGame', async ({ roomId, gameSize = 3 }) => {
    try {
      console.log(`Starting game in room ${roomId} with requested size: ${gameSize}`);
      
      // Check if user has set username
      if (!socket.userId) {
        return io.to(socket.id).emit('invalidMove', 'Please set your username first.');
      }

      const room = await Room.findOne({ roomId }).populate('players');
      if (!room) return;

      console.log(`Current room game size: ${room.gameState?.gameSize || 'undefined'}`);

      // Check if both players are present
      if (room.players.length < 2) {
        return io.to(socket.id).emit('invalidMove', 'Need both players to start the game.');
      }

      // Initialize game state for starting with the new game size
      room.gameState.gameSize = gameSize;
      room.gameState.board = Array(gameSize).fill().map(() => Array(gameSize).fill(null));
      room.gameState.currentPlayer = 'X';
      room.gameState.winner = null;
      room.gameState.isGameOver = false;
      room.gameState.isDraw = false;

      await room.save();

      // Broadcast game start to all players
      io.to(roomId).emit('gameStarted', { gameState: room.gameState });
      console.log(`Game started in room ${roomId} with board size ${gameSize}x${gameSize}`);
    } catch (err) {
      console.error('Error starting game:', err);
    }
  });

  socket.on('resetGame', async ({ roomId, gameSize = 3 }) => {
    try {
      // Check if user has set username
      if (!socket.userId) {
        return io.to(socket.id).emit('invalidMove', 'Please set your username first.');
      }

      const room = await Room.findOne({ roomId });
      if (!room) return;

      // Reset game state
      room.gameState.board = Array(gameSize).fill().map(() => Array(gameSize).fill(null));
      room.gameState.currentPlayer = 'X';
      room.gameState.winner = null;
      room.gameState.isGameOver = false;
      room.gameState.isDraw = false;
      room.gameState.gameSize = gameSize;

      await room.save();

      // Broadcast reset to all players
      io.to(roomId).emit('gameReset', { gameState: room.gameState });
    } catch (err) {
      console.error('Error resetting game:', err);
    }
  });

});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});