const mongoose = require('mongoose');
const Application = require('../models/Application');
const { importJobPage } = require('../services/jobPageImporter');
const asyncHandler = require('../middleware/asyncHandler');

const { STATUSES } = Application;
const EDITABLE = [
  'company', 'role', 'status', 'location', 'jobUrl', 'appliedDate', 'deadline',
  'interviewDate', 'followUpDate', 'reminderDate', 'notes', 'prepTasks', 'contacts', 'documents',
];
const DATE_FIELDS = ['appliedDate', 'deadline', 'interviewDate', 'followUpDate', 'reminderDate'];
const OPEN_STATUSES = ['Wishlist', 'Applied', 'Assessment'];
const SORTS = {
  recent: { updatedAt: -1 },
  deadline: { deadline: 1 },
  company: { company: 1 },
  applied: { appliedDate: -1 },
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function dateOrNull(value) {
  return value === '' ? null : value;
}

// Whitelist fields so clients can never set `user`, `_id`, timestamps, etc.
function pickEditable(body) {
  const data = {};
  for (const key of EDITABLE) {
    if (body[key] === undefined) continue;
    // An emptied date input means "clear this date"
    if (body[key] === '' && DATE_FIELDS.includes(key)) data[key] = null;
    else if (key === 'prepTasks') {
      data[key] = body[key].map(({ title, done = false }) => ({ title: title.trim(), done }));
    } else if (key === 'contacts') {
      data[key] = body[key].map((contact) => ({
        name: contact.name.trim(),
        kind: contact.kind || 'recruiter',
        title: contact.title || '',
        organization: contact.organization || '',
        email: contact.email || '',
        profileUrl: contact.profileUrl || '',
        lastContacted: dateOrNull(contact.lastContacted),
        nextFollowUp: dateOrNull(contact.nextFollowUp),
        notes: contact.notes || '',
      }));
    } else if (key === 'documents') {
      data[key] = body[key].map((document) => {
        const submitted = Boolean(document.submitted);
        return {
          type: document.type,
          name: document.name.trim(),
          version: document.version || '',
          url: document.url.trim(),
          submitted,
          submittedAt: submitted
            ? dateOrNull(document.submittedAt) || new Date()
            : null,
          notes: document.notes || '',
        };
      });
    } else data[key] = body[key];
  }
  return data;
}

function dateKey(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : '';
}

function buildAgenda(applications) {
  const today = new Date().toISOString().slice(0, 10);
  const end = new Date();
  end.setUTCDate(end.getUTCDate() + 14);
  const lastDay = end.toISOString().slice(0, 10);
  const agenda = [];
  const events = [
    ['deadline', 'Deadline', 'deadline'],
    ['interviewDate', 'Interview', 'interview'],
    ['followUpDate', 'Follow-up', 'follow-up'],
    ['reminderDate', 'Reminder', 'reminder'],
  ];

  for (const application of applications) {
    for (const [field, label, kind] of events) {
      const date = dateKey(application[field]);
      if (!date || date < today || date > lastDay) continue;
      if (field === 'deadline' && !OPEN_STATUSES.includes(application.status)) continue;
      const reminderKey = `${field}:${date}`;
      if (isReminderHidden(application, reminderKey, today)) continue;
      agenda.push({
        applicationId: application._id,
        reminderKey,
        field,
        date,
        label,
        kind,
        company: application.company,
        role: application.role,
        actionable: true,
      });
    }
    for (const contact of application.contacts || []) {
      const date = dateKey(contact.nextFollowUp);
      if (!date || date < today || date > lastDay) continue;
      const reminderKey = `contactFollowUp:${contact._id}:${date}`;
      if (isReminderHidden(application, reminderKey, today)) continue;
      agenda.push({
        applicationId: application._id,
        contactId: contact._id,
        reminderKey,
        field: 'contactFollowUp',
        date,
        label: `Follow up with ${contact.name}`,
        kind: 'contact-follow-up',
        company: application.company,
        role: application.role,
        actionable: true,
      });
    }
  }
  return agenda.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 100);
}

function isReminderHidden(application, key, today) {
  const state = (application.reminderStates || []).find((item) => item.key === key);
  return Boolean(state?.done || (state?.snoozedUntil && dateKey(state.snoozedUntil) > today));
}

exports.list = asyncHandler(async (req, res) => {
  const { status, q, sort = 'recent' } = req.query;
  const filter = { user: req.userId };
  if (status) filter.status = status;
  if (q) {
    const rx = new RegExp(escapeRegex(String(q).slice(0, 60)), 'i');
    filter.$or = [{ company: rx }, { role: rx }, { location: rx }];
  }
  const applications = await Application.find(filter)
    .sort(SORTS[sort] || SORTS.recent)
    .limit(200);
  res.json({ applications });
});

