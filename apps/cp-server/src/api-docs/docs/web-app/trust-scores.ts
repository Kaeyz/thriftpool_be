/**
 * @swagger
 * tags:
 *   name: Trust Scores
 *   description: Contribution scores across a user's pools
 *
 * /trust-scores/me:
 *   get:
 *     summary: Get the authenticated user's trust score
 *     description: Points are returned as decimal strings. A null score means no scored obligations.
 *     tags: [Trust Scores]
 *     security:
 *       - AuthToken: []
 *     responses:
 *       200:
 *         description: Trust score retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrustScore'
 *
 * /trust-scores/members/{memberId}:
 *   get:
 *     summary: Get a community member's trust score
 *     description: The requester and target must be active members of the current community.
 *     tags: [Trust Scores]
 *     security:
 *       - AuthToken: []
 *         CommunityKey: []
 *     parameters:
 *       - in: path
 *         name: memberId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Trust score retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/TrustScore'
 */
