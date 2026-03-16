const { obtenerMapaPatentes, obtenerPosicionesSascar, obtenerPosicionesSascarHistorico } = require('./src/api-pull-sascar');

/**
 * Función Principal (main)
 * Coordina todo el flujo del ETL (Extraer, Transformar, Cargar).
 * @param {string} fechahrBase - La fecha a usar en el parámetro 'fechahr_base' (ej: '2024-01-01').
 */
async function main(opcion) {
    console.log('================================================');
    console.log('         INICIO DEL PROCESO ETL DE FLOTA        ');
    console.log('================================================');

    try {
        switch (opcion) {
            case 'vehiculos': {
                const datosVehiculos = await obtenerMapaPatentes();
                console.log(datosVehiculos);
                break;
            }
            case 'posiciones': {
                const datosPosiciones = await obtenerPosicionesSascar();
                console.log(datosPosiciones.slice(0, 3));
                break;
            }
            case 'posiciones_historico': {
                await obtenerPosicionesSascarHistorico('2026-01-12', '2026-01-16');
                break;
            }
            default:
                throw new Error(`Opción '${opcion}' no reconocida.`);
        }
        console.log('================================================');
        console.log('               PROCESO COMPLETADO               ');
        console.log('================================================');

        return 'OK';
    }
    catch (error) {
        console.error('\n🛑 PROCESO FALLIDO EN ALGÚN PUNTO.', error);
        throw error; // Lanzamos el error para que el bloque de yargs lo capture
    }
}

module.exports = { main };

if (require.main === module) {
    const yargs = require('yargs/yargs');
    const { hideBin } = require('yargs/helpers');

    const argv = yargs(hideBin(process.argv))
        .option('opcion', {
            alias: 'o',
            description: 'Indica cuál de todas las integraciones se ejecuta',
            type: 'string',
            choices: ['vehiculos', 'posiciones', 'posiciones_historico']
        })
        .help()
        .alias('help', 'h')
        .argv;

    // Ejecuta el proceso principal
    main(argv.opcion)
        .then((result) => {
            // pool.end();
            process.exit(0);
        })
        .catch((err) => {
            console.error(`\n🔴 ERROR FATAL en el proceso ETL. Detalle: ${err.message}`);
            process.exit(1);
        });
}