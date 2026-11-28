const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { createApp } = require('../index');

const TEST_DB = path.join(__dirname, 'test-db.json');

function request(server, method, urlPath, body = null, userId = 'u1') {
  return new Promise((resolve, reject) => {
    const address = server.address();
    const options = {
      hostname: '127.0.0.1',
      port: address.port,
      path: urlPath,
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': userId
      }
    };
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: data ? JSON.parse(data) : {} });
        } catch (e) {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

async function runTests() {
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  process.env.DISABLE_RATE_LIMIT = '1';

  const { app } = createApp(TEST_DB);
  const server = app.listen(0);

  const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];
  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];

  let passed = 0;
  async function test(name, fn) {
    try {
      await fn();
      console.log(`✓ ${name}`);
      passed++;
    } catch (err) {
      console.error(`✗ ${name}`);
      console.error(err);
      process.exitCode = 1;
    }
  }

  try {
    // 1. ACTIVITY CREATION
    let createdHangoutId;
    await test('Activity creation: valid activity succeeds', async () => {
      const res = await request(server, 'POST', '/api/hangouts', {
        title: 'Sunday Matcha & Sketching',
        description: 'Casual sketching at Washington Square Park.',
        category: 'Coffee',
        date: tomorrow,
        time: '11:00',
        location: 'Greenwich Village, NY',
        groupSize: 3,
        budgetType: 'split',
        budgetAmount: 10,
        intent: 'friend'
      }, 'u1');
      assert.strictEqual(res.status, 201);
      assert.ok(res.body.activity.id);
      createdHangoutId = res.body.activity.id;
    });

    await test('Activity creation: missing required fields returns 400', async () => {
      const res = await request(server, 'POST', '/api/hangouts', {
        title: 'Hi',
        category: 'Coffee'
      }, 'u1');
      assert.strictEqual(res.status, 400);
    });

    await test('Activity creation: invalid date format returns 400', async () => {
      const res = await request(server, 'POST', '/api/hangouts', {
        title: 'Valid Title',
        category: 'Coffee',
        date: '11-27-2026',
        time: '11:00',
        location: 'SoHo',
        groupSize: 4
      }, 'u1');
      assert.strictEqual(res.status, 400);
    });

    await test('Activity creation: past date returns 400', async () => {
      const res = await request(server, 'POST', '/api/hangouts', {
        title: 'Past Event',
        category: 'Coffee',
        date: yesterday,
        time: '11:00',
        location: 'SoHo',
        groupSize: 4
      }, 'u1');
      assert.strictEqual(res.status, 400);
    });

    await test('Activity creation: invalid participant capacity (<2 or >50) returns 400', async () => {
      const res1 = await request(server, 'POST', '/api/hangouts', {
        title: 'Solo Event',
        category: 'Coffee',
        date: tomorrow,
        time: '11:00',
        location: 'SoHo',
        groupSize: 1
      }, 'u1');
      assert.strictEqual(res1.status, 400);

      const res2 = await request(server, 'POST', '/api/hangouts', {
        title: 'Giant Event',
        category: 'Coffee',
        date: tomorrow,
        time: '11:00',
        location: 'SoHo',
        groupSize: 100
      }, 'u1');
      assert.strictEqual(res2.status, 400);
    });

    await test('Activity creation: invalid intent returns 400', async () => {
      const res = await request(server, 'POST', '/api/hangouts', {
        title: 'Weird Intent',
        category: 'Coffee',
        date: tomorrow,
        time: '11:00',
        location: 'SoHo',
        groupSize: 4,
        intent: 'business_mlm'
      }, 'u1');
      assert.strictEqual(res.status, 400);
    });

    // 2. DISCOVERY
    await test('Discovery: returns ranked activities with meme compatibility', async () => {
      const res = await request(server, 'GET', '/api/hangouts', null, 'u1');
      assert.strictEqual(res.status, 200);
      assert.ok(res.body.activities.length >= 5);
      assert.ok(typeof res.body.activities[0].memeCompatibility === 'number');
      assert.ok(res.body.activities[0].compatibilityReason);
    });

    await test('Discovery: filters by category, intent, and handles empty results', async () => {
      const resCat = await request(server, 'GET', '/api/hangouts?category=Coffee', null, 'u1');
      assert.strictEqual(resCat.status, 200);
      assert.ok(resCat.body.activities.every((a) => a.category === 'Coffee'));

      const resIntent = await request(server, 'GET', '/api/hangouts?intent=dating', null, 'u1');
      assert.strictEqual(resIntent.status, 200);
      assert.ok(resIntent.body.activities.every((a) => a.intent === 'dating'));

      const resEmpty = await request(server, 'GET', '/api/hangouts?search=xyznonexistent123', null, 'u1');
      assert.strictEqual(resEmpty.status, 200);
      assert.strictEqual(resEmpty.body.activities.length, 0);
    });

    // 3. PARTICIPATION & CONCURRENCY
    await test('Participation: join, duplicate join blocked, leave works', async () => {
      const join1 = await request(server, 'POST', `/api/hangouts/${createdHangoutId}/join`, {}, 'u2');
      assert.strictEqual(join1.status, 201);

      const dup = await request(server, 'POST', `/api/hangouts/${createdHangoutId}/join`, {}, 'u2');
      assert.strictEqual(dup.status, 409);

      const leave = await request(server, 'POST', `/api/hangouts/${createdHangoutId}/leave`, {}, 'u2');
      assert.strictEqual(leave.status, 200);
    });

    await test('Participation: host cannot leave without cancelling', async () => {
      const res = await request(server, 'POST', `/api/hangouts/${createdHangoutId}/leave`, {}, 'u1');
      assert.strictEqual(res.status, 400);
    });

    await test('Participation: simultaneous concurrent joins enforce capacity=2', async () => {
      // Create a 1:1 hangout (groupSize = 2, host u1 occupies 1 spot, 1 spot left)
      const createRes = await request(server, 'POST', '/api/hangouts', {
        title: 'Strict 1:1 Coffee',
        category: 'Coffee',
        date: tomorrow,
        time: '15:00',
        location: 'SoHo, NY',
        groupSize: 2,
        intent: 'friend'
      }, 'u1');
      const oneOnOneId = createRes.body.activity.id;

      // Fire 3 concurrent join requests from u2, u3, u4
      const results = await Promise.all([
        request(server, 'POST', `/api/hangouts/${oneOnOneId}/join`, {}, 'u2'),
        request(server, 'POST', `/api/hangouts/${oneOnOneId}/join`, {}, 'u3'),
        request(server, 'POST', `/api/hangouts/${oneOnOneId}/join`, {}, 'u4')
      ]);

      const successes = results.filter((r) => r.status === 201);
      const conflicts = results.filter((r) => r.status === 409);
      assert.strictEqual(successes.length, 1);
      assert.strictEqual(conflicts.length, 2);
    });

    await test('Participation: approval-required activity creates pending request and host approves', async () => {
      const createRes = await request(server, 'POST', '/api/hangouts', {
        title: 'Curated Dinner',
        category: 'Restaurants',
        date: tomorrow,
        time: '19:30',
        location: 'East Village, NY',
        groupSize: 3,
        intent: 'group',
        requiresApproval: true
      }, 'u1');
      const actId = createRes.body.activity.id;

      const joinReq = await request(server, 'POST', `/api/hangouts/${actId}/join`, {}, 'u3');
      assert.strictEqual(joinReq.status, 201);
      assert.strictEqual(joinReq.body.participant.status, 'pending_approval');

      const approveRes = await request(server, 'POST', `/api/hangouts/${actId}/manage-request`, {
        userId: 'u3',
        action: 'approve'
      }, 'u1');
      assert.strictEqual(approveRes.status, 200);
      assert.strictEqual(approveRes.body.participant.status, 'accepted');
    });

    // 4. INVITATIONS
    await test('Invitations: send, duplicate blocked, accept adds participant', async () => {
      const inv1 = await request(server, 'POST', `/api/hangouts/${createdHangoutId}/invite`, {
        receiverId: 'u3',
        message: 'Join us for sketching!'
      }, 'u1');
      assert.strictEqual(inv1.status, 201);
      const invId = inv1.body.invitation.id;

      const dupInv = await request(server, 'POST', `/api/hangouts/${createdHangoutId}/invite`, {
        receiverId: 'u3'
      }, 'u1');
      assert.strictEqual(dupInv.status, 409);

      const accept = await request(server, 'POST', `/api/hangouts/${createdHangoutId}/respond-invite`, {
        invitationId: invId,
        action: 'accept'
      }, 'u3');
      assert.strictEqual(accept.status, 200);
      assert.strictEqual(accept.body.invitation.status, 'accepted');
    });

    // 5. CHAT & ACCESS CONTROL
    await test('Chat: participant can post, non-participant rejected, cancelled locks chat', async () => {
      const nonPart = await request(server, 'POST', `/api/hangouts/${createdHangoutId}/chat`, {
        text: 'Sneaking into chat'
      }, 'u4');
      assert.strictEqual(nonPart.status, 403);

      const partPost = await request(server, 'POST', `/api/hangouts/${createdHangoutId}/chat`, {
        text: 'Bringing extra sketchbooks!'
      }, 'u3');
      assert.strictEqual(partPost.status, 201);

      const cancelRes = await request(server, 'PATCH', `/api/hangouts/${createdHangoutId}/cancel`, {}, 'u1');
      assert.strictEqual(cancelRes.status, 200);

      const lockedPost = await request(server, 'POST', `/api/hangouts/${createdHangoutId}/chat`, {
        text: 'Hello?'
      }, 'u1');
      assert.strictEqual(lockedPost.status, 400);
    });

    // 6. SAFETY
    await test('Safety: blocking hides host activities and prevents invites/joins, reporting works', async () => {
      const blockRes = await request(server, 'POST', '/api/safety/block', { targetUserId: 'u4' }, 'u1');
      assert.strictEqual(blockRes.status, 201);

      // u4 hosts h4
      const feed = await request(server, 'GET', '/api/hangouts', null, 'u1');
      assert.ok(!feed.body.activities.some((a) => a.hostId === 'u4'));

      const joinBlocked = await request(server, 'POST', '/api/hangouts/h4/join', {}, 'u1');
      assert.strictEqual(joinBlocked.status, 403);

      const repRes = await request(server, 'POST', '/api/safety/report', {
        targetType: 'user',
        targetId: 'u4',
        reason: 'Spam'
      }, 'u1');
      assert.strictEqual(repRes.status, 201);

      await request(server, 'DELETE', '/api/safety/block/u4', null, 'u1');
    });

    // 7. REGRESSION: EXISTING DATING & MEME FEATURES
    await test('Regression: meme swiping updates Meme DNA and dating discovery/matching works', async () => {
      const memesRes = await request(server, 'GET', '/api/memes', null, 'u1');
      assert.strictEqual(memesRes.status, 200);
      assert.ok(memesRes.body.memes.length > 0);

      const swipeRes = await request(server, 'POST', '/api/memes/m3/swipe', { reaction: 'super_schmooze' }, 'u1');
      assert.strictEqual(swipeRes.status, 200);
      assert.ok(swipeRes.body.memeDna);

      const discRes = await request(server, 'GET', '/api/profiles/discover', null, 'u1');
      assert.strictEqual(discRes.status, 200);
      assert.ok(discRes.body.profiles.length > 0);

      const likeRes = await request(server, 'POST', '/api/profiles/u5/like', { matchType: 'dating' }, 'u1');
      assert.strictEqual(likeRes.status, 200);
      assert.ok(likeRes.body.match);

      const chatsRes = await request(server, 'GET', '/api/chats', null, 'u1');
      assert.strictEqual(chatsRes.status, 200);
      assert.ok(chatsRes.body.directChats.length >= 2);
      assert.ok(chatsRes.body.hangoutChats.length >= 1);
    });

    console.log(`\nAll ${passed} tests passed!`);
  } finally {
    server.close();
    if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  }
}

runTests();
