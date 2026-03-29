<script setup lang="ts">
import { ref } from 'vue'
import { generateQuiz, OPTION_KEYS, evaluateQuestion, type QuestionData, type OptionKey } from './quizGenerator'
import confetti from 'canvas-confetti'

type OptionState = 'blank' | 'wrong' | 'right'

const initialQuiz = generateQuiz(12)
const questions = ref<QuestionData[]>(initialQuiz.questions)
const correctAnswers = ref<OptionKey[]>(initialQuiz.correctAnswers)
const showSolution = ref(false)

type GameState = { selection: Record<OptionKey, OptionState>[], preRight: Record<number, Record<OptionKey, OptionState>> }

const selectionStates = ref<Record<OptionKey, OptionState>[]>(
  initialQuiz.questions.map(() => ({ A: 'blank', B: 'blank', C: 'blank', D: 'blank', E: 'blank' }))
)

// History State
const history = ref<GameState[]>([])
const historyIndex = ref(-1)
const preRightStates = ref<Record<number, Record<OptionKey, OptionState>>>({})

const difficultyModes = [
  { label: 'Easy', count: 3, options: 4 },
  { label: 'Medium', count: 6, options: 5 },
  { label: 'Hard', count: 9, options: 5 },
  { label: 'Very Hard', count: 12, options: 5 }
]

// Undo/Redo management
function recordHistory() {
  // If we are in the middle of the history stack, cut off the future
  if (historyIndex.value < history.value.length - 1) {
    history.value = history.value.slice(0, historyIndex.value + 1)
  }
  // Save deep copy of current state
  history.value.push(JSON.parse(JSON.stringify({
    selection: selectionStates.value,
    preRight: preRightStates.value
  })))
  historyIndex.value++
}

function undo() {
  if (historyIndex.value > 0) {
    historyIndex.value--
    const state = history.value[historyIndex.value];
    if (state) {
      // We clone again when restoring to ensure the history record stays immutable
      selectionStates.value = JSON.parse(JSON.stringify(state.selection));
      preRightStates.value = JSON.parse(JSON.stringify(state.preRight));
    }
  }
}

function redo() {
  if (historyIndex.value < history.value.length - 1) {
    historyIndex.value++
    const state = history.value[historyIndex.value];
    if (state) {
      selectionStates.value = JSON.parse(JSON.stringify(state.selection));
      preRightStates.value = JSON.parse(JSON.stringify(state.preRight));
    }
  }
}

function generateNewQuiz(count: number = questions.value.length, options?: number) {
  // If options not provided, try to detect from current questions or default to 5
  const opts = options || Object.keys(questions.value[0]?.options || {}).length || 5
  
  let quiz = generateQuiz(count, opts)

  // Retry generation to ensure validity and uniqueness
  let attempts = 0
  const maxAttempts = 20
  
  while (attempts < maxAttempts) {
    // Validate indices and keys
    const isValid = quiz.questions.every(q => {
      const validIndex = q.targetIndex === undefined || q.targetIndex < count
      const validKey = q.targetKey === undefined || (q.targetKey.charCodeAt(0) - 65 < opts)
      return validIndex && validKey
    })

    if (isValid) {
      // For manageable sizes, check if the puzzle has exactly ONE solution
      // With optimizations, we can comfortably check up to 10 questions (9.7M combinations)
      const solutionCount = count <= 10 ? countSolutions(quiz.questions, opts) : 1
      if (solutionCount === 1) break
    }

    quiz = generateQuiz(count, opts)
    attempts++
  }

  questions.value = quiz.questions
  correctAnswers.value = quiz.correctAnswers
  showSolution.value = false
  
  // Reset states
  selectionStates.value = questions.value.map(() => ({ 
    A: 'blank', B: 'blank', C: 'blank', D: 'blank', E: 'blank' 
  }))

  // Reset History for new game
  history.value = []
  historyIndex.value = -1
  preRightStates.value = {}
  recordHistory()
}

function restartQuiz() {
  selectionStates.value = questions.value.map(() => ({ 
    A: 'blank', B: 'blank', C: 'blank', D: 'blank', E: 'blank' 
  }))
  showSolution.value = false
  history.value = []
  historyIndex.value = -1
  preRightStates.value = {}
  recordHistory()
}

