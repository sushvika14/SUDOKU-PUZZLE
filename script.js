const boardEl = document.querySelector("#board");
const difficultyEl = document.querySelector("#difficulty");
const difficultyLabelEl = document.querySelector("#difficultyLabel");
const timerEl = document.querySelector("#timer");
const mistakesEl = document.querySelector("#mistakes");
const statusEl = document.querySelector("#status");
const autoCheckEl = document.querySelector("#autoCheck");
const highlightSameEl = document.querySelector("#highlightSame");

const difficultySettings = {
  easy: 36,
  medium: 45,
  hard: 52,
  expert: 58
};

let puzzle = [];
let solution = [];
let entries = [];
let selectedIndex = 0;
let mistakes = 0;
let seconds = 0;
let timerId = null;
let solved = false;

function emptyGrid() {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function canPlace(grid, row, col, value) {
  for (let i = 0; i < 9; i++) {
    if (grid[row][i] === value || grid[i][col] === value) return false;
  }

  const boxRow = Math.floor(row / 3) * 3;
  const boxCol = Math.floor(col / 3) * 3;
  for (let r = boxRow; r < boxRow + 3; r++) {
    for (let c = boxCol; c < boxCol + 3; c++) {
      if (grid[r][c] === value) return false;
    }
  }

  return true;
}

function solveGrid(grid) {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] !== 0) continue;

      for (const value of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])) {
        if (!canPlace(grid, row, col, value)) continue;
        grid[row][col] = value;
        if (solveGrid(grid)) return true;
        grid[row][col] = 0;
      }

      return false;
    }
  }

  return true;
}

function countSolutions(grid, limit = 2) {
  let bestRow = -1;
  let bestCol = -1;
  let bestCandidates = null;

  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (grid[row][col] !== 0) continue;

      const candidates = [];
      for (let value = 1; value <= 9; value++) {
        if (canPlace(grid, row, col, value)) candidates.push(value);
      }

      if (candidates.length === 0) return 0;
      if (!bestCandidates || candidates.length < bestCandidates.length) {
        bestRow = row;
        bestCol = col;
        bestCandidates = candidates;
      }
    }
  }

  if (!bestCandidates) return 1;

  let total = 0;
  for (const value of bestCandidates) {
    grid[bestRow][bestCol] = value;
    total += countSolutions(grid, limit);
    grid[bestRow][bestCol] = 0;
    if (total >= limit) return total;
  }

  return total;
}

function generateSolution() {
  const grid = emptyGrid();
  solveGrid(grid);
  return grid;
}

function createPuzzle(fullGrid, blanks) {
  const grid = fullGrid.map((row) => [...row]);
  const positions = shuffle(Array.from({ length: 81 }, (_, index) => index));

  let removed = 0;
  for (const position of positions) {
    if (removed >= blanks) break;

    const row = Math.floor(position / 9);
    const col = position % 9;
    const previous = grid[row][col];
    grid[row][col] = 0;

    const trial = grid.map((gridRow) => [...gridRow]);
    if (countSolutions(trial) === 1) {
      removed += 1;
    } else {
      grid[row][col] = previous;
    }
  }

  return grid;
}

function gridToFlat(grid) {
  return grid.flat();
}

