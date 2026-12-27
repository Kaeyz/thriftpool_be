/**
 * @swagger
 * /subscriptions:
 *   get:
 *     tags: [Subscriptions]
 *     summary: View subscription history for the current community (owner/admin only)
 *     description: Available even when the community has no active subscription.
 *     security:
 *       - AuthToken: []
 *         CommunityKey: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [active, expired, cancelled]
 *       - in: query
 *         name: pricingPlanId
 *         schema:
 *           type: string
 *       - in: query
 *         name: sortKey
 *         schema:
 *           type: string
 *           enum: [createdAt]
 *       - in: query
 *         name: sortDir
 *         schema:
 *           type: string
 *           enum: [asc, desc]
 *     responses:
 *       200:
 *         description: Subscription history retrieved
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/GetSubscriptionsRS'
 *   post:
 *     tags: [Subscriptions]
 *     summary: Subscribe the current community to a pricing plan (community owner only)
 *     description: Available even when the community has no active subscription.
 *     security:
 *       - AuthToken: []
 *         CommunityKey: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/WebAppSubscriptionInput'
 *     responses:
 *       200:
 *         description: Subscription created and community plan activated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/CreateSubscriptionRS'
 */
