/**
 * @swagger
 * /subscriptions:
 *   get:
 *     tags: [Subscriptions]
 *     summary: List community subscriptions (requires view subscriptions permission)
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer } }
 *       - { in: query, name: limit, schema: { type: integer } }
 *       - { in: query, name: status, schema: { type: string, enum: [active, expired, cancelled] } }
 *       - { in: query, name: communityId, schema: { type: string } }
 *       - { in: query, name: pricingPlanId, schema: { type: string } }
 *       - { in: query, name: sortKey, schema: { type: string, enum: [createdAt] } }
 *       - { in: query, name: sortDir, schema: { type: string, enum: [asc, desc] } }
 *     responses:
 *       200:
 *         description: Subscriptions retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/GetSubscriptionsRS'
 *   post:
 *     tags: [Subscriptions]
 *     summary: Create a community subscription (requires manage subscriptions permission)
 *     security:
 *       - AuthToken: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SubscriptionInput'
 *     responses:
 *       200:
 *         description: Subscription created
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CreateSubscriptionRS'
 * /subscriptions/{id}:
 *   get:
 *     tags: [Subscriptions]
 *     summary: Get a community subscription (requires view subscriptions permission)
 *     security:
 *       - AuthToken: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Subscription retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/GetSubscriptionRS'
 */
