import { spawn } from 'child_process';

const frontend = spawn('npm', ['run', 'dev:frontend', '--', '--host', '0.0.0.0'], { stdio: 'inherit', shell: true });
const backend = spawn('npm', ['run', 'dev:server'], { stdio: 'inherit', shell: true });

frontend.on('exit', (code) => {
  if (code !== 0) {
    backend.kill();
    process.exit(code ?? 1);
  }
});

backend.on('exit', (code) => {
  if (code !== 0) {
    frontend.kill();
    process.exit(code ?? 1);
  }
});
