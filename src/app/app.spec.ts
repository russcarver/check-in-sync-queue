import { APP_TITLE } from 'src/app/app.constants';
import { buildOutputLines } from 'src/app/app';

describe('buildOutputLines', () => {
  it('starts the output with the app title', () => {
    expect(buildOutputLines()).toEqual([APP_TITLE]);
  });
});
