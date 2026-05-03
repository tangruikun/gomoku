const SIZE = 15;
const EMPTY = 0;
const BLACK = 1;
const WHITE = 2;
const DIRECTIONS = [
  [1, 0],
  [0, 1],
  [1, 1],
  [1, -1],
];
const STAR_POINTS = new Set(["3,3", "3,11", "7,7", "11,3", "11,11"]);

const boardElement = document.querySelector("#board");
const statusText = document.querySelector("#statusText");
const turnDisplay = document.querySelector("#turnDisplay");
const restartButton = document.querySelector("#restartButton");
const undoButton = document.querySelector("#undoButton");
const modeButtons = document.querySelectorAll("[data-mode]");
const playerButtons = document.querySelectorAll("[data-player]");
const blackScoreElement = document.querySelector("#blackScore");
const whiteScoreElement = document.querySelector("#whiteScore");
const moveList = document.querySelector("#moveList");
const moveCount = document.querySelector("#moveCount");

const state = {
  board: createBoard(),
  current: BLACK,
  mode: "single",
  humanColor: BLACK,
  gameOver: false,
  winner: null,
  computerTimer: null,
  scores: { [BLACK]: 0, [WHITE]: 0 },
  moves: [],
};

function createBoard() {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(EMPTY));
}

function colorName(color) {
  return color === BLACK ? "黑棋" : "白棋";
}

function opponent(color) {
  return color === BLACK ? WHITE : BLACK;
}

function renderBoard() {
  boardElement.innerHTML = "";

  for (let row = 0; row < SIZE; row += 1) {
    for (let col = 0; col < SIZE; col += 1) {
      const cell = document.createElement("button");
      cell.className = "cell";
      cell.type = "button";
      cell.dataset.row = row;
      cell.dataset.col = col;
      cell.setAttribute("role", "gridcell");
      cell.setAttribute("aria-label", `${row + 1}行${col + 1}列`);

      if (STAR_POINTS.has(`${row},${col}`)) {
        cell.classList.add("star");
      }

      const value = state.board[row][col];
      if (value !== EMPTY) {
        const stone = document.createElement("span");
        stone.className = `stone ${value === BLACK ? "black" : "white"}`;
        cell.append(stone);
      }

      cell.addEventListener("click", () => handleMove(row, col));
      boardElement.append(cell);
    }
  }
}

function renderStatus(message) {
  const colorClass = state.current === BLACK ? "black" : "white";
  turnDisplay.innerHTML = `<span class="stone mini ${colorClass}"></span><strong>${colorName(state.current)}</strong>`;
  statusText.textContent = message ?? `${colorName(state.current)}落子。`;
  blackScoreElement.textContent = state.scores[BLACK];
  whiteScoreElement.textContent = state.scores[WHITE];
  moveCount.textContent = `${state.moves.length} 手`;
  moveList.innerHTML = state.moves
    .slice()
    .reverse()
    .map((move) => `<li>${colorName(move.color)}：${move.row + 1}, ${move.col + 1}</li>`)
    .join("");
  undoButton.disabled = !canUndo();
}

function handleMove(row, col) {
  if (state.gameOver || state.board[row][col] !== EMPTY) return;
  if (state.mode === "single" && state.current !== state.humanColor) return;

  placeMove(row, col, state.current);

  if (!state.gameOver && state.mode === "single" && state.current !== state.humanColor) {
    scheduleComputerMove(280);
  }
}

function placeMove(row, col, color) {
  state.board[row][col] = color;
  state.moves.push({ row, col, color });
  renderBoard();

  const result = findWinner(row, col, color);
  if (result) {
    state.gameOver = true;
    state.winner = color;
    state.scores[color] += 1;
    markWinningCells(result);
    renderStatus(`${colorName(color)}连成五子，获胜。`);
    return;
  }

  if (state.moves.length === SIZE * SIZE) {
    state.gameOver = true;
    renderStatus("棋盘已满，本局平局。");
    return;
  }

  state.current = opponent(color);
  renderStatus(
    state.mode === "single" && state.current !== state.humanColor
      ? "电脑正在思考。"
      : `${colorName(state.current)}落子。`,
  );
}

function findWinner(row, col, color) {
  for (const [dx, dy] of DIRECTIONS) {
    const line = [[row, col]];
    line.push(...collect(row, col, dx, dy, color));
    line.unshift(...collect(row, col, -dx, -dy, color));

    if (line.length >= 5) {
      return line.slice(0, 5);
    }
  }

  return null;
}

function collect(row, col, dx, dy, color) {
  const cells = [];
  let nextRow = row + dy;
  let nextCol = col + dx;

  while (inside(nextRow, nextCol) && state.board[nextRow][nextCol] === color) {
    cells.push([nextRow, nextCol]);
    nextRow += dy;
    nextCol += dx;
  }

  return cells;
}

function inside(row, col) {
  return row >= 0 && row < SIZE && col >= 0 && col < SIZE;
}

function markWinningCells(cells) {
  for (const [row, col] of cells) {
    const selector = `.cell[data-row="${row}"][data-col="${col}"]`;
    boardElement.querySelector(selector)?.classList.add("winning");
  }
}

function computerMove() {
  state.computerTimer = null;
  if (state.gameOver) return;

  const best = chooseComputerMove(state.current);
  if (best) {
    placeMove(best.row, best.col, state.current);
  }
}