function formatTime(totalSeconds) {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const secs = String(totalSeconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function startTimer() {
  clearInterval(timerId);
  seconds = 0;
  timerEl.textContent = formatTime(seconds);
  timerId = setInterval(() => {
    seconds += 1;
    timerEl.textContent = formatTime(seconds);
  }, 1000);
}

function announce(message, isError = false) {
  statusEl.textContent = message;
  statusEl.style.background = isError ? "#ffe4df" : "#edf7f6";
  statusEl.style.color = isError ? "#b42318" : "#115e59";
}

function indexToRowCol(index) {
  return {
    row: Math.floor(index / 9),
    col: index % 9
  };
}

function isPeer(index, selected) {
  const a = indexToRowCol(index);
  const b = indexToRowCol(selected);
  return (
    a.row === b.row ||
    a.col === b.col ||
    (Math.floor(a.row / 3) === Math.floor(b.row / 3) &&
      Math.floor(a.col / 3) === Math.floor(b.col / 3))
  );
}

function renderBoard() {
  boardEl.innerHTML = "";
  const selectedValue = entries[selectedIndex];

  entries.forEach((value, index) => {
    const cell = document.createElement("button");
    const isGiven = puzzle[index] !== 0;
    cell.className = "cell";
    cell.type = "button";
    cell.setAttribute("role", "gridcell");
    cell.setAttribute("aria-label", `Row ${Math.floor(index / 9) + 1}, column ${(index % 9) + 1}`);
    cell.textContent = value === 0 ? "" : value;

    if (isGiven) cell.classList.add("given");
    if (index === selectedIndex) cell.classList.add("selected");
    if (index !== selectedIndex && isPeer(index, selectedIndex)) cell.classList.add("peer");
    if (highlightSameEl.checked && value !== 0 && value === selectedValue) cell.classList.add("same");
    if (!isGiven && value !== 0 && value !== solution[index]) cell.classList.add("error");
    if (!isGiven && value !== 0 && value === solution[index]) cell.classList.add("correct");

    cell.addEventListener("click", () => {
      selectedIndex = index;
      renderBoard();
    });

    boardEl.appendChild(cell);
  });
}

function newGame() {
  const difficulty = difficultyEl.value;
  solution = gridToFlat(generateSolution());
  puzzle = gridToFlat(createPuzzle(
    Array.from({ length: 9 }, (_, row) => solution.slice(row * 9, row * 9 + 9)),
    difficultySettings[difficulty]
  ));
  entries = [...puzzle];
  selectedIndex = puzzle.findIndex((value) => value === 0);
  if (selectedIndex === -1) selectedIndex = 0;
  mistakes = 0;
  solved = false;
  mistakesEl.textContent = mistakes;
  difficultyLabelEl.textContent = difficulty[0].toUpperCase() + difficulty.slice(1);
  startTimer();
  renderBoard();
  announce("Fresh puzzle generated.");
}

function setNumber(value) {
  if (solved || puzzle[selectedIndex] !== 0) return;

  const current = entries[selectedIndex];
  entries[selectedIndex] = value;

  if (value !== 0 && autoCheckEl.checked && value !== solution[selectedIndex] && current !== value) {
    mistakes += 1;
    mistakesEl.textContent = mistakes;
    announce("That number does not fit this square.", true);
  } else if (value !== 0) {
    announce("Move added.");
  } else {
    announce("Square cleared.");
  }

  renderBoard();
  checkWin();
}

function checkBoard() {
  const emptyCount = entries.filter((value) => value === 0).length;
  const wrongCount = entries.filter((value, index) => value !== 0 && value !== solution[index]).length;

  if (wrongCount > 0) {
    announce(`${wrongCount} square${wrongCount === 1 ? "" : "s"} need another look.`, true);
    renderBoard();
    return;
  }

  if (emptyCount > 0) {
    announce(`${emptyCount} empty square${emptyCount === 1 ? "" : "s"} left.`);
    return;
  }

  completePuzzle("Puzzle complete. Nice solve.");
}

function checkWin() {
  if (entries.some((value) => value === 0)) return;
  if (entries.every((value, index) => value === solution[index])) {
    completePuzzle("Puzzle complete. Nice solve.");
  }
}

function completePuzzle(message) {
  solved = true;
  clearInterval(timerId);
  announce(`${message} Time: ${formatTime(seconds)}.`);
  renderBoard();
}

function giveHint() {
  if (solved) return;
  const emptyIndexes = entries
    .map((value, index) => (value === 0 || value !== solution[index] ? index : -1))
    .filter((index) => index !== -1 && puzzle[index] === 0);

  if (emptyIndexes.length === 0) {
    checkBoard();
    return;
  }

  const index = emptyIndexes[Math.floor(Math.random() * emptyIndexes.length)];
  entries[index] = solution[index];
  selectedIndex = index;
  renderBoard();
  announce("Hint placed.");
  checkWin();
}

function solvePuzzle() {
  entries = [...solution];
  solved = true;
  clearInterval(timerId);
  renderBoard();
  announce("Solved puzzle revealed.");
}

function clearEntries() {
  entries = entries.map((value, index) => (puzzle[index] === 0 ? 0 : value));
  solved = false;
  mistakes = 0;
  mistakesEl.textContent = mistakes;
  startTimer();
  renderBoard();
  announce("Your entries were cleared.");
}

document.querySelector("#newGame").addEventListener("click", newGame);
document.querySelector("#checkBoard").addEventListener("click", checkBoard);
document.querySelector("#hint").addEventListener("click", giveHint);
document.querySelector("#solve").addEventListener("click", solvePuzzle);
document.querySelector("#clear").addEventListener("click", clearEntries);
highlightSameEl.addEventListener("change", renderBoard);
difficultyEl.addEventListener("change", newGame);

document.querySelectorAll("[data-number]").forEach((button) => {
  button.addEventListener("click", () => setNumber(Number(button.dataset.number)));
});

document.addEventListener("keydown", (event) => {
  const key = event.key;
  const row = Math.floor(selectedIndex / 9);
  const col = selectedIndex % 9;

  if (/^[1-9]$/.test(key)) setNumber(Number(key));
  if (key === "Backspace" || key === "Delete" || key === "0") setNumber(0);
  if (key === "ArrowUp") selectedIndex = Math.max(0, row - 1) * 9 + col;
  if (key === "ArrowDown") selectedIndex = Math.min(8, row + 1) * 9 + col;
  if (key === "ArrowLeft") selectedIndex = row * 9 + Math.max(0, col - 1);
  if (key === "ArrowRight") selectedIndex = row * 9 + Math.min(8, col + 1);

  if (key.startsWith("Arrow")) {
    event.preventDefault();
    renderBoard();
  }
});

newGame();
