const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const summarizeController = require('../controllers/summarize.controller');
const validateRequest = require('../middleware/validateRequest');

router.post(
  '/',
  [
    body('text')
      .notEmpty().withMessage('Text is required')
      .isLength({ min: 100 }).withMessage('Text must be at least 100 characters')
      .isLength({ max: 50000 }).withMessage('Text cannot exceed 50,000 characters'),
    body('numSentences')
      .optional()
      .isInt({ min: 1, max: 20 }).withMessage('numSentences must be between 1 and 20')
      .toInt(),
    body('method')
      .optional()
      .isIn(['tfidf', 'frequency', 'textrank']).withMessage('method must be tfidf, frequency, or textrank')
  ],
  validateRequest,
  summarizeController.summarize
);

router.post(
  '/stats',
  [body('text').notEmpty().withMessage('Text is required')],
  validateRequest,
  summarizeController.getStats
);

module.exports = router;
