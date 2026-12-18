import { buildOutputLines } from 'src/app/app';

// Output goes to the console (README, Assumption 1).
for (const line of await buildOutputLines()) {
  console.log(line);
}