function chooseComputerMove(color) {
  const emptyCells = getCandidateCells();
  const rival = opponent(color);
  let bestMove = emptyCells[0];
  let bestScore = -Infinity;

  for (const cell of emptyCells) {
    const attack = scoreMove(cell.row, cell.col, color);
    const defense = scoreMove(cell.row, cell.col, rival) * 0.92;
    const centerBias = 10 - Math.hypot(cell.row - 7, cell.col - 7);
    const score = Math.max(attack, defense) + centerBias;

    if (score > bestScore) {
      bestScore = score;
      bestMove = cell;
    }
  }

  return bestMove;
}

function getCandidateCells() {
  if (state.moves.length === 0) return [{ row: 7, col: 7 }];

  const candidates = new Map();
  for (const move of state.moves) {
    for (let row = move.row - 2; row <= move.row + 2; row += 1) {
      for (let col = move.col - 2; col <= move.col + 2; col += 1) {
        if (inside(row, col) && state.board[row][col] === EMPTY) {
          candidates.set(`${row},${col}`, { row, col });
        }
      }
    }
  }

  return [...candidates.values()];
}

function scoreMove(row, col, color) {
  let score = 0;

  state.board[row][col] = color;
  for (const [dx, dy] of DIRECTIONS) {
    const left = countLine(row, col, -dx, -dy, color);
    const right = countLine(row, col, dx, dy, color);
    const total = left.count + right.count + 1;
    const openEnds = Number(left.open) + Number(right.open);
    score = Math.max(score, patternScore(total, openEnds));
  }
  state.board[row][col] = EMPTY;

  return score;
}

function countLine(row, col, dx, dy, color) {
  let count = 0;
  let nextRow = row + dy;
  let nextCol = col + dx;

  while (inside(nextRow, nextCol) && state.board[nextRow][nextCol] === color) {
    count += 1;
    nextRow += dy;
    nextCol += dx;
  }

  return {
    count,
    open: inside(nextRow, nextCol) && state.board[nextRow][nextCol] === EMPTY,
  };
}

function patternScore(total, openEnds) {
  if (total >= 5) return 1_000_000;
  if (total === 4 && openEnds === 2) return 120_000;
  if (total === 4 && openEnds === 1) return 30_000;
  if (total === 3 && openEnds === 2) return 8_000;
  if (total === 3 && openEnds === 1) return 1_200;
  if (total === 2 && openEnds === 2) return 650;
  if (total === 2 && openEnds === 1) return 160;
  return 20 + total * 12 + openEnds * 8;
}

function scheduleComputerMove(delay) {
  cancelComputerMove();
  state.computerTimer = window.setTimeout(computerMove, delay);
}

function cancelComputerMove() {
  if (state.computerTimer) {
    window.clearTimeout(state.computerTimer);
    state.computerTimer = null;
  }
}

function canUndo() {
  if (state.moves.length === 0) return false;
  if (state.mode === "double") return true;

  const lastMove = state.moves[state.moves.length - 1];
  return lastMove.color === state.humanColor || state.moves.some((move) => move.color === state.humanColor);
}

function undoMove() {
  if (!canUndo()) return;

  cancelComputerMove();

  if (state.winner) {
    state.scores[state.winner] = Math.max(0, state.scores[state.winner] - 1);
  }

  const undoCount = getUndoCount();
  for (let index = 0; index < undoCount; index += 1) {
    const move = state.moves.pop();
    if (move) {
      state.board[move.row][move.col] = EMPTY;
    }
  }

  state.gameOver = false;
  state.winner = null;
  state.current = state.mode === "single" ? state.humanColor : getNextColor();
  renderBoard();
  renderStatus(state.moves.length === 0 ? "已回到开局。" : `已反悔，轮到${colorName(state.current)}。`);
}

function getUndoCount() {
  if (state.mode === "double") return 1;

  const lastMove = state.moves[state.moves.length - 1];
  if (lastMove.color === state.humanColor) return 1;
  return state.moves.length >= 2 ? 2 : 0;
}

function getNextColor() {
  const lastMove = state.moves[state.moves.length - 1];
  return lastMove ? opponent(lastMove.color) : BLACK;
}

function resetGame(keepScores = true) {
  cancelComputerMove();
  state.board = createBoard();
  state.current = BLACK;
  state.gameOver = false;
  state.winner = null;
  state.moves = [];
  if (!keepScores) {
    state.scores[BLACK] = 0;
    state.scores[WHITE] = 0;
  }
  renderBoard();
  renderStatus("黑棋先手，落子开始。");

  if (state.mode === "single" && state.humanColor === WHITE) {
    scheduleComputerMove(320);
  }
}

function setActiveButton(buttons, activeButton) {
  buttons.forEach((button) => {
    button.classList.toggle("active", button === activeButton);
  });
}

modeButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.mode = button.dataset.mode;
    setActiveButton(modeButtons, button);
    resetGame();
  });
});

playerButtons.forEach((button) => {
  button.addEventListener("click", () => {
    state.humanColor = button.dataset.player === "black" ? BLACK : WHITE;
    setActiveButton(playerButtons, button);
    resetGame();
  });
});

restartButton.addEventListener("click", () => resetGame());
undoButton.addEventListener("click", undoMove);

renderBoard();
renderStatus("黑棋先手，落子开始。");
