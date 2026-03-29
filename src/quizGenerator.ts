export type OptionKey = 'A' | 'B' | 'C' | 'D' | 'E'
export const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D', 'E']

export interface QuestionData {
  text: string
  options: Record<OptionKey, string>
  type: number
  targetKey?: OptionKey
  targetIndex?: number
}

export interface Quiz {
  questions: QuestionData[]
  correctAnswers: OptionKey[]
}

const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min
const getRandomItem = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]

export function evaluateQuestion(
  q: QuestionData,
  qIndex: number,
  currentAnswers: (OptionKey | undefined)[],
  allQuestions: QuestionData[]
): string | undefined {
  let calculatedTruth: string | undefined
  const { type, targetKey, targetIndex } = q
  const len = allQuestions.length

  if (type === 0 && targetIndex !== undefined) {
    calculatedTruth = currentAnswers[targetIndex]
  } else if (type === 1 && targetKey) {
    let count = 0
    for (let i = 0; i < len; i++) {
      if (currentAnswers[i] === targetKey) count++
    }
    calculatedTruth = count.toString()
  } else if (type === 2 && targetKey) {
    let foundIdx = -1
    for (let i = 0; i < len; i++) {
      if (currentAnswers[i] === targetKey) { foundIdx = i; break }
    }
    calculatedTruth = foundIdx === -1 ? 'None' : (foundIdx + 1).toString()
  } else if (type === 3 && targetKey) {
    let foundIdx = -1
    for (let i = len - 1; i >= 0; i--) {
      if (currentAnswers[i] === targetKey) { foundIdx = i; break }
    }
    calculatedTruth = foundIdx === -1 ? 'None' : (foundIdx + 1).toString()
  } else if (type === 4) {
    const val = currentAnswers[qIndex]
    if (val) {
      let found = -1
      for (let i = qIndex + 1; i < len; i++) {
        if (currentAnswers[i] === val) { found = i; break }
      }
      calculatedTruth = found === -1 ? 'None' : (found + 1).toString()
    }
  } else if (type === 5) {
    const val = currentAnswers[qIndex]
    if (val) {
      let found = -1
      for (let i = qIndex - 1; i >= 0; i--) {
        if (currentAnswers[i] === val) { found = i; break }
      }
      calculatedTruth = found === -1 ? 'None' : (found + 1).toString()
    }
  } else if (type === 6 && targetIndex !== undefined) {
    const v1 = currentAnswers[qIndex]
    const v2 = currentAnswers[targetIndex]
    if (v1 && v2) {
      const dist = Math.abs(v1.charCodeAt(0) - v2.charCodeAt(0))
      calculatedTruth = dist.toString()
    }
  } else if (type === 7) {
    let count = 0
    for (let i = 0; i < len; i++) {
      const a = currentAnswers[i]
      if (a === 'A' || a === 'E') count++
    }
    calculatedTruth = count.toString()
  } else if (type === 8) {
    let count = 0
    for (let i = 0; i < len; i++) {
      const a = currentAnswers[i]
      if (a && a !== 'A' && a !== 'E') count++
    }
    calculatedTruth = count.toString()
  } else if (type === 9) {
    const counts = [0, 0, 0, 0, 0]
    for (let i = 0; i < len; i++) {
      const a = currentAnswers[i]
      if (a) counts[a.charCodeAt(0) - 65]++
    }
    let max = -1, winner = -1, tie = false
    for (let i = 0; i < 5; i++) {
      if (counts[i] > max) { max = counts[i]; winner = i; tie = false }
      else if (counts[i] === max && max > 0) tie = true
    }
    calculatedTruth = (tie || winner === -1) ? 'None' : OPTION_KEYS[winner]
  } else if (type === 10) {
    const counts = [0, 0, 0, 0, 0]
    for (let i = 0; i < len; i++) {
      const a = currentAnswers[i]
      if (a) counts[a.charCodeAt(0) - 65]++
    }
    let min = Infinity, winner = -1, tie = false
    for (let i = 0; i < 5; i++) {
      if (counts[i] < min) { min = counts[i]; winner = i; tie = false }
      else if (counts[i] === min) tie = true
    }
    calculatedTruth = tie ? 'None' : OPTION_KEYS[winner]
  } else if (type === 11) {
    const val = currentAnswers[qIndex]
    if (val) {
      let found = -1
      for (let i = len - 1; i >= 0; i--) {
        if (currentAnswers[i] === val) { found = i; break }
      }
      calculatedTruth = (found + 1).toString()
    }
  } else if (type === 12) {
    const val = currentAnswers[qIndex]
    if (val) {
      let found = -1
      for (let i = 0; i < len; i++) {
        if (currentAnswers[i] === val) { found = i; break }
      }
      calculatedTruth = (found + 1).toString()
    }
  }

  return calculatedTruth
}

