const { config } = require('dotenv');
const appJson = require('./app.json');

config();

const ENV_KEYS = [
  'HOME_CONNECT_CLIENT_ID',
  'HOME_CONNECT_CLIENT_SECRET',
  'HOME_CONNECT_REDIRECT_URI',
  'HOME_CONNECT_USE_SIMULATOR',
];

const extra = {};
for (const key of ENV_KEYS) {
  if (process.env[key] !== undefined) {
    extra[key] = process.env[key];
  }
}

module.exports = {
  expo: {
    ...appJson.expo,
    extra,
    plugins: ['expo-font'],
  },
};
