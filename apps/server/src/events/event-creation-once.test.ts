import { describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { EventService } from './event-service.js';
import { MemoryEventStore } from './memory-event-store.js';
import { createIdentityBoundary } from '../identity/index.js';

describe('retry-safe event creation', () => {
  it('returns one event for concurrent retries and rejects changes', async ({ onTestFinished }) => {
    const identity = createIdentityBoundary({ participantSessionSecret: 'test-secret' });
    const app = await buildApp({
      identity,
      events: new EventService(new MemoryEventStore(), identity, { isDev: true }),
      logger: false,
    });
    onTestFinished(() => app.close());
    const payload = { creationKey: '78f65051-6998-4097-87a3-e9b31444e132', name: 'Friday', hostPin: '2468', tableCount: 4 };
    const send = () => app.inject({ method: 'POST', url: '/events/create-once', payload });
    const [first, second] = await Promise.all([send(), send()]);
    expect(first.statusCode).toBe(201);
    expect(second.statusCode).toBe(201);
    expect(second.json().event.joinCode).toBe(first.json().event.joinCode);
    expect(identity.hostEventSessions.verify(second.json().hostToken)).toEqual(
      identity.hostEventSessions.verify(first.json().hostToken),
    );
    const wrongPin = await app.inject({ method: 'POST', url: '/events/create-once', payload: { ...payload, hostPin: '8765' } });
    expect(wrongPin.statusCode).toBe(409);

    const changed = await app.inject({
      method: 'POST', url: '/events/create-once',
      payload: { ...payload, name: 'Changed' },
    });
    expect(changed.statusCode).toBe(409);
    expect(changed.json().error.code).toBe('EVENT_CREATION_CONFLICT');
  });
});
