// Copia la base local de la tienda (prendas, pedidos, usuario del panel, fotos subidas)
// a otra base, por ejemplo MongoDB Atlas. Se usa una vez, al pasar la tienda a la nube.
//   npm run migrar            -> pide la dirección de Atlas sin mostrarla en pantalla
//   npm run migrar -- --pisar -> borra lo que haya en el destino antes de copiar
import { MongoClient } from 'mongodb';
import readline from 'node:readline';
import { config } from './config.js';

function preguntarOculto(texto) {
  return new Promise((ok) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => { if (s.startsWith(texto)) rl.output.write(texto); };
    rl.question(texto, (r) => { rl.close(); process.stdout.write('\n'); ok(r.trim()); });
  });
}

const pisar = process.argv.includes('--pisar');
const uriDestino = process.env.MONGODB_URI_DESTINO || await preguntarOculto('Pega la dirección de MongoDB Atlas (mongodb+srv://...): ');
if (!/^mongodb(\+srv)?:\/\//.test(uriDestino)) {
  console.error('Esa dirección no parece de MongoDB. Debe empezar con mongodb+srv://');
  process.exit(1);
}

const origen = new MongoClient(config.mongoUri);
const destino = new MongoClient(uriDestino);
try {
  await origen.connect();
  await destino.connect();
  const dbO = origen.db(config.baseDatos);
  const nombreDestino = process.env.MONGODB_DB_DESTINO || config.baseDatos;
  if (uriDestino === config.mongoUri && nombreDestino === config.baseDatos) {
    console.error('El destino es la misma base local. No se copia nada.');
    process.exit(1);
  }
  const dbD = destino.db(nombreDestino);

  const yaHay = (await dbD.listCollections().toArray()).map((c) => c.name);
  if (yaHay.length && !pisar) {
    console.error(`El destino ya tiene datos (${yaHay.join(', ')}). Si quieres reemplazarlos: npm run migrar -- --pisar`);
    process.exit(1);
  }

  for (const { name } of await dbO.listCollections().toArray()) {
    if (name.startsWith('system.')) continue;
    const docs = await dbO.collection(name).find().toArray();
    await dbD.collection(name).deleteMany({});
    for (let i = 0; i < docs.length; i += 500) await dbD.collection(name).insertMany(docs.slice(i, i + 500));
    console.log(`  ${name}: ${docs.length}`);
  }
  console.log(`Listo. La base "${nombreDestino}" quedó copiada en la nube.`);
} catch (e) {
  console.error('No se pudo copiar:', e.message.replace(/\/\/[^@]*@/, '//***@'));
  process.exitCode = 1;
} finally {
  await origen.close();
  await destino.close();
}
