import { runApp } from 'src/app/app';

// Output goes to the console (README, Assumption 1). process.stdout is used because the coding standards allow only
// console.warn and console.error.
runApp((text: string): void => {
  process.stdout.write(text);
});
