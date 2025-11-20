#!/usr/bin/env node
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function main() {
  const email = process.argv[2];
  if (!email) {
    console.error('Usage: node deleteUser.js <email>');
    process.exit(2);
  }

  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/geofence_app';

  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');

    const result = await User.deleteOne({ email });
    if (result.deletedCount > 0) {
      console.log(`Deleted user with email: ${email}`);
    } else {
      console.log(`No user found with email: ${email}`);
    }
  } catch (err) {
    console.error('Error deleting user:', err.message);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

main();
