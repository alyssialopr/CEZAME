import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { onQuery, loginAs, AUTH, callsTo, argsOf, QueryCall } from './fakeSupabase';

function asAdmin(extra: (c: QueryCall) => any = () => undefined) {
  const base = loginAs('admin');
  onQuery((c) => base(c) ?? extra(c));
}

describe('/api/settings', () => {
  it("exige d'être connecté", async () => {
    const res = await request(app).get('/api/settings');
    expect(res.status).toBe(401);
  });

  it('retourne les paramètres par défaut si aucune ligne existe', async () => {
    asAdmin((c) => (c.table === 'app_settings' ? { data: null } : undefined));
    const res = await request(app).get('/api/settings').set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 'default',
      is_test_mode: true,
      feedback_form_url: null,
    });
  });

  it('retourne la configuration enregistrée', async () => {
    asAdmin((c) =>
      c.table === 'app_settings'
        ? { data: { id: 'default', is_test_mode: false, feedback_form_url: 'https://forms.gle/abc' } }
        : undefined
    );
    const res = await request(app).get('/api/settings').set(AUTH);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: 'default',
      is_test_mode: false,
      feedback_form_url: 'https://forms.gle/abc',
    });
  });

  it('refuse une requête PUT sans booléen is_test_mode', async () => {
    asAdmin();
    const res = await request(app).put('/api/settings').set(AUTH).send({ is_test_mode: 'oui' });
    expect(res.status).toBe(400);
  });

  it('refuse une URL invalide ou non http(s)', async () => {
    asAdmin();
    const invalid = await request(app)
      .put('/api/settings')
      .set(AUTH)
      .send({ is_test_mode: true, feedback_form_url: 'not-a-url' });
    expect(invalid.status).toBe(400);

    const ftp = await request(app)
      .put('/api/settings')
      .set(AUTH)
      .send({ is_test_mode: true, feedback_form_url: 'ftp://example.com/form' });
    expect(ftp.status).toBe(400);
  });

  it('enregistre la configuration, normalise une URL vide en null et journalise dans audit_logs', async () => {
    asAdmin((c) =>
      c.table === 'app_settings'
        ? { data: { id: 'default', is_test_mode: false, feedback_form_url: null } }
        : undefined
    );
    const res = await request(app)
      .put('/api/settings')
      .set(AUTH)
      .send({ is_test_mode: false, feedback_form_url: '   ' });

    expect(res.status).toBe(200);
    expect(argsOf(callsTo('app_settings')[0], 'upsert')?.[0]).toMatchObject({
      id: 'default',
      is_test_mode: false,
      feedback_form_url: null,
    });
    expect(argsOf(callsTo('audit_logs')[0], 'insert')?.[0]).toMatchObject({
      action: 'UPDATE_APP_SETTINGS',
      target_type: 'app_settings',
      target_id: 'default',
    });
  });
});
