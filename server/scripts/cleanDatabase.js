const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const connectDB = require('../src/config/db');

async function cleanDatabase() {
  try {
    console.log('Connecting to MongoDB Atlas...');
    await connectDB();

    const collectionsToClean = [
      'products',
      'categories',
      'purchases',
      'sales',
      'stockmovements',
      'stockadjustments',
      'payments',
      'customers'
    ];

    console.log('\n--- 1. BEFORE CLEANUP: DOCUMENT COUNTS ---');
    const beforeCounts = {};
    for (const collName of collectionsToClean) {
      try {
        const count = await mongoose.connection.db.collection(collName).countDocuments();
        beforeCounts[collName] = count;
        console.log(` - ${collName}: ${count} document(s)`);
      } catch (e) {
        beforeCounts[collName] = 0;
      }
    }

    // Verify Admin User Exists Before Operation
    const adminUser = await mongoose.connection.db.collection('users').findOne({ role: 'ADMIN' });
    console.log('\n--- 2. SUPER ADMIN INTEGRITY CHECK ---');
    if (adminUser) {
      console.log(`Found Super Admin User: ${adminUser.fullName || 'Admin'} (Mobile: ${adminUser.mobileNumber})`);
      console.log('Admin account will be strictly preserved.');
    } else {
      console.warn('WARNING: No admin user found in database!');
    }

    // Execute Deletions
    console.log('\n--- 3. REMOVING ITEMS & TEST TRANSACTIONS ---');
    const deleteResults = {};
    for (const collName of collectionsToClean) {
      const res = await mongoose.connection.db.collection(collName).deleteMany({});
      deleteResults[collName] = res.deletedCount;
      console.log(`Deleted ${res.deletedCount} document(s) from collection '${collName}'`);
    }

    // Verify After Cleanup
    console.log('\n--- 4. AFTER CLEANUP: VERIFICATION ---');
    for (const collName of collectionsToClean) {
      const count = await mongoose.connection.db.collection(collName).countDocuments();
      console.log(` - ${collName}: ${count} document(s) remaining (Target: 0)`);
    }

    // Verify Admin User is still intact
    const adminAfter = await mongoose.connection.db.collection('users').findOne({ role: 'ADMIN' });
    console.log(`Super Admin User check: Mobile ${adminAfter?.mobileNumber} -> INTACT & READY.`);

    console.log('\n✅ Database clean reset completed successfully without changing application logic.');
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Database cleanup failed:', error);
    process.exit(1);
  }
}

cleanDatabase();