function questionStatus(index: number) {
  const states = selectionStates.value[index]
  const selectedKey = (Object.keys(states) as OptionKey[]).find(k => states[k] === 'right')
  
  if (!selectedKey) return 'neutral'

  const currentAnswers = selectionStates.value.map(s => {
    const key = (Object.keys(s) as OptionKey[]).find(k => s[k] === 'right')
    return key || undefined
  })

  const calculatedTruth = evaluateQuestion(questions.value[index], index, currentAnswers, questions.value)
  const selectedValue = questions.value[index].options[selectedKey]
  
  return selectedValue === calculatedTruth ? 'valid' : 'invalid'
}

// Brute force solver to check for uniqueness
function countSolutions(qs: QuestionData[], numOptions: number): number {
  const keys = OPTION_KEYS.slice(0, numOptions)
  const current = new Array<OptionKey | undefined>(qs.length)
  let solutions = 0
  
  const search = (depth: number) => {
    if (solutions > 1) return // Stop early if not unique

    if (depth === qs.length) {
      for (let i = 0; i < qs.length; i++) {
        const truth = evaluateQuestion(qs[i], i, current, qs)
        if (qs[i].options[current[i] as OptionKey] !== truth) return
      }
      solutions++
      return
    }

    for (let i = 0; i < numOptions; i++) {
      current[depth] = keys[i]
      search(depth + 1)
    }
  }

  search(0)
  return solutions
}

function checkCompletion() {
  // Get current answers from the board
  const currentAnswers = selectionStates.value.map(s => {
    const key = (Object.keys(s) as OptionKey[]).find(k => s[k] === 'right')
    return key || undefined
  })

  // Ensure all questions have an answer selected
  const allAnswered = currentAnswers.every(a => a !== undefined)

  if (allAnswered) {
    // Check if all question bars are green (valid)
    const allCorrect = questions.value.every((_, index) => questionStatus(index) === 'valid')

    if (allCorrect) {
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 }
      })
    }
  }
}

function cycleState(index: number, key: OptionKey) {
  const current = selectionStates.value[index][key]

  // If an answer is selected as 'right', prevent interacting with any other options
  const hasRight = Object.values(selectionStates.value[index]).includes('right')
  if (hasRight && current !== 'right') {
    return
  }

  const next: OptionState = current === 'blank' ? 'wrong' : current === 'wrong' ? 'right' : 'blank'
  
  // If unchecking a 'right' answer, restore the previous state of other options
  if (current === 'right' && next === 'blank') {
    if (preRightStates.value[index]) {
      const saved = preRightStates.value[index]
      OPTION_KEYS.forEach(k => {
        if (k !== key) {
          selectionStates.value[index][k] = saved[k]
        }
      })
      delete preRightStates.value[index]
    }
  }

  selectionStates.value[index][key] = next

  // Auto-mark others as wrong if this one is chosen as right
  if (next === 'right') {
    // Save current state of this question before overwriting
    preRightStates.value[index] = { ...selectionStates.value[index] }
    
    OPTION_KEYS.forEach(k => {
      if (k !== key) {
        selectionStates.value[index][k] = 'wrong'
      }
    })
  }

  recordHistory()
  checkCompletion()
}

// Initialize history
recordHistory()
</script>

