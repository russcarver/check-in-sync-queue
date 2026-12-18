import { MockCheckInServer } from 'src/app/server/mock-check-in-server';
import { ServerUnreachableError } from 'src/app/server/server-unreachable-error';
import type { CheckInRequest } from 'src/app/shared/check-in.models';
import { describe, expect, it } from 'vitest';

function buildRequest(checkInId: string): CheckInRequest {
  return { checkInId, createdAt: new Date('2026-12-14T09:00:00Z'), idempotencyKey: checkInId, isLate: false };
}

describe('MockCheckInServer', () => {
  it('answers requests with the scripted responses in order and records them', async () => {
    const server: MockCheckInServer = new MockCheckInServer([201, 500, 409]);

    expect(await server.sendCheckIn(buildRequest('C1'))).toBe(201);
    expect(await server.sendCheckIn(buildRequest('C2'))).toBe(500);
    expect(await server.sendCheckIn(buildRequest('C3'))).toBe(409);

    expect(server.getExchanges()).toEqual([
      { request: buildRequest('C1'), status: 201 },
      { request: buildRequest('C2'), status: 500 },
      { request: buildRequest('C3'), status: 409 }
    ]);
    expect(server.getCreatedCheckInIds()).toEqual(['C1']);
  });

  it('is unreachable once the scripted responses run out, and does not record that attempt', async () => {
    const server: MockCheckInServer = new MockCheckInServer([201]);
    await server.sendCheckIn(buildRequest('C1'));

    await expect(server.sendCheckIn(buildRequest('C2'))).rejects.toBeInstanceOf(ServerUnreachableError);
    expect(server.getExchanges()).toHaveLength(1);
  });
});
