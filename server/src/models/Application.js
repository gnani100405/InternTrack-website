const mongoose = require('mongoose');

const STATUSES = ['Wishlist', 'Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];

const prepTaskSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  done: { type: Boolean, default: false },
});

const activitySchema = new mongoose.Schema({
  kind: { type: String, enum: ['created', 'status', 'note'], required: true },
  text: { type: String, required: true, trim: true, maxlength: 500 },
  createdAt: { type: Date, default: Date.now },
});

const contactSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  kind: { type: String, enum: ['recruiter', 'referral', 'hiring_manager', 'other'], default: 'recruiter' },
  title: { type: String, trim: true, maxlength: 100, default: '' },
  organization: { type: String, trim: true, maxlength: 100, default: '' },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: '' },
  profileUrl: { type: String, trim: true, maxlength: 500, default: '' },
  lastContacted: { type: Date, default: null },
  nextFollowUp: { type: Date, default: null },
  notes: { type: String, trim: true, maxlength: 500, default: '' },
});

const documentSchema = new mongoose.Schema({
  type: { type: String, enum: ['resume', 'cover-letter', 'portfolio', 'other'], required: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  version: { type: String, trim: true, maxlength: 60, default: '' },
  url: { type: String, required: true, trim: true, maxlength: 1000 },
  submitted: { type: Boolean, default: false },
  submittedAt: { type: Date, default: null },
  notes: { type: String, trim: true, maxlength: 500, default: '' },
});

const reminderStateSchema = new mongoose.Schema({
  key: { type: String, required: true, maxlength: 200 },
  done: { type: Boolean, default: false },
  snoozedUntil: { type: Date, default: null },
});

const applicationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    company: { type: String, required: true, trim: true, maxlength: 100 },
    role: { type: String, required: true, trim: true, maxlength: 100 },
    status: { type: String, enum: STATUSES, default: 'Applied' },
    location: { type: String, trim: true, maxlength: 100, default: '' },
    jobUrl: { type: String, trim: true, maxlength: 500, default: '' },
    appliedDate: { type: Date, default: Date.now },
    deadline: { type: Date, default: null },
    interviewDate: { type: Date, default: null },
    followUpDate: { type: Date, default: null },
    reminderDate: { type: Date, default: null },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
    prepTasks: { type: [prepTaskSchema], default: [] },
    activity: { type: [activitySchema], default: [] },
    contacts: { type: [contactSchema], default: [] },
    documents: { type: [documentSchema], default: [] },
    reminderStates: { type: [reminderStateSchema], default: [] },
  },
  { timestamps: true }
);

applicationSchema.index({ user: 1, status: 1, updatedAt: -1 });

module.exports = mongoose.model('Application', applicationSchema);
module.exports.STATUSES = STATUSES;