<template>
  <div class="quiz-wrapper">
    <h1>Self-Referential Puzzle</h1>

    <p class="instructions">Click once to mark wrong (red), twice to mark correct (green), third click clears.</p>

    <div class="difficulty-controls">
      <button 
        v-for="mode in difficultyModes" 
        :key="mode.count"
        :class="{ active: questions.length === mode.count }"
        @click="generateNewQuiz(mode.count, mode.options)"
      >{{ mode.label }}</button>
    </div>

    <div class="game-controls">
      <button @click="generateNewQuiz()" class="new-quiz-btn">New Puzzle</button>
      <button @click="restartQuiz" class="restart-btn">Restart</button>
      <button @click="showSolution = !showSolution" class="reveal-btn">
        {{ showSolution ? 'Hide Solution' : 'Reveal Solution' }}
      </button>
    </div>
    
    <div v-if="showSolution" class="solution-display">
      <strong>Answer Key:</strong><br><code>{{ correctAnswers.map((ans, i) => i > 0 && i % 3 === 0 ? '\n' + ans : ans).join('') }}</code>
    </div>
    
    <div class="history-controls">
      <button @click="undo" :disabled="historyIndex <= 0" class="history-btn">↶ Undo</button>
      <button @click="redo" :disabled="historyIndex >= history.length - 1" class="history-btn">Redo ↷</button>
    </div>

    <div class="questions-container">
      <div v-for="(q, index) in questions" :key="index" class="question-card">
        <div class="question-top">
          <div class="question-number">{{ index + 1 }}.</div>
          <div class="question-text">{{ q.text }}</div>
        </div>
        <div class="question-bar" :class="questionStatus(index)"></div>
        <div class="answers-list">
          <label v-for="(value, letter) in q.options" :key="letter" :class="selectionStates[index][letter]" @click.prevent="cycleState(index, letter as OptionKey)">
            <span class="letter">{{ letter }}.</span>
            <span class="answer">{{ value }}</span>
          </label>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.quiz-wrapper {
  max-width: 1200px;
  width: 100%;
  box-sizing: border-box;
  margin: 0 auto;
  padding: 24px;
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
  color: #1f2937;
  background: #f7f7fb;
  min-height: 100vh;
}
.questions-container {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  width: 100%;
  column-gap: 24px;
  row-gap: 24px;
}
@media (max-width: 1100px) {
  .questions-container {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
}
.history-controls {
  display: flex;
  gap: 10px;
  justify-content: center;
  margin-bottom: 20px;
}
.difficulty-controls {
  display: flex;
  gap: 10px;
  margin-bottom: 16px;
  justify-content: center;
}
.game-controls {
  display: flex;
  gap: 10px;
  justify-content: center;
  margin-bottom: 20px;
}
button {
  padding: 10px 20px;
  border: 1px solid #d1d5db;
  background: white;
  border-radius: 6px;
  cursor: pointer;
  font-size: 1rem;
}
button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.new-quiz-btn {
  background-color: #10b981;
  color: white;
  border-color: #059669;
}
.restart-btn {
  background-color: #f59e0b;
  color: white;
  border-color: #d97706;
}
.reveal-btn {
  background-color: #6366f1;
  color: white;
  border-color: #4f46e5;
}
.solution-display {
  text-align: center;
  margin-bottom: 20px;
  font-size: 1.1rem;
  background: #e0e7ff;
  padding: 12px;
  border-radius: 8px;
  border: 1px solid #c7d2fe;
  white-space: pre-line;
}
button.active {
  background: #2563eb;
  color: white;
  border-color: #2563eb;
}
.info-box {
  padding: 10px;
  background: #fffbeb;
  border: 1px solid #fcd34d;
  border-radius: 6px;
  margin-bottom: 20px;
  color: #92400e;
  font-size: 0.9em;
}
.instructions {
  font-size: 0.95rem;
  color: #4b5563;
  margin-bottom: 12px;
}
.question-card {
  background: white;
  border: 1px solid #d1d5db;
  border-radius: 10px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  min-height: 200px;
}
.question-top {
  display: flex;
  gap: 8px;
  margin-bottom: 4px;
  font-size: 0.9rem;
}
.question-number {
  font-weight: 700;
}
.question-text {
  flex: 1;
}
.question-bar {
  height: 4px;
  border-radius: 4px;
  background: #d1d5db;
  margin-bottom: 6px;
  margin-top: auto;
}
.question-bar.valid {
  background: #22c55e;
}
.question-bar.invalid {
  background: #ef4444;
}
.question-bar.neutral {
  background: #9ca3af;
}
.answers-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 2px;
}
.answers-list label {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 4px;
  border: 1px solid #c6c6c6;
  border-radius: 8px;
  cursor: pointer;
  transition: all .2s ease;
  font-size: 0.85em;
}
.answers-list label:hover {
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.07);
}
.answers-list label.right {
  background: #dcfce7;
  border-color: #22c55e;
}
.answers-list label.wrong {
  background: #fee2e2;
  border-color: #ef4444;
}
.letter {
  font-weight: 700;
}
.answer {
  color: #1f2937;
}
</style>
