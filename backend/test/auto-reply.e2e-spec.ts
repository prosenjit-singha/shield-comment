import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { type Actor, createAuthActors } from './utils/auth-actors.js';
import { createTestApp } from './utils/create-test-app.js';

/**
 * AR-T1: the auto-reply module API (templates + the on/off rule + plan limits). Real Postgres;
 * the reply lookup itself is covered by `auto-reply.rules.spec.ts` and comment-moderation e2e.
 */
describe('Auto-reply API (e2e)', () => {
  let app: INestApplication<App>;
  let actors: ReturnType<typeof createAuthActors>;
  let owner: Actor;
  let other: Actor;
  let moderator: Actor;

  const http = () => request(app.getHttpServer());
  const base = (ws: string) => `/api/workspaces/${ws}/auto-reply`;
  const template = {
    category: 'SAFE_INQUIRY',
    phrases: ['Address  KOTHAI', 'home delivery', 'address kothai'],
    replyEn: '  Please visit our website for more info. ',
    replyBn: '   ',
  };

  beforeAll(async () => {
    app = await createTestApp();
    actors = createAuthActors(app);
    owner = await actors.signUp('ar-owner');
    other = await actors.signUp('ar-other');
    moderator = await actors.signUp('ar-mod');
    await actors.addMember(owner.workspaceId, moderator.id, 'moderator');
  });

  afterAll(async () => {
    await actors?.cleanup();
    await app?.close();
  });

  it('no live plan: off, limit 0, creating → 409', async () => {
    const res = await http()
      .get(base(owner.workspaceId))
      .set('Cookie', owner.cookie)
      .expect(200);
    expect(res.body).toEqual({ enabled: false, limit: 0, templates: [] });
    const denied = await http()
      .post(`${base(owner.workspaceId)}/templates`)
      .set('Cookie', owner.cookie)
      .send(template)
      .expect(409);
    expect(denied.body).toMatchObject({
      code: 'AUTO_REPLY_TEMPLATE_LIMIT_REACHED',
      details: { limit: 0, count: 0 },
    });
  });

  it('Starter: up to 5 templates (normalised phrases), the 6th → 409', async () => {
    await actors.activatePlan(owner, 'starter');
    const first = await http()
      .post(`${base(owner.workspaceId)}/templates`)
      .set('Cookie', owner.cookie)
      .send(template)
      .expect(201);
    // Texts trimmed, a blank text = none in that language; new templates are on.
    expect(first.body).toMatchObject({
      category: 'SAFE_INQUIRY',
      phrases: ['address kothai', 'home delivery'],
      replyEn: 'Please visit our website for more info.',
      replyBn: null,
      enabled: true,
    });
    for (const category of [
      'SCAM_PHISHING',
      'COMPETITOR_POACH',
      'ABUSIVE_TOXIC',
      'SPAM_IRRELEVANT',
    ]) {
      await http()
        .post(`${base(owner.workspaceId)}/templates`)
        .set('Cookie', owner.cookie)
        .send({ category, phrases: [], replyBn: 'ধন্যবাদ' })
        .expect(201);
    }
    const sixth = await http()
      .post(`${base(owner.workspaceId)}/templates`)
      .set('Cookie', owner.cookie)
      .send(template)
      .expect(409);
    expect(sixth.body.details).toEqual({ limit: 5, count: 5 });
  });

  it('the rule is only a switch; templates can be edited and deleted', async () => {
    const on = await http()
      .patch(base(owner.workspaceId))
      .set('Cookie', owner.cookie)
      .send({ enabled: true })
      .expect(200);
    expect(on.body).toMatchObject({ enabled: true, limit: 5 });
    expect(on.body.templates).toHaveLength(5);
    await http()
      .patch(base(owner.workspaceId))
      .set('Cookie', owner.cookie)
      .send({ enabled: true, extra: 1 })
      .expect(400);

    const id = on.body.templates[0].id as string;
    const edited = await http()
      .patch(`${base(owner.workspaceId)}/templates/${id}`)
      .set('Cookie', owner.cookie)
      .send({ replyBn: 'নতুন উত্তর', enabled: false })
      .expect(200);
    expect(edited.body).toMatchObject({
      id,
      replyEn: 'Please visit our website for more info.',
      replyBn: 'নতুন উত্তর',
      enabled: false,
    });
    // Clearing both texts → 400, nothing written.
    const empty = await http()
      .patch(`${base(owner.workspaceId)}/templates/${id}`)
      .set('Cookie', owner.cookie)
      .send({ replyEn: null, replyBn: '' })
      .expect(400);
    expect(empty.body.code).toBe('AUTO_REPLY_TEXT_REQUIRED');
    await http()
      .delete(`${base(owner.workspaceId)}/templates/${id}`)
      .set('Cookie', owner.cookie)
      .expect(204);
  });

  it('validation, roles and tenant isolation', async () => {
    await http()
      .post(`${base(owner.workspaceId)}/templates`)
      .set('Cookie', owner.cookie)
      .send({ ...template, category: 'FRAUD' })
      .expect(400);
    const noReply = await http()
      .post(`${base(owner.workspaceId)}/templates`)
      .set('Cookie', owner.cookie)
      .send({ category: 'SAFE_INQUIRY', phrases: [] })
      .expect(400);
    expect(noReply.body.code).toBe('AUTO_REPLY_TEXT_REQUIRED');
    await http()
      .get(base(owner.workspaceId))
      .set('Cookie', moderator.cookie)
      .expect(403);
    const own = await http()
      .get(base(owner.workspaceId))
      .set('Cookie', owner.cookie)
      .expect(200);
    const id = own.body.templates[0].id as string;
    // Another workspace's owner can't touch it through their own workspace either.
    await http()
      .delete(`${base(other.workspaceId)}/templates/${id}`)
      .set('Cookie', other.cookie)
      .expect(404);
    await http()
      .get(base(owner.workspaceId))
      .set('Cookie', other.cookie)
      .expect(404);
  });
});