exports.stats = asyncHandler(async (req, res) => {
  const userId = new mongoose.Types.ObjectId(req.userId);
  const today = new Date();
  const startOfToday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  const inSevenDays = new Date(startOfToday.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [byStatus, dueSoon, agendaApplications] = await Promise.all([
    Application.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.countDocuments({
      user: userId,
      deadline: { $gte: startOfToday, $lte: inSevenDays },
      status: { $in: OPEN_STATUSES },
    }),
    Application.find({ user: req.userId }).select(
      'company role status deadline interviewDate followUpDate reminderDate contacts._id contacts.name contacts.nextFollowUp reminderStates'
    ),
  ]);

  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  byStatus.forEach((row) => {
    counts[row._id] = row.count;
  });
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const applied = total - counts.Wishlist;
  const progressed = total - counts.Wishlist - counts.Applied;
  res.json({
    total,
    counts,
    dueSoon,
    responseRate: applied ? Math.round((progressed / applied) * 100) : 0,
    interviewRate: total ? Math.round(((counts.Interview + counts.Offer) / total) * 100) : 0,
    offerRate: total ? Math.round((counts.Offer / total) * 100) : 0,
    agenda: buildAgenda(agendaApplications),
  });
});

exports.exportApplications = asyncHandler(async (req, res) => {
  const applications = await Application.find({ user: req.userId })
    .select('-user')
    .sort({ createdAt: 1 })
    .lean();

  if (req.query.format === 'csv') {
    const fields = [
      'company', 'role', 'status', 'location', 'jobUrl', 'appliedDate', 'deadline',
      'interviewDate', 'followUpDate', 'reminderDate', 'notes', 'contacts',
      'documents', 'prepTasks', 'activity', 'createdAt', 'updatedAt',
      'reminderStates',
    ];
    const csvCell = (value) => {
      const text = value == null
        ? ''
        : typeof value === 'object'
          ? JSON.stringify(value)
          : String(value);
      const safe = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const rows = [
      fields.map(csvCell).join(','),
      ...applications.map((application) => fields.map((field) => csvCell(application[field])).join(',')),
    ];
    res.attachment('interntrack-applications.csv').type('text/csv').send(rows.join('\r\n'));
    return;
  }

  res.attachment('interntrack-backup.json').type('application/json').send(JSON.stringify({
    exportedAt: new Date().toISOString(),
    applications,
  }, null, 2));
});

exports.updateReminderAction = asyncHandler(async (req, res) => {
  const application = await Application.findOne({ _id: req.params.id, user: req.userId });
  if (!application) return res.status(404).json({ message: 'Application not found' });
  if (req.body.field === 'contactFollowUp' && !req.body.contactId) {
    return res.status(400).json({ message: 'Contact id is required for this reminder' });
  }

  let date;
  if (req.body.field === 'contactFollowUp') {
    const contact = application.contacts.id(req.body.contactId);
    date = contact?.nextFollowUp;
  } else {
    date = application[req.body.field];
  }
  if (dateKey(date) !== req.body.date) {
    return res.status(400).json({ message: 'This reminder has changed. Refresh the reminder list and try again.' });
  }

  const key = req.body.field === 'contactFollowUp'
    ? `contactFollowUp:${req.body.contactId}:${req.body.date}`
    : `${req.body.field}:${req.body.date}`;
  let state = application.reminderStates.find((item) => item.key === key);
  if (!state) {
    state = { key };
    application.reminderStates.push(state);
    state = application.reminderStates[application.reminderStates.length - 1];
  }
  state.done = req.body.action === 'done';
  if (req.body.action === 'snooze') {
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    state.snoozedUntil = new Date(Date.UTC(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth(), tomorrow.getUTCDate()));
  } else {
    state.snoozedUntil = null;
  }
  await application.save();
  res.json({ application });
});

exports.import = asyncHandler(async (req, res) => {
  try {
    const suggestion = await importJobPage(req.body.url);
    res.json({ suggestion });
  } catch (err) {
    if (!err.statusCode) throw err;
    res.status(err.statusCode).json({ message: err.message });
  }
});

exports.create = asyncHandler(async (req, res) => {
  const application = await Application.create({
    ...pickEditable(req.body),
    user: req.userId,
    activity: [{ kind: 'created', text: 'Application added' }],
  });
  res.status(201).json({ application });
});

exports.getOne = asyncHandler(async (req, res) => {
  const application = await Application.findOne({ _id: req.params.id, user: req.userId });
  if (!application) return res.status(404).json({ message: 'Application not found' });
  res.json({ application });
});

exports.update = asyncHandler(async (req, res) => {
  const application = await Application.findOne({ _id: req.params.id, user: req.userId });
  if (!application) return res.status(404).json({ message: 'Application not found' });
  const updates = pickEditable(req.body);
  if (updates.status && updates.status !== application.status) {
    application.activity.push({
      kind: 'status',
      text: `Stage changed from ${application.status} to ${updates.status}`,
    });
  }
  application.set(updates);
  await application.save();
  res.json({ application });
});

exports.addActivity = asyncHandler(async (req, res) => {
  const application = await Application.findOne({ _id: req.params.id, user: req.userId });
  if (!application) return res.status(404).json({ message: 'Application not found' });
  application.activity.push({ kind: 'note', text: req.body.text });
  await application.save();
  res.status(201).json({ application });
});

exports.remove = asyncHandler(async (req, res) => {
  const application = await Application.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!application) return res.status(404).json({ message: 'Application not found' });
  res.json({ message: 'Application deleted' });
});
