const mongoose = require('mongoose');
const Application = require('../models/Application');
const { importJobPage } = require('../services/jobPageImporter');
const asyncHandler = require('../middleware/asyncHandler');

const { STATUSES } = Application;
const EDITABLE = ['company', 'role', 'status', 'location', 'jobUrl', 'appliedDate', 'deadline', 'notes'];
const DATE_FIELDS = ['appliedDate', 'deadline'];
const SORTS = {
  recent: { updatedAt: -1 },
  deadline: { deadline: 1 },
  company: { company: 1 },
  applied: { appliedDate: -1 },
};

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Whitelist fields so clients can never set `user`, `_id`, timestamps, etc.
function pickEditable(body) {
  const data = {};
  for (const key of EDITABLE) {
    if (body[key] === undefined) continue;
    // An emptied date input means "clear this date"
    data[key] = body[key] === '' && DATE_FIELDS.includes(key) ? null : body[key];
  }
  return data;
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
  const now = new Date();
  const inSevenDays = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [byStatus, dueSoon] = await Promise.all([
    Application.aggregate([
      { $match: { user: userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Application.countDocuments({
      user: userId,
      deadline: { $gte: now, $lte: inSevenDays },
      status: { $in: ['Wishlist', 'Applied', 'Assessment'] },
    }),
  ]);

  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  byStatus.forEach((row) => {
    counts[row._id] = row.count;
  });
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  res.json({ total, counts, dueSoon });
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
  const application = await Application.create({ ...pickEditable(req.body), user: req.userId });
  res.status(201).json({ application });
});

exports.getOne = asyncHandler(async (req, res) => {
  const application = await Application.findOne({ _id: req.params.id, user: req.userId });
  if (!application) return res.status(404).json({ message: 'Application not found' });
  res.json({ application });
});

exports.update = asyncHandler(async (req, res) => {
  const application = await Application.findOneAndUpdate(
    { _id: req.params.id, user: req.userId },
    { $set: pickEditable(req.body) },
    { new: true, runValidators: true }
  );
  if (!application) return res.status(404).json({ message: 'Application not found' });
  res.json({ application });
});

exports.remove = asyncHandler(async (req, res) => {
  const application = await Application.findOneAndDelete({ _id: req.params.id, user: req.userId });
  if (!application) return res.status(404).json({ message: 'Application not found' });
  res.json({ message: 'Application deleted' });
});
