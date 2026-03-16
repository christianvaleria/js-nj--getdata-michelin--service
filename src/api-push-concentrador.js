const config = require('../config');
const logger = require('../utils/logger');
const axios = require('axios');
const xml2js = require('xml2js');
const apiConfig = config.sascarApi;
const { Storage } = require('@google-cloud/storage');
const storage = new Storage();

/**
 * Lee un archivo XML específico del bucket y sube su contenido a Sotraser
 * @param {string} nombreArchivo - Ruta completa del archivo en el bucket (ej: 'response-sascar/archivo.xml')
 */
async function procesarArchivoDesdeBucket(nombreArchivo) {
    try {
        console.log(`Leyendo archivo desde GCS: ${nombreArchivo}...`);
        
        const bucket = storage.bucket('api-sascar');
        const file = bucket.file(nombreArchivo);

        // 1. Descargar el contenido del archivo
        const [content] = await file.download();
        const xmlContent = content.toString('utf8');

        // 2. Convertir XML a objeto JS
        const result = await xml2js.parseStringPromise(xmlContent, { explicitArray: false });
        
        // Extraer la lista de posiciones (manejando namespace ns0 si existe)
        const body = result['S:Envelope']['S:Body'];
        const responseKey = Object.keys(body).find(key => key.includes('Response'));
        const retorno = body[responseKey]['return'];
        const posiciones = Array.isArray(retorno) ? retorno : [retorno];

        // 3. Preparar datos para Sotraser
        // Necesitamos el mapa de patentes para cruzar idVeiculo -> patente
        const patentesMap = await obtenerMapaPatentes();
        const datosParaSubir = transformarDatos(posiciones, patentesMap);

        // 4. Obtener token y subir
        console.log(`Subiendo ${datosParaSubir.length} posiciones a Sotraser...`);
        const token = await obtenerTokenSotraser();
        
        await subirDatosSotraser(datosParaSubir, token);

        console.log(`Archivo ${nombreArchivo} procesado y subido correctamente.`);

    } catch (error) {
        console.error(`Error procesando archivo ${nombreArchivo}:`, error.message);
        throw error;
    }
}

/**
 * Paso 3: Login en API Sotraser
 */
async function obtenerTokenSotraser() {
    const loginData = {
        "username": "copiloto",
        "password": ".LmvPugUk4KcwW.KW:"
    };

    const response = await axios.post(SOTRASER_LOGIN_URL, loginData);
    return response.data.access_token;
}

/**
 * Paso 4: Transformación de XML (Sascar) a JSON (Sotraser)
 */
function transformarDatos(posiciones, patentesMap) {
    return posiciones.map(pos => {
        return {
            "cod_tipo_evento": 99, // Valor por defecto según tu ejemplo
            "id_proveedor": 1,
            "id_registro": parseInt(pos.idPacote),
            "patente": patentesMap[pos.idVeiculo] || "SIN_PATENTE",
            "fecha_hora_gps": pos.dataPosicao,
            "fecha_hora_registro": pos.dataPacote,
            "longitud": parseFloat(pos.longitude),
            "latitud": parseFloat(pos.latitude),
            "velocidad": parseFloat(pos.velocidade),
            "odometro": parseFloat(pos.odometro),
            "horometro": parseFloat(pos.horimetro),
            "orientacion": parseInt(pos.direcao),
            "ind_ignicion": parseInt(pos.ignicao),
            "temperatura_1": parseFloat(pos.temperatura1),
            "ind_sensor_1": parseInt(pos.entrada1),
            "ind_sensor_2": parseInt(pos.entrada2),
            "ind_online": 1,
            "metadatos": {
                "cidade": pos.cidade,
                "rua": pos.rua
            }
        };
    });
}

/**
 * Paso 5: Envío de datos finales
 */
async function subirDatosSotraser(data, token) {
    const config = {
        headers: { Authorization: `Bearer ${token}` }
    };
    const response = await axios.post(SOTRASER_DATA_URL, data, config);
    console.log(`Respuesta de subida: ${response.status} - ${response.statusText}`);
}