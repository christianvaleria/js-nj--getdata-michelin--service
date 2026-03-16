const config = require('../config');
const logger = require('../utils/logger');
const axios = require('axios');
const xml2js = require('xml2js');
const apiConfig = config.sascarApi;
const fs = require('fs');
const { Storage } = require('@google-cloud/storage');
const storage = new Storage();

/**
 * Paso 1: Obtiene vehículos y crea un mapa de ID -> Patente
 */
async function obtenerMapaPatentes() {
    const xmlInput = `
    <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:web="http://webservice.web.integracao.sascar.com.br/">
        <soapenv:Body>
            <web:obterVeiculos>
                <usuario>${apiConfig.sascarUser}</usuario>
                <senha>${apiConfig.sascarPass}</senha>
                <quantidade>0</quantidade>
                <idVeiculo>0</idVeiculo>
            </web:obterVeiculos>
        </soapenv:Body>
    </soapenv:Envelope>`;

    const response = await axios.post(apiConfig.sascarUrlVehiculos, xmlInput, { headers: { 'Content-Type': 'text/xml' } });
    const result = await xml2js.parseStringPromise(response.data, { explicitArray: false });

    const lista = result['S:Envelope']['S:Body']['ns0:obterVeiculosResponse']['return'];
    const mapa = {};

    // Aseguramos que sea un array si viene solo uno
    const vehiculos = Array.isArray(lista) ? lista : [lista];
    vehiculos.forEach(v => {
        mapa[v.idVeiculo] = v.placa;
    });

    return mapa;
}

/**
 * Obtiene las posiciones actuales de Sascar
 */
async function obtenerPosicionesSascar() {
    const xmlInput = `
    <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:web="http://webservice.web.integracao.sascar.com.br/">
        <soapenv:Body>
            <web:obterPacotePosicoes>
                <usuario>${apiConfig.sascarUser}</usuario>
                <senha>${apiConfig.sascarPass}</senha>
                <quantidade>0</quantidade>
            </web:obterPacotePosicoes>
        </soapenv:Body>
    </soapenv:Envelope>`;

    const response = await axios.post(apiConfig.sascarUrlPosiciones, xmlInput, { headers: { 'Content-Type': 'text/xml' } });

    const result = await xml2js.parseStringPromise(response.data, { explicitArray: false });
    const builder = new xml2js.Builder({
        renderOpts: { 'pretty': true, 'indent': '    ', 'newline': '\n' },
        xmldec: { 'version': '1.0', 'encoding': 'UTF-8' }
    });
    const prettyResponse = builder.buildObject(result);

    const bucket = storage.bucket('api-sascar');
    const timestamp = new Date().toISOString().replace(/:/g, '-');
    const filename = `sascar_posiciones_${timestamp}.xml`;
    fs.writeFileSync(`./data/${filename}`, prettyResponse, 'utf8');
    // filename = `response-sascar/sascar_posiciones_${timestamp}.xml`;
    const file = bucket.file(`response-sascar/${filename}`);
    await file.save(prettyResponse, {
        contentType: 'text/xml',
        metadata: { cacheControl: 'no-cache' }
    });

    const retorno = result['S:Envelope']['S:Body']['ns0:obterPacotePosicoesResponse']['return'];
    return Array.isArray(retorno) ? retorno : [retorno];
}

/**
 * Función para obtener posiciones históricas de Sascar en ciclos de una hora
 * @param {Date} fechaInicio - Objeto Date inicial
 * @param {Date} fechaFin - Objeto Date final
 */
async function obtenerPosicionesSascarHistorico(fechaInicio, fechaFin) {
    let currentStart = new Date(fechaInicio);
    const targetEnd = new Date(fechaFin);

    // Bucle para iterar de hora en hora
    while (currentStart < targetEnd) {
        // Calcular el fin del bloque (1 hora después o la fecha fin original si es menor)
        let currentEnd = new Date(currentStart.getTime() + (60 * 60 * 1000));
        if (currentEnd > targetEnd) currentEnd = targetEnd;

        // 1. Formatear fechas para el XML (Formato Sascar: YYYY-MM-DD HH:mm:ss)
        const formatXml = (d) => d.toISOString().replace('T', ' ').substring(0, 19);
        const dataInicioXml = formatXml(currentStart);
        const dataFinalXml = formatXml(currentEnd);

        // 2. Formatear fechas para el nombre del archivo (YYYY-MM-DD-HH-mm-ss)
        const formatFilename = (d) => d.toISOString().replace(/[:T]/g, '-').substring(0, 19);
        const strIni = formatFilename(currentStart);
        const strFin = formatFilename(currentEnd);

        console.log(`Consultando historial desde ${dataInicioXml} hasta ${dataFinalXml}...`);

        const xmlInput = `
        <soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:web="http://webservice.web.integracao.sascar.com.br/">
            <soapenv:Header/>
            <soapenv:Body>
                <web:obterPacotePosicaoHistorico>
                    <usuario>${apiConfig.sascarUser}</usuario>
                    <senha>${apiConfig.sascarPass}</senha>
                    <dataInicio>${dataInicioXml}</dataInicio>
                    <dataFinal>${dataFinalXml}</dataFinal>
                </web:obterPacotePosicaoHistorico>
            </soapenv:Body>
        </soapenv:Envelope>`;

        try {
            // Petición a la API
            const response = await axios.post(apiConfig.sascarUrlPosiciones, xmlInput, {
                headers: { 'Content-Type': 'text/xml' }
            });

            // 3. Procesar y Embellecer XML
            const result = await xml2js.parseStringPromise(response.data, { explicitArray: false });
            const builder = new xml2js.Builder({
                renderOpts: { 'pretty': true, 'indent': '    ', 'newline': '\n' },
                xmldec: { 'version': '1.0', 'encoding': 'UTF-8' }
            });
            const prettyResponse = builder.buildObject(result);

            // 4. Guardar en Google Cloud Storage
            const bucket = storage.bucket('api-sascar');
            const filename = `posicao-historico_${strIni}_${strFin}.xml`;
            const file = bucket.file(`response-sascar-historico/${filename}`);

            await file.save(prettyResponse, {
                contentType: 'text/xml',
                metadata: { cacheControl: 'no-cache' }
            });

            console.log(`Archivo guardado: response-sascar-historico/${filename}`);

        } catch (error) {
            console.error(`Error en el bloque ${dataInicioXml}:`, error.message);
            // Opcional: podrías decidir si continuar con la siguiente hora o detener todo
        }

        // Mover el puntero de inicio a la siguiente hora
        currentStart = new Date(currentEnd);
    }
}

module.exports = { obtenerMapaPatentes, obtenerPosicionesSascar, obtenerPosicionesSascarHistorico };
