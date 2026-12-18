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
  body('interviewDate').optional({ values: 'falsy' }).isISO8601().withMessage('Interview date is not a valid date'),
  body('followUpDate').optional({ values: 'falsy' }).isISO8601().withMessage('Follow-up date is not a valid date'),
  body('reminderDate').optional({ values: 'falsy' }).isISO8601().withMessage('Reminder date is not a valid date'),
  body('notes').optional().isLength({ max: 2000 }).withMessage('Notes must be 2000 characters or fewer'),
  body('prepTasks').optional().isArray({ max: 20 }).withMessage('Interview prep is limited to 20 tasks'),
  body('prepTasks.*.title').trim().notEmpty().isLength({ max: 120 }).withMessage('Prep task titles must be 1 to 120 characters'),
  body('prepTasks.*.done').optional().isBoolean().toBoolean().withMessage('Prep task completion must be true or false'),
  body('contacts').optional().isArray({ max: 20 }).withMessage('An application can have at most 20 contacts'),
  body('contacts.*.name').trim().notEmpty().isLength({ max: 100 }).withMessage('Contact names must be 1 to 100 characters'),
  body('contacts.*.kind').optional().isIn(['recruiter', 'referral', 'hiring_manager', 'other']).withMessage('Unknown contact type'),
  body('contacts.*.title').optional().isLength({ max: 100 }).withMessage('Contact titles must be 100 characters or fewer'),
  body('contacts.*.organization').optional().isLength({ max: 100 }).withMessage('Organizations must be 100 characters or fewer'),
  body('contacts.*.email').optional({ values: 'falsy' }).isEmail().isLength({ max: 254 }).withMessage('Enter a valid contact email'),
  body('contacts.*.profileUrl')
    .optional({ values: 'falsy' })
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .withMessage('Contact profile links must start with http:// or https://'),
  body('contacts.*.lastContacted').optional({ values: 'falsy' }).isISO8601().withMessage('Last-contacted date is not valid'),
  body('contacts.*.nextFollowUp').optional({ values: 'falsy' }).isISO8601().withMessage('Contact follow-up date is not valid'),
  body('contacts.*.notes').optional().isLength({ max: 500 }).withMessage('Contact notes must be 500 characters or fewer'),
  body('documents').optional().isArray({ max: 20 }).withMessage('An application can have at most 20 document records'),
  body('documents.*.type').isIn(['resume', 'cover-letter', 'portfolio', 'other']).withMessage('Unknown document type'),
  body('documents.*.name').trim().notEmpty().isLength({ max: 120 }).withMessage('Document names must be 1 to 120 characters'),
  body('documents.*.version').optional().isLength({ max: 60 }).withMessage('Document version must be 60 characters or fewer'),
  body('documents.*.url')
    .isURL({ protocols: ['http', 'https'], require_protocol: true })
    .isLength({ max: 1000 })
    .withMessage('Document links must be http:// or https:// URLs up to 1000 characters'),
  body('documents.*.submitted').optional().isBoolean().toBoolean().withMessage('Document submission must be true or false'),
  body('documents.*.submittedAt').optional({ values: 'falsy' }).isISO8601().withMessage('Submission date is not valid'),
  body('documents.*.notes').optional().isLength({ max: 500 }).withMessage('Document notes must be 500 characters or fewer'),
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
router.get(
  '/export',
  [query('format').optional().isIn(['csv', 'json']).withMessage('Export format must be csv or json')],
  validate,
  c.exportApplications
);
router.patch(
  '/:id/reminder-actions',
  [
    idParam,
    body('field').isIn(['deadline', 'interviewDate', 'followUpDate', 'reminderDate', 'contactFollowUp']),
    body('date').isISO8601().withMessage('Reminder date is not valid'),
    body('action').isIn(['done', 'snooze']).withMessage('Action must be done or snooze'),
    body('contactId').optional().isMongoId().withMessage('Contact id is not valid'),
  ],
  validate,
  c.updateReminderAction
);
router.post(
  '/import',
  [body('url').isString().withMessage('Enter a job page URL').trim().notEmpty().isLength({ max: 2048 }).withMessage('Job page URL must be 2048 characters or fewer')],
  validate,
  c.import
);
router.post('/', fields(true), validate, c.create);
router.post(
  '/:id/activity',
  [idParam, body('text').trim().notEmpty().isLength({ max: 500 }).withMessage('Activity notes must be 1 to 500 characters')],
  validate,
  c.addActivity
);
router.get('/:id', idParam, validate, c.getOne);
router.put('/:id', [idParam, ...fields(false)], validate, c.update);
router.delete('/:id', idParam, validate, c.remove);

module.exports = router;
