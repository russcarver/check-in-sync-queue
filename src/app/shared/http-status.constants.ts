import { HttpStatus } from 'src/app/shared/http-status.enums';

// Built from the enum so a new HttpStatus member is known without a second list to update.
export const KNOWN_HTTP_STATUSES: ReadonlySet<number> = new Set<number>(
  Object.values(HttpStatus).filter((value: string | HttpStatus): value is HttpStatus => typeof value === 'number')
);
