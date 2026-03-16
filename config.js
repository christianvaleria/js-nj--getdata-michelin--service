require('dotenv').config();

function required(key) {
  if (!process.env[key]) {
    throw new Error(`Falta variable de entorno: ${key}`);
  }
  return process.env[key];
}

module.exports = {
  sascarApi: {
    sascarUser: process.env.SASCAR_USER,
    sascarPass: process.env.SASCAR_PASS,
    sascarUrlVehiculos: process.env.SASCAR_URL_VEHICULOS,
    sascarUrlPosiciones: process.env.SASCAR_URL_POSICIONES,
    sigetraApiUrlConductores: process.env.SIGETRA_API_URL_CONDUCTORES

    // sigetraTokenUrl: required('SIGETRA_TOKEN_URL'),
    // sigetraTokenUser: required('SIGETRA_TOKEN_USER'),
    // sigetraTokenPass: required('SIGETRA_TOKEN_PASS'),
    // sigetraApiUrlFlota: required('SIGETRA_API_URL_FLOTA'),
    // sigetraApiUrlDotacion: required('SIGETRA_API_URL_DOTACION'),
    // sigetraApiUrlConductores: required('SIGETRA_API_URL_CONDUCTORES')
  },
  postgres: {
    dbHost: process.env.DB_HOST,
    dbPort: parseInt(process.env.DB_PORT) || 5432,
    dbName: process.env.DB_NAME,
    dbUser: process.env.DB_USER,
    dbPassword: process.env.DB_PASSWORD,
    dbConnTimeout: process.env.DB_CONN_TIMEOUT,
    dbQueryTimeout: process.env.DB_QUERY_TIMEOUT

    // dbHost: required('DB_HOST'),
    // dbPort: parseInt(required('DB_PORT')) || 5432,
    // dbName: required('DB_NAME'),
    // dbUser: required('DB_USER'),
    // dbPassword: required('DB_PASSWORD'),
    // dbConnTimeout: required('DB_CONN_TIMEOUT'),
    // dbQueryTimeout: required('DB_QUERY_TIMEOUT')
  }
};
