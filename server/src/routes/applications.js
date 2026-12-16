const router = require('express').Router();
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');
const { STATUSES } = require('../models/Application');
const c = require('../controllers/applicationController');

const fields = (isCreate) => [
  isCreate
    ? body('company').trim().notEmpty().withMessage('Company is required')
    : body('company').optional().trim().notEmpty().withMessage('Company cannot be empty'),
  isCreate
    ? body('role').trim().notEmpty().withMessage('Role is required')
    : body('role').optional().trim().notEmpty().withMessage('Role cannot be empty'),
  body('status').optional().isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}`),
  body('jobUrl')
    .optional({ values: 'falsy' })
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Job link must start with http:// or https://'),
  body('appliedDate').optional({ values: 'falsy' }).isISO8601().withMessage('Applied date is not a valid date'),
  body('deadline').optional({ values: 'falsy' }).isISO8601().withMessage('Deadline is not a valid date'),
  body('notes').optional().isLength({ max: 2000 }).withMessage('Notes must be 2000 characters or fewer'),
];

const idParam = param('id').isMongoId().withMessage('Invalid application id');

router.use(requireAuth);

router.get(
  '/',
  [query('status').optional({ values: 'falsy' }).isIn(STATUSES).withMessage('Unknown status filter')],
  validate,
  c.list
);
router.get('/stats', c.stats); // must be declared before '/:id'
router.post(
  '/import',
  [body('url').isString().withMessage('Enter a job page URL').trim().notEmpty().isLength({ max: 2048 }).withMessage('Job page URL must be 2048 characters or fewer')],
  validate,
  c.import
);
router.post('/', fields(true), validate, c.create);
router.get('/:id', idParam, validate, c.getOne);
router.put('/:id', [idParam, ...fields(false)], validate, c.update);
router.delete('/:id', idParam, validate, c.remove);

module.exports = router;
