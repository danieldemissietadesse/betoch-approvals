import { createDemoServer } from './http';
const server = createDemoServer();
server.listen(0, '127.0.0.1', () => {
  const address = server.address();
  if (address && typeof address !== 'string')
    console.log('Local sample API at http://127.0.0.1:' + address.port);
});
