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

const arg = (n) => { const a = process.argv.find((x) => x.startsWith(`--${n}=`)); return a && a.slice(n.length + 3); };
const pisar = process.argv.includes('--pisar');
// Con --host y --usuario solo se pide la contraseña:
//   npm run migrar -- --host=cluster0.xxxx.mongodb.net --usuario=mi_usuario
const host = arg('host'), usuario = arg('usuario');
let uriDestino = process.env.MONGODB_URI_DESTINO;
if (!uriDestino && host && usuario) {
  const clave = await preguntarOculto(`Escribe la contraseña de ${usuario} (no se ve al escribir) y da Enter: `);
  uriDestino = `mongodb+srv://${encodeURIComponent(usuario)}:${encodeURIComponent(clave)}@${host}/?retryWrites=true&w=majority`;
}
uriDestino ||= await preguntarOculto('Pega la dirección de MongoDB Atlas (mongodb+srv://...): ');
if (!/^mongodb(\+srv)?:\/\//.test(uriDestino)) {
  console.error('Esa dirección no parece de MongoDB. Debe empezar con mongodb+srv://');
  process.exit(1);
}

const origen = new MongoClient(config.mongoUri);
const destino = new MongoClient(uriDestino, { serverSelectionTimeoutMS: 20000 });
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
  if (/auth/i.test(e.message)) console.error('La contraseña o el usuario no son correctos. Vuelve a intentar.');
  else if (/timed out|ENOTFOUND|Server selection/i.test(e.message)) console.error('No se pudo llegar a Atlas: revisa que el clúster esté prendido y que el acceso de red permita tu IP.');
  else console.error('No se pudo copiar:', e.message.replace(/\/\/[^@]*@/, '//***@'));
  process.exitCode = 1;
} finally {
  await origen.close();
  await destino.close();
}
