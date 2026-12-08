/**
 * Database facade. Routes talk to these repositories only, never to Mongoose/Sequelize directly,
 * so the same API runs on MongoDB or MySQL/MariaDB. Pick one with DB_CLIENT=mongodb|mysql.
 *
 * Every repository returns plain objects shaped the same way on both drivers:
 *   - `_id` is a string (ObjectId hex on MongoDB, numeric id on MySQL)
 *   - array fields (images, features, cartModels…) are real arrays
 *   - populated categories are [{ _id, name, slug }]
 */
const bcrypt = require('bcryptjs');
const env = require('../config/env');

const driver = env.dbClient === 'mysql' ? require('./mysql') : require('./mongo');

module.exports = {
  ...driver,
  checkPassword: (user, plain) => bcrypt.compare(plain, user?.password || ''),
};
