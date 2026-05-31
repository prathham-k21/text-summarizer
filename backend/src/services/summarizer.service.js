const natural = require('natural');
const { removeStopwords } = require('stopword');
const nlp = require('compromise');

const tokenizer = new natural.SentenceTokenizer();
const wordTokenizer = new natural.WordTokenizer();
const TfIdf = natural.TfIdf;

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────

function preprocessWords(sentence) {
  const words = wordTokenizer.tokenize(sentence.toLowerCase());
  return removeStopwords(words.filter(w => isNaN(w)));
}

function filterSentences(text) {
  return tokenizer.tokenize(text).filter(s =>
    s.trim().length > 20 &&
    s.trim().split(/\s+/).length >= 5
  );
}

function readingTime(text) {
  const words = wordTokenizer.tokenize(text).length;
  return { words, minutes: Math.ceil(words / 200) };
}

function extractKeywords(text, topN = 10) {
  const tfidf = new TfIdf();
  tfidf.addDocument(preprocessWords(text));
  return tfidf.listTerms(0)
    .slice(0, topN)
    .map(item => ({ word: item.term, score: parseFloat(item.tfidf.toFixed(3)) }));
}

// ─────────────────────────────────────────────
// Flesch-Kincaid Readability
// ─────────────────────────────────────────────

function countSyllables(word) {
  word = word.toLowerCase().replace(/[^a-z]/g, '');
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
  word = word.replace(/^y/, '');
  const matches = word.match(/[aeiouy]{1,2}/g);
  return matches ? matches.length : 1;
}

function fleschKincaid(text) {
  const sentences = filterSentences(text);
  const words = wordTokenizer.tokenize(text).filter(w => /[a-zA-Z]/.test(w));
  if (sentences.length === 0 || words.length === 0) return null;

  const syllableCount = words.reduce((sum, w) => sum + countSyllables(w), 0);
  const avgWordsPerSentence = words.length / sentences.length;
  const avgSyllablesPerWord = syllableCount / words.length;

  const readingEase = parseFloat(
    (206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord).toFixed(1)
  );
  const gradeLevel = parseFloat(
    (0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59).toFixed(1)
  );

  const clampedEase = Math.min(100, Math.max(0, readingEase));

  let easeLabel;
  if (clampedEase >= 90)      easeLabel = 'Very Easy';
  else if (clampedEase >= 70) easeLabel = 'Easy';
  else if (clampedEase >= 60) easeLabel = 'Standard';
  else if (clampedEase >= 50) easeLabel = 'Fairly Difficult';
  else if (clampedEase >= 30) easeLabel = 'Difficult';
  else                         easeLabel = 'Very Difficult';

  return {
    readingEase: clampedEase,
    easeLabel,
    gradeLevel: Math.max(1, gradeLevel),
    avgWordsPerSentence: parseFloat(avgWordsPerSentence.toFixed(1)),
    avgSyllablesPerWord: parseFloat(avgSyllablesPerWord.toFixed(2))
  };
}

// ─────────────────────────────────────────────
// Named Entity Recognition
// ─────────────────────────────────────────────

function extractEntities(text) {
  const doc = nlp(text);
  const clean = arr => [...new Set(
    arr.map(e => e.replace(/[.,!?;:]+$/, '').trim()).filter(e => e.length > 1)
  )];

  return {
    people:        clean(doc.people().out('array')),
    places:        clean(doc.places().out('array')),
    organizations: clean(doc.match('#Organization+').out('array')),
    numbers:       clean(doc.numbers().out('array'))
  };
}

// ─────────────────────────────────────────────
// TF-IDF Summarizer
// ─────────────────────────────────────────────

function summarizeTfIdf(sentences, numSentences) {
  if (sentences.length <= numSentences)
    return { sentences, scores: sentences.map((_, i) => ({ index: i, score: 1 })) };

  const tfidf = new TfIdf();
  sentences.forEach(s => tfidf.addDocument(preprocessWords(s)));

  const scored = sentences.map((sentence, i) => {
    const words = preprocessWords(sentence);
    let score = 0;
    words.forEach(w => { score += tfidf.tfidf(w, i); });
    return { index: i, sentence, score: words.length > 0 ? score / words.length : 0 };
  });

  const top = [...scored].sort((a, b) => b.score - a.score)
    .slice(0, numSentences).sort((a, b) => a.index - b.index);

  return {
    sentences: top.map(s => s.sentence),
    scores: scored.map(s => ({ index: s.index, score: parseFloat(s.score.toFixed(4)) }))
  };
}

// ─────────────────────────────────────────────
// Word Frequency Summarizer
// ─────────────────────────────────────────────

