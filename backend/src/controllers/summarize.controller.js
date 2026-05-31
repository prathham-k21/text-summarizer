const { summarize, getTextStats } = require('../services/summarizer.service');

/**
 * POST /api/summarize
 * Body: { text, numSentences, method }
 */
exports.summarize = (req, res, next) => {
  try {
    const { text, numSentences = 5, method = 'tfidf' } = req.body;

    const result = summarize(text.trim(), parseInt(numSentences), method);

    res.json({
      success: true,
      data: result
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/summarize/stats
 * Body: { text }
 */
exports.getStats = (req, res, next) => {
  try {
    const { text } = req.body;
    const stats = getTextStats(text.trim());

    res.json({
      success: true,
      data: stats
    });
  } catch (err) {
    next(err);
  }
};
