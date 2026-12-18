require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Application = require('./models/Application');

const DEMO_EMAIL = 'demo@interntrack.dev';
const DEMO_PASSWORD = 'Demo@12345';

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const sampleApplications = [
  { company: 'Northstar Labs', role: 'Software Engineering Intern', status: 'Interview', location: 'Bengaluru, Remote', jobUrl: 'https://example.com/northstar', appliedDate: daysFromNow(-18), deadline: daysFromNow(3), interviewDate: daysFromNow(2), notes: 'Technical interview on Friday. Review data structures.' },
  { company: 'Greenline Analytics', role: 'Data Analyst Intern', status: 'Assessment', location: 'Hyderabad', jobUrl: 'https://example.com/greenline', appliedDate: daysFromNow(-12), deadline: daysFromNow(5), notes: 'Complete the SQL and Excel assessment.' },
  { company: 'PixelForge', role: 'Frontend Intern', status: 'Applied', location: 'Remote', jobUrl: 'https://example.com/pixelforge', appliedDate: daysFromNow(-7), deadline: daysFromNow(8), notes: 'Application submitted with portfolio.' },
  { company: 'CloudArc', role: 'Backend Engineering Intern', status: 'Wishlist', location: 'Chennai', jobUrl: 'https://example.com/cloudarc', appliedDate: daysFromNow(-2), deadline: daysFromNow(14), notes: 'Ask a recruiter about team allocation.' },
  { company: 'Cobalt Health', role: 'Product Intern', status: 'Offer', location: 'Pune', jobUrl: 'https://example.com/cobalt', appliedDate: daysFromNow(-30), deadline: daysFromNow(-2), notes: 'Offer received; compare benefits and start date.' },
  { company: 'Orbit Systems', role: 'QA Automation Intern', status: 'Rejected', location: 'Remote', jobUrl: 'https://example.com/orbit', appliedDate: daysFromNow(-25), deadline: null, notes: 'Did not advance after the first screen.' },
  { company: 'Aster Studio', role: 'UX Engineering Intern', status: 'Applied', location: 'Mumbai', jobUrl: 'https://example.com/aster', appliedDate: daysFromNow(-4), deadline: daysFromNow(1), notes: 'Follow up after the application deadline.' },
];

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');

  await mongoose.connect(uri);
  const existingUser = await User.findOne({ email: DEMO_EMAIL });
  if (existingUser) {
    console.log(`Demo account ${DEMO_EMAIL} already exists; no data was changed`);
    await mongoose.disconnect();
    return;
  }

  const user = await User.create({ name: 'Demo User', email: DEMO_EMAIL, password: DEMO_PASSWORD });
  await Application.insertMany(sampleApplications.map((application) => ({ ...application, user: user._id })));
  console.log(`Seeded ${sampleApplications.length} applications for ${DEMO_EMAIL}`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error('Seed failed:', error.message);
  await mongoose.disconnect();
  process.exit(1);
});