function summarizeFrequency(sentences, numSentences) {
  if (sentences.length <= numSentences)
    return { sentences, scores: sentences.map((_, i) => ({ index: i, score: 1 })) };

  const freqMap = {};
  sentences.forEach(s => {
    preprocessWords(s).forEach(w => { freqMap[w] = (freqMap[w] || 0) + 1; });
  });
  const maxFreq = Math.max(...Object.values(freqMap), 1);
  Object.keys(freqMap).forEach(w => { freqMap[w] /= maxFreq; });

  const scored = sentences.map((sentence, i) => {
    const words = preprocessWords(sentence);
    const score = words.reduce((s, w) => s + (freqMap[w] || 0), 0);
    return { index: i, sentence, score: words.length > 0 ? score / words.length : 0 };
  });

  const top = [...scored].sort((a, b) => b.score - a.score)
    .slice(0, numSentences).sort((a, b) => a.index - b.index);

  return {
    sentences: top.map(s => s.sentence),
    scores: scored.map(s => ({ index: s.index, score: parseFloat(s.score.toFixed(4)) }))
  };
}

// ─────────────────────────────────────────────
// TextRank / LexRank (graph-based)
// ─────────────────────────────────────────────

function cosineSim(a, b) {
  const setA = new Set(a), setB = new Set(b);
  const intersection = [...setA].filter(x => setB.has(x)).length;
  if (a.length === 0 || b.length === 0) return 0;
  return intersection / (Math.log2(a.length + 1) + Math.log2(b.length + 1));
}

function summarizeTextRank(sentences, numSentences, damping = 0.85, iterations = 30) {
  if (sentences.length <= numSentences)
    return { sentences, scores: sentences.map((_, i) => ({ index: i, score: 1 })) };

  const tokenized = sentences.map(s => preprocessWords(s));
  const n = sentences.length;

  // Build & normalize similarity matrix
  const matrix = Array.from({ length: n }, (_, i) =>
    Array.from({ length: n }, (_, j) =>
      i === j ? 0 : cosineSim(tokenized[i], tokenized[j])
    )
  );
  const normalized = matrix.map(row => {
    const sum = row.reduce((a, b) => a + b, 0);
    return sum === 0 ? row.map(() => 1 / n) : row.map(v => v / sum);
  });

  // Power iteration
  let scores = new Array(n).fill(1 / n);
  for (let iter = 0; iter < iterations; iter++) {
    scores = scores.map((_, i) =>
      (1 - damping) / n +
      damping * normalized.reduce((sum, row, j) => sum + row[i] * scores[j], 0)
    );
  }

  const indexed = scores.map((score, index) => ({ index, sentence: sentences[index], score }));
  const top = [...indexed].sort((a, b) => b.score - a.score)
    .slice(0, numSentences).sort((a, b) => a.index - b.index);

  return {
    sentences: top.map(s => s.sentence),
    scores: indexed.map(s => ({ index: s.index, score: parseFloat(s.score.toFixed(4)) }))
  };
}

// ─────────────────────────────────────────────
// Main API
// ─────────────────────────────────────────────

function summarize(text, numSentences = 5, method = 'textrank') {
  const sentences = filterSentences(text);
  const { words, minutes } = readingTime(text);

  let result;
  if (method === 'tfidf')          result = summarizeTfIdf(sentences, numSentences);
  else if (method === 'frequency')  result = summarizeFrequency(sentences, numSentences);
  else                              result = summarizeTextRank(sentences, numSentences);

  const summaryText = result.sentences.join(' ');
  const compressionRatio = sentences.length > 0
    ? parseFloat(((1 - result.sentences.length / sentences.length) * 100).toFixed(1))
    : 0;

  return {
    summary: summaryText,
    summarySentences: result.sentences,
    scores: result.scores,
    stats: {
      originalWords: words,
      originalSentences: sentences.length,
      summaryWords: wordTokenizer.tokenize(summaryText).length,
      summarySentences: result.sentences.length,
      compressionRatio,
      readingTimeOriginal: minutes,
      readingTimeSummary: Math.ceil(wordTokenizer.tokenize(summaryText).length / 200)
    },
    keywords: extractKeywords(text),
    entities: extractEntities(text),
    readability: {
      original: fleschKincaid(text),
      summary:  fleschKincaid(summaryText)
    },
    method
  };
}

function getTextStats(text) {
  const sentences = filterSentences(text);
  const { words, minutes } = readingTime(text);
  const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  const uniqueWords = new Set(
    wordTokenizer.tokenize(text.toLowerCase()).filter(w => isNaN(w))
  ).size;

  return {
    words, sentences: sentences.length, paragraphs: paragraphs.length,
    characters: text.length, uniqueWords,
    readingTimeMinutes: minutes,
    avgWordsPerSentence: sentences.length > 0 ? Math.round(words / sentences.length) : 0,
    keywords: extractKeywords(text, 8),
    entities: extractEntities(text),
    readability: fleschKincaid(text)
  };
}

module.exports = { summarize, getTextStats };
