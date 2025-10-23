const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const roomSchema = new Schema({
  roomId: {
    type: String,
    required: true,
    unique: true
  },
  players: [{
    type: Schema.Types.ObjectId,
    ref: 'User'
  }],
  gameType: {
    type: String,
    required: true
  },
  isFull: {
    type: Boolean,
    default: false
  },
  // TicTacToe specific fields
  gameState: {
    board: {
      type: [[String]],
      default: function() {
        return Array(3).fill().map(() => Array(3).fill(null));
      }
    },
    currentPlayer: {
      type: String,
      default: 'X'
    },
    gameSize: {
      type: Number,
      default: 3
    },
    winner: {
      type: String,
      default: null
    },
    isGameOver: {
      type: Boolean,
      default: false
    },
    isDraw: {
      type: Boolean,
      default: false
    }
  },
  playerSymbols: {
    type: Map,
    of: String,
    default: new Map()
  }
}, {
  timestamps: true
});

const Room = mongoose.model('Room', roomSchema);
module.exports = Room;