export function generateQuiz(length: number = 12, numOptions: number = 5): Quiz {
  const keys = OPTION_KEYS.slice(0, numOptions)
  // Generate a random answer key first
  const correctAnswers: OptionKey[] = Array.from({ length }, () => getRandomItem(keys))
  const questions: QuestionData[] = []
  const usedTexts = new Set<string>()

  // Generate random numeric options within a valid range
  const generateNumericOptions = (
    truthStr: string,
    rangeStart: number,
    rangeEnd: number,
    correctKey: OptionKey,
    includeNone: boolean = false,
    totalLength: number = 12
  ): Record<OptionKey, string> => {

    const numDistractorsNeeded = keys.length - 1;
    const distractors = new Set<string>();

    let potential = Array.from({ length: rangeEnd - rangeStart + 1 }, (_, i) => (rangeStart + i).toString())
      .filter(x => x !== truthStr);

    // If "None" is allowed and not the truth, add it to the pool
    if (includeNone && truthStr !== 'None') {
        potential.push('None');
    }
    
    // Shuffle the potential pool so "None" is treated as just another candidate
    for (let i = potential.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [potential[i], potential[j]] = [potential[j], potential[i]];
    }

    const remainingNeeded = numDistractorsNeeded - distractors.size;

    if (potential.length <= remainingNeeded) {
        potential.forEach(p => distractors.add(p));
    } else {
        // Take a random subset from the shuffled pool
        potential.slice(0, remainingNeeded).forEach(p => distractors.add(p));
    }

    // If still need distractors, broaden search to full quiz range to avoid '?'
    let attempts = 0;
    while (distractors.size < numDistractorsNeeded && attempts < 50) {
        const min = attempts < 10 ? rangeStart : 1;
        const max = attempts < 10 ? rangeEnd : totalLength;
        
        const randomNum = getRandomInt(min, max).toString();
        if (randomNum !== truthStr && !distractors.has(randomNum)) {
            distractors.add(randomNum);
        }
        attempts++;
    }

    const finalDistractors = Array.from(distractors);
    // Shuffle the final list before assigning to keys
    for (let i = finalDistractors.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [finalDistractors[i], finalDistractors[j]] = [finalDistractors[j], finalDistractors[i]];
    }

    const opts: Partial<Record<OptionKey, string>> = {}
    keys.forEach(k => {
      if (k === correctKey) {
        opts[k] = truthStr
      } else {
        opts[k] = finalDistractors.pop() || '?'
      }
    })
    return opts as Record<OptionKey, string>
  }

  // Helper to generate options for non-numeric types
  const generateOptions = (truthVal: string, optionPool: string[], correctKey: OptionKey): Record<OptionKey, string> => {
    const opts: Partial<Record<OptionKey, string>> = {}
    const wrongPool = optionPool.filter(x => x !== truthVal)
    
    // Ensure we have enough distractors
    while (wrongPool.length < keys.length - 1) {
      const filler = getRandomItem(OPTION_KEYS);
      if (filler !== truthVal && !wrongPool.includes(filler)) {
        wrongPool.push(filler);
      }
    }

    // Use Fisher-Yates shuffle for true randomness
    for (let i = wrongPool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [wrongPool[i], wrongPool[j]] = [wrongPool[j], wrongPool[i]];
    }
    
    keys.forEach(k => {
      if (k === correctKey) {
        opts[k] = truthVal
      } else {
        opts[k] = wrongPool.pop() || '?'
      }
    })
    return opts as Record<OptionKey, string>
  }

  // For each position, generate a question where the option pointing to correctAnswers[i] is TRUE
  correctAnswers.forEach((ansKey, index) => {
    /* Pick a random question type
    0: Reference (Answer to Q#)
    1: Count (How many X?)
    2: Position (First X?)
    3: Last (Last X?)
    4: Next (Next X?)
    5: Previous (Previous X?)
    6: Distance (Distance from Q#)
    7: Vowel Count
    8: Consonant Count
    9: Most Common
    10: Least Common
    11: Last Same Answer
    12: First Same Answer
    */
    
    let question: QuestionData | null = null
    let attempts = 0

    // Retry loop to avoid duplicates and ensure valid questions
    while (!question && attempts < 20) {
      attempts++
      const type = getRandomInt(0, 12)

      if (numOptions < 5 && (type === 7 || type === 8 || type === 10)) continue

      // Prevent both Vowel and Consonant counts in the same puzzle to maintain difficulty
      if (type === 7 && questions.some(q => q.type === 8)) continue
      if (type === 8 && questions.some(q => q.type === 7)) continue

      let text = ''
      let truth = ''
      let pool: string[] = []
      let customOptions: Record<OptionKey, string> | null = null
      let targetKey: OptionKey | undefined
      let targetIndex: number | undefined
    
      if (type === 0) { 
        // Type: Direct Reference
        let target = getRandomInt(0, length - 1)
        while(target === index) target = getRandomInt(0, length - 1) // Avoid direct self-reference
        text = `What is the answer to question #${target + 1}?`
        truth = correctAnswers[target]
        pool = [...keys]
        targetIndex = target

      } else if (type === 1) { 
        // Type: Counting
        const targetChar = getRandomItem(OPTION_KEYS)
        text = `How many questions have answer ${targetChar}?`
        const count = correctAnswers.filter(c => c === targetChar).length
        truth = count.toString()
        customOptions = generateNumericOptions(truth, 0, length, ansKey, false, length)
        targetKey = targetChar

      } else if (type === 2) { 
        // Type: First Occurrence
        const usedInAnswers = new Set(correctAnswers)
        const unused = keys.filter(k => !usedInAnswers.has(k))
        const targetChar = (unused.length > 0 && Math.random() < 0.3) 
          ? getRandomItem(unused) 
          : getRandomItem(keys)
        if (targetChar === ansKey) continue; // Avoid self-referential ambiguity
        text = `Which is the first question with answer ${targetChar}?`
        const firstIdx = correctAnswers.indexOf(targetChar)
        truth = firstIdx === -1 ? 'None' : (firstIdx + 1).toString()
        customOptions = generateNumericOptions(truth, 1, length, ansKey, true, length)
        targetKey = targetChar

      } else if (type === 3) { 
        // Type: Last Occurrence
        const usedInAnswers = new Set(correctAnswers)
        const unused = keys.filter(k => !usedInAnswers.has(k))
        const targetChar = (unused.length > 0 && Math.random() < 0.3) 
          ? getRandomItem(unused) 
          : getRandomItem(keys)
        if (targetChar === ansKey) continue; // Avoid self-referential ambiguity
        text = `Which is the last question with answer ${targetChar}?`
        const lastIdx = correctAnswers.lastIndexOf(targetChar)
        truth = lastIdx === -1 ? 'None' : (lastIdx + 1).toString()
        customOptions = generateNumericOptions(truth, 1, length, ansKey, true, length)
        targetKey = targetChar

      } else if (type === 4) { 
        // Type: Next Same Answer
        const start = index + 2
        const count = length - start + 1
        if (count + 1 < numOptions) continue 

        text = `Which is the next question that has the same answer as this one?`
        let found = -1
        for (let i = index + 1; i < length; i++) {
          if (correctAnswers[i] === ansKey) { found = i; break }
        }
        truth = found === -1 ? 'None' : (found + 1).toString()
        
        customOptions = generateNumericOptions(truth, start, length, ansKey, true, length)
        targetKey = ansKey

      } else if (type === 5) { 
        // Type: Previous Same Answer
        const count = index // Questions 1 to index
        if (count + 1 < numOptions) continue

        text = `Which is the previous question that has the same answer as this one?`
        let found = -1
        for (let i = index - 1; i >= 0; i--) {
          if (correctAnswers[i] === ansKey) { found = i; break }
        }
        truth = found === -1 ? 'None' : (found + 1).toString()

        customOptions = generateNumericOptions(truth, 1, count, ansKey, true, length)
        targetKey = ansKey
      } else if (type === 6) {
        // Type: Distance
        let target = getRandomInt(0, length - 1)
        while (target === index) target = getRandomInt(0, length - 1)
        
        text = `How many letters away is the answer to this question from the answer to question #${target + 1}?`
        const val1 = ansKey.charCodeAt(0)
        const val2 = correctAnswers[target].charCodeAt(0)
        const dist = Math.abs(val1 - val2)
        truth = dist.toString()
        pool = Array.from({length: numOptions}, (_, k) => k.toString())
        targetIndex = target

      } else if (type === 7) {
        // Type: Vowel Count
        text = `How many questions have a vowel as the answer?`
        const count = correctAnswers.filter(c => c === 'A' || c === 'E').length
        truth = count.toString()
        customOptions = generateNumericOptions(truth, 0, length, ansKey, false, length)

      } else if (type === 8) {
        // Type: Consonant Count
        text = `How many questions have a consonant as the answer?`
        const count = correctAnswers.filter(c => c !== 'A' && c !== 'E').length
        truth = count.toString()
        customOptions = generateNumericOptions(truth, 0, length, ansKey, false, length)

      } else if (type === 9) {
        // Type: Most Common Answer
        text = `Which is the most common answer?`
        const counts: Record<string, number> = {}
        keys.forEach(k => counts[k] = 0)
        correctAnswers.forEach(a => counts[a]++)
        const max = Math.max(...Object.values(counts))
        const winners = (Object.keys(counts) as OptionKey[]).filter(k => counts[k] === max)
        truth = winners.length === 1 ? winners[0] : 'None'
        if (truth === ansKey) continue;
        pool = [...keys, 'None']

      } else if (type === 10) {
        // Type: Least Common Answer
        text = `Which is the least common answer?`
        const counts: Record<string, number> = {}
        keys.forEach(k => counts[k] = 0)
        correctAnswers.forEach(a => counts[a]++)
        const min = Math.min(...Object.values(counts))
        const winners = (Object.keys(counts) as OptionKey[]).filter(k => counts[k] === min)
        truth = winners.length === 1 ? winners[0] : 'None'
        if (truth === ansKey) continue;
        pool = [...keys, 'None']

      } else if (type === 11) {
        // Type: Last Same Answer
        if (length - index < numOptions) continue

        text = `Which is the last question that has the same answer as this one?`
        let found = -1
        for (let i = length - 1; i >= 0; i--) {
          if (correctAnswers[i] === ansKey) { found = i; break }
        }
        truth = (found + 1).toString()
        
        customOptions = generateNumericOptions(truth, index + 1, length, ansKey, false, length)
        targetKey = ansKey

      } else if (type === 12) {
        // Type: First Same Answer
        if (index + 1 < numOptions) continue

        text = `Which is the first question that has the same answer as this one?`
        let found = -1
        for (let i = 0; i < length; i++) {
          if (correctAnswers[i] === ansKey) { found = i; break }
        }
        truth = (found + 1).toString()

        customOptions = generateNumericOptions(truth, 1, index + 1, ansKey, false, length)
        targetKey = ansKey
      }

      // Check for duplication
      if (usedTexts.has(text)) continue

      usedTexts.add(text)
      question = { 
        text, 
        options: customOptions || generateOptions(truth, pool, ansKey),
        type,
        targetKey,
        targetIndex
      }
    }

    // Fallback if loop failed to find unique question
    if (!question) {
      const target = (index + 1) % length
      const fallbackOptions: Record<string, string> = {}
      keys.forEach(k => fallbackOptions[k] = '?')

      question = {
        text: `What is the answer to question #${target + 1}?`,
        options: fallbackOptions as Record<OptionKey, string>,
        type: 0,
        targetIndex: target
      }
      // Fix options for fallback
      const localKeys = [...keys]
      localKeys.forEach(k => {
        if (k === ansKey) question!.options[k] = correctAnswers[target]
        else question!.options[k] = getRandomItem(localKeys.filter(x => x !== correctAnswers[target]))
      })
    }
    
    questions.push(question)
  })

  return { questions, correctAnswers }
